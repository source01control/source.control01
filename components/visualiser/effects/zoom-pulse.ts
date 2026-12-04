import type { EffectDef } from "../types";

export const zoomPulse: EffectDef = {
  id: "zoom-pulse",
  name: "Zoom Pulse",
  category: "motion",
  description: "Punches the artwork in and out.",
  defaultLink: "beat",
  scope: "layer",
  params: [{ key: "amount", label: "Amount", min: 0, max: 40, default: 10 }],
  motion: ({ params, drive }, state) => {
    state.scale *= 1 + (params.amount / 100) * drive;
  },
};
