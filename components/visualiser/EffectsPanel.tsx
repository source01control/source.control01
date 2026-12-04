"use client";

import { useState } from "react";
import { Label, SelectField, Slider, Switch } from "./controls";
import { CATEGORY_LABELS, createEffect, EFFECTS, EFFECTS_BY_ID } from "./effects";
import { AUDIO_LINK_LABELS, type AudioLink, type EffectCategory, type EffectInstance } from "./types";
import styles from "./visualiser.module.css";

type Props = {
  title: string;
  emptyHint: string;
  effects: EffectInstance[];
  onChange: (effects: EffectInstance[]) => void;
};

const LINK_OPTIONS = (Object.keys(AUDIO_LINK_LABELS) as AudioLink[]).map((value) => ({
  value,
  label: AUDIO_LINK_LABELS[value],
}));

export function EffectsStack({ title, emptyHint, effects, onChange }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const updateEffect = (uid: string, patch: Partial<EffectInstance>) =>
    onChange(effects.map((effect) => (effect.uid === uid ? { ...effect, ...patch } : effect)));

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= effects.length) return;
    const next = effects.slice();
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const add = (effectId: string) => {
    const effect = createEffect(effectId);
    onChange([...effects, effect]);
    setOpen(effect.uid);
    setAdding(false);
  };

  const categories = Object.keys(CATEGORY_LABELS) as EffectCategory[];

  return (
    <section className={styles.stack}>
      <div className={styles.fieldRow}>
        <Label>{title}</Label>
        <button type="button" className={styles.textButton} onClick={() => setAdding((a) => !a)}>
          {adding ? "Close" : "+ Add effect"}
        </button>
      </div>

      {adding && (
        <div className={styles.addMenu}>
          {categories.map((category) => (
            <div key={category} className={styles.addGroup}>
              <span className={styles.addGroupLabel}>{CATEGORY_LABELS[category]}</span>
              {EFFECTS.filter((def) => def.category === category).map((def) => (
                <button key={def.id} type="button" className={styles.addItem} onClick={() => add(def.id)}>
                  <span>{def.name}</span>
                  <span className={styles.addItemDetail}>{def.description}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      {effects.length === 0 && !adding && <p className={styles.hint}>{emptyHint}</p>}

      <ol className={styles.effectList}>
        {effects.map((effect, index) => {
          const def = EFFECTS_BY_ID[effect.effectId];
          if (!def) return null;
          const isOpen = open === effect.uid;
          return (
            <li key={effect.uid} className={effect.enabled ? styles.effect : styles.effectDisabled}>
              <div className={styles.effectHeader}>
                <button type="button" className={styles.effectTitle} onClick={() => setOpen(isOpen ? null : effect.uid)}>
                  <span className={styles.caret}>{isOpen ? "▾" : "▸"}</span>
                  <span>{def.name}</span>
                  {effect.link !== "none" && <span className={styles.linkBadge}>{AUDIO_LINK_LABELS[effect.link]}</span>}
                </button>
                <Switch
                  checked={effect.enabled}
                  onChange={(enabled) => updateEffect(effect.uid, { enabled })}
                  title={effect.enabled ? "Turn off" : "Turn on"}
                />
              </div>

              {isOpen && (
                <div className={styles.effectBody}>
                  <p className={styles.hint}>{def.description}</p>
                  {def.params.map((param) =>
                    param.options ? (
                      <SelectField
                        key={param.key}
                        label={param.label}
                        value={effect.params[param.key] ?? param.default}
                        options={param.options.map((label, value) => ({ value, label }))}
                        onChange={(value) => updateEffect(effect.uid, { params: { ...effect.params, [param.key]: value } })}
                      />
                    ) : (
                      <Slider
                        key={param.key}
                        label={param.label}
                        value={effect.params[param.key] ?? param.default}
                        min={param.min}
                        max={param.max}
                        step={param.step}
                        onChange={(value) => updateEffect(effect.uid, { params: { ...effect.params, [param.key]: value } })}
                      />
                    ),
                  )}
                  <SelectField
                    label="Reacts to"
                    value={effect.link}
                    options={LINK_OPTIONS}
                    onChange={(link) => updateEffect(effect.uid, { link })}
                  />
                  <div className={styles.effectActions}>
                    <button type="button" className={styles.textButton} onClick={() => move(index, -1)} disabled={index === 0}>
                      Move up
                    </button>
                    <button
                      type="button"
                      className={styles.textButton}
                      onClick={() => move(index, 1)}
                      disabled={index === effects.length - 1}
                    >
                      Move down
                    </button>
                    <button
                      type="button"
                      className={styles.textButtonDanger}
                      onClick={() => onChange(effects.filter((e) => e.uid !== effect.uid))}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
