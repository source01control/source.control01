import type { EffectDef } from "../types";
import { resetContext } from "./helpers";

let noiseTile: HTMLCanvasElement | null = null;

function getNoiseTile() {
  if (noiseTile) return noiseTile;
  const size = 256;
  noiseTile = document.createElement("canvas");
  noiseTile.width = size;
  noiseTile.height = size;
  const g = noiseTile.getContext("2d")!;
  const image = g.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = Math.random() * 255;
    image.data[i] = v;
    image.data[i + 1] = v;
    image.data[i + 2] = v;
    image.data[i + 3] = 255;
  }
  g.putImageData(image, 0, 0);
  return noiseTile;
}

export const grain: EffectDef = {
  id: "grain",
  name: "Film Grain",
  category: "stylise",
  description: "Animated film grain over the whole frame.",
  defaultLink: "none",
  scope: "frame",
  keepsAlpha: true,
  params: [
    { key: "amount", label: "Amount", min: 0, max: 100, default: 30 },
    { key: "size", label: "Grain size", min: 1, max: 4, step: 0.5, default: 1.5 },
  ],
  post: (g, { params, drive, time, width, height, unit }) => {
    const alpha = (params.amount / 100) * drive;
    if (alpha <= 0.01) return;
    const tile = getNoiseTile();
    const pattern = g.createPattern(tile, "repeat");
    if (!pattern) return;

    const scale = params.size * (unit / 1080);
    const frame = Math.floor(time * 24);
    pattern.setTransform(new DOMMatrix().translate((frame * 73) % 256, (frame * 151) % 256).scale(scale));

    resetContext(g);
    g.globalCompositeOperation = "overlay";
    g.globalAlpha = alpha;
    g.fillStyle = pattern;
    g.fillRect(0, 0, width, height);
    resetContext(g);
  },
};
