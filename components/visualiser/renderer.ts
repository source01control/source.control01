import { EFFECTS_BY_ID } from "./effects";
import { resetContext } from "./effects/helpers";
import { MatrixVideoScene } from "./scenes/matrix-video";
import { FIELD_SCENE_VERSION, ReactiveFieldScene } from "./scenes/reactive-field";
import {
  BLEND_MODES,
  DEFAULT_SCENE,
  type AudioFrame,
  type EffectContext,
  type EffectDef,
  type EffectInstance,
  type ImageLayer,
  type MotionState,
  type Project,
  type TextFont,
  type TextLayer,
} from "./types";

export type Artwork = {
  source: HTMLImageElement;
  width: number;
  height: number;
  name: string;
};

export type Assets = Record<string, Artwork>;

export type FontFamilies = Record<TextFont, string>;

/** Where a layer ended up on this frame, in canvas pixels. */
export type LayerBounds = {
  cx: number;
  cy: number;
  width: number;
  height: number;
  rotation: number;
};

type ActiveEffect = { def: EffectDef; ctx: EffectContext };

export function resolveFontFamilies(): FontFamilies {
  const root = getComputedStyle(document.documentElement);
  const display = root.getPropertyValue("--font-display").trim();
  const mono = root.getPropertyValue("--font-mono").trim();
  return {
    display: display ? `${display}, Impact, sans-serif` : '"Bebas Neue", Impact, sans-serif',
    mono: mono ? `${mono}, ui-monospace, monospace` : '"IBM Plex Mono", ui-monospace, monospace',
    rabbit: '"White Rabbit Visualiser", ui-monospace, monospace',
    serif: '"Times New Roman", Times, serif',
  };
}

/** True when the layer is showing at this point in the clip. */
export function isLayerActive(layer: ImageLayer, time: number) {
  return layer.visible && time >= layer.start && time <= layer.end;
}

export class Renderer {
  private scratch: HTMLCanvasElement[] = [];
  private layerCanvas: HTMLCanvasElement | null = null;
  private maskCanvas: HTMLCanvasElement | null = null;
  private frameCopy: HTMLCanvasElement | null = null;
  /** Offscreen stack for scene+image composite (kept separate from layerCanvas post FX). */
  private sceneLayerCanvas: HTMLCanvasElement | null = null;
  private blurCache: { key: string; canvas: HTMLCanvasElement } | null = null;
  private fieldScene: ReactiveFieldScene | null = null;
  private matrixScene: MatrixVideoScene | null = null;

  constructor(readonly canvas: HTMLCanvasElement) {}

  private sized(canvas: HTMLCanvasElement | null) {
    const c = canvas ?? document.createElement("canvas");
    if (c.width !== this.canvas.width || c.height !== this.canvas.height) {
      c.width = this.canvas.width;
      c.height = this.canvas.height;
    }
    return c;
  }

  private getScratch = (index: number) => {
    this.scratch[index] = this.sized(this.scratch[index] ?? null);
    return this.scratch[index];
  };

  private activeEffects(effects: EffectInstance[], time: number, duration: number, audio: AudioFrame): ActiveEffect[] {
    const width = this.canvas.width;
    const height = this.canvas.height;
    const active: ActiveEffect[] = [];
    for (const instance of effects) {
      const def = EFFECTS_BY_ID[instance.effectId];
      if (!def || !instance.enabled) continue;
      active.push({
        def,
        ctx: {
          time,
          duration,
          width,
          height,
          unit: Math.min(width, height),
          audio,
          drive: instance.link === "none" ? 1 : audio[instance.link],
          params: instance.params,
          scratch: this.getScratch,
        },
      });
    }
    return active;
  }

  private runPost(g: CanvasRenderingContext2D, effects: ActiveEffect[], onLayer: boolean) {
    for (const { def, ctx } of effects) {
      if (!def.post) continue;
      if (onLayer && def.keepsAlpha) {
        this.maskCanvas = this.sized(this.maskCanvas);
        const m = this.maskCanvas.getContext("2d")!;
        resetContext(m);
        m.clearRect(0, 0, m.canvas.width, m.canvas.height);
        m.drawImage(g.canvas, 0, 0);
        def.post(g, ctx);
        resetContext(g);
        g.globalCompositeOperation = "destination-in";
        g.drawImage(this.maskCanvas, 0, 0);
      } else {
        def.post(g, ctx);
      }
      resetContext(g);
    }
  }

  render(project: Project, assets: Assets, fonts: FontFamilies, time: number, audio: AudioFrame) {
    const bounds: Record<string, LayerBounds> = {};
    const g = this.canvas.getContext("2d");
    if (!g) return bounds;
    const width = this.canvas.width;
    const height = this.canvas.height;
    const unit = Math.min(width, height);

    resetContext(g);
    g.fillStyle = "#000";
    g.fillRect(0, 0, width, height);

    if (project.background === "blur") {
      const bottom = project.layers.find((layer) => isLayerActive(layer, time) && assets[layer.assetId]);
      if (bottom) this.drawGlow(g, assets[bottom.assetId], width, height, unit);
    }

    const scene = project.scene ?? DEFAULT_SCENE;
    let sceneCanvas: HTMLCanvasElement | null = null;

    // Procedural scene (or the Matrix clip) sits behind artwork and grades into it via Blend.
    if (project.background === "field") {
      try {
        if (scene.type === "matrix") {
          this.matrixScene ??= new MatrixVideoScene();
          this.matrixScene.render(width, height, time, audio, scene);
          sceneCanvas = this.matrixScene.canvas;
        } else {
          if (!this.fieldScene || this.fieldScene.version !== FIELD_SCENE_VERSION) {
            this.fieldScene = new ReactiveFieldScene();
          }
          this.fieldScene.render(width, height, time, audio, scene);
          sceneCanvas = this.fieldScene.canvas;
        }
        resetContext(g);
        g.drawImage(sceneCanvas, 0, 0, width, height);
      } catch {
        // WebGL or video unavailable — keep the solid black fill.
      }
    }

    if (sceneCanvas && project.background === "field") {
      // Draw layers offscreen, then multiply/soft-light the pattern into them so the
      // scene reads through solid artwork instead of only showing in transparent holes.
      this.sceneLayerCanvas = this.sized(this.sceneLayerCanvas);
      const layers = this.sceneLayerCanvas.getContext("2d")!;
      resetContext(layers);
      layers.clearRect(0, 0, width, height);

      for (const layer of project.layers) {
        const art = assets[layer.assetId];
        if (!art || !isLayerActive(layer, time)) continue;
        const box = this.drawLayer(layers, layer, art, project.duration, time, audio);
        bounds[layer.id] = box;
      }

      const amount = Math.max(0, Math.min(1, scene.blend / 100));
      if (amount > 0.001) {
        // Keep the artwork silhouette so multiply doesn't paint over transparent holes.
        this.maskCanvas = this.sized(this.maskCanvas);
        const mask = this.maskCanvas.getContext("2d")!;
        resetContext(mask);
        mask.clearRect(0, 0, width, height);
        mask.drawImage(this.sceneLayerCanvas, 0, 0);

        layers.save();
        layers.globalCompositeOperation = "multiply";
        layers.globalAlpha = amount * 0.85;
        layers.drawImage(sceneCanvas, 0, 0, width, height);
        layers.globalCompositeOperation = "soft-light";
        layers.globalAlpha = amount;
        layers.drawImage(sceneCanvas, 0, 0, width, height);
        layers.globalCompositeOperation = "destination-in";
        layers.globalAlpha = 1;
        layers.drawImage(this.maskCanvas, 0, 0);
        layers.restore();
        resetContext(layers);
      }

      resetContext(g);
      g.drawImage(this.sceneLayerCanvas, 0, 0);
    } else {
      for (const layer of project.layers) {
        const art = assets[layer.assetId];
        if (!art || !isLayerActive(layer, time)) continue;
        const box = this.drawLayer(g, layer, art, project.duration, time, audio);
        bounds[layer.id] = box;
      }
    }

    for (const text of project.textLayers) {
      if (!text.visible) continue;
      drawText(g, text, fonts, time, audio, width, height, unit);
    }

    const frameEffects = this.activeEffects(project.frameEffects, time, project.duration, audio);
    this.applyFrameMotion(g, frameEffects);
    this.runPost(g, frameEffects, false);

    return bounds;
  }

  private drawLayer(
    g: CanvasRenderingContext2D,
    layer: ImageLayer,
    art: Artwork,
    duration: number,
    time: number,
    audio: AudioFrame,
  ): LayerBounds {
    const width = this.canvas.width;
    const height = this.canvas.height;
    const effects = this.activeEffects(layer.effects, time, duration, audio);

    const motion: MotionState = { scale: 1, rotate: 0, x: 0, y: 0 };
    const filters: string[] = [];
    for (const { def, ctx } of effects) {
      def.motion?.(ctx, motion);
      const filter = def.filter?.(ctx);
      if (filter) filters.push(filter);
    }

    const base =
      layer.fit === "cover"
        ? Math.max(width / art.width, height / art.height)
        : Math.min(width / art.width, height / art.height) * 0.86;
    const scale = base * (layer.scale / 100) * motion.scale;
    const box: LayerBounds = {
      cx: (layer.x / 100) * width + motion.x,
      cy: (layer.y / 100) * height + motion.y,
      width: art.width * scale,
      height: art.height * scale,
      rotation: (layer.rotation * Math.PI) / 180 + motion.rotate,
    };

    const hasPost = effects.some(({ def }) => def.post);
    let target = g;
    if (hasPost) {
      this.layerCanvas = this.sized(this.layerCanvas);
      target = this.layerCanvas.getContext("2d")!;
      resetContext(target);
      target.clearRect(0, 0, width, height);
    }

    target.save();
    target.filter = filters.length ? filters.join(" ") : "none";
    if (!hasPost) {
      target.globalAlpha = layer.opacity / 100;
      target.globalCompositeOperation = BLEND_MODES[layer.blend].operation;
    }
    target.translate(box.cx, box.cy);
    target.rotate(box.rotation);
    target.drawImage(art.source, -box.width / 2, -box.height / 2, box.width, box.height);
    target.restore();
    resetContext(target);

    if (hasPost) {
      this.runPost(target, effects, true);
      g.globalAlpha = layer.opacity / 100;
      g.globalCompositeOperation = BLEND_MODES[layer.blend].operation;
      g.drawImage(target.canvas, 0, 0);
      resetContext(g);
    }
    return box;
  }

  /** Motion and colour effects in the whole-frame stack move and grade the finished frame. */
  private applyFrameMotion(g: CanvasRenderingContext2D, effects: ActiveEffect[]) {
    const motion: MotionState = { scale: 1, rotate: 0, x: 0, y: 0 };
    const filters: string[] = [];
    for (const { def, ctx } of effects) {
      def.motion?.(ctx, motion);
      const filter = def.filter?.(ctx);
      if (filter) filters.push(filter);
    }
    const moved = motion.scale !== 1 || motion.rotate !== 0 || motion.x !== 0 || motion.y !== 0;
    if (!moved && !filters.length) return;

    const width = this.canvas.width;
    const height = this.canvas.height;
    this.frameCopy = this.sized(this.frameCopy);
    const copy = this.frameCopy.getContext("2d")!;
    resetContext(copy);
    copy.clearRect(0, 0, width, height);
    copy.drawImage(g.canvas, 0, 0);

    resetContext(g);
    g.fillStyle = "#000";
    g.fillRect(0, 0, width, height);
    g.save();
    g.filter = filters.length ? filters.join(" ") : "none";
    g.translate(width / 2 + motion.x, height / 2 + motion.y);
    g.rotate(motion.rotate);
    g.scale(motion.scale, motion.scale);
    g.drawImage(this.frameCopy, -width / 2, -height / 2);
    g.restore();
    resetContext(g);
  }

  private drawGlow(g: CanvasRenderingContext2D, artwork: Artwork, width: number, height: number, unit: number) {
    const key = `${artwork.source.src}|${width}x${height}`;
    if (this.blurCache?.key !== key) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const b = canvas.getContext("2d")!;
      const fit = Math.max(width / artwork.width, height / artwork.height) * 1.25;
      const dw = artwork.width * fit;
      const dh = artwork.height * fit;
      b.filter = `blur(${Math.round(unit * 0.12)}px) brightness(0.3) saturate(1.3)`;
      b.drawImage(artwork.source, (width - dw) / 2, (height - dh) / 2, dw, dh);
      this.blurCache = { key, canvas };
    }
    g.drawImage(this.blurCache.canvas, 0, 0);
  }
}

function drawText(
  g: CanvasRenderingContext2D,
  text: TextLayer,
  fonts: FontFamilies,
  time: number,
  audio: AudioFrame,
  width: number,
  height: number,
  unit: number,
) {
  if (time < text.start || time > text.end) return;
  const local = time - text.start;
  const remaining = text.end - time;

  let alpha = 1;
  let title = text.title;
  let scale = 1;
  if (text.animation === "fade") alpha = Math.min(1, local / 0.5, remaining / 0.5);
  if (text.animation === "typewriter") title = title.slice(0, Math.floor(local * 16));
  if (text.animation === "pulse") scale = 1 + 0.08 * audio.beat;

  const family = fonts[text.font];
  const isRabbit = text.font === "rabbit";
  const isDisplay = text.font === "display";
  let titleSize = (text.size / 100) * unit;
  const subtitleSize = Math.max(unit * 0.022, titleSize * 0.26);
  const cx = (text.x / 100) * width;
  const cy = (text.y / 100) * height;

  g.save();
  g.globalAlpha = Math.max(0, alpha);
  g.translate(cx, cy);
  g.scale(scale, scale);
  g.textAlign = "center";
  g.textBaseline = "middle";

  g.letterSpacing = isDisplay ? "0.02em" : "0.08em";
  g.font = `${isDisplay ? 400 : 500} ${titleSize}px ${family}`;
  const measured = g.measureText(text.title).width;
  const maxWidth = width * 0.86;
  if (measured > maxWidth) {
    titleSize *= maxWidth / measured;
    g.font = `${isDisplay ? 400 : 500} ${titleSize}px ${family}`;
  }

  g.shadowColor = isRabbit ? "rgba(93, 255, 58, 0.55)" : "rgba(0, 0, 0, 0.5)";
  g.shadowBlur = unit * (isRabbit ? 0.025 : 0.015);
  g.fillStyle = isRabbit ? "#e8ffe8" : "#fff";
  g.fillText(title, 0, 0);

  if (text.subtitle) {
    g.letterSpacing = "0.28em";
    g.font = `400 ${subtitleSize}px ${isDisplay ? fonts.mono : family}`;
    g.fillStyle = isRabbit ? "rgba(232, 255, 232, 0.8)" : "rgba(255, 255, 255, 0.8)";
    g.fillText(text.subtitle.toUpperCase(), 0, titleSize * 0.5 + subtitleSize * 1.6);
  }
  g.restore();
}
