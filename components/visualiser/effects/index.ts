import type { AudioLink, EffectCategory, EffectDef, EffectInstance } from "../types";
import { colourGrade } from "./colour-grade";
import { duotone } from "./duotone";
import { glitch } from "./glitch";
import { grain } from "./grain";
import { invert } from "./invert";
import { kaleidoscope } from "./kaleidoscope";
import { mirror } from "./mirror";
import { mono } from "./mono";
import { rgbSplit } from "./rgb-split";
import { shake } from "./shake";
import { slowPush } from "./slow-push";
import { spin } from "./spin";
import { strobe } from "./strobe";
import { vhs } from "./vhs";
import { vignette } from "./vignette";
import { zoomPulse } from "./zoom-pulse";

/** Every effect available in the editor. Add a new effect file and list it here. */
export const EFFECTS: EffectDef[] = [
  zoomPulse,
  shake,
  spin,
  slowPush,
  rgbSplit,
  glitch,
  vhs,
  grain,
  strobe,
  invert,
  colourGrade,
  mono,
  duotone,
  vignette,
  mirror,
  kaleidoscope,
];

export const EFFECTS_BY_ID: Record<string, EffectDef> = Object.fromEntries(
  EFFECTS.map((effect) => [effect.id, effect]),
);

export const CATEGORY_LABELS: Record<EffectCategory, string> = {
  motion: "Motion",
  stylise: "Stylise",
  colour: "Colour",
  distort: "Distort",
};

let uidCounter = 0;

export function createEffect(
  effectId: string,
  overrides: { params?: Record<string, number>; link?: AudioLink; enabled?: boolean } = {},
): EffectInstance {
  const def = EFFECTS_BY_ID[effectId];
  if (!def) throw new Error(`Unknown effect: ${effectId}`);
  const params = Object.fromEntries(def.params.map((p) => [p.key, p.default]));
  uidCounter += 1;
  return {
    uid: `${effectId}-${Date.now().toString(36)}-${uidCounter}`,
    effectId,
    enabled: overrides.enabled ?? true,
    link: overrides.link ?? def.defaultLink,
    params: { ...params, ...overrides.params },
  };
}
