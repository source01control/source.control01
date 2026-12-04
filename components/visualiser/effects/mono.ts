import type { EffectDef } from "../types";

export const mono: EffectDef = {
  id: "mono",
  name: "Black & White",
  category: "colour",
  description: "High-contrast monochrome, in the Source Control style.",
  defaultLink: "none",
  scope: "layer",
  params: [
    { key: "amount", label: "Amount", min: 0, max: 100, default: 100 },
    { key: "punch", label: "Punch", min: 0, max: 100, default: 35 },
  ],
  filter: ({ params, drive }) =>
    `grayscale(${(params.amount / 100) * drive}) contrast(${1 + (params.punch / 100) * drive})`,
};
