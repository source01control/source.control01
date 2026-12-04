import { useSyncExternalStore } from "react";

export type Clock = {
  get: () => number;
  set: (time: number) => void;
  subscribe: (listener: () => void) => () => void;
};

export function createClock(): Clock {
  let time = 0;
  const listeners = new Set<() => void>();
  return {
    get: () => time,
    set: (next) => {
      if (next === time) return;
      time = next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function useClockTime(clock: Clock) {
  return useSyncExternalStore(clock.subscribe, clock.get, clock.get);
}

export function formatTime(seconds: number) {
  const s = Math.max(0, seconds);
  const minutes = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const frames = Math.floor((s % 1) * 30);
  return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}:${String(frames).padStart(2, "0")}`;
}
