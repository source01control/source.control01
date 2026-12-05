"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { AudioAnalysis } from "./audio";
import { Label, Segmented, SelectField, Slider, Switch } from "./controls";
import { createLayer } from "./layers";
import { buildPresetEffects, PRESETS, type Preset } from "./presets";
import { Renderer, type Artwork, type Assets, type FontFamilies } from "./renderer";
import type { ImageLayer, Project, Selection, TextAnimation, TextFont, TextPosition } from "./types";
import styles from "./visualiser.module.css";

type Tab = "layers" | "presets" | "text" | "audio";

type Props = {
  project: Project;
  update: (patch: Partial<Project> | ((project: Project) => Partial<Project>)) => void;
  assets: Assets;
  fonts: FontFamilies | null;
  audio: AudioAnalysis | null;
  audioStatus: string | null;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  onAddImages: (files: File[]) => void;
  onAudioFile: (file: File) => void;
  onApplyPreset: (preset: Preset) => void;
  updateLayer: (id: string, patch: Partial<ImageLayer>) => void;
};

export function LeftPanel(props: Props) {
  const [tab, setTab] = useState<Tab>("layers");
  return (
    <aside className={styles.leftPanel}>
      <div className={styles.tabs}>
        {(["layers", "presets", "text", "audio"] as Tab[]).map((t) => (
          <button key={t} type="button" className={tab === t ? styles.tabActive : styles.tab} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className={styles.panelScroll} data-lenis-prevent>
        {tab === "layers" && <LayersTab {...props} />}
        {tab === "presets" && <PresetsTab {...props} />}
        {tab === "text" && <TextTab {...props} />}
        {tab === "audio" && <AudioTab {...props} />}
      </div>
    </aside>
  );
}

function FileDrop({
  accept,
  label,
  detail,
  multiple,
  onFiles,
}: {
  accept: string;
  label: string;
  detail: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <button type="button" className={styles.fileDrop} onClick={() => input.current?.click()}>
      <span>{label}</span>
      <span className={styles.fileDropDetail}>{detail}</span>
      <input
        ref={input}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          if (files.length) onFiles(files);
          event.target.value = "";
        }}
      />
    </button>
  );
}

function LayersTab({
  project,
  update,
  assets,
  selection,
  onSelect,
  onAddImages,
  updateLayer,
}: Props) {
  const layer = project.layers[project.layers.length - 1] ?? null;
  const artwork = layer ? assets[layer.assetId] : null;
  return (
    <div className={styles.stack}>
      <FileDrop
        accept="image/*"
        label={layer ? "Replace image" : "Upload image"}
        detail="PNG with transparency works great for cut-outs and logos"
        onFiles={onAddImages}
      />

      <Label>Layers</Label>
      <ul className={styles.layerList}>
        <li
          className={selection.kind === "frame" ? styles.layerRowActive : styles.layerRow}
          onClick={() => onSelect({ kind: "frame" })}
        >
          <span className={styles.layerFrameIcon}>FX</span>
          <span className={styles.layerMeta}>
            <span className={styles.layerName}>Whole frame</span>
            <span className={styles.layerDetail}>
              {project.frameEffects.filter((e) => e.enabled).length} effects over everything
            </span>
          </span>
        </li>
        <li className={styles.layerRowStatic}>
          <span className={styles.layerFrameIcon}>T</span>
          <span className={styles.layerMeta}>
            <span className={styles.layerName}>{project.text.enabled ? project.text.title || "Title" : "Text (off)"}</span>
            <span className={styles.layerDetail}>Edit in the Text tab</span>
          </span>
        </li>
        {layer && (
          <li className={selection.kind === "layer" && selection.id === layer.id ? styles.layerRowActive : styles.layerRow} onClick={() => onSelect({ kind: "layer", id: layer.id })}>
            {artwork ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={artwork.source.src} alt="" className={styles.layerThumb} style={{ opacity: layer.visible ? 1 : 0.3 }} />
            ) : (
              <span className={styles.layerThumb} />
            )}
            <span className={styles.layerMeta}>
              <span className={styles.layerName} style={{ opacity: layer.visible ? 1 : 0.4 }}>
                {layer.name}
              </span>
              <span className={styles.layerDetail}>
                {layer.effects.filter((e) => e.enabled).length} effects · {layer.start.toFixed(1)}–{layer.end.toFixed(1)}s
              </span>
            </span>
            <span className={styles.layerActions} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className={styles.iconButton}
                title={layer.visible ? "Hide layer" : "Show layer"}
                onClick={() => updateLayer(layer.id, { visible: !layer.visible })}
              >
                {layer.visible ? "●" : "○"}
              </button>
            </span>
          </li>
        )}
      </ul>
      {!layer && <p className={styles.hint}>No image yet. Add artwork, photos, cut-outs or logos.</p>}

      <Label>Background</Label>
      <div className={styles.fieldRow}>
        <span className={styles.fieldLabel}>Behind all layers</span>
        <Segmented
          value={project.background}
          options={[
            { value: "black", label: "Black" },
            { value: "blur", label: "Glow" },
          ]}
          onChange={(background) => update({ background })}
        />
      </div>
      <p className={styles.hint}>Glow uses a soft, blurred version of the bottom layer.</p>
    </div>
  );
}

function PresetsTab({ project, assets, fonts, selection, onApplyPreset }: Props) {
  const layer =
    selection.kind === "layer"
      ? project.layers.find((l) => l.id === selection.id)
      : project.layers[project.layers.length - 1];
  const artwork = layer ? assets[layer.assetId] ?? null : null;

  return (
    <div className={styles.stack}>
      <Label>One-click styles</Label>
      <p className={styles.hint}>
        {layer ? (
          <>
            Applies to <strong className={styles.hintStrong}>{layer.name}</strong>. Grain, vignette and similar go on the whole frame.
          </>
        ) : (
          "Add an image layer first."
        )}
      </p>
      <div className={styles.presetGrid}>
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={project.presetId === preset.id ? styles.presetActive : styles.preset}
            onClick={() => onApplyPreset(preset)}
            title={preset.description}
            disabled={!layer}
          >
            <PresetThumb preset={preset} artwork={artwork} fonts={fonts} />
            <span className={styles.presetName}>{preset.name}</span>
          </button>
        ))}
      </div>
      <p className={styles.hint}>Everything a preset adds can be tweaked, reordered or removed on the right.</p>
    </div>
  );
}

function PresetThumb({ preset, artwork, fonts }: { preset: Preset; artwork: Artwork | null; fonts: FontFamilies | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const effects = useMemo(() => buildPresetEffects(preset), [preset]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !fonts) return;
    const assets: Assets = artwork ? { thumb: artwork } : {};
    // Mild drive so beat-triggered strobes/inverts don't wash the thumb out.
    new Renderer(canvas).render(
      {
        name: "",
        aspect: "1:1",
        duration: 15,
        audioStart: 0,
        background: "black",
        layers: [createLayer("thumb", "", 15, { fit: "cover", effects: effects.layer })],
        frameEffects: effects.frame,
        presetId: preset.id,
        text: { enabled: false, title: "", subtitle: "", font: "display", position: "center", size: 10, animation: "none", start: 0, end: 0 },
      },
      assets,
      fonts,
      4.2,
      { beat: 0.48, bass: 0.55, volume: 0.7 },
    );
  }, [artwork, fonts, effects, preset.id]);

  return <canvas ref={ref} width={160} height={160} className={styles.presetThumb} />;
}

function AudioTab({ audio, audioStatus, onAudioFile }: Props) {
  return (
    <div className={styles.stack}>
      <Label>Track</Label>
      {audio && (
        <div className={styles.mediaItem}>
          <div className={styles.mediaThumbAudio}>♪</div>
          <div className={styles.mediaMeta}>
            <span className={styles.mediaName}>{audio.fileName}</span>
            <span className={styles.mediaDetail}>
              {Math.floor(audio.duration / 60)}:{String(Math.floor(audio.duration % 60)).padStart(2, "0")}
              {audio.bpm ? ` · ~${audio.bpm} BPM` : ""} · {audio.onsets.length} hits
            </span>
          </div>
        </div>
      )}
      {audioStatus && <p className={styles.hint}>{audioStatus}</p>}
      <FileDrop
        accept="audio/*"
        label={audio ? "Replace track" : "Upload track"}
        detail="MP3, WAV, AIFF or M4A"
        onFiles={([file]) => onAudioFile(file)}
      />
      {!audio && <p className={styles.hint}>Without a track, effects follow a steady 120 BPM test beat.</p>}
      {audio && <p className={styles.hint}>Choose which part of the track to use on the timeline below.</p>}
    </div>
  );
}

const FONT_OPTIONS: { value: TextFont; label: string }[] = [
  { value: "display", label: "Bebas Neue (headline)" },
  { value: "mono", label: "IBM Plex Mono" },
  { value: "rabbit", label: "White Rabbit (terminal)" },
  { value: "serif", label: "Serif" },
];

const POSITION_OPTIONS: { value: TextPosition; label: string }[] = [
  { value: "top", label: "Top" },
  { value: "center", label: "Middle" },
  { value: "bottom", label: "Bottom" },
];

const ANIMATION_OPTIONS: { value: TextAnimation; label: string }[] = [
  { value: "fade", label: "Fade in and out" },
  { value: "typewriter", label: "Typewriter" },
  { value: "pulse", label: "Pulse to beat" },
  { value: "none", label: "None" },
];

function TextTab({ project, update }: Props) {
  const text = project.text;
  const setText = (patch: Partial<Project["text"]>) => update((p) => ({ text: { ...p.text, ...patch } }));
  return (
    <div className={styles.stack}>
      <div className={styles.fieldRow}>
        <Label>Title text</Label>
        <Switch checked={text.enabled} onChange={(enabled) => setText({ enabled })} title="Show text" />
      </div>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>Title</span>
        <input className={styles.input} value={text.title} onChange={(e) => setText({ title: e.target.value })} />
      </label>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>Subtitle</span>
        <input className={styles.input} value={text.subtitle} onChange={(e) => setText({ subtitle: e.target.value })} />
      </label>
      <SelectField label="Font" value={text.font} options={FONT_OPTIONS} onChange={(font) => setText({ font })} />
      <div className={styles.fieldRow}>
        <span className={styles.fieldLabel}>Position</span>
        <Segmented value={text.position} options={POSITION_OPTIONS} onChange={(position) => setText({ position })} />
      </div>
      <Slider label="Size" value={text.size} min={4} max={30} step={0.5} onChange={(size) => setText({ size })} />
      <SelectField label="Animation" value={text.animation} options={ANIMATION_OPTIONS} onChange={(animation) => setText({ animation })} />
      <Slider
        label="Appears at"
        value={text.start}
        min={0}
        max={project.duration}
        step={0.1}
        suffix="s"
        onChange={(start) => setText({ start: Math.min(start, text.end - 0.5) })}
      />
      <Slider
        label="Disappears at"
        value={text.end}
        min={0}
        max={project.duration}
        step={0.1}
        suffix="s"
        onChange={(end) => setText({ end: Math.max(end, text.start + 0.5) })}
      />
      <p className={styles.hint}>Text sits above the image layers and under the whole-frame effects.</p>
    </div>
  );
}
