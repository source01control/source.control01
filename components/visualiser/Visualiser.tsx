"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { findDrop, getAudioContext, loadAudioFile, sampleAudio, type AudioAnalysis } from "./audio";
import { createClock, formatTime, useClockTime, type Clock } from "./clock";
import { Segmented } from "./controls";
import { canExportMp4, exportVideo } from "./exporter";
import { createLayer, createTextLayer } from "./layers";
import { LeftPanel } from "./LeftPanel";
import { buildPresetEffects, PRESETS, type Preset } from "./presets";
import { Renderer, resolveFontFamilies, type Artwork, type Assets, type FontFamilies } from "./renderer";
import { RightPanel } from "./RightPanel";
import { MobileTour } from "./MobileTour";
import { assetsToStored, fileToStored, loadAutosave, saveAutosave } from "./storage";
import { Timeline } from "./Timeline";
import { ASPECT_SIZES, DEFAULT_SCENE, type AspectRatio, type ImageLayer, type Project, type Selection } from "./types";
import styles from "./visualiser.module.css";

/** Editor draws at half export resolution for speed; Preview uses full size. */
const EDITOR_SCALE = 0.5;

type ExportState =
  | { status: "idle" }
  | { status: "recording"; progress: number }
  | { status: "done"; url: string; fileName: string; extension: string }
  | { status: "error"; message: string };

function createInitialProject(): Project {
  return {
    name: "Untitled promo",
    aspect: "9:16",
    duration: 15,
    audioStart: 0,
    background: "black",
    scene: { ...DEFAULT_SCENE },
    layers: [],
    textLayers: [],
    frameEffects: [],
    presetId: null,
  };
}

async function loadImage(src: string, name: string): Promise<Artwork> {
  const image = new Image();
  image.src = src;
  await image.decode();
  return { source: image, width: image.naturalWidth, height: image.naturalHeight, name };
}

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "promo";
}

function stripExtension(name: string) {
  return name.replace(/\.[^.]+$/, "");
}

let assetCounter = 0;

export function Visualiser() {
  const [project, setProject] = useState<Project>(createInitialProject);
  const [assets, setAssets] = useState<Assets>({});
  const [selection, setSelection] = useState<Selection>({ kind: "frame" });
  const [audio, setAudio] = useState<AudioAnalysis | null>(null);
  const [audioStatus, setAudioStatus] = useState<string | null>(null);
  const [fonts, setFonts] = useState<FontFamilies | null>(null);
  const [playing, setPlaying] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [exportState, setExportState] = useState<ExportState>({ status: "idle" });
  const [mp4, setMp4] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [autosaveLabel, setAutosaveLabel] = useState<string | null>(null);
  const clock = useMemo(() => createClock(), []);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const beatLightRef = useRef<HTMLSpanElement>(null);
  const exportAbort = useRef<AbortController | null>(null);
  const dirty = useRef(true);
  const audioFileRef = useRef<File | null>(null);
  const live = useRef({ project, assets, audio, fonts, playing, selection, previewing });
  live.current = { project, assets, audio, fonts, playing, selection, previewing };

  const playback = useRef<{ source: AudioBufferSourceNode | null; startedAt: number; usesAudio: boolean }>({
    source: null,
    startedAt: 0,
    usesAudio: false,
  });

  const update = useCallback((patch: Partial<Project> | ((p: Project) => Partial<Project>)) => {
    setProject((p) => ({ ...p, ...(typeof patch === "function" ? patch(p) : patch) }));
  }, []);

  const updateLayer = useCallback(
    (id: string, patch: Partial<ImageLayer>) =>
      update((p) => ({ layers: p.layers.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)) })),
    [update],
  );

  const updateTextLayer = useCallback(
    (id: string, patch: Partial<Project["textLayers"][number]>) =>
      update((p) => ({ textLayers: p.textLayers.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)) })),
    [update],
  );

  const addTextLayer = useCallback(() => {
    const layer = createTextLayer(live.current.project.duration);
    update((p) => ({ textLayers: [...p.textLayers, layer] }));
    setSelection({ kind: "text", id: layer.id });
  }, [update]);

  const removeTextLayer = useCallback(
    (id: string) => {
      update((p) => ({ textLayers: p.textLayers.filter((layer) => layer.id !== id) }));
      setSelection((current) => (current.kind === "text" && current.id === id ? { kind: "frame" } : current));
    },
    [update],
  );

  useEffect(() => {
    dirty.current = true;
  }, [project, assets, audio, fonts, selection, previewing]);

  // Restore the last session from IndexedDB before enabling autosave.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const snap = await loadAutosave();
      if (cancelled) return;
      if (snap) {
        setProject(snap.project);
        setSelection(snap.selection ?? { kind: "frame" });
        const nextAssets: Assets = {};
        for (const image of snap.images) {
          try {
            const blob = new Blob([image.buffer], { type: image.type || "image/png" });
            const url = URL.createObjectURL(blob);
            nextAssets[image.id] = await loadImage(url, image.name);
          } catch {
            // Skip a broken image.
          }
        }
        if (!cancelled) setAssets(nextAssets);
        if (snap.audio) {
          const file = new File([snap.audio.buffer], snap.audio.name, {
            type: snap.audio.type || "audio/mpeg",
          });
          audioFileRef.current = file;
          try {
            const analysis = await loadAudioFile(file);
            if (!cancelled) setAudio(analysis);
          } catch {
            audioFileRef.current = null;
          }
        }
      }
      if (!cancelled) setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced autosave of project + media so refresh doesn't wipe work.
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const images = await assetsToStored(assets);
          const audioStored = audioFileRef.current ? await fileToStored(audioFileRef.current) : null;
          await saveAutosave({
            project,
            selection,
            images,
            audio: audio && audioStored ? audioStored : null,
          });
          setAutosaveLabel("Autosaved");
          window.setTimeout(() => setAutosaveLabel(null), 1600);
        } catch {
          // Ignore quota / private-mode failures; editing still works.
        }
      })();
    }, 600);
    return () => window.clearTimeout(timer);
  }, [hydrated, project, assets, audio, selection]);

  // Size the buffer once on mount; the rAF loop keeps it in sync after that.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width, height } = ASPECT_SIZES[live.current.project.aspect];
    canvas.width = Math.round(width * EDITOR_SCALE);
    canvas.height = Math.round(height * EDITOR_SCALE);
    dirty.current = true;
  }, []);

  useEffect(() => {
    setMp4(canExportMp4());
    let cancelled = false;
    Promise.all([
      document.fonts.load('40px "White Rabbit Visualiser"').catch(() => null),
      document.fonts.ready,
    ]).then(() => {
      if (cancelled) return;
      setFonts(resolveFontFamilies());
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const stopSource = () => {
    const { source } = playback.current;
    if (source) {
      source.onended = null;
      try {
        source.stop();
      } catch {
        // Already stopped.
      }
    }
    playback.current.source = null;
  };

  const startPlayback = useCallback(
    (from: number) => {
      stopSource();
      const { audio: track, project: p } = live.current;
      const offset = Math.max(0, Math.min(from, p.duration - 0.01));
      if (track) {
        const ac = getAudioContext();
        void ac.resume();
        const source = ac.createBufferSource();
        source.buffer = track.buffer;
        source.connect(ac.destination);
        source.start(0, p.audioStart + offset, p.duration - offset);
        playback.current = { source, startedAt: ac.currentTime - offset, usesAudio: true };
      } else {
        playback.current = { source: null, startedAt: performance.now() / 1000 - offset, usesAudio: false };
      }
      clock.set(offset);
    },
    [clock],
  );

  const play = useCallback(() => {
    startPlayback(clock.get() >= live.current.project.duration - 0.05 ? 0 : clock.get());
    setPlaying(true);
  }, [clock, startPlayback]);

  const pause = useCallback(() => {
    stopSource();
    setPlaying(false);
  }, []);

  const stop = useCallback(() => {
    stopSource();
    setPlaying(false);
  }, []);

  const goToStart = useCallback(() => {
    stopSource();
    setPlaying(false);
    clock.set(0);
    dirty.current = true;
  }, [clock]);

  const seek = useCallback(
    (time: number) => {
      const t = Math.max(0, Math.min(time, live.current.project.duration - 0.01));
      clock.set(t);
      dirty.current = true;
      if (live.current.playing) startPlayback(t);
    },
    [clock, startPlayback],
  );

  useEffect(() => {
    if (clock.get() > project.duration) clock.set(0);
    if (live.current.playing) startPlayback(clock.get());
  }, [project.audioStart, project.duration, audio, clock, startPlayback]);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const { project: p, assets: images, audio: track, fonts: families, playing: isPlaying, previewing: isPreview } =
        live.current;
      if (isPlaying) {
        const now = playback.current.usesAudio ? getAudioContext().currentTime : performance.now() / 1000;
        let t = now - playback.current.startedAt;
        if (t >= p.duration) {
          startPlayback(0);
          t = 0;
        }
        clock.set(t);
        dirty.current = true;
      }
      const canvas = canvasRef.current;
      if (dirty.current && canvas && families) {
        // Resize in the same frame as the draw so Preview never flashes a cleared buffer.
        const scale = isPreview ? 1 : EDITOR_SCALE;
        const { width: aw, height: ah } = ASPECT_SIZES[p.aspect];
        const tw = Math.round(aw * scale);
        const th = Math.round(ah * scale);
        if (canvas.width !== tw || canvas.height !== th) {
          canvas.width = tw;
          canvas.height = th;
        }
        const frame = sampleAudio(track, p.audioStart + clock.get());
        rendererFor(canvas).render(p, images, families, clock.get(), frame);
        if (beatLightRef.current) beatLightRef.current.style.opacity = String(0.15 + frame.beat * 0.85);
        dirty.current = false;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const onResize = () => {
      dirty.current = true;
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      stopSource();
    };
  }, [clock, startPlayback]);

  const addImages = useCallback(
    async (files: File[]) => {
      const images = files.filter((file) => file.type.startsWith("image/"));
      const file = images[0];
      if (!file) return;

      const url = URL.createObjectURL(file);
      let loaded: { id: string; art: Artwork } | null = null;
      try {
        assetCounter += 1;
        loaded = { id: `asset-${Date.now().toString(36)}-${assetCounter}`, art: await loadImage(url, file.name) };
      } catch {
        URL.revokeObjectURL(url);
      }

      if (!loaded) {
        if (images.length) alert("That image couldn't be opened. Try a PNG, JPG or WEBP.");
        return;
      }

      const { id: newAssetId, art: newArt } = loaded;
      const { project: p, assets: currentAssets } = live.current;
      const currentLayer = p.layers[p.layers.length - 1];
      if (currentLayer) {
        const oldAssetId = currentLayer.assetId;
        const oldArt = currentAssets[oldAssetId];
        update({
          layers: [
            {
              ...currentLayer,
              assetId: newAssetId,
              name: stripExtension(newArt.name),
              fit: "cover",
              x: 50,
              y: 50,
              scale: 100,
              rotation: 0,
              opacity: 100,
              blend: "normal",
              start: 0,
              end: p.duration,
            },
          ],
        });
        setAssets((current) => {
          const next = { ...current, [newAssetId]: newArt };
          delete next[oldAssetId];
          return next;
        });
        if (oldArt?.source.src.startsWith("blob:")) URL.revokeObjectURL(oldArt.source.src);
        setSelection({ kind: "layer", id: currentLayer.id });
      } else {
        const layer = createLayer(newAssetId, stripExtension(newArt.name), p.duration, { scale: 100 });
        update({ layers: [layer] });
        setAssets((current) => ({ ...current, [newAssetId]: newArt }));
        setSelection({ kind: "layer", id: layer.id });
      }
    },
    [update],
  );

  const handleAudioFile = useCallback(
    async (file: File) => {
      pause();
      setAudioStatus(`Analysing ${file.name}…`);
      try {
        const analysis = await loadAudioFile(file);
        audioFileRef.current = file;
        setAudio(analysis);
        update((p) => ({ audioStart: findDrop(analysis, Math.min(p.duration, analysis.duration)) }));
        clock.set(0);
        setAudioStatus(null);
      } catch {
        setAudioStatus("That file couldn't be read. Try an MP3 or WAV.");
      }
    },
    [clock, pause, update],
  );

  const handleFiles = (files: FileList | null) => {
    const list = Array.from(files ?? []);
    const images = list.filter((file) => file.type.startsWith("image/"));
    const track = list.find((file) => file.type.startsWith("audio/") || /\.(mp3|wav|aiff?|m4a|flac|ogg)$/i.test(file.name));
    if (images.length) void addImages(images);
    if (track) void handleAudioFile(track);
  };

  const applyPreset = (preset: Preset) => {
    const target =
      selection.kind === "layer" ? project.layers.find((l) => l.id === selection.id) : project.layers[project.layers.length - 1];
    if (!target) return;
    const { layer, frame } = buildPresetEffects(preset);
    // Presets are authored full-bleed (same as their thumbs). Switch to cover so
    // contain letterboxing doesn't leave Kaleido/VHS/etc looking empty in Preview.
    const fillFrame = preset.effects.length > 0;
    update((p) => ({
      presetId: preset.id,
      frameEffects: frame,
      layers: p.layers.map((l) =>
        l.id === target.id ? { ...l, effects: layer, ...(fillFrame ? { fit: "cover" as const } : {}) } : l,
      ),
    }));
    setSelection({ kind: "layer", id: target.id });
  };

  const enterPreview = useCallback(() => {
    dirty.current = true;
    setPreviewing(true);
    startPlayback(0);
    setPlaying(true);
  }, [startPlayback]);

  const exitPreview = useCallback(() => {
    setPreviewing(false);
    stopSource();
    setPlaying(false);
  }, []);

  // Dragging in the preview moves the selected layer or text; a click without movement plays or pauses.
  const onStagePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (live.current.previewing) {
      if (live.current.playing) pause();
      else play();
      return;
    }
    const layer = selection.kind === "layer" ? project.layers.find((l) => l.id === selection.id) : undefined;
    const textLayer = selection.kind === "text" ? project.textLayers.find((l) => l.id === selection.id) : undefined;
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = textLayer
      ? { x: textLayer.x, y: textLayer.y }
      : layer
        ? { x: layer.x, y: layer.y }
        : null;
    const rect = canvas.getBoundingClientRect();
    let moved = false;
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    const onMove = (move: PointerEvent) => {
      const dx = move.clientX - startX;
      const dy = move.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      moved = true;
      if (!origin) return;
      const next = {
        x: Math.round((origin.x + (dx / rect.width) * 100) * 10) / 10,
        y: Math.round((origin.y + (dy / rect.height) * 100) * 10) / 10,
      };
      if (textLayer) updateTextLayer(textLayer.id, next);
      else if (layer) updateLayer(layer.id, next);
    };
    const onUp = () => {
      target.removeEventListener("pointermove", onMove);
      target.removeEventListener("pointerup", onUp);
      if (!moved) {
        if (live.current.playing) pause();
        else play();
      }
    };
    target.addEventListener("pointermove", onMove);
    target.addEventListener("pointerup", onUp);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(target.tagName)) return;
      if (event.code === "Escape" && live.current.previewing) {
        event.preventDefault();
        exitPreview();
        return;
      }
      if (event.code === "Home" || event.code === "Digit0") {
        event.preventDefault();
        goToStart();
        return;
      }
      if (event.code !== "Space") return;
      event.preventDefault();
      if (live.current.playing) pause();
      else play();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pause, play, goToStart, exitPreview]);

  const startExport = async () => {
    if (!fonts) return;
    pause();
    const controller = new AbortController();
    exportAbort.current = controller;
    setExportState({ status: "recording", progress: 0 });
    let lastPercent = -1;
    try {
      const result = await exportVideo({
        project,
        assets,
        fonts,
        audio,
        signal: controller.signal,
        onProgress: (fraction) => {
          const percent = Math.floor(fraction * 100);
          if (percent !== lastPercent) {
            lastPercent = percent;
            setExportState({ status: "recording", progress: fraction });
          }
        },
      });
      if (!result) {
        setExportState({ status: "idle" });
        return;
      }
      const url = URL.createObjectURL(result.blob);
      const fileName = `${slugify(project.name)}-${project.aspect.replace(":", "x")}.${result.extension}`;
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.click();
      setExportState({ status: "done", url, fileName, extension: result.extension });
    } catch (error) {
      setExportState({ status: "error", message: error instanceof Error ? error.message : "Export failed." });
    }
  };

  const closeExport = () => {
    if (exportState.status === "done") URL.revokeObjectURL(exportState.url);
    setExportState({ status: "idle" });
  };

  const size = ASPECT_SIZES[project.aspect];

  return (
    <div
      className={`${styles.root}${previewing ? ` ${styles.rootPreviewing}` : ""}`}
      data-lenis-prevent
      onDragOver={(event) => {
        if (previewing) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget === event.target) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (!previewing) handleFiles(event.dataTransfer.files);
      }}
    >
      <MobileTour brand={<BrandMark />} />

      <div className={styles.editor}>
        <header className={styles.topBar}>
          <Link href="/" className={styles.brandLink} title="Back to Source Control">
            <BrandMark />
          </Link>
          <span className={styles.divider}>/</span>
          <input
            className={styles.projectName}
            value={project.name}
            onChange={(event) => update({ name: event.target.value })}
            aria-label="Project name"
          />
          <div className={styles.topBarSpacer} />
          {autosaveLabel && <span className={styles.autosaveLabel}>{autosaveLabel}</span>}
          <Segmented<AspectRatio>
            value={project.aspect}
            options={(Object.keys(ASPECT_SIZES) as AspectRatio[]).map((value) => ({ value, label: value }))}
            onChange={(aspect) => update({ aspect })}
          />
          <span className={styles.aspectLabel}>{size.label}</span>
          <button type="button" className={styles.previewButton} onClick={enterPreview} disabled={!fonts || !hydrated}>
            Preview
          </button>
          <button
            type="button"
            className={styles.exportButton}
            onClick={startExport}
            disabled={!fonts || !hydrated || exportState.status === "recording"}
          >
            Export {mp4 ? "MP4" : "video"}
          </button>
        </header>

        <LeftPanel
          project={project}
          update={update}
          assets={assets}
          fonts={fonts}
          audio={audio}
          audioStatus={audioStatus}
          selection={selection}
          onSelect={setSelection}
          onAddImages={addImages}
          onAudioFile={handleAudioFile}
          onApplyPreset={applyPreset}
          updateLayer={updateLayer}
          updateTextLayer={updateTextLayer}
          onAddTextLayer={addTextLayer}
          onRemoveTextLayer={removeTextLayer}
        />

        <main className={styles.stageColumn}>
          <div
            className={styles.stage}
            onClick={(event) => {
              if (previewing && event.target === event.currentTarget) exitPreview();
            }}
          >
            <div className={styles.previewFrame} style={{ aspectRatio: `${size.width} / ${size.height}` }}>
              <canvas
                ref={canvasRef}
                className={styles.previewCanvas}
                onPointerDown={onStagePointerDown}
              />
            </div>
            {previewing && (
              <button type="button" className={styles.previewExit} onClick={exitPreview}>
                Esc to exit
              </button>
            )}
          </div>
          <div className={styles.transport}>
            <div className={styles.transportControls} role="group" aria-label="Transport">
              <button type="button" className={styles.transportButton} onClick={goToStart} title="Go to start (Home)">
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
                  <rect x="1.5" y="2.5" width="2" height="9" fill="currentColor" />
                  <path d="M12.5 2.5 L5 7 L12.5 11.5 Z" fill="currentColor" />
                </svg>
              </button>
              <button
                type="button"
                className={`${styles.transportButton} ${styles.transportPlay}${playing ? ` ${styles.transportPlayActive}` : ""}`}
                onClick={() => (playing ? pause() : play())}
                title="Play / pause (Space)"
              >
                {playing ? (
                  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
                    <rect x="3" y="2.5" width="3" height="9" fill="currentColor" />
                    <rect x="8" y="2.5" width="3" height="9" fill="currentColor" />
                  </svg>
                ) : (
                  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
                    <path d="M4 2.5 L12 7 L4 11.5 Z" fill="currentColor" />
                  </svg>
                )}
              </button>
              <button type="button" className={styles.transportButton} onClick={stop} title="Stop">
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
                  <rect x="3.5" y="3.5" width="7" height="7" fill="currentColor" />
                </svg>
              </button>
            </div>
            <Timecode clock={clock} duration={project.duration} />
            <TransportScrubber clock={clock} duration={project.duration} onSeek={seek} />
            <div className={styles.transportMeta}>
              <span className={styles.fieldLabel}>{audio?.bpm ? `~${audio.bpm} BPM` : audio ? "Beat" : "Test beat"}</span>
              <span ref={beatLightRef} className={styles.beatLight} />
            </div>
          </div>
        </main>

        <RightPanel
          project={project}
          selection={selection}
          onSelect={setSelection}
          updateLayer={updateLayer}
          onFrameEffectsChange={(frameEffects) => update({ frameEffects })}
        />

        <Timeline
          project={project}
          update={update}
          updateLayer={updateLayer}
          updateTextLayer={updateTextLayer}
          selection={selection}
          onSelect={setSelection}
          audio={audio}
          clock={clock}
          onSeek={seek}
        />
      </div>

      {dragging && <div className={styles.dropOverlay}>Drop an image to replace artwork, or a track</div>}

      {exportState.status !== "idle" && (
        <div className={styles.modalBackdrop}>
          <div className={styles.modal}>
            {exportState.status === "recording" && (
              <>
                <h2 className={styles.modalTitle}>Recording your promo</h2>
                <p className={styles.hint}>This runs in real time. Keep this tab open and visible until it finishes.</p>
                <div className={styles.progress}>
                  <div className={styles.progressFill} style={{ width: `${exportState.progress * 100}%` }} />
                </div>
                <div className={styles.modalActions}>
                  <span className={styles.fieldLabel}>{Math.round(exportState.progress * 100)}%</span>
                  <button type="button" className={styles.textButton} onClick={() => exportAbort.current?.abort()}>
                    Cancel
                  </button>
                </div>
              </>
            )}
            {exportState.status === "done" && (
              <>
                <h2 className={styles.modalTitle}>Your video is ready</h2>
                <p className={styles.hint}>
                  It should have downloaded as {exportState.fileName}.
                  {exportState.extension === "webm" && " This browser can only save WebM. Use Chrome or Edge for MP4."}
                </p>
                <div className={styles.modalActions}>
                  <a href={exportState.url} download={exportState.fileName} className={styles.exportButton}>
                    Download again
                  </a>
                  <button type="button" className={styles.textButton} onClick={closeExport}>
                    Close
                  </button>
                </div>
              </>
            )}
            {exportState.status === "error" && (
              <>
                <h2 className={styles.modalTitle}>Export failed</h2>
                <p className={styles.hint}>{exportState.message}</p>
                <div className={styles.modalActions}>
                  <button type="button" className={styles.textButton} onClick={closeExport}>
                    Close
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const renderers = new WeakMap<HTMLCanvasElement, Renderer>();

function rendererFor(canvas: HTMLCanvasElement) {
  let renderer = renderers.get(canvas);
  if (!renderer) {
    renderer = new Renderer(canvas);
    renderers.set(canvas, renderer);
  }
  return renderer;
}

function Timecode({ clock, duration }: { clock: Clock; duration: number }) {
  const time = useClockTime(clock);
  return (
    <div className={styles.timecode}>
      <span className={styles.timecodeNow}>{formatTime(time)}</span>
      <span className={styles.timecodeTotal}>{formatTime(duration)}</span>
    </div>
  );
}

function TransportScrubber({
  clock,
  duration,
  onSeek,
}: {
  clock: Clock;
  duration: number;
  onSeek: (time: number) => void;
}) {
  const time = useClockTime(clock);
  const trackRef = useRef<HTMLDivElement>(null);
  const scrubbing = useRef(false);

  const ratio = duration > 0 ? Math.min(1, Math.max(0, time / duration)) : 0;

  const seekFromEvent = (clientX: number) => {
    const track = trackRef.current;
    if (!track || duration <= 0) return;
    const rect = track.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    onSeek(x * duration);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    scrubbing.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    seekFromEvent(event.clientX);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!scrubbing.current) return;
    seekFromEvent(event.clientX);
  };

  const onPointerUp = () => {
    scrubbing.current = false;
  };

  return (
    <div
      ref={trackRef}
      className={styles.transportScrubber}
      role="slider"
      aria-label="Playhead"
      aria-valuemin={0}
      aria-valuemax={duration}
      aria-valuenow={time}
      aria-valuetext={formatTime(time)}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          onSeek(time - 0.5);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          onSeek(time + 0.5);
        } else if (event.key === "Home") {
          event.preventDefault();
          onSeek(0);
        } else if (event.key === "End") {
          event.preventDefault();
          onSeek(duration - 0.01);
        }
      }}
    >
      <div className={styles.transportScrubTrack}>
        <div className={styles.transportScrubFill} style={{ width: `${ratio * 100}%` }} />
        <div className={styles.transportScrubThumb} style={{ left: `${ratio * 100}%` }} />
      </div>
    </div>
  );
}

function BrandMark() {
  return (
    <span className={styles.brand}>
      <span className={styles.brandName}>SOURCE CONTROL</span>
      <span className={styles.brandSub}>
        visualiser <span className={styles.brandVersion}>v1.0</span>
      </span>
    </span>
  );
}
