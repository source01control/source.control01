"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { beatsInRange, type AudioAnalysis } from "./audio";
import { formatTime, useClockTime, type Clock } from "./clock";
import { Label, Segmented } from "./controls";
import { EFFECTS_BY_ID } from "./effects";
import type { EffectInstance, ImageLayer, Project, Selection } from "./types";
import styles from "./visualiser.module.css";

type Props = {
  project: Project;
  update: (patch: Partial<Project> | ((project: Project) => Partial<Project>)) => void;
  updateLayer: (id: string, patch: Partial<ImageLayer>) => void;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  audio: AudioAnalysis | null;
  clock: Clock;
  onSeek: (time: number) => void;
  onFindDrop: () => void;
};

type Range = { start: number; end: number };

const DURATIONS = [10, 15, 20, 30];
const MIN_LENGTH = 0.2;

function ratioFromEvent(event: { clientX: number }, element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  return Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
}

function effectNames(effects: EffectInstance[]) {
  return effects
    .filter((e) => e.enabled)
    .map((e) => EFFECTS_BY_ID[e.effectId]?.name)
    .filter(Boolean)
    .join(" · ");
}

export function Timeline({ project, update, updateLayer, selection, onSelect, audio, clock, onSeek, onFindDrop }: Props) {
  const { duration, audioStart, text } = project;
  const tracksRef = useRef<HTMLDivElement>(null);
  const pct = (t: number) => `${(t / duration) * 100}%`;
  const beats = useMemo(() => beatsInRange(audio, audioStart, duration), [audio, audioStart, duration]);
  const topFirst = project.layers.slice().reverse();

  const scrubbing = useRef(false);
  const scrub = (event: ReactPointerEvent<HTMLDivElement>) => {
    const el = tracksRef.current;
    if (!el) return;
    scrubbing.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    onSeek(ratioFromEvent(event, el) * duration);
  };
  const scrubMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (scrubbing.current && tracksRef.current) onSeek(ratioFromEvent(event, tracksRef.current) * duration);
  };
  const scrubEnd = () => {
    scrubbing.current = false;
  };

  return (
    <section className={styles.timeline}>
      <div className={styles.timelineHeader}>
        <Label>Timeline</Label>
        <div className={styles.timelineControls}>
          <span className={styles.fieldLabel}>Clip length</span>
          <Segmented
            value={duration}
            options={DURATIONS.map((d) => ({ value: d, label: `${d}s` }))}
            onChange={(next) =>
              update((p) => ({
                duration: next,
                audioStart: audio ? Math.min(p.audioStart, Math.max(0, audio.duration - next)) : 0,
                text: { ...p.text, start: Math.min(p.text.start, next - 1), end: p.text.end >= p.duration - 0.6 ? next - 0.5 : Math.min(p.text.end, next) },
                layers: p.layers.map((layer) => ({
                  ...layer,
                  start: Math.min(layer.start, next - MIN_LENGTH),
                  end: layer.end >= p.duration - 0.01 ? next : Math.min(Math.max(layer.end, layer.start + MIN_LENGTH), next),
                })),
              }))
            }
          />
        </div>
        {audio && (
          <button type="button" className={styles.textButton} onClick={onFindDrop}>
            Find the drop
          </button>
        )}
      </div>

      {audio && <TrackOverview audio={audio} start={audioStart} duration={duration} onChange={(s) => update({ audioStart: s })} />}

      <div className={styles.timelineBody} data-lenis-prevent>
        <div className={styles.trackLabels}>
          <div className={styles.rulerSpacer} />
          <div className={styles.trackLabel}>
            <span className={styles.trackDot} data-kind="text" />
            Text
          </div>
          {topFirst.map((layer) => {
            const selected = selection.kind === "layer" && selection.id === layer.id;
            return (
              <button
                key={layer.id}
                type="button"
                className={selected ? styles.trackLabelActive : styles.trackLabelButton}
                onClick={() => onSelect({ kind: "layer", id: layer.id })}
                style={{ opacity: layer.visible ? 1 : 0.4 }}
              >
                <span className={styles.trackDot} data-kind="art" />
                <span className={styles.trackLabelText}>{layer.name}</span>
              </button>
            );
          })}
          <button
            type="button"
            className={selection.kind === "frame" ? styles.trackLabelActive : styles.trackLabelButton}
            onClick={() => onSelect({ kind: "frame" })}
          >
            <span className={styles.trackDot} data-kind="frame" />
            Whole frame
          </button>
          <div className={styles.trackLabel}>
            <span className={styles.trackDot} data-kind="audio" />
            {audio ? "Audio" : "Test beat · 120 BPM"}
          </div>
        </div>

        <div
          ref={tracksRef}
          className={styles.tracks}
          onPointerDown={scrub}
          onPointerMove={scrubMove}
          onPointerUp={scrubEnd}
          onPointerCancel={scrubEnd}
        >
          <div className={styles.ruler}>
            {Array.from({ length: duration + 1 }).map((_, s) => (
              <span key={s} className={s % 5 === 0 ? styles.tickMajor : styles.tick} style={{ left: pct(s) }}>
                {s % 5 === 0 && <span className={styles.tickLabel}>{s}s</span>}
              </span>
            ))}
          </div>

          <div className={styles.track}>
            {text.enabled && (
              <RangeBar
                tracksRef={tracksRef}
                duration={duration}
                range={text}
                minLength={0.5}
                className={styles.textBar}
                label={text.title || "Title"}
                onChange={(range) => update((p) => ({ text: { ...p.text, ...range } }))}
              />
            )}
          </div>

          {topFirst.map((layer) => {
            const selected = selection.kind === "layer" && selection.id === layer.id;
            const effects = effectNames(layer.effects);
            return (
              <div key={layer.id} className={styles.track}>
                <RangeBar
                  tracksRef={tracksRef}
                  duration={duration}
                  range={layer}
                  minLength={MIN_LENGTH}
                  className={selected ? styles.layerBarActive : styles.layerBar}
                  label={effects ? `${layer.name} — ${effects}` : layer.name}
                  dimmed={!layer.visible}
                  onSelect={() => onSelect({ kind: "layer", id: layer.id })}
                  onChange={(range) => updateLayer(layer.id, range)}
                />
              </div>
            );
          })}

          <div className={styles.track}>
            <div
              className={selection.kind === "frame" ? styles.frameBarActive : styles.frameBar}
              onPointerDown={(event) => {
                event.stopPropagation();
                onSelect({ kind: "frame" });
              }}
            >
              <span className={styles.barLabel}>{effectNames(project.frameEffects) || "No whole-frame effects"}</span>
            </div>
          </div>

          <div className={styles.track}>
            {audio ? (
              <Waveform peaks={audio.peaks} fps={audio.fps} start={audioStart} length={duration} className={styles.clipWave} />
            ) : (
              <div className={styles.testBeat} />
            )}
            {beats.map((b) => (
              <span key={b} className={styles.beatMark} style={{ left: pct(b) }} />
            ))}
          </div>

          <Playhead clock={clock} duration={duration} />
        </div>
      </div>
    </section>
  );
}

/** A draggable bar on the timeline: drag the middle to move it, the ends to trim it. */
function RangeBar({
  tracksRef,
  duration,
  range,
  minLength,
  className,
  label,
  dimmed,
  onSelect,
  onChange,
}: {
  tracksRef: RefObject<HTMLDivElement | null>;
  duration: number;
  range: Range;
  minLength: number;
  className: string;
  label: string;
  dimmed?: boolean;
  onSelect?: () => void;
  onChange: (range: Range) => void;
}) {
  const drag = (mode: "start" | "end" | "move") => (event: ReactPointerEvent<HTMLElement>) => {
    event.stopPropagation();
    onSelect?.();
    const el = tracksRef.current;
    if (!el) return;
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    const origin = ratioFromEvent(event, el) * duration;
    const initial = { start: range.start, end: range.end };
    const onMove = (move: PointerEvent) => {
      const delta = ratioFromEvent(move, el) * duration - origin;
      if (mode === "start") {
        onChange({ start: Math.max(0, Math.min(initial.end - minLength, initial.start + delta)), end: initial.end });
      } else if (mode === "end") {
        onChange({ start: initial.start, end: Math.min(duration, Math.max(initial.start + minLength, initial.end + delta)) });
      } else {
        const length = initial.end - initial.start;
        const start = Math.max(0, Math.min(duration - length, initial.start + delta));
        onChange({ start, end: start + length });
      }
    };
    const onUp = () => {
      target.removeEventListener("pointermove", onMove);
      target.removeEventListener("pointerup", onUp);
    };
    target.addEventListener("pointermove", onMove);
    target.addEventListener("pointerup", onUp);
  };

  return (
    <div
      className={className}
      style={{
        left: `${(range.start / duration) * 100}%`,
        width: `${((range.end - range.start) / duration) * 100}%`,
        opacity: dimmed ? 0.4 : 1,
      }}
      onPointerDown={drag("move")}
    >
      <span className={styles.barHandle} onPointerDown={drag("start")} />
      <span className={styles.barLabel}>{label}</span>
      <span className={styles.barHandleEnd} onPointerDown={drag("end")} />
    </div>
  );
}

function Playhead({ clock, duration }: { clock: Clock; duration: number }) {
  const time = useClockTime(clock);
  return (
    <div className={styles.playhead} style={{ left: `${(time / duration) * 100}%` }}>
      <span className={styles.playheadTime}>{formatTime(time)}</span>
    </div>
  );
}

function TrackOverview({
  audio,
  start,
  duration,
  onChange,
}: {
  audio: AudioAnalysis;
  start: number;
  duration: number;
  onChange: (start: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const total = audio.duration;
  const maxStart = Math.max(0, total - duration);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    el.setPointerCapture(event.pointerId);
    const t = ratioFromEvent(event, el) * total;
    const inside = t >= start && t <= start + duration;
    const grab = inside ? t - start : duration / 2;
    const apply = (clientX: number) => {
      const at = ratioFromEvent({ clientX }, el) * total;
      onChange(Math.max(0, Math.min(maxStart, at - grab)));
    };
    apply(event.clientX);
    const onMove = (move: PointerEvent) => apply(move.clientX);
    const onUp = () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
  };

  return (
    <div className={styles.overview}>
      <span className={styles.overviewLabel}>Full track · drag the window to choose the section</span>
      <div ref={ref} className={styles.overviewTrack} onPointerDown={onPointerDown}>
        <Waveform peaks={audio.peaks} fps={audio.fps} start={0} length={total} className={styles.overviewWave} />
        <div className={styles.overviewWindow} style={{ left: `${(start / total) * 100}%`, width: `${(duration / total) * 100}%` }} />
        <span className={styles.overviewTime}>
          {formatTime(start).slice(0, 5)} – {formatTime(start + duration).slice(0, 5)}
        </span>
      </div>
    </div>
  );
}

function Waveform({
  peaks,
  fps,
  start,
  length,
  className,
}: {
  peaks: Float32Array;
  fps: number;
  start: number;
  length: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !size.width) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(size.width * dpr);
    canvas.height = Math.round(size.height * dpr);
    const g = canvas.getContext("2d")!;
    g.scale(dpr, dpr);
    g.clearRect(0, 0, size.width, size.height);
    g.fillStyle = "rgba(255, 255, 255, 0.45)";
    const barWidth = 2;
    const gap = 1;
    const bars = Math.floor(size.width / (barWidth + gap));
    const first = start * fps;
    const span = length * fps;
    const mid = size.height / 2;
    for (let i = 0; i < bars; i++) {
      const from = Math.floor(first + (i / bars) * span);
      const to = Math.max(from + 1, Math.floor(first + ((i + 1) / bars) * span));
      let peak = 0;
      for (let j = from; j < to && j < peaks.length; j++) if (peaks[j] > peak) peak = peaks[j];
      const h = Math.max(1, peak * size.height * 0.9);
      g.fillRect(i * (barWidth + gap), mid - h / 2, barWidth, h);
    }
  }, [peaks, fps, start, length, size]);

  return <canvas ref={ref} className={className} />;
}
