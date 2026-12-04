import type { EffectDef } from "../types";
import { hash, resetContext, snapshot } from "./helpers";

export const vhs: EffectDef = {
  id: "vhs",
  name: "Lo-fi VHS",
  category: "stylise",
  description: "Tape wobble, colour bleed, scanlines and tracking noise.",
  defaultLink: "none",
  scope: "frame",
  keepsAlpha: true,
  params: [
    { key: "wobble", label: "Tape wobble", min: 0, max: 100, default: 40 },
    { key: "bleed", label: "Colour bleed", min: 0, max: 100, default: 45 },
    { key: "scanlines", label: "Scanlines", min: 0, max: 100, default: 50 },
    { key: "tracking", label: "Tracking noise", min: 0, max: 100, default: 40 },
  ],
  post: (g, ctx) => {
    const { params, drive, time, width, height, unit } = ctx;
    const source = snapshot(g, ctx, 0);

    const band = Math.max(2, Math.round(height / 240));
    const wobble = (params.wobble / 100) * unit * 0.012 * drive;
    resetContext(g);
    if (wobble > 0.2) {
      for (let y = 0; y < height; y += band) {
        const offset = Math.sin(y * 0.018 + time * 2.4) * wobble + Math.sin(y * 0.11 + time * 13) * wobble * 0.3;
        g.clearRect(0, y, width, band);
        g.drawImage(source, 0, y, width, band, offset, y, width, band);
      }
    }

    const bleed = (params.bleed / 100) * drive;
    if (bleed > 0.01) {
      g.globalCompositeOperation = "screen";
      g.globalAlpha = bleed * 0.35;
      g.drawImage(source, unit * 0.006, 0);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }

    const scan = (params.scanlines / 100) * drive;
    if (scan > 0.01) {
      const gap = Math.max(3, Math.round(height / 360));
      g.fillStyle = `rgba(0, 0, 0, ${scan * 0.45})`;
      for (let y = 0; y < height; y += gap) g.fillRect(0, y, width, Math.ceil(gap / 2));
    }

    const tracking = (params.tracking / 100) * drive;
    if (tracking > 0.01) {
      const bandY = ((time * 0.18) % 1.2 - 0.1) * height;
      const bandH = height * 0.05;
      g.fillStyle = `rgba(255, 255, 255, ${tracking * 0.08})`;
      g.fillRect(0, bandY, width, bandH);
      const step = Math.floor(time * 24);
      g.fillStyle = `rgba(255, 255, 255, ${tracking * 0.5})`;
      for (let i = 0; i < 40; i++) {
        const seed = step * 131 + i;
        g.fillRect(hash(seed) * width, bandY + hash(seed + 1) * bandH, unit * (0.01 + hash(seed + 2) * 0.05), Math.max(1, unit * 0.002));
      }
    }
    resetContext(g);
  },
};
