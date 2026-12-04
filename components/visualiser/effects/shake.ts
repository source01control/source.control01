import type { EffectDef } from "../types";
import { wander } from "./helpers";

export const shake: EffectDef = {
  id: "shake",
  name: "Camera Shake",
  category: "motion",
  description: "Handheld jitter that hits harder with the music.",
  defaultLink: "bass",
  scope: "layer",
  params: [
    { key: "amount", label: "Amount", min: 0, max: 10, step: 0.1, default: 2 },
    { key: "speed", label: "Speed", min: 1, max: 30, default: 12 },
    { key: "twist", label: "Twist", min: 0, max: 10, step: 0.1, default: 1 },
  ],
  motion: ({ params, drive, time, unit }, state) => {
    const t = time * params.speed;
    const distance = (params.amount / 100) * unit * drive;
    state.x += wander(t, 1) * distance;
    state.y += wander(t, 7) * distance;
    state.rotate += ((wander(t, 13) * params.twist * Math.PI) / 180) * drive;
  },
};
