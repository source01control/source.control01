import type { EffectDef } from "../types";
import { resetContext, snapshot } from "./helpers";

export const kaleidoscope: EffectDef = {
  id: "kaleidoscope",
  name: "Kaleidoscope",
  category: "distort",
  description: "Turns the frame into mirrored, rotating segments.",
  defaultLink: "beat",
  scope: "layer",
  params: [
    { key: "segments", label: "Segments", min: 3, max: 16, step: 1, default: 6 },
    { key: "speed", label: "Rotation (°/sec)", min: -90, max: 90, default: 12 },
    { key: "twist", label: "Beat twist (°)", min: 0, max: 45, default: 6 },
  ],
  post: (g, ctx) => {
    const { params, drive, time, width, height } = ctx;
    const source = snapshot(g, ctx, 0);
    const segments = Math.round(params.segments);
    const wedge = (Math.PI * 2) / segments;
    const radius = Math.hypot(width, height);
    const cx = width / 2;
    const cy = height / 2;
    const turn = ((params.speed * time + params.twist * drive) * Math.PI) / 180;

    resetContext(g);
    g.clearRect(0, 0, width, height);

    for (let i = 0; i < segments; i++) {
      g.save();
      g.translate(cx, cy);
      g.rotate(i * wedge);
      if (i % 2 === 1) g.scale(1, -1);
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, radius, -0.002, wedge + 0.002);
      g.closePath();
      g.clip();
      g.rotate(turn);
      g.drawImage(source, -cx, -cy);
      g.restore();
    }
    resetContext(g);
  },
};
