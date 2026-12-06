export type AspectRatio = "9:16" | "1:1" | "16:9";

export const ASPECT_SIZES: Record<AspectRatio, { width: number; height: number; label: string }> = {
  "9:16": { width: 1080, height: 1920, label: "Reels / TikTok / Shorts" },
  "1:1": { width: 1080, height: 1080, label: "Instagram feed" },
  "16:9": { width: 1920, height: 1080, label: "YouTube / X" },
};

export type AudioLink = "none" | "beat" | "bass" | "volume";

export const AUDIO_LINK_LABELS: Record<AudioLink, string> = {
  none: "Always on",
  beat: "Beat",
  bass: "Bass",
  volume: "Volume",
};

export type EffectCategory = "motion" | "stylise" | "colour" | "distort";

export type ParamDef = {
  key: string;
  label: string;
  min: number;
  max: number;
  step?: number;
  default: number;
  /** Shows a dropdown instead of a slider; the value is the option's index. */
  options?: string[];
};

/** Audio values for the current frame, all normalised to 0–1. */
export type AudioFrame = {
  beat: number;
  bass: number;
  volume: number;
};

export type MotionState = {
  scale: number;
  rotate: number;
  x: number;
  y: number;
};

export type EffectContext = {
  /** Seconds since the start of the clip. */
  time: number;
  /** Clip length in seconds. */
  duration: number;
  width: number;
  height: number;
  /** Shorter side of the frame, for sizing things consistently across aspect ratios. */
  unit: number;
  audio: AudioFrame;
  /** 0–1 strength after applying the effect's audio link. */
  drive: number;
  params: Record<string, number>;
  /** Scratch canvases owned by the renderer, reused between frames. */
  scratch: (index: number) => HTMLCanvasElement;
};

export type EffectDef = {
  id: string;
  name: string;
  category: EffectCategory;
  description: string;
  params: ParamDef[];
  defaultLink: AudioLink;
  /** Where presets put this effect: on the selected layer or on the whole frame. */
  scope: "layer" | "frame";
  /** On a layer, clip the result back to the layer's own shape so transparent areas stay transparent. */
  keepsAlpha?: boolean;
  /** Moves the artwork. Runs before anything is drawn. */
  motion?: (ctx: EffectContext, state: MotionState) => void;
  /** CSS filter applied while drawing the artwork. */
  filter?: (ctx: EffectContext) => string;
  /** Post-processing on the finished frame, in stack order. */
  post?: (target: CanvasRenderingContext2D, ctx: EffectContext) => void;
};

export type EffectInstance = {
  uid: string;
  effectId: string;
  enabled: boolean;
  link: AudioLink;
  params: Record<string, number>;
};

export type TextFont = "display" | "mono" | "rabbit" | "serif";
export type TextAnimation = "none" | "fade" | "typewriter" | "pulse";

export type TextLayer = {
  id: string;
  name: string;
  visible: boolean;
  title: string;
  subtitle: string;
  font: TextFont;
  /** Centre of the title, as a percentage of the frame. */
  x: number;
  y: number;
  size: number;
  animation: TextAnimation;
  start: number;
  end: number;
};

export type BlendMode = "normal" | "screen" | "multiply" | "overlay" | "add" | "difference";

export const BLEND_MODES: Record<BlendMode, { label: string; operation: GlobalCompositeOperation }> = {
  normal: { label: "Normal", operation: "source-over" },
  screen: { label: "Screen", operation: "screen" },
  multiply: { label: "Multiply", operation: "multiply" },
  overlay: { label: "Overlay", operation: "overlay" },
  add: { label: "Add", operation: "lighter" },
  difference: { label: "Difference", operation: "difference" },
};

export type ImageLayer = {
  id: string;
  name: string;
  /** Key into the loaded images, which live outside the project. */
  assetId: string;
  visible: boolean;
  /** Base size before scaling: fit inside the frame, or fill it. */
  fit: "contain" | "cover";
  /** Centre position as a percentage of the frame. */
  x: number;
  y: number;
  /** Percent of the base size. */
  scale: number;
  /** Degrees. */
  rotation: number;
  opacity: number;
  blend: BlendMode;
  start: number;
  end: number;
  effects: EffectInstance[];
};

/** Procedural WebGL background patterns used when background is "field". */
export type SceneType = "field" | "liquid" | "tunnel" | "chromatic" | "grid" | "matrix";

export type SceneSettings = {
  type: SceneType;
  /** Overall effect strength. */
  intensity: number;
  /** Pattern distortion / complexity. */
  warp: number;
  /** How hard the pattern mixes through the artwork (and shows behind it). */
  blend: number;
  /** Zoom of the pattern around the centre. 100 = default. */
  scale: number;
};

export const DEFAULT_SCENE: SceneSettings = {
  type: "liquid",
  intensity: 65,
  warp: 55,
  blend: 70,
  scale: 100,
};

export const SCENE_OPTIONS: { value: SceneType; label: string }[] = [
  { value: "field", label: "Field" },
  { value: "liquid", label: "Liquid" },
  { value: "tunnel", label: "Tunnel" },
  { value: "chromatic", label: "Chromatic" },
  { value: "grid", label: "Grid Warp" },
  { value: "matrix", label: "Code Rain" },
];

export type Project = {
  name: string;
  aspect: AspectRatio;
  duration: number;
  /** Where the clip starts within the uploaded track, in seconds. */
  audioStart: number;
  background: "black" | "blur" | "field";
  scene: SceneSettings;
  /** Bottom to top. */
  layers: ImageLayer[];
  /** Bottom to top. */
  textLayers: TextLayer[];
  frameEffects: EffectInstance[];
  presetId: string | null;
};

export type Selection =
  | { kind: "layer"; id: string }
  | { kind: "text"; id: string }
  | { kind: "frame" };
