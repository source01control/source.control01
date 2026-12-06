"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { beatsInRange, type AudioAnalysis } from "./audio";
import { formatTime, useClockTime, type Clock } from "./clock";
import { Label } from "./controls";
import { EFFECTS_BY_ID } from "./effects";
import type { EffectInstance, ImageLayer, Project, Selection, TextLayer } from "./types";
import styles from "./visualiser.module.css";

type Props = {
  project: Project;
  update: (patch: Partial<Project> | ((project: Project) => Partial<Project>)) => void;
  updateLayer: (id: string, patch: Partial<ImageLayer>) => void;
  updateTextLayer: (id: string, patch: Partial<TextLayer>) => void;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  audio: AudioAnalysis | null;
  clock: Clock;
  onSeek: (time: number) => void;
};

type Range = { start: number; end: number };
type TrackId = "frame" | "audio" | `layer:${string}` | `text:${string}`;

const MIN_LENGTH = 0.2;
const MIN_DURATION = 1;
const MAX_DURATION = 180;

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

function layerTrackId(id: string): TrackId {
  return `layer:${id}`;
}

function textTrackId(id: string): TrackId {
  return `text:${id}`;
}

function defaultTrackOrder(layers: ImageLayer[], textLayers: TextLayer[]): TrackId[] {
  return [
    ...textLayers.slice().reverse().map((layer) => textTrackId(layer.id)),
    ...layers.slice().reverse().map((layer) => layerTrackId(layer.id)),
    "frame",
    "audio",
  ];
}

function syncTrackOrder(order: TrackId[], layers: ImageLayer[], textLayers: TextLayer[]): TrackId[] {
  const defaults = defaultTrackOrder(layers, textLayers);
  const wanted = new Set(defaults);
  const next = order.filter((id) => wanted.has(id));
  for (const id of defaults) {
    if (next.includes(id)) continue;
    if (id.startsWith("layer:") || id.startsWith("text:")) {
      const frameIndex = next.indexOf("frame");
      next.splice(frameIndex >= 0 ? frameIndex : next.length, 0, id);
    } else {
      next.push(id);
    }
  }
  return next;
}

export function Timeline({
  project,
  update,
  updateLayer,
  updateTextLayer,
  selection,
  onSelect,
  audio,
  clock,
  onSeek,
}: Props) {
  const { duration, audioStart } = project;
  const tracksRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const pct = (t: number) => `${(t / duration) * 100}%`;
  const beats = useMemo(() => beatsInRange(audio, audioStart, duration), [audio, audioStart, duration]);
  const layersById = useMemo(() => Object.fromEntries(project.layers.map((layer) => [layer.id, layer])), [project.layers]);
  const textById = useMemo(
    () => Object.fromEntries(project.textLayers.map((layer) => [layer.id, layer])),
    [project.textLayers],
  );

  const [trackOrder, setTrackOrder] = useState<TrackId[]>(() => defaultTrackOrder(project.layers, project.textLayers));
  const [draggingTrack, setDraggingTrack] = useState<TrackId | null>(null);
  const [durationDraft, setDurationDraft] = useState(String(duration));

  useEffect(() => {
    setTrackOrder((current) => syncTrackOrder(current, project.layers, project.textLayers));
  }, [project.layers, project.textLayers]);

  useEffect(() => {
    setDurationDraft(String(duration));
  }, [duration]);

  const applyDuration = (raw: string) => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      setDurationDraft(String(duration));
      return;
    }
    const max = audio ? Math.max(MIN_DURATION, Math.floor(audio.duration * 10) / 10) : MAX_DURATION;
    const next = Math.min(max, Math.max(MIN_DURATION, Math.round(parsed * 10) / 10));
    setDurationDraft(String(next));
    if (next === duration) return;
    update((p) => ({
      duration: next,
      audioStart: audio ? Math.min(p.audioStart, Math.max(0, audio.duration - next)) : 0,
      textLayers: p.textLayers.map((layer) => ({
        ...layer,
        start: Math.min(layer.start, Math.max(0, next - 1)),
        end: layer.end >= p.duration - 0.6 ? Math.max(0.5, next - 0.5) : Math.min(layer.end, next),
      })),
      layers: p.layers.map((layer) => ({
        ...layer,
        start: Math.min(layer.start, Math.max(0, next - MIN_LENGTH)),
        end: layer.end >= p.duration - 0.01 ? next : Math.min(Math.max(layer.end, layer.start + MIN_LENGTH), next),
      })),
    }));
  };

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

  const reorderTrack = (fromId: TrackId, clientY: number) => {
    const root = labelsRef.current;
    if (!root) return;
    const labels = [...root.querySelectorAll<HTMLElement>("[data-track-id]")];
    if (!labels.length) return;
    let targetIndex = trackOrder.length - 1;
    for (let i = 0; i < labels.length; i++) {
      const rect = labels[i].getBoundingClientRect();
      if (clientY < rect.top + rect.height / 2) {
        targetIndex = i;
        break;
      }
    }
    setTrackOrder((current) => {
      const from = current.indexOf(fromId);
      if (from < 0 || from === targetIndex) return current;
      const next = current.slice();
      next.splice(from, 1);
      next.splice(targetIndex, 0, fromId);
      return next;
    });
  };

  const onTrackLabelPointerDown = (trackId: TrackId) => (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    const startY = event.clientY;
    let dragging = false;

    const onMove = (move: PointerEvent) => {
      if (!dragging && Math.abs(move.clientY - startY) < 4) return;
      dragging = true;
      setDraggingTrack(trackId);
      reorderTrack(trackId, move.clientY);
    };
    const onUp = () => {
      target.removeEventListener("pointermove", onMove);
      target.removeEventListener("pointerup", onUp);
      setDraggingTrack(null);
      if (!dragging) {
        if (trackId === "frame") onSelect({ kind: "frame" });
        else if (trackId.startsWith("layer:")) onSelect({ kind: "layer", id: trackId.slice(6) });
      }
    };
    target.addEventListener("pointermove", onMove);
    target.addEventListener("pointerup", onUp);
  };

  return (
    <section className={styles.timeline}>
      <div className={styles.timelineHeader}>
        <Label>Timeline</Label>
        <div className={styles.timelineControls}>
          <label className={styles.durationField}>
            <span className={styles.fieldLabel}>Clip length</span>
            <input
              className={styles.durationInput}
              type="number"
              inputMode="decimal"
              min={MIN_DURATION}
              max={audio ? Math.max(MIN_DURATION, Math.floor(audio.duration * 10) / 10) : MAX_DURATION}
              step={0.1}
              value={durationDraft}
              aria-label="Clip length in seconds"
              onChange={(event) => setDurationDraft(event.target.value)}
              onBlur={() => applyDuration(durationDraft)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.currentTarget.blur();
                }
              }}
            />
            <span className={styles.fieldLabel}>s</span>
          </label>
        </div>
      </div>

      {audio && <TrackOverview audio={audio} start={audioStart} duration={duration} onChange={(s) => update({ audioStart: s })} />}

      <div className={styles.timelineBody} data-lenis-prevent>
        <div className={styles.trackLabels} ref={labelsRef}>
          <div className={styles.rulerSpacer} />
          {trackOrder.map((trackId) => {
            if (trackId.startsWith("text:")) {
              const textId = trackId.slice(5);
              const text = textById[textId];
              if (!text) return null;
              const selected = selection.kind === "text" && selection.id === text.id;
              return (
                <div
                  key={trackId}
                  data-track-id={trackId}
                  role="button"
                  tabIndex={0}
                  className={
                    draggingTrack === trackId
                      ? styles.trackLabelDragging
                      : selected
                        ? styles.trackLabelActive
                        : styles.trackLabelButton
                  }
                  onPointerDown={onTrackLabelPointerDown(trackId)}
                  onClick={() => onSelect({ kind: "text", id: text.id })}
                >
                  <span className={styles.trackHandle} aria-hidden>
                    ⋮⋮
                  </span>
                  <span className={styles.trackDot} data-kind="text" />
                  <span className={styles.trackLabelText}>{text.title || text.name}</span>
                </div>
              );
            }
            if (trackId === "frame") {
              return (
                <div
                  key={trackId}
                  data-track-id={trackId}
                  role="button"
                  tabIndex={0}
                  className={
                    draggingTrack === trackId
                      ? styles.trackLabelDragging
                      : selection.kind === "frame"
                        ? styles.trackLabelActive
                        : styles.trackLabelButton
                  }
                  onPointerDown={onTrackLabelPointerDown(trackId)}
                >
                  <span className={styles.trackHandle} aria-hidden>
                    ⋮⋮
                  </span>
                  <span className={styles.trackDot} data-kind="frame" />
                  <span className={styles.trackLabelText}>Whole frame</span>
                </div>
              );
            }
            if (trackId === "audio") {
              return (
                <div
                  key={trackId}
                  data-track-id={trackId}
                  className={draggingTrack === trackId ? styles.trackLabelDragging : styles.trackLabel}
                  onPointerDown={onTrackLabelPointerDown(trackId)}
                >
                  <span className={styles.trackHandle} aria-hidden>
                    ⋮⋮
                  </span>
                  <span className={styles.trackDot} data-kind="audio" />
                  <span className={styles.trackLabelText}>{audio ? "Audio" : "Test beat · 120 BPM"}</span>
                </div>
              );
            }
            const layer = layersById[trackId.slice(6)];
            if (!layer) return null;
            const selected = selection.kind === "layer" && selection.id === layer.id;
            return (
              <div
                key={trackId}
                data-track-id={trackId}
                role="button"
                tabIndex={0}
                className={
                  draggingTrack === trackId ? styles.trackLabelDragging : selected ? styles.trackLabelActive : styles.trackLabelButton
                }
                style={{ opacity: layer.visible ? 1 : 0.4 }}
                onPointerDown={onTrackLabelPointerDown(trackId)}
              >
                <span className={styles.trackHandle} aria-hidden>
                  ⋮⋮
                </span>
                <span className={styles.trackDot} data-kind="art" />
                <span className={styles.trackLabelText}>{layer.name}</span>
              </div>
            );
          })}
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
            {Array.from({ length: Math.floor(duration) + 1 }).map((_, s) => (
              <span key={s} className={s % 5 === 0 ? styles.tickMajor : styles.tick} style={{ left: pct(s) }}>
                {s % 5 === 0 && <span className={styles.tickLabel}>{s}s</span>}
              </span>
            ))}
          </div>

          {trackOrder.map((trackId) => {
            if (trackId.startsWith("text:")) {
              const textId = trackId.slice(5);
              const text = textById[textId];
              if (!text) return null;
              const selected = selection.kind === "text" && selection.id === text.id;
              return (
                <div key={trackId} className={styles.track} style={{ opacity: draggingTrack === trackId ? 0.45 : 1 }}>
                  {text.visible && (
                    <RangeBar
                      tracksRef={tracksRef}
                      duration={duration}
                      range={text}
                      minLength={0.5}
                      className={selected ? styles.textBarActive : styles.textBar}
                      label={text.title || text.name}
                      onSelect={() => onSelect({ kind: "text", id: text.id })}
                      onChange={(range) => updateTextLayer(text.id, range)}
                    />
                  )}
                </div>
              );
            }
            if (trackId === "frame") {
              return (
                <div key={trackId} className={styles.track} style={{ opacity: draggingTrack === trackId ? 0.45 : 1 }}>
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
              );
            }
            if (trackId === "audio") {
              return (
                <div key={trackId} className={styles.track} style={{ opacity: draggingTrack === trackId ? 0.45 : 1 }}>
                  {audio ? (
                    <Waveform peaks={audio.peaks} fps={audio.fps} start={audioStart} length={duration} className={styles.clipWave} />
                  ) : (
                    <div className={styles.testBeat} />
                  )}
                  {beats.map((b) => (
                    <span key={b} className={styles.beatMark} style={{ left: pct(b) }} />
                  ))}
                </div>
              );
            }
            const layer = layersById[trackId.slice(6)];
            if (!layer) return null;
            const selected = selection.kind === "layer" && selection.id === layer.id;
            const effects = effectNames(layer.effects);
            return (
              <div key={trackId} className={styles.track} style={{ opacity: draggingTrack === trackId ? 0.45 : 1 }}>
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
  const [locked, setLocked] = useState(false);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || locked) return;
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
      <div className={styles.overviewLead}>
        <span className={styles.overviewLabel}>
          {locked ? "Section locked" : "Full track · drag the window to choose the section"}
        </span>
        <button
          type="button"
          className={locked ? styles.lockButtonOn : styles.lockButton}
          aria-pressed={locked}
          title={locked ? "Unlock the waveform selection" : "Lock the waveform selection so it can't be moved"}
          onClick={() => setLocked((value) => !value)}
        >
          {locked ? "Locked" : "Lock"}
        </button>
      </div>
      <div
        ref={ref}
        className={locked ? styles.overviewTrackLocked : styles.overviewTrack}
        onPointerDown={onPointerDown}
      >
        <Waveform peaks={audio.peaks} fps={audio.fps} start={0} length={total} className={styles.overviewWave} />
        <div
          className={locked ? styles.overviewWindowLocked : styles.overviewWindow}
          style={{ left: `${(start / total) * 100}%`, width: `${(duration / total) * 100}%` }}
        />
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
