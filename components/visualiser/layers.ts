import type { ImageLayer } from "./types";

let layerCounter = 0;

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
    fit: "contain",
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
