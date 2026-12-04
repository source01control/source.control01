import type { EffectDef } from "../types";
import { resetContext } from "./helpers";

export const invert: EffectDef = {
  id: "invert",
  name: "Invert Hit",
  category: "stylise",
  description: "Flips the frame to negative on the biggest hits.",
  defaultLink: "beat",
  scope: "frame",
  keepsAlpha: true,
  params: [{ key: "threshold", label: "Trigger above (%)", min: 0, max: 99, default: 80 }],
  post: (g, { params, drive, width, height }) => {
    if (drive <= params.threshold / 100) return;
    resetContext(g);
    g.globalCompositeOperation = "difference";
    g.fillStyle = "#fff";
    g.fillRect(0, 0, width, height);
    resetContext(g);
  },
};
