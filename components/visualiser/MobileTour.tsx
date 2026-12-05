"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ReactiveFieldScene } from "./scenes/reactive-field";
import { DEFAULT_SCENE } from "./types";
import styles from "./visualiser.module.css";

type Props = {
  brand: ReactNode;
};

/** Phone landing: live scene strip + recorded desktop tour + desktop CTA. */
export function MobileTour({ brand }: Props) {
  const liveRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [tourKey, setTourKey] = useState(0);

  useEffect(() => {
    const canvas = liveRef.current;
    if (!canvas) return;

    let scene: ReactiveFieldScene;
    try {
      scene = new ReactiveFieldScene();
    } catch {
      return;
    }

    const start = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const t = (now - start) / 1000;
      const beat = Math.max(0, Math.sin(t * Math.PI * 2) ** 8);
      const bass = 0.35 + 0.35 * Math.sin(t * 1.7);
      const width = 540;
      const height = 960;
      scene.render(width, height, t, { beat, bass, volume: 0.4 + beat * 0.3 }, {
        ...DEFAULT_SCENE,
        type: "liquid",
        intensity: 72,
        warp: 60,
        blend: 85,
        scale: 100,
      });
      const ctx = canvas.getContext("2d");
      if (ctx) {
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        ctx.drawImage(scene.canvas, 0, 0);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const replay = () => {
    setTourKey((k) => k + 1);
    requestAnimationFrame(() => {
      const video = videoRef.current;
      if (!video) return;
      video.currentTime = 0;
      void video.play();
    });
  };

  return (
    <div className={styles.mobileTour}>
      <div className={styles.mobileTourBrand}>{brand}</div>

      <section className={styles.mobileLive}>
        <canvas ref={liveRef} className={styles.mobileLiveCanvas} aria-label="Live scene preview" />
        <p className={styles.mobileLiveCaption}>Live scene — Liquid, beat-reactive</p>
      </section>

      <section className={styles.mobileTourVideoWrap}>
        <video
          key={tourKey}
          ref={videoRef}
          className={styles.mobileTourVideo}
          autoPlay
          muted
          playsInline
          loop
          poster="/images/releases/SCTRL005-tour.jpg"
          controls={false}
        >
          <source src="/videos/visualiser-tour.webm" type="video/webm" />
          <source src="/videos/visualiser-tour.mp4" type="video/mp4" />
        </video>
        <p className={styles.mobileTourCaption}>Desktop tour — upload, scenes, transport, export</p>
      </section>

      <div className={styles.mobileTourActions}>
        <p className={styles.mobileTourLead}>Make yours on a laptop or desktop browser.</p>
        <button type="button" className={styles.mobileTourReplay} onClick={replay}>
          Watch again
        </button>
        <Link href="/" className={styles.textButton}>
          Back to Source Control
        </Link>
      </div>
    </div>
  );
}
