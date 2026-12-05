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
uniform sampler2D u_image;
uniform float u_hasImage;
uniform float u_mode;
uniform float u_intensity;
uniform float u_warp;
uniform float u_blend;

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

vec3 sampleImg(vec2 uv) {
  return texture2D(u_image, clamp(uv, 0.001, 0.999)).rgb;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);
  float t = u_time * (0.16 + u_bass * 0.3);
  float pulse = 0.75 + u_beat * 0.55 + u_volume * 0.2;
  float intensity = clamp(u_intensity, 0.0, 1.0);
  float warp = clamp(u_warp, 0.0, 1.0);
  float blend = clamp(u_blend, 0.0, 1.0);

  vec3 signal = vec3(0.35, 1.0, 0.28);
  vec3 hot = vec3(0.85, 1.0, 0.55);
  vec3 ink = vec3(0.02, 0.05, 0.03);
  vec3 mid = vec3(0.08, 0.28, 0.12);

  vec3 col = ink;
  vec3 clean = ink;

  if (u_hasImage > 0.5) {
    clean = sampleImg(v_uv);
  }

  // --- Field: plasma rings over / through the image ---
  if (u_mode < 0.5) {
    vec2 p = uv * (1.6 - u_bass * 0.35);
    p += 0.15 * warp * vec2(
      fbm(p * 1.4 + vec2(t, -t * 0.7)),
      fbm(p * 1.4 + vec2(-t * 0.6, t))
    );
    float field = fbm(p * 2.4 + vec2(t * 0.4, -t * 0.25));
    field = fbm(p * 3.0 + field * (1.4 + u_beat) + t * 0.2);
    float rings = abs(sin(length(uv) * (6.0 + u_bass * 8.0) - t * 2.0 - field * 4.0));
    float glow = smoothstep(0.75, 0.05, rings) * pulse * intensity;
    float body = smoothstep(0.25, 0.85, field) * (0.35 + u_volume * 0.45) * intensity;

    vec3 fieldCol = mix(ink, mid, body);
    fieldCol = mix(fieldCol, signal, glow * (0.45 + u_beat * 0.55));
    fieldCol += hot * pow(glow, 3.0) * (0.2 + u_beat * 0.5);

    if (u_hasImage > 0.5) {
      float w = (0.012 + warp * 0.05) * intensity;
      vec2 sampleUV = v_uv + w * vec2(fbm(p * 2.2 + t) - 0.5, fbm(p * 2.2 - t * 0.8) - 0.5);
      vec3 img = sampleImg(sampleUV);
      col = mix(img, img * (0.65 + fieldCol * 1.8), 0.45 * intensity);
      col = mix(col, fieldCol, glow * 0.35 * intensity);
      col += signal * glow * 0.22 * u_beat;
    } else {
      col = fieldCol * (0.55 + 0.45 * smoothstep(1.2, 0.15, length(uv)));
    }
  }

  // --- Liquid: melting / rippling artwork ---
  else if (u_mode < 1.5) {
    // Big readable melt on still frames; surges harder with time + beat on play.
    float melt = (0.1 + warp * 0.35) * (0.5 + intensity);
    float phase = t * 2.2 + u_bass * 1.5;
    vec2 flow = vec2(
      fbm(uv * 1.6 + vec2(phase, -phase * 0.7)) - 0.5,
      fbm(uv * 1.6 + vec2(-phase * 0.8, phase * 1.1)) - 0.5
    );
    flow += 0.85 * vec2(
      fbm(uv * 3.2 + vec2(phase * 1.6, phase * 0.4)) - 0.5,
      fbm(uv * 3.2 + vec2(-phase * 0.5, phase * 1.4)) - 0.5
    );
    flow.x += 0.55 * sin(uv.y * 14.0 + phase * 3.0 + fbm(uv * 2.0) * 4.0);
    flow.y += 0.4 * cos(uv.x * 10.0 - phase * 2.5) + 0.5 * (fbm(uv * 2.4 + phase) - 0.25);
    flow += u_beat * 0.75 * vec2(sin(uv.y * 12.0 + phase * 5.0), cos(uv.x * 9.0 - phase * 4.0));

    vec2 sampleUV = v_uv + melt * flow * 0.55;
    float blob = fbm(uv * 2.0 + flow * 0.5 + phase * 0.4);
    float lens = smoothstep(0.38, 0.8, blob) * melt;
    sampleUV += (v_uv - 0.5) * (-0.28 * lens);

    if (u_hasImage > 0.5) {
      col = sampleImg(sampleUV);
      float fringe = (0.008 + melt * 0.05) * intensity;
      float cr = sampleImg(sampleUV + vec2(fringe, 0.0)).r;
      float cb = sampleImg(sampleUV - vec2(fringe, 0.0)).b;
      col = vec3(cr, col.g, cb);
      float sheen = pow(smoothstep(0.3, 0.9, fbm(sampleUV * 4.5 + phase)), 1.8);
      col = mix(col, col * signal * 1.65, sheen * 0.55 * intensity);
      col += hot * sheen * (0.1 + u_beat * 0.25) * intensity;
      col += signal * pow(u_beat, 1.2) * 0.2 * intensity;
    } else {
      float body = smoothstep(0.28, 0.85, blob + flow.x * 0.15);
      float sheen = pow(smoothstep(0.35, 0.85, blob), 2.0);
      col = mix(ink, mid, body * intensity);
      col = mix(col, signal, sheen * intensity * pulse);
      col += hot * pow(body * pulse, 3.0) * 0.25;
    }
  }

  // --- Tunnel: zoom into a rushing corridor of the image ---
  else if (u_mode < 2.5) {
    float ang = atan(uv.y, uv.x);
    float rad = length(uv);
    float zoom = t * (0.35 + u_bass * 0.8) + u_beat * 0.15;
    float r = fract(log(rad + 0.08) * (2.2 + warp * 1.5) - zoom);
    vec2 mapped = vec2(ang / 6.2831853 + 0.5, r);
    mapped.x += 0.04 * warp * sin(r * 18.0 - t * 4.0);
    if (u_hasImage > 0.5) {
      col = sampleImg(mapped);
      float rim = smoothstep(0.0, 0.2, rad) * smoothstep(1.1, 0.35, rad);
      col *= 0.55 + 0.45 * rim;
      col += signal * pow(1.0 - fract(r + u_beat * 0.2), 6.0) * 0.35 * intensity;
    } else {
      float bands = abs(sin(r * 40.0));
      col = mix(ink, signal, (1.0 - bands) * intensity * pulse);
    }
  }

  // --- Chromatic: RGB split storm on the image ---
  else if (u_mode < 3.5) {
    float w = (0.004 + warp * 0.028) * (0.5 + intensity + u_beat);
    vec2 dir = normalize(uv + 0.0001);
    dir = vec2(dir.x, -dir.y);
    if (u_hasImage > 0.5) {
      float n = fbm(uv * 4.0 + t * 1.5);
      vec2 jitter = vec2((n - 0.5) * w * 2.2);
      float r = sampleImg(v_uv + dir * w + jitter).r;
      float g = sampleImg(v_uv + jitter * 0.4).g;
      float b = sampleImg(v_uv - dir * w - jitter).b;
      col = vec3(r, g, b);
      float flash = pow(u_beat, 1.2) * intensity;
      col = mix(col, col * signal * 1.3, flash * 0.25);
      col += hot * flash * 0.08;
    } else {
      float split = abs(sin(uv.x * 20.0 + t * 3.0));
      col = mix(vec3(0.8, 0.1, 0.2), vec3(0.1, 0.3, 0.9), split) * intensity;
    }
  }

  // --- Grid Warp: mesh over the image that bulges with bass ---
  else {
    float cells = 5.0 + warp * 12.0;
    float bulge = (0.045 + warp * 0.2) * intensity * (0.6 + u_bass * 1.2 + u_beat * 0.85);
    float rad = length(uv);
    vec2 dir = uv / max(rad, 0.001);
    float wave = sin(rad * (7.0 + warp * 6.0) - t * 2.8 - u_beat * 2.2);
    vec2 offset = dir * bulge * wave * smoothstep(1.35, 0.04, rad);
    offset += bulge * 0.4 * vec2(
      fbm(uv * 2.4 + vec2(t, -t * 0.6)) - 0.5,
      fbm(uv * 2.4 + vec2(-t * 0.7, t)) - 0.5
    );
    vec2 sampleUV = v_uv + offset;

    // Grid follows the same warp so lines stick to the mesh
    vec2 gridP = uv + offset;
    vec2 grid = abs(fract(gridP * cells) - 0.5);
    float lineW = 0.035 + warp * 0.02 + u_beat * 0.015;
    float line = 1.0 - smoothstep(0.0, lineW, min(grid.x, grid.y));
    float dots = 1.0 - smoothstep(0.0, 0.09, length(grid));
    float gridGlow = max(line, dots * 0.9) * intensity * pulse;

    if (u_hasImage > 0.5) {
      col = sampleImg(sampleUV);
      col = mix(col, col * (0.7 + signal * 1.1), gridGlow * 0.6);
      col += signal * gridGlow * (0.32 + u_beat * 0.5);
      col += hot * pow(gridGlow * (0.4 + u_beat), 2.0) * 0.22;
    } else {
      col = mix(ink, mid, 0.35 * intensity);
      col += signal * gridGlow;
      col += hot * pow(gridGlow, 3.0) * 0.2;
    }
  }

  if (u_hasImage > 0.5) {
    col = mix(clean, col, blend);
  }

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
};

/** Bump when the shader changes so the renderer drops a stale WebGL program. */
export const FIELD_SCENE_VERSION = 5;

/**
 * Image-driven WebGL scenes with simple intensity / warp / blend controls.
 */
export class ReactiveFieldScene {
  readonly version = FIELD_SCENE_VERSION;
  readonly canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext;
  private program: WebGLProgram;
  private texture: WebGLTexture;
  private uniforms: {
    res: WebGLUniformLocation | null;
    time: WebGLUniformLocation | null;
    beat: WebGLUniformLocation | null;
    bass: WebGLUniformLocation | null;
    volume: WebGLUniformLocation | null;
    image: WebGLUniformLocation | null;
    hasImage: WebGLUniformLocation | null;
    mode: WebGLUniformLocation | null;
    intensity: WebGLUniformLocation | null;
    warp: WebGLUniformLocation | null;
    blend: WebGLUniformLocation | null;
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

    const texture = gl.createTexture();
    if (!texture) throw new Error("WebGL texture failed");
    this.texture = texture;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

    this.uniforms = {
      res: gl.getUniformLocation(program, "u_res"),
      time: gl.getUniformLocation(program, "u_time"),
      beat: gl.getUniformLocation(program, "u_beat"),
      bass: gl.getUniformLocation(program, "u_bass"),
      volume: gl.getUniformLocation(program, "u_volume"),
      image: gl.getUniformLocation(program, "u_image"),
      hasImage: gl.getUniformLocation(program, "u_hasImage"),
      mode: gl.getUniformLocation(program, "u_mode"),
      intensity: gl.getUniformLocation(program, "u_intensity"),
      warp: gl.getUniformLocation(program, "u_warp"),
      blend: gl.getUniformLocation(program, "u_blend"),
    };
  }

  render(
    width: number,
    height: number,
    time: number,
    audio: AudioFrame,
    source: CanvasImageSource | null,
    scene: SceneSettings,
  ) {
    const { gl, canvas } = this;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }

    gl.useProgram(this.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    if (source) {
      // Flip on upload so canvas top matches WebGL's bottom-left texture origin.
      // Source canvas is upload-only (not the editor frameCopy) so FLIP_Y can't invert Black/Glow.
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source as TexImageSource);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    }
    gl.uniform1i(this.uniforms.image, 0);
    gl.uniform1f(this.uniforms.hasImage, source ? 1 : 0);
    gl.uniform2f(this.uniforms.res, width, height);
    gl.uniform1f(this.uniforms.time, time);
    gl.uniform1f(this.uniforms.beat, audio.beat);
    gl.uniform1f(this.uniforms.bass, audio.bass);
    gl.uniform1f(this.uniforms.volume, audio.volume);
    gl.uniform1f(this.uniforms.mode, MODE_INDEX[scene.type] ?? 0);
    gl.uniform1f(this.uniforms.intensity, scene.intensity / 100);
    gl.uniform1f(this.uniforms.warp, scene.warp / 100);
    gl.uniform1f(this.uniforms.blend, scene.blend / 100);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
}
