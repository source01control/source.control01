import type { EffectDef } from "../types";
import { resetContext } from "./helpers";

export const strobe: EffectDef = {
  id: "strobe",
  name: "Strobe Flash",
  category: "stylise",
  description: "A white flash that fires with the music.",
  defaultLink: "beat",
  scope: "frame",
  keepsAlpha: true,
  params: [
    { key: "amount", label: "Brightness", min: 0, max: 100, default: 35 },
    { key: "threshold", label: "Only above (%)", min: 0, max: 95, default: 40 },
  ],
  post: (g, { params, drive, width, height }) => {
    const threshold = params.threshold / 100;
    if (drive <= threshold) return;
    const strength = (drive - threshold) / (1 - threshold);
    resetContext(g);
    g.globalCompositeOperation = "screen";
    g.fillStyle = `rgba(255, 255, 255, ${strength * (params.amount / 100)})`;
    g.fillRect(0, 0, width, height);
    resetContext(g);
  },
};
