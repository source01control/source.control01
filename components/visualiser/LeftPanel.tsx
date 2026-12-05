"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { AudioAnalysis } from "./audio";
import { Label, Segmented, SelectField, Slider, Switch } from "./controls";
import { createLayer } from "./layers";
import { buildPresetEffects, PRESETS, type Preset } from "./presets";
import { Renderer, type Artwork, type Assets, type FontFamilies } from "./renderer";
import {
  DEFAULT_SCENE,
  SCENE_OPTIONS,
  type ImageLayer,
  type Project,
  type SceneType,
  type Selection,
  type TextAnimation,
  type TextFont,
  type TextLayer,
} from "./types";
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
  updateTextLayer: (id: string, patch: Partial<TextLayer>) => void;
  onAddTextLayer: () => void;
  onRemoveTextLayer: (id: string) => void;
};

export function LeftPanel(props: Props) {
  const [tab, setTab] = useState<Tab>("layers");
  return (
    <aside className={styles.leftPanel}>
      <div className={styles.tabs}>
        {(["layers", "presets", "text", "audio"] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            className={tab === t ? styles.tabActive : styles.tab}
            onClick={() => {
              setTab(t);
              if (t === "text") {
                const last = props.project.textLayers[props.project.textLayers.length - 1];
                if (last) props.onSelect({ kind: "text", id: last.id });
              }
            }}
          >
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
        {project.textLayers.map((text) => (
          <li
            key={text.id}
            className={selection.kind === "text" && selection.id === text.id ? styles.layerRowActive : styles.layerRow}
            onClick={() => onSelect({ kind: "text", id: text.id })}
          >
            <span className={styles.layerFrameIcon}>T</span>
            <span className={styles.layerMeta}>
              <span className={styles.layerName} style={{ opacity: text.visible ? 1 : 0.4 }}>
                {text.title || text.name}
              </span>
              <span className={styles.layerDetail}>
                {text.visible ? "Visible" : "Hidden"} · drag in preview to place
              </span>
            </span>
          </li>
        ))}
        {layer && (
          <li
            className={selection.kind === "layer" && selection.id === layer.id ? styles.layerRowActive : styles.layerRow}
            onClick={() => onSelect({ kind: "layer", id: layer.id })}
          >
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
      {project.textLayers.length === 0 && <p className={styles.hint}>Add text layers in the Text tab.</p>}

      <Label>Background</Label>
      <div className={styles.backgroundBlock}>
        <Segmented
          value={project.background}
          options={[
            { value: "black", label: "Black" },
            { value: "blur", label: "Glow" },
            { value: "field", label: "Scene" },
          ]}
          onChange={(background) => update({ background })}
        />
        {project.background === "field" ? (
          <div className={styles.sceneControls}>
            <SelectField
              label="Scene"
              value={project.scene?.type ?? DEFAULT_SCENE.type}
              options={SCENE_OPTIONS}
              onChange={(type: SceneType) => update((p) => ({ scene: { ...(p.scene ?? DEFAULT_SCENE), type } }))}
            />
            <Slider
              label="Intensity"
              value={project.scene?.intensity ?? DEFAULT_SCENE.intensity}
              min={0}
              max={100}
              onChange={(intensity) => update((p) => ({ scene: { ...(p.scene ?? DEFAULT_SCENE), intensity } }))}
            />
            <Slider
              label="Warp"
              value={project.scene?.warp ?? DEFAULT_SCENE.warp}
              min={0}
              max={100}
              onChange={(warp) => update((p) => ({ scene: { ...(p.scene ?? DEFAULT_SCENE), warp } }))}
            />
            <Slider
              label="Scale"
              value={project.scene?.scale ?? DEFAULT_SCENE.scale}
              min={25}
              max={200}
              suffix="%"
              onChange={(scale) => update((p) => ({ scene: { ...(p.scene ?? DEFAULT_SCENE), scale } }))}
            />
            <Slider
              label="Blend"
              value={project.scene?.blend ?? DEFAULT_SCENE.blend}
              min={0}
              max={100}
              onChange={(blend) => update((p) => ({ scene: { ...(p.scene ?? DEFAULT_SCENE), blend } }))}
            />
            <p className={styles.hint}>
              Patterns sit behind your artwork and blend into it. Blend controls how hard the scene mixes through.
            </p>
          </div>
        ) : (
          <p className={styles.hint}>
            {project.background === "blur"
              ? "Glow uses a soft, blurred version of the bottom layer."
              : "Solid black behind artwork and text."}
          </p>
        )}
      </div>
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
            Applies to <strong className={styles.hintStrong}>{layer.name}</strong>. Grain, vignette and similar go on the
            whole frame.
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
        scene: { ...DEFAULT_SCENE },
        layers: [createLayer("thumb", "", 15, { fit: "cover", effects: effects.layer })],
        textLayers: [],
        frameEffects: effects.frame,
        presetId: preset.id,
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

const ANIMATION_OPTIONS: { value: TextAnimation; label: string }[] = [
  { value: "fade", label: "Fade in and out" },
  { value: "typewriter", label: "Typewriter" },
  { value: "pulse", label: "Pulse to beat" },
  { value: "none", label: "None" },
];

function TextTab({ project, selection, onSelect, updateTextLayer, onAddTextLayer, onRemoveTextLayer }: Props) {
  const selected =
    selection.kind === "text" ? project.textLayers.find((layer) => layer.id === selection.id) : undefined;
  const text = selected ?? project.textLayers[project.textLayers.length - 1] ?? null;

  const setText = (patch: Partial<TextLayer>) => {
    if (!text) return;
    onSelect({ kind: "text", id: text.id });
    updateTextLayer(text.id, patch);
  };

  return (
    <div className={styles.stack}>
      <div className={styles.fieldRow}>
        <Label>Text layers</Label>
        <button type="button" className={styles.textButton} onClick={onAddTextLayer}>
          + Add text
        </button>
      </div>

      {project.textLayers.length === 0 && (
        <p className={styles.hint}>Add a text layer for titles, artists, dates — as many as you need.</p>
      )}

      {project.textLayers.length > 0 && (
        <ul className={styles.layerList}>
          {project.textLayers.map((layer) => (
            <li
              key={layer.id}
              className={selection.kind === "text" && selection.id === layer.id ? styles.layerRowActive : styles.layerRow}
              onClick={() => onSelect({ kind: "text", id: layer.id })}
            >
              <span className={styles.layerFrameIcon}>T</span>
              <span className={styles.layerMeta}>
                <span className={styles.layerName} style={{ opacity: layer.visible ? 1 : 0.4 }}>
                  {layer.title || layer.name}
                </span>
                <span className={styles.layerDetail}>
                  {layer.start.toFixed(1)}–{layer.end.toFixed(1)}s
                </span>
              </span>
              <span className={styles.layerActions} onClick={(event) => event.stopPropagation()}>
                <Switch
                  checked={layer.visible}
                  onChange={(visible) => updateTextLayer(layer.id, { visible })}
                  title={layer.visible ? "Hide text" : "Show text"}
                />
                <button
                  type="button"
                  className={styles.iconButtonDanger}
                  title="Delete text layer"
                  onClick={() => onRemoveTextLayer(layer.id)}
                >
                  ✕
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {text && (
        <>
          <div className={styles.fieldRow}>
            <span className={styles.fieldLabel}>Show on preview</span>
            <Switch checked={text.visible} onChange={(visible) => setText({ visible })} title="Show text" />
          </div>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Layer name</span>
            <input className={styles.input} value={text.name} onChange={(e) => setText({ name: e.target.value })} />
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Title</span>
            <input className={styles.input} value={text.title} onChange={(e) => setText({ title: e.target.value })} />
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Subtitle</span>
            <input
              className={styles.input}
              value={text.subtitle}
              onChange={(e) => setText({ subtitle: e.target.value })}
            />
          </label>
          <SelectField label="Font" value={text.font} options={FONT_OPTIONS} onChange={(font) => setText({ font })} />
          <Slider label="Size" value={text.size} min={4} max={40} step={0.5} onChange={(size) => setText({ size })} />
          <Slider label="Position X" value={text.x} min={0} max={100} step={0.5} suffix="%" onChange={(x) => setText({ x })} />
          <Slider label="Position Y" value={text.y} min={0} max={100} step={0.5} suffix="%" onChange={(y) => setText({ y })} />
          <SelectField
            label="Animation"
            value={text.animation}
            options={ANIMATION_OPTIONS}
            onChange={(animation) => setText({ animation })}
          />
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
          <p className={styles.hint}>Drag the selected text in the preview to place it anywhere.</p>
        </>
      )}
    </div>
  );
}
