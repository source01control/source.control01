import type { AudioFrame } from "./types";

export type AudioAnalysis = {
  buffer: AudioBuffer;
  fileName: string;
  duration: number;
  /** Analysis frames per second. */
  fps: number;
  volume: Float32Array;
  bass: Float32Array;
  beat: Float32Array;
  /** Raw peak level per analysis frame, for drawing the waveform. */
  peaks: Float32Array;
  /** Detected beat times in seconds. */
  onsets: number[];
  bpm: number | null;
};

const ANALYSIS_FPS = 100;
const BEAT_DECAY_SECONDS = 0.14;
const FALLBACK_BPM = 120;

let sharedContext: AudioContext | null = null;

export function getAudioContext() {
  if (!sharedContext || sharedContext.state === "closed") {
    sharedContext = new AudioContext();
  }
  return sharedContext;
}

export async function loadAudioFile(file: File): Promise<AudioAnalysis> {
  const data = await file.arrayBuffer();
  const buffer = await getAudioContext().decodeAudioData(data);
  return analyseBuffer(buffer, file.name);
}

function percentile(values: Float32Array, p: number) {
  const sorted = Array.from(values).sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] || 1;
}

function normalise(values: Float32Array, p = 0.98) {
  const ceiling = percentile(values, p) || 1;
  for (let i = 0; i < values.length; i++) values[i] = Math.min(1, values[i] / ceiling);
}

/** Fast attack, slow release, so visuals snap on hits and ease off after. */
function envelope(values: Float32Array, release: number) {
  let level = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    level = v > level ? v : level * release + v * (1 - release);
    values[i] = level;
  }
}

export function analyseBuffer(buffer: AudioBuffer, fileName: string): AudioAnalysis {
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const channels = buffer.numberOfChannels;

  const mono = new Float32Array(length);
  for (let c = 0; c < channels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) mono[i] += data[i] / channels;
  }

  // Two passes of a one-pole low-pass at ~150 Hz isolate the kick and sub.
  const a = Math.exp((-2 * Math.PI * 150) / sampleRate);
  const low = new Float32Array(length);
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < length; i++) {
    y1 = (1 - a) * mono[i] + a * y1;
    y2 = (1 - a) * y1 + a * y2;
    low[i] = y2;
  }

  const hop = Math.floor(sampleRate / ANALYSIS_FPS);
  const frames = Math.ceil(length / hop);
  const volume = new Float32Array(frames);
  const bassRaw = new Float32Array(frames);
  const peaks = new Float32Array(frames);

  for (let f = 0; f < frames; f++) {
    const start = f * hop;
    const end = Math.min(length, start + hop);
    let sum = 0;
    let lowSum = 0;
    let peak = 0;
    for (let i = start; i < end; i++) {
      const s = mono[i];
      sum += s * s;
      lowSum += low[i] * low[i];
      const abs = s < 0 ? -s : s;
      if (abs > peak) peak = abs;
    }
    const n = Math.max(1, end - start);
    volume[f] = Math.sqrt(sum / n);
    bassRaw[f] = Math.sqrt(lowSum / n);
    peaks[f] = peak;
  }

  normalise(peaks, 0.995);
  normalise(volume);
  normalise(bassRaw);

  const onsets = detectOnsets(bassRaw);
  const beat = new Float32Array(frames);
  let next = 0;
  let last = -Infinity;
  for (let f = 0; f < frames; f++) {
    const t = f / ANALYSIS_FPS;
    while (next < onsets.length && onsets[next] <= t) last = onsets[next++];
    beat[f] = Math.exp(-(t - last) / BEAT_DECAY_SECONDS);
  }

  const bass = bassRaw.slice();
  envelope(bass, 0.9);
  envelope(volume, 0.9);

  return {
    buffer,
    fileName,
    duration: buffer.duration,
    fps: ANALYSIS_FPS,
    volume,
    bass,
    beat,
    peaks,
    onsets,
    bpm: estimateBpm(onsets),
  };
}

function detectOnsets(energy: Float32Array) {
  const onsets: number[] = [];
  const window = Math.round(ANALYSIS_FPS * 0.6);
  const minGap = 0.22;
  let lastOnset = -Infinity;
  let runningSum = 0;

  for (let i = 0; i < energy.length; i++) {
    runningSum += energy[i];
    if (i >= window) runningSum -= energy[i - window];
    const mean = runningSum / Math.min(i + 1, window);
    const prev = energy[i - 1] ?? 0;
    const nextValue = energy[i + 1] ?? 0;
    const isPeak = energy[i] >= prev && energy[i] >= nextValue;
    const rise = energy[i] - (energy[i - 3] ?? 0);
    const t = i / ANALYSIS_FPS;
    if (isPeak && energy[i] > 0.25 && energy[i] > mean * 1.25 && rise > 0.08 && t - lastOnset >= minGap) {
      onsets.push(t);
      lastOnset = t;
    }
  }
  return onsets;
}

function estimateBpm(onsets: number[]) {
  if (onsets.length < 8) return null;
  const votes = new Map<number, number>();
  for (let i = 1; i < onsets.length; i++) {
    let interval = onsets[i] - onsets[i - 1];
    if (interval <= 0) continue;
    while (interval < 60 / 180) interval *= 2;
    while (interval > 60 / 70) interval /= 2;
    const bpm = Math.round(60 / interval);
    votes.set(bpm, (votes.get(bpm) ?? 0) + 1);
  }
  let best: number | null = null;
  let bestScore = 0;
  for (const [bpm, count] of votes) {
    const score = count + (votes.get(bpm - 1) ?? 0) * 0.5 + (votes.get(bpm + 1) ?? 0) * 0.5;
    if (score > bestScore) {
      bestScore = score;
      best = bpm;
    }
  }
  return best;
}

/** Start time of the section with the most sustained bass energy, snapped to a beat. */
export function findDrop(analysis: AudioAnalysis, duration: number) {
  const window = Math.round(duration * analysis.fps);
  const energy = analysis.bass;
  if (energy.length <= window) return 0;
  let sum = 0;
  for (let i = 0; i < window; i++) sum += energy[i];
  let best = sum;
  let bestStart = 0;
  for (let i = window; i < energy.length; i++) {
    sum += energy[i] - energy[i - window];
    if (sum > best) {
      best = sum;
      bestStart = i - window + 1;
    }
  }
  const start = bestStart / analysis.fps;
  const nearest = analysis.onsets.reduce(
    (closest, t) => (Math.abs(t - start) < Math.abs(closest - start) ? t : closest),
    start,
  );
  const snapped = Math.abs(nearest - start) < 1 ? nearest : start;
  return Math.max(0, Math.min(analysis.duration - duration, snapped));
}

/** Audio values at a point in the track. Without a track, fakes a steady 120 BPM beat. */
export function sampleAudio(analysis: AudioAnalysis | null, trackTime: number): AudioFrame {
  if (!analysis) {
    const beatLength = 60 / FALLBACK_BPM;
    const sinceBeat = ((trackTime % beatLength) + beatLength) % beatLength;
    const beat = Math.exp(-sinceBeat / BEAT_DECAY_SECONDS);
    return { beat, bass: 0.35 + 0.65 * beat, volume: 0.6 + 0.3 * beat };
  }
  const index = Math.max(0, Math.min(analysis.beat.length - 1, Math.floor(trackTime * analysis.fps)));
  return {
    beat: analysis.beat[index],
    bass: analysis.bass[index],
    volume: analysis.volume[index],
  };
}

/** Beat times inside a window, relative to the window start. Falls back to the 120 BPM grid. */
export function beatsInRange(analysis: AudioAnalysis | null, start: number, duration: number) {
  if (!analysis) {
    const beatLength = 60 / FALLBACK_BPM;
    const result: number[] = [];
    for (let t = 0; t < duration; t += beatLength) result.push(t);
    return result;
  }
  return analysis.onsets.filter((t) => t >= start && t < start + duration).map((t) => t - start);
}
