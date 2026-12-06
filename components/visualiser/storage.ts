import type { Artwork, Assets } from "./renderer";
import { DEFAULT_SCENE, type Project, type Selection } from "./types";

const DB_NAME = "source-control-visualiser";
const DB_VERSION = 1;
const STORE = "autosave";
const KEY = "current";

export type StoredImage = {
  id: string;
  name: string;
  type: string;
  buffer: ArrayBuffer;
};

export type StoredAudio = {
  name: string;
  type: string;
  buffer: ArrayBuffer;
};

export type AutosaveSnapshot = {
  version: 1;
  savedAt: number;
  project: Project;
  selection: Selection;
  images: StoredImage[];
  audio: StoredAudio | null;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB open failed"));
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
  });
}

function idbGet(db: IDBDatabase, key: string): Promise<AutosaveSnapshot | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(key);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB get failed"));
    req.onsuccess = () => resolve(req.result as AutosaveSnapshot | undefined);
  });
}

function idbPut(db: IDBDatabase, key: string, value: AutosaveSnapshot): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const req = tx.objectStore(STORE).put(value, key);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB put failed"));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB write failed"));
  });
}

/** Fill in fields added after older saves so restore stays safe. */
export function normalizeProject(project: Project): Project {
  return {
    ...project,
    scene: { ...DEFAULT_SCENE, ...(project.scene ?? {}) },
    layers: project.layers ?? [],
    textLayers: project.textLayers ?? [],
    frameEffects: project.frameEffects ?? [],
    background: project.background ?? "black",
    audioStart: project.audioStart ?? 0,
    presetId: project.presetId ?? null,
  };
}

export async function loadAutosave(): Promise<AutosaveSnapshot | null> {
  if (typeof indexedDB === "undefined") return null;
  try {
    const db = await openDb();
    const snap = await idbGet(db, KEY);
    db.close();
    if (!snap || snap.version !== 1 || !snap.project) return null;
    return { ...snap, project: normalizeProject(snap.project) };
  } catch {
    return null;
  }
}

export async function saveAutosave(snapshot: Omit<AutosaveSnapshot, "version" | "savedAt">): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await openDb();
  await idbPut(db, KEY, {
    version: 1,
    savedAt: Date.now(),
    project: snapshot.project,
    selection: snapshot.selection,
    images: snapshot.images,
    audio: snapshot.audio,
  });
  db.close();
}

export async function clearAutosave(): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const req = tx.objectStore(STORE).delete(KEY);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB delete failed"));
    tx.oncomplete = () => resolve();
  });
  db.close();
}

export async function assetsToStored(assets: Assets): Promise<StoredImage[]> {
  const entries = Object.entries(assets);
  const out: StoredImage[] = [];
  for (const [id, art] of entries) {
    try {
      const stored = await artworkToStored(id, art);
      if (stored) out.push(stored);
    } catch {
      // Skip a broken asset rather than failing the whole save.
    }
  }
  return out;
}

async function artworkToStored(id: string, art: Artwork): Promise<StoredImage | null> {
  const src = art.source.src;
  if (!src) return null;
  const response = await fetch(src);
  const blob = await response.blob();
  const buffer = await blob.arrayBuffer();
  return {
    id,
    name: art.name || "image",
    type: blob.type || "image/png",
    buffer,
  };
}

export async function fileToStored(file: File): Promise<StoredAudio> {
  return {
    name: file.name,
    type: file.type || "audio/mpeg",
    buffer: await file.arrayBuffer(),
  };
}
