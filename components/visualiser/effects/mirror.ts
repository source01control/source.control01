import type { EffectDef } from "../types";
import { resetContext, snapshot } from "./helpers";

export const mirror: EffectDef = {
  id: "mirror",
  name: "Mirror",
  category: "distort",
  description: "Reflects one half of the frame onto the other.",
  defaultLink: "none",
  scope: "layer",
  params: [
    {
      key: "mode",
      label: "Mode",
      min: 0,
      max: 2,
      step: 1,
      default: 0,
      options: ["Left to right", "Top to bottom", "Four way"],
    },
  ],
  post: (g, ctx) => {
    const { params, width, height } = ctx;
    const source = snapshot(g, ctx, 0);
    const mode = Math.round(params.mode);
    const hw = width / 2;
    const hh = height / 2;
    resetContext(g);

    if (mode === 0 || mode === 2) {
      g.clearRect(hw, 0, width - hw, height);
      g.save();
      g.translate(width, 0);
      g.scale(-1, 1);
      g.drawImage(source, 0, 0, hw, height, 0, 0, hw, height);
      g.restore();
    }
    if (mode === 1 || mode === 2) {
      const top = mode === 2 ? snapshot(g, ctx, 1) : source;
      g.clearRect(0, hh, width, height - hh);
      g.save();
      g.translate(0, height);
      g.scale(1, -1);
      g.drawImage(top, 0, 0, width, hh, 0, 0, width, hh);
      g.restore();
    }
    resetContext(g);
  },
};
