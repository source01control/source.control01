import type { AudioFrame, SceneSettings } from "../types";

const SRC = "/videos/matrix-code.mp4";

/**
 * Looping Matrix rain clip used as a scene background.
 * Scale zooms, Intensity sets brightness, Warp sets playback speed.
 */
export class MatrixVideoScene {
  readonly canvas: HTMLCanvasElement;
  private video: HTMLVideoElement;

  constructor() {
    this.canvas = document.createElement("canvas");
    const video = document.createElement("video");
    video.src = SRC;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "auto";
    video.crossOrigin = "anonymous";
    this.video = video;
    void video.play().catch(() => {
      // Autoplay can wait until the first user gesture; render retries play.
    });
  }

  render(width: number, height: number, time: number, audio: AudioFrame, scene: SceneSettings) {
    const { canvas, video } = this;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const g = canvas.getContext("2d");
    if (!g) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.filter = "none";
    g.fillStyle = "#000";
    g.fillRect(0, 0, width, height);

    if (video.readyState < 2 || !video.videoWidth) {
      void video.play().catch(() => undefined);
      return;
    }

    const warp = Math.max(0, Math.min(1, scene.warp / 100));
    const rate = 0.4 + warp * 1.6;
    if (Math.abs(video.playbackRate - rate) > 0.04) video.playbackRate = rate;

    const duration = video.duration || 15;
    const target = ((time * rate) % duration + duration) % duration;
    if (Math.abs(video.currentTime - target) > 0.35) {
      try {
        video.currentTime = target;
      } catch {
        // Seek can throw before metadata is fully ready.
      }
    }
    if (video.paused) void video.play().catch(() => undefined);

    const intensity = Math.max(0, Math.min(1, scene.intensity / 100));
    const zoom = Math.max(0.25, (scene.scale ?? 100) / 100);
    const cover = Math.max(width / video.videoWidth, height / video.videoHeight) * zoom;
    const dw = video.videoWidth * cover;
    const dh = video.videoHeight * cover;
    const kick = (audio.beat || 0) * warp * height * 0.02;

    g.filter = `brightness(${0.55 + intensity * 1.15}) contrast(${1 + intensity * 0.4}) saturate(${0.7 + intensity * 0.6})`;
    g.drawImage(video, (width - dw) / 2, (height - dh) / 2 + kick, dw, dh);
    g.filter = "none";
  }
}
