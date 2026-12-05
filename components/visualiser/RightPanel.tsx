"use client";

import { useEffect, useState } from "react";
import { Label, SelectField, Segmented, Slider } from "./controls";
import { EffectsStack } from "./EffectsPanel";
import { BLEND_MODES, type BlendMode, type ImageLayer, type Project, type Selection } from "./types";
import styles from "./visualiser.module.css";

type Props = {
  project: Project;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  updateLayer: (id: string, patch: Partial<ImageLayer>) => void;
  onFrameEffectsChange: (effects: Project["frameEffects"]) => void;
};

type RightTab = "layer" | "effects" | "frame";

const BLEND_OPTIONS = (Object.keys(BLEND_MODES) as BlendMode[]).map((value) => ({ value, label: BLEND_MODES[value].label }));

export function RightPanel({ project, selection, onSelect, updateLayer, onFrameEffectsChange }: Props) {
  const layer = selection.kind === "layer" ? project.layers.find((l) => l.id === selection.id) : undefined;
  const fallbackLayer = layer ?? project.layers[project.layers.length - 1];
  const [tab, setTab] = useState<RightTab>(selection.kind === "frame" ? "frame" : "layer");

  useEffect(() => {
    if (selection.kind === "frame") {
      setTab("frame");
      return;
    }
    setTab((current) => (current === "frame" ? "layer" : current));
  }, [selection]);

  const openLayerTab = () => {
    if (!fallbackLayer) return;
    setTab("layer");
    onSelect({ kind: "layer", id: fallbackLayer.id });
  };

  const openEffectsTab = () => {
    if (!fallbackLayer) return;
    setTab("effects");
    onSelect({ kind: "layer", id: fallbackLayer.id });
  };

  const openFrameTab = () => {
    setTab("frame");
    onSelect({ kind: "frame" });
  };

  const activeLayer = tab === "effects" || tab === "layer" ? fallbackLayer : layer;

  return (
    <aside className={styles.rightPanel}>
      <div className={styles.tabs}>
        <button type="button" className={tab === "layer" ? styles.tabActive : styles.tab} onClick={openLayerTab} disabled={!fallbackLayer}>
          Layer
        </button>
        <button type="button" className={tab === "effects" ? styles.tabActive : styles.tab} onClick={openEffectsTab} disabled={!fallbackLayer}>
          Effects
        </button>
        <button type="button" className={tab === "frame" ? styles.tabActive : styles.tab} onClick={openFrameTab}>
          Whole frame
        </button>
      </div>

      <div className={styles.panelScroll} data-lenis-prevent>
        {tab === "frame" && (
          <EffectsStack
            title="Whole-frame effects"
            emptyHint="These run on the finished frame, over every layer and the text. Good for grain, vignette, VHS and strobes."
            effects={project.frameEffects}
            onChange={onFrameEffectsChange}
          />
        )}

        {tab === "layer" && !activeLayer && <p className={styles.hint}>Add an image in the Layers tab to get started.</p>}

        {tab === "layer" && activeLayer && (
          <LayerSettings layer={activeLayer} duration={project.duration} update={(patch) => updateLayer(activeLayer.id, patch)} />
        )}

        {tab === "effects" && !activeLayer && <p className={styles.hint}>Add an image first, then you can stack effects on it.</p>}

        {tab === "effects" && activeLayer && (
          <EffectsStack
            key={activeLayer.id}
            title={`Effects · ${activeLayer.name}`}
            emptyHint="No effects on this layer. Pick a preset, or add effects one by one."
            effects={activeLayer.effects}
            onChange={(effects) => updateLayer(activeLayer.id, { effects })}
          />
        )}
      </div>
    </aside>
  );
}

function LayerSettings({
  layer,
  duration,
  update,
}: {
  layer: ImageLayer;
  duration: number;
  update: (patch: Partial<ImageLayer>) => void;
}) {
  return (
    <section className={styles.stack}>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>Layer name</span>
        <input className={styles.input} value={layer.name} onChange={(e) => update({ name: e.target.value })} />
      </label>

      <div className={styles.fieldRow}>
        <Label>Transform</Label>
        <button
          type="button"
          className={styles.textButton}
          onClick={() => update({ x: 50, y: 50, scale: 100, rotation: 0 })}
          title="Centre the layer and reset its size and rotation"
        >
          Reset
        </button>
      </div>
      <div className={styles.fieldRow}>
        <span className={styles.fieldLabel}>Base size</span>
        <Segmented
          value={layer.fit}
          options={[
            { value: "contain", label: "Fit" },
            { value: "cover", label: "Fill" },
          ]}
          onChange={(fit) => update({ fit })}
        />
      </div>
      <Slider label="Scale" value={layer.scale} min={5} max={300} suffix="%" onChange={(scale) => update({ scale })} />
      <Slider label="Position X" value={layer.x} min={-50} max={150} suffix="%" onChange={(x) => update({ x })} />
      <Slider label="Position Y" value={layer.y} min={-50} max={150} suffix="%" onChange={(y) => update({ y })} />
      <Slider label="Rotation" value={layer.rotation} min={-180} max={180} suffix="°" onChange={(rotation) => update({ rotation })} />
      <Slider label="Opacity" value={layer.opacity} min={0} max={100} suffix="%" onChange={(opacity) => update({ opacity })} />
      <SelectField label="Blend mode" value={layer.blend} options={BLEND_OPTIONS} onChange={(blend) => update({ blend })} />
      <p className={styles.hint}>Tip: drag the layer in the preview to move it.</p>

      <Label>Timing</Label>
      <Slider
        label="Appears at"
        value={layer.start}
        min={0}
        max={duration}
        step={0.1}
        suffix="s"
        onChange={(start) => update({ start: Math.min(start, layer.end - 0.2) })}
      />
      <Slider
        label="Disappears at"
        value={layer.end}
        min={0}
        max={duration}
        step={0.1}
        suffix="s"
        onChange={(end) => update({ end: Math.max(end, layer.start + 0.2) })}
      />
    </section>
  );
}
