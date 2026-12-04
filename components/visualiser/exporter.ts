import { getAudioContext, sampleAudio, type AudioAnalysis } from "./audio";
import { Renderer, type Assets, type FontFamilies } from "./renderer";
import { ASPECT_SIZES, type Project } from "./types";

const FPS = 30;
const AUDIO_FADE_OUT = 0.4;

const MIME_TYPES = [
  "video/mp4;codecs=avc1.640028,mp4a.40.2",
  "video/mp4;codecs=avc1,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];

export function pickMimeType() {
  if (typeof MediaRecorder === "undefined") return null;
  return MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? null;
}

export function canExportMp4() {
  return pickMimeType()?.startsWith("video/mp4") ?? false;
}

type ExportOptions = {
  project: Project;
  assets: Assets;
  fonts: FontFamilies;
  audio: AudioAnalysis | null;
  onProgress: (fraction: number) => void;
  signal: AbortSignal;
};

/**
 * Records the clip in real time: a 15 second clip takes about 15 seconds.
 * The tab must stay visible, as browsers pause rendering in background tabs.
 */
export async function exportVideo({ project, assets, fonts, audio, onProgress, signal }: ExportOptions) {
  const mimeType = pickMimeType();
  if (!mimeType) throw new Error("This browser can't record video. Try Chrome or Edge.");

  const { width, height } = ASPECT_SIZES[project.aspect];
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const renderer = new Renderer(canvas);
  const duration = project.duration;

  renderer.render(project, assets, fonts, 0, sampleAudio(audio, project.audioStart));

  const stream = canvas.captureStream(FPS);
  const ac = getAudioContext();
  await ac.resume();

  let source: AudioBufferSourceNode | null = null;
  let gain: GainNode | null = null;
  if (audio) {
    const destination = ac.createMediaStreamDestination();
    gain = ac.createGain();
    source = ac.createBufferSource();
    source.buffer = audio.buffer;
    source.connect(gain).connect(destination);
    destination.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
  }

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 12_000_000,
    audioBitsPerSecond: 256_000,
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };
  const stopped = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  recorder.start(250);
  const startAt = ac.currentTime + 0.15;
  if (source && gain) {
    gain.gain.setValueAtTime(1, startAt + duration - AUDIO_FADE_OUT);
    gain.gain.linearRampToValueAtTime(0, startAt + duration);
    source.start(startAt, project.audioStart, duration);
  }

  await new Promise<void>((resolve) => {
    const tick = () => {
      if (signal.aborted) return resolve();
      const elapsed = ac.currentTime - startAt;
      if (elapsed >= duration) return resolve();
      const time = Math.max(0, elapsed);
      renderer.render(project, assets, fonts, time, sampleAudio(audio, project.audioStart + time));
      onProgress(time / duration);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  try {
    source?.stop();
  } catch {
    // Already stopped.
  }
  recorder.stop();
  await stopped;
  stream.getTracks().forEach((track) => track.stop());

  if (signal.aborted) return null;
  onProgress(1);
  return {
    blob: new Blob(chunks, { type: mimeType.split(";")[0] }),
    extension: mimeType.startsWith("video/mp4") ? "mp4" : "webm",
  };
}
