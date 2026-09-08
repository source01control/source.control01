"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const MESSAGE = "coming soon";
const TYPE_INTERVAL_MS = 95;
const START_DELAY_MS = 280;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function StoreComingSoon() {
  const [typed, setTyped] = useState("");
  const [cursorOn, setCursorOn] = useState(true);
  const [ready, setReady] = useState(false);

  const done = typed.length >= MESSAGE.length;

  useEffect(() => {
    if (prefersReducedMotion()) {
      setTyped(MESSAGE);
      setReady(true);
      return;
    }

    setTyped("");
    setReady(false);
    const start = window.setTimeout(() => setReady(true), START_DELAY_MS);
    return () => window.clearTimeout(start);
  }, []);

  useEffect(() => {
    if (!ready) return;

    const blink = window.setInterval(() => {
      setCursorOn((value) => !value);
    }, 480);

    return () => window.clearInterval(blink);
  }, [ready]);

  useEffect(() => {
    if (!ready || done) return;

    const typeTimer = window.setTimeout(() => {
      setTyped(MESSAGE.slice(0, typed.length + 1));
    }, TYPE_INTERVAL_MS);

    return () => window.clearTimeout(typeTimer);
  }, [ready, typed, done]);

  return (
    <p
      className="tech-two-white-rabbit__message store-page__coming-soon"
      aria-label={MESSAGE}
    >
      <span>{typed}</span>
      <span
        className={cn(
          "tech-two-white-rabbit__cursor",
          !cursorOn && "tech-two-white-rabbit__cursor--off"
        )}
        aria-hidden="true"
      >
        ▌
      </span>
    </p>
  );
}
