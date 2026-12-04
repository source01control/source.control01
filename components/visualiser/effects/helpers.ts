import type { EffectContext } from "../types";

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** Deterministic pseudo-random number in 0–1 for a given seed. */
export function hash(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Smooth wandering value in roughly -1–1, used for shake and wobble. */
export function wander(time: number, seed = 0) {
  return (
    Math.sin(time * 1.7 + seed) * 0.5 +
    Math.sin(time * 3.1 + seed * 2.3) * 0.3 +
    Math.sin(time * 7.3 + seed * 4.1) * 0.2
  );
}

/** Copies the current frame into a scratch canvas and returns it. */
export function snapshot(target: CanvasRenderingContext2D, ctx: EffectContext, index = 0) {
  const canvas = ctx.scratch(index);
  const g = canvas.getContext("2d")!;
  g.globalCompositeOperation = "source-over";
  g.globalAlpha = 1;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.drawImage(target.canvas, 0, 0);
  return canvas;
}

export function resetContext(g: CanvasRenderingContext2D) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  g.filter = "none";
}
