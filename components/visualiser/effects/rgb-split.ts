import type { EffectDef } from "../types";
import { resetContext, snapshot } from "./helpers";

/** Oversized buffers so the channel shift can be cropped back without a coloured edge. */
const pads: HTMLCanvasElement[] = [];

function padCanvas(index: number, width: number, height: number) {
  const canvas = pads[index] ?? (pads[index] = document.createElement("canvas"));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  return canvas;
}

export const rgbSplit: EffectDef = {
  id: "rgb-split",
  name: "RGB Split",
  category: "stylise",
  description: "Pulls the red and blue channels apart.",
  defaultLink: "bass",
  scope: "layer",
  params: [
    { key: "amount", label: "Distance", min: 0, max: 6, step: 0.1, default: 1.2 },
    { key: "angle", label: "Angle (°)", min: 0, max: 180, default: 0 },
  ],
  post: (g, ctx) => {
    const { params, drive, unit, width, height } = ctx;
    const distance = (params.amount / 100) * unit * drive;
    if (distance < 0.5) return;

    const angle = (params.angle * Math.PI) / 180;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance;

    const source = snapshot(g, ctx, 0);

    // Work on a canvas slightly larger than the frame, then crop the middle back.
    // Shifting inside that margin keeps a coloured line off the edges.
    const margin = Math.ceil(distance) + 1;
    const wide = width + margin * 2;
    const high = height + margin * 2;

    const base = padCanvas(0, wide, high);
    const b = base.getContext("2d")!;
    resetContext(b);
    b.clearRect(0, 0, wide, high);
    b.drawImage(source, 0, 0, wide, high);

    const red = padCanvas(1, wide, high);
    const r = red.getContext("2d")!;
    resetContext(r);
    r.clearRect(0, 0, wide, high);
    r.drawImage(base, 0, 0);
    r.globalCompositeOperation = "multiply";
    r.fillStyle = "#ff0000";
    r.fillRect(0, 0, wide, high);
    r.globalCompositeOperation = "destination-in";
    r.drawImage(base, 0, 0);

    const cyan = padCanvas(2, wide, high);
    const c = cyan.getContext("2d")!;
    resetContext(c);
    c.clearRect(0, 0, wide, high);
    c.drawImage(base, 0, 0);
    c.globalCompositeOperation = "multiply";
    c.fillStyle = "#00ffff";
    c.fillRect(0, 0, wide, high);
    c.globalCompositeOperation = "destination-in";
    c.drawImage(base, 0, 0);

    resetContext(g);
    g.clearRect(0, 0, width, height);
    g.globalCompositeOperation = "lighter";
    g.drawImage(red, margin + dx, margin + dy, width, height, 0, 0, width, height);
    g.drawImage(cyan, margin - dx, margin - dy, width, height, 0, 0, width, height);
    resetContext(g);
  },
};
