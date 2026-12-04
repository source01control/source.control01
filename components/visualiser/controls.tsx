"use client";

import type { ReactNode } from "react";
import styles from "./visualiser.module.css";

export function Label({ children }: { children: ReactNode }) {
  return <span className={styles.label}>{children}</span>;
}

type SliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
};

export function Slider({ label, value, min, max, step = 1, suffix = "", onChange }: SliderProps) {
  const decimals = step < 1 ? 1 : 0;
  return (
    <label className={styles.field}>
      <span className={styles.fieldRow}>
        <span className={styles.fieldLabel}>{label}</span>
        <span className={styles.fieldValue}>
          {value.toFixed(decimals)}
          {suffix}
        </span>
      </span>
      <input
        className={styles.slider}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

type SelectProps<T extends string | number> = {
  label?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
};

export function SelectField<T extends string | number>({ label, value, options, onChange }: SelectProps<T>) {
  const select = (
    <select
      className={styles.select}
      value={String(value)}
      onChange={(event) => {
        const match = options.find((option) => String(option.value) === event.target.value);
        if (match) onChange(match.value);
      }}
    >
      {options.map((option) => (
        <option key={String(option.value)} value={String(option.value)}>
          {option.label}
        </option>
      ))}
    </select>
  );
  if (!label) return select;
  return (
    <label className={styles.field}>
      <span className={styles.fieldLabel}>{label}</span>
      {select}
    </label>
  );
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className={styles.segmented}>
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          className={option.value === value ? styles.segmentActive : styles.segment}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, title }: { checked: boolean; onChange: (checked: boolean) => void; title?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      title={title}
      className={checked ? styles.switchOn : styles.switch}
      onClick={() => onChange(!checked)}
    >
      <span className={styles.switchThumb} />
    </button>
  );
}
