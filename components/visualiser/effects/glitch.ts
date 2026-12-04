import type { EffectDef } from "../types";
import { hash, resetContext, snapshot } from "./helpers";

export const glitch: EffectDef = {
  id: "glitch",
  name: "Glitch Slices",
  category: "stylise",
  description: "Tears horizontal slices of the frame sideways.",
  defaultLink: "beat",
  scope: "layer",
  params: [
    { key: "slices", label: "Slices", min: 1, max: 30, step: 1, default: 10 },
    { key: "amount", label: "Displacement", min: 0, max: 40, default: 12 },
    { key: "rate", label: "Changes / sec", min: 2, max: 30, step: 1, default: 12 },
    { key: "blocks", label: "Colour blocks", min: 0, max: 100, default: 30 },
    { key: "colour", label: "Block colour · mono → colour", min: 0, max: 100, default: 100 },
  ],
  post: (g, ctx) => {
    const { params, drive, time, width, height } = ctx;
    if (drive < 0.08) return;

    const source = snapshot(g, ctx, 0);
    const step = Math.floor(time * params.rate);
    const count = Math.max(1, Math.round(params.slices * drive));
    const maxShift = (params.amount / 100) * width * drive;

    resetContext(g);
    for (let i = 0; i < count; i++) {
      const seed = step * 97 + i * 13;
      const y = hash(seed) * height;
      const h = (0.005 + hash(seed + 1) * 0.06) * height;
      const shift = (hash(seed + 2) - 0.5) * 2 * maxShift;
      g.clearRect(0, y, width, h);
      g.drawImage(source, 0, y, width, h, shift, y, width, h);
      g.drawImage(source, 0, y, width, h, shift - Math.sign(shift) * width, y, width, h);
    }

    const blockCount = Math.round((params.blocks / 100) * 6 * drive);
    const colour = Math.min(1, Math.max(0, (params.colour ?? 100) / 100));
    for (let i = 0; i < blockCount; i++) {
      const seed = step * 53 + i * 31 + 7;
      const x = hash(seed + 1) * width;
      const y = hash(seed + 2) * height;
      const w = (0.05 + hash(seed + 3) * 0.35) * width;
      const h = (0.005 + hash(seed + 4) * 0.03) * height;

      // Mono uses solid black/white covers. Difference-blend greys pull colour
      // out of the artwork underneath, which looked like colour flashes.
      if (colour < 1) {
        g.globalCompositeOperation = "source-over";
        g.globalAlpha = 0.82 * (1 - colour);
        g.fillStyle = hash(seed + 5) > 0.5 ? "#fff" : "#000";
        g.fillRect(x, y, w, h);
      }
      if (colour > 0) {
        g.globalCompositeOperation = "difference";
        g.globalAlpha = 0.6 * colour;
        g.fillStyle = `hsl(${Math.floor(hash(seed) * 360)} 100% 50%)`;
        g.fillRect(x, y, w, h);
      }
    }
    resetContext(g);
  },
};
