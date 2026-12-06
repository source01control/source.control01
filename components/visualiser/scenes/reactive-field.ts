import type { AudioFrame, SceneSettings, SceneType } from "../types";

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG = `
precision highp float;
varying vec2 v_uv;
uniform vec2 u_res;
uniform float u_time;
uniform float u_beat;
uniform float u_bass;
uniform float u_volume;
uniform float u_mode;
uniform float u_intensity;
uniform float u_warp;
uniform float u_blend;
uniform float u_scale;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p *= 2.02;
    a *= 0.5;
  }
  return v;
}

void main() {
  float scale = max(u_scale, 0.05);
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);
  uv /= scale;
  float t = u_time * (0.18 + u_bass * 0.35);
  float pulse = 0.75 + u_beat * 0.55 + u_volume * 0.2;
  float intensity = clamp(u_intensity, 0.0, 1.0);
  float warp = clamp(u_warp, 0.0, 1.0);
  float blend = clamp(u_blend, 0.0, 1.0);

  vec3 signal = vec3(0.35, 1.0, 0.28);
  vec3 hot = vec3(0.85, 1.0, 0.55);
  vec3 ink = vec3(0.015, 0.035, 0.02);
  vec3 mid = vec3(0.08, 0.28, 0.12);

  vec3 col = ink;

  // --- Field: plasma rings ---
  if (u_mode < 0.5) {
    vec2 p = uv * (1.6 - u_bass * 0.35);
    p += 0.2 * warp * vec2(
      fbm(p * 1.4 + vec2(t, -t * 0.7)),
      fbm(p * 1.4 + vec2(-t * 0.6, t))
    );
    float field = fbm(p * 2.4 + vec2(t * 0.4, -t * 0.25));
    field = fbm(p * 3.0 + field * (1.4 + u_beat) + t * 0.2);
    float rings = abs(sin(length(uv) * (6.0 + u_bass * 8.0) - t * 2.0 - field * 4.0));
    float glow = smoothstep(0.75, 0.05, rings) * pulse * intensity;
    float body = smoothstep(0.25, 0.85, field) * (0.4 + u_volume * 0.5) * intensity;
    col = mix(ink, mid, body);
    col = mix(col, signal, glow * (0.5 + u_beat * 0.5));
    col += hot * pow(glow, 3.0) * (0.25 + u_beat * 0.55);
    col *= 0.55 + 0.45 * smoothstep(1.35, 0.1, length(uv));
  }

  // --- Liquid: flowing blobs ---
  else if (u_mode < 1.5) {
    float phase = t * 2.2 + u_bass * 1.5;
    vec2 flow = vec2(
      fbm(uv * 1.6 + vec2(phase, -phase * 0.7)) - 0.5,
      fbm(uv * 1.6 + vec2(-phase * 0.8, phase * 1.1)) - 0.5
    );
    flow += (0.5 + warp) * vec2(
      fbm(uv * 3.0 + vec2(phase * 1.5, phase * 0.3)) - 0.5,
      fbm(uv * 3.0 + vec2(-phase * 0.4, phase * 1.3)) - 0.5
    );
    flow.x += 0.45 * warp * sin(uv.y * 12.0 + phase * 3.0);
    flow.y += 0.35 * cos(uv.x * 9.0 - phase * 2.4);
    float blob = fbm(uv * 2.2 + flow + phase * 0.5);
    float body = smoothstep(0.28, 0.82, blob) * intensity;
    float sheen = pow(smoothstep(0.35, 0.9, blob), 2.0);
    col = mix(ink, mid, body);
    col = mix(col, signal, sheen * intensity * pulse);
    col += hot * pow(body * pulse, 3.0) * 0.3;
    col += signal * pow(u_beat, 1.3) * 0.18 * intensity;
  }

  // --- Tunnel: rushing corridor bands ---
  else if (u_mode < 2.5) {
    float rad = length(uv);
    float zoom = t * (0.4 + u_bass * 0.9) + u_beat * 0.2;
    float r = fract(log(rad + 0.08) * (2.2 + warp * 1.8) - zoom);
    float ang = atan(uv.y, uv.x);
    float bands = abs(sin(r * (28.0 + warp * 20.0) + ang * 2.0));
    float spokes = abs(sin(ang * (6.0 + warp * 8.0) + t * 2.0));
    float glow = (1.0 - bands) * (0.55 + 0.45 * (1.0 - spokes * 0.5)) * intensity * pulse;
    col = mix(ink, mid, glow * 0.55);
    col = mix(col, signal, glow);
    col += hot * pow(1.0 - fract(r + u_beat * 0.25), 5.0) * 0.35 * intensity;
    col *= 0.4 + 0.6 * smoothstep(0.0, 0.25, rad) * smoothstep(1.3, 0.35, rad);
  }

  // --- Chromatic: RGB stripe storm ---
  else if (u_mode < 3.5) {
    float phase = t * 2.5;
    float n = fbm(uv * (3.0 + warp * 4.0) + phase);
    float split = abs(sin(uv.x * (14.0 + warp * 18.0) + phase * 2.0 + n * 3.0));
    float scan = abs(sin(uv.y * (40.0 + warp * 30.0) - phase * 4.0));
    vec3 a = vec3(0.85, 0.12, 0.22);
    vec3 b = vec3(0.1, 0.35, 0.95);
    vec3 c = vec3(0.2, 0.95, 0.45);
    col = mix(a, b, split);
    col = mix(col, c, scan * 0.45);
    col *= intensity * (0.55 + pulse * 0.55);
    col += hot * pow(u_beat, 1.2) * 0.25 * intensity;
    col = mix(ink, col, 0.85 + warp * 0.15);
  }

  // --- Grid Warp: bulging mesh ---
  else {
    float cells = 5.0 + warp * 12.0;
    float bulge = (0.05 + warp * 0.22) * intensity * (0.6 + u_bass * 1.2 + u_beat * 0.85);
    float rad = length(uv);
    vec2 dir = uv / max(rad, 0.001);
    float wave = sin(rad * (7.0 + warp * 6.0) - t * 2.8 - u_beat * 2.2);
    vec2 offset = dir * bulge * wave * smoothstep(1.35, 0.04, rad);
    offset += bulge * 0.45 * vec2(
      fbm(uv * 2.4 + vec2(t, -t * 0.6)) - 0.5,
      fbm(uv * 2.4 + vec2(-t * 0.7, t)) - 0.5
    );
    vec2 gridP = uv + offset;
    vec2 grid = abs(fract(gridP * cells) - 0.5);
    float lineW = 0.03 + warp * 0.025 + u_beat * 0.015;
    float line = 1.0 - smoothstep(0.0, lineW, min(grid.x, grid.y));
    float dots = 1.0 - smoothstep(0.0, 0.09, length(grid));
    float gridGlow = max(line, dots * 0.9) * intensity * pulse;
    col = mix(ink, mid, 0.25 * intensity);
    col += signal * gridGlow;
    col += hot * pow(gridGlow, 2.5) * (0.2 + u_beat * 0.35);
  }

  col = mix(ink, col, blend);
  gl_FragColor = vec4(col, 1.0);
}
`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("WebGL shader failed");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) || "compile error";
    gl.deleteShader(shader);
    throw new Error(log);
  }
  return shader;
}

const MODE_INDEX: Record<SceneType, number> = {
  field: 0,
  liquid: 1,
  tunnel: 2,
  chromatic: 3,
  grid: 4,
  matrix: 5,
};

/** Bump when the shader changes so the renderer drops a stale WebGL program. */
export const FIELD_SCENE_VERSION = 7;

/**
 * Procedural WebGL background patterns with intensity / warp / blend / scale controls.
 */
export class ReactiveFieldScene {
  readonly version = FIELD_SCENE_VERSION;
  readonly canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext;
  private program: WebGLProgram;
  private uniforms: {
    res: WebGLUniformLocation | null;
    time: WebGLUniformLocation | null;
    beat: WebGLUniformLocation | null;
    bass: WebGLUniformLocation | null;
    volume: WebGLUniformLocation | null;
    mode: WebGLUniformLocation | null;
    intensity: WebGLUniformLocation | null;
    warp: WebGLUniformLocation | null;
    blend: WebGLUniformLocation | null;
    scale: WebGLUniformLocation | null;
  };

  constructor() {
    this.canvas = document.createElement("canvas");
    const gl = this.canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) throw new Error("WebGL is not available in this browser");
    this.gl = gl;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    const program = gl.createProgram();
    if (!program) throw new Error("WebGL program failed");
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || "link error");
    }
    this.program = program;

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this.uniforms = {
      res: gl.getUniformLocation(program, "u_res"),
      time: gl.getUniformLocation(program, "u_time"),
      beat: gl.getUniformLocation(program, "u_beat"),
      bass: gl.getUniformLocation(program, "u_bass"),
      volume: gl.getUniformLocation(program, "u_volume"),
      mode: gl.getUniformLocation(program, "u_mode"),
      intensity: gl.getUniformLocation(program, "u_intensity"),
      warp: gl.getUniformLocation(program, "u_warp"),
      blend: gl.getUniformLocation(program, "u_blend"),
      scale: gl.getUniformLocation(program, "u_scale"),
    };
  }

  render(width: number, height: number, time: number, audio: AudioFrame, scene: SceneSettings) {
    const { gl, canvas } = this;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }

    gl.useProgram(this.program);
    gl.uniform2f(this.uniforms.res, width, height);
    gl.uniform1f(this.uniforms.time, time);
    gl.uniform1f(this.uniforms.beat, audio.beat);
    gl.uniform1f(this.uniforms.bass, audio.bass);
    gl.uniform1f(this.uniforms.volume, audio.volume);
    gl.uniform1f(this.uniforms.mode, MODE_INDEX[scene.type] ?? 0);
    gl.uniform1f(this.uniforms.intensity, scene.intensity / 100);
    gl.uniform1f(this.uniforms.warp, scene.warp / 100);
    gl.uniform1f(this.uniforms.blend, scene.blend / 100);
    gl.uniform1f(this.uniforms.scale, (scene.scale ?? 100) / 100);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
}
