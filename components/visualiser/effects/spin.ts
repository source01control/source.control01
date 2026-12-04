import type { EffectDef } from "../types";

export const spin: EffectDef = {
  id: "spin",
  name: "Vinyl Spin",
  category: "motion",
  description: "Rotates the artwork continuously, with an optional kick on the beat.",
  defaultLink: "beat",
  scope: "layer",
  params: [
    { key: "speed", label: "Speed (°/sec)", min: -180, max: 180, default: 33 },
    { key: "kick", label: "Beat kick (°)", min: 0, max: 30, default: 0 },
  ],
  motion: ({ params, drive, time }, state) => {
    const degrees = params.speed * time + params.kick * drive;
    state.rotate += (degrees * Math.PI) / 180;
  },
};
