import type { EffectDef } from "../types";
import { resetContext } from "./helpers";

export const duotone: EffectDef = {
  id: "duotone",
  name: "Duotone",
  category: "colour",
  description: "Maps the image to two colours, shadows and highlights.",
  defaultLink: "none",
  scope: "layer",
  keepsAlpha: true,
  params: [
    { key: "highlight", label: "Highlight hue", min: 0, max: 360, default: 95 },
    { key: "shadow", label: "Shadow hue", min: 0, max: 360, default: 260 },
    { key: "mix", label: "Mix", min: 0, max: 100, default: 100 },
  ],
  post: (g, { params, drive, width, height }) => {
    const alpha = (params.mix / 100) * drive;
    if (alpha <= 0.01) return;
    resetContext(g);
    g.globalAlpha = alpha;
    g.globalCompositeOperation = "saturation";
    g.fillStyle = "hsl(0, 0%, 50%)";
    g.fillRect(0, 0, width, height);
    g.globalCompositeOperation = "multiply";
    g.fillStyle = `hsl(${params.highlight}, 85%, 65%)`;
    g.fillRect(0, 0, width, height);
    g.globalCompositeOperation = "screen";
    g.fillStyle = `hsl(${params.shadow}, 70%, 14%)`;
    g.fillRect(0, 0, width, height);
    resetContext(g);
  },
};
