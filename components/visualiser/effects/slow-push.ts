import type { EffectDef } from "../types";

export const slowPush: EffectDef = {
  id: "slow-push",
  name: "Slow Push",
  category: "motion",
  description: "A slow cinematic zoom and drift across the whole clip.",
  defaultLink: "none",
  scope: "layer",
  params: [
    { key: "zoom", label: "Zoom", min: -40, max: 60, default: 20 },
    { key: "panX", label: "Drift sideways", min: -50, max: 50, default: 0 },
    { key: "panY", label: "Drift vertical", min: -50, max: 50, default: 0 },
  ],
  motion: ({ params, drive, time, duration, unit }, state) => {
    const progress = duration > 0 ? time / duration : 0;
    state.scale *= 1 + (params.zoom / 100) * progress * drive;
    state.x += (params.panX / 100) * unit * 0.3 * progress * drive;
    state.y += (params.panY / 100) * unit * 0.3 * progress * drive;
  },
};
