import type { ImageLayer, TextLayer } from "./types";

let layerCounter = 0;
let textCounter = 0;

export function createLayer(
  assetId: string,
  name: string,
  duration: number,
  overrides: Partial<ImageLayer> = {},
): ImageLayer {
  layerCounter += 1;
  return {
    name,
    assetId,
    visible: true,
    fit: "cover",
    x: 50,
    y: 50,
    scale: 100,
    rotation: 0,
    opacity: 100,
    blend: "normal",
    start: 0,
    end: duration,
    effects: [],
    ...overrides,
    id: `layer-${Date.now().toString(36)}-${layerCounter}`,
  };
}

export function createTextLayer(duration: number, overrides: Partial<TextLayer> = {}): TextLayer {
  textCounter += 1;
  const index = textCounter;
  return {
    name: `Text ${index}`,
    visible: true,
    title: "Title",
    subtitle: "",
    font: "display",
    x: 50,
    y: Math.min(90, 30 + ((index - 1) % 5) * 12),
    size: 13,
    animation: "none",
    start: 0,
    end: Math.max(1, duration),
    ...overrides,
    id: `text-${Date.now().toString(36)}-${textCounter}`,
  };
}
