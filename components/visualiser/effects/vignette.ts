import type { EffectDef } from "../types";
import { resetContext } from "./helpers";

export const vignette: EffectDef = {
  id: "vignette",
  name: "Vignette",
  category: "colour",
  description: "Darkens the edges of the frame.",
  defaultLink: "none",
  scope: "frame",
  keepsAlpha: true,
  params: [
    { key: "amount", label: "Amount", min: 0, max: 100, default: 55 },
    { key: "size", label: "Size", min: 10, max: 100, default: 60 },
  ],
  post: (g, { params, drive, width, height }) => {
    const alpha = (params.amount / 100) * drive;
    if (alpha <= 0.01) return;
    const cx = width / 2;
    const cy = height / 2;
    const outer = Math.hypot(cx, cy);
    const inner = outer * (params.size / 100) * 0.9;
    const gradient = g.createRadialGradient(cx, cy, inner, cx, cy, outer);
    gradient.addColorStop(0, "rgba(0, 0, 0, 0)");
    gradient.addColorStop(1, `rgba(0, 0, 0, ${alpha})`);
    resetContext(g);
    g.fillStyle = gradient;
    g.fillRect(0, 0, width, height);
  },
};
