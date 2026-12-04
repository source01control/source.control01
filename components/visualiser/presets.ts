import { createEffect, EFFECTS_BY_ID } from "./effects";
import type { AudioLink, EffectInstance } from "./types";

type PresetEffect = [effectId: string, params?: Record<string, number>, link?: AudioLink];

export type Preset = {
  id: string;
  name: string;
  description: string;
  effects: PresetEffect[];
};

/**
 * One-click starting points. Each preset is just a list of effects with
 * settings, so everything stays editable once applied.
 */
export const PRESETS: Preset[] = [
  {
    id: "pulse",
    name: "Pulse",
    description: "Clean punch on every kick.",
    effects: [
      ["zoom-pulse", { amount: 9 }, "beat"],
      ["colour-grade", { contrast: 120, saturation: 110 }],
      ["grain", { amount: 25 }],
      ["vignette", { amount: 50 }],
    ],
  },
  {
    id: "glitch-drop",
    name: "Glitch Drop",
    description: "Torn slices and mono blocks on the hits.",
    effects: [
      ["zoom-pulse", { amount: 6 }, "beat"],
      ["shake", { amount: 1.5, speed: 14 }, "bass"],
      ["glitch", { slices: 12, amount: 14, rate: 14, blocks: 40, colour: 0 }, "beat"],
      ["grain", { amount: 30 }],
      ["vignette", { amount: 45 }],
    ],
  },
  {
    id: "underground",
    name: "Underground",
    description: "Black and white, heavy grain, strobe on the drop.",
    effects: [
      ["slow-push", { zoom: 15 }],
      ["zoom-pulse", { amount: 5 }, "beat"],
      ["mono", { amount: 100, punch: 45 }],
      ["strobe", { amount: 25, threshold: 55 }, "beat"],
      ["grain", { amount: 55, size: 2 }],
      ["vignette", { amount: 70, size: 50 }],
    ],
  },
  {
    id: "vhs",
    name: "Lo-fi VHS",
    description: "Warm tape wobble and tracking noise.",
    effects: [
      ["slow-push", { zoom: 10 }],
      ["colour-grade", { contrast: 110, saturation: 130, hue: -8, brightness: 105 }],
      ["vhs", { wobble: 45, bleed: 55, scanlines: 55, tracking: 50 }],
      ["grain", { amount: 35 }],
      ["vignette", { amount: 55 }],
    ],
  },
  {
    id: "vinyl",
    name: "Vinyl Spin",
    description: "Slow turntable rotation with a beat bump.",
    effects: [
      ["spin", { speed: 33, kick: 0 }],
      ["zoom-pulse", { amount: 5 }, "beat"],
      ["grain", { amount: 25 }],
      ["vignette", { amount: 65, size: 45 }],
    ],
  },
  {
    id: "slow-push",
    name: "Slow Push",
    description: "Cinematic drift, no beat reactions.",
    effects: [
      ["slow-push", { zoom: 25, panX: -10 }],
      ["colour-grade", { contrast: 112, saturation: 90 }],
      ["grain", { amount: 30 }],
      ["vignette", { amount: 55 }],
    ],
  },
  {
    id: "duotone",
    name: "Acid Duotone",
    description: "Two-colour print look with a pulse.",
    effects: [
      ["zoom-pulse", { amount: 7 }, "beat"],
      ["duotone", { highlight: 95, shadow: 265, mix: 100 }],
      ["invert", { threshold: 92 }, "beat"],
      ["grain", { amount: 30 }],
    ],
  },
  {
    id: "kaleido",
    name: "Kaleido Dream",
    description: "Mirrored segments that twist on the beat.",
    effects: [
      ["zoom-pulse", { amount: 6 }, "beat"],
      ["kaleidoscope", { segments: 8, speed: 10, twist: 8 }, "beat"],
      ["colour-grade", { saturation: 140, contrast: 115 }],
      ["vignette", { amount: 50 }],
    ],
  },
  {
    id: "clean",
    name: "Clean",
    description: "No effects. Build your own from scratch.",
    effects: [],
  },
];

/** Splits a preset into effects for the selected layer and effects for the whole frame. */
export function buildPresetEffects(preset: Preset): { layer: EffectInstance[]; frame: EffectInstance[] } {
  const layer: EffectInstance[] = [];
  const frame: EffectInstance[] = [];
  for (const [effectId, params, link] of preset.effects) {
    const instance = createEffect(effectId, { params, link });
    (EFFECTS_BY_ID[effectId]?.scope === "frame" ? frame : layer).push(instance);
  }
  return { layer, frame };
}
