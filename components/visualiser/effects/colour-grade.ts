import type { EffectDef } from "../types";

export const colourGrade: EffectDef = {
  id: "colour-grade",
  name: "Colour Grade",
  category: "colour",
  description: "Brightness, contrast, saturation and hue.",
  defaultLink: "none",
  scope: "layer",
  params: [
    { key: "brightness", label: "Brightness", min: 0, max: 200, default: 100 },
    { key: "contrast", label: "Contrast", min: 0, max: 200, default: 115 },
    { key: "saturation", label: "Saturation", min: 0, max: 300, default: 110 },
    { key: "hue", label: "Hue shift (°)", min: -180, max: 180, default: 0 },
  ],
  filter: ({ params, drive }) => {
    const mix = (value: number) => 1 + (value / 100 - 1) * drive;
    return [
      `brightness(${mix(params.brightness)})`,
      `contrast(${mix(params.contrast)})`,
      `saturate(${mix(params.saturation)})`,
      `hue-rotate(${params.hue * drive}deg)`,
    ].join(" ");
  },
};
