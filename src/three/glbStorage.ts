import type { GlbCustomAsset } from '../types/game';

const DB_NAME = 'bastion_glb_skins_v1';
const DB_VERSION = 1;
const STORE_NAME = 'skins';
const MANIFEST_KEY = 'bastion_glb_manifest_v1';

interface StoredGlbRecord {
  characterId: string;
  fileName: string;
  buffer: ArrayBuffer;
  detectedClips: GlbCustomAsset['detectedClips'];
  hasSpawnPoint: boolean;
  spawnPointLocal: [number, number, number];
  normalizedScale: number;
  savedAt: number;
}

function updateManifestStorage(
  updater: (
    prev: Record<string, { fileName: string; savedAt: number }>,
  ) => Record<string, { fileName: string; savedAt: number }>,
) {
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(MANIFEST_KEY);
    const parsed = raw
      ? (JSON.parse(raw) as Record<
          string,
          { fileName: string; savedAt: number }
        >)
      : {};
    const next = updater(parsed);
    localStorage.setItem(MANIFEST_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

function openSkinsDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'characterId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveGlbSkin(asset: GlbCustomAsset): Promise<boolean> {
  const db = await openSkinsDb();
  if (!db) return false;

  const savedAt = Date.now();
  const record: StoredGlbRecord = {
    characterId: asset.characterId,
    fileName: asset.fileName,
    buffer: asset.buffer.slice(0),
    detectedClips: asset.detectedClips,
    hasSpawnPoint: asset.hasSpawnPoint,
    spawnPointLocal: asset.spawnPointLocal,
    normalizedScale: asset.normalizedScale,
    savedAt,
  };

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(record);
      tx.oncomplete = () => {
        db.close();
        updateManifestStorage((prev) => ({
          ...prev,
          [asset.characterId]: { fileName: asset.fileName, savedAt },
        }));
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function saveAllGlbSkins(
  assets: GlbCustomAsset[],
): Promise<boolean> {
  if (assets.length === 0) return true;
  const db = await openSkinsDb();
  if (!db) return false;

  const savedAt = Date.now();
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const asset of assets) {
        const record: StoredGlbRecord = {
          characterId: asset.characterId,
          fileName: asset.fileName,
          buffer: asset.buffer.slice(0),
          detectedClips: asset.detectedClips,
          hasSpawnPoint: asset.hasSpawnPoint,
          spawnPointLocal: asset.spawnPointLocal,
          normalizedScale: asset.normalizedScale,
          savedAt,
        };
        store.put(record);
      }
      tx.oncomplete = () => {
        db.close();
        updateManifestStorage((prev) => {
          const next = { ...prev };
          for (const asset of assets) {
            next[asset.characterId] = { fileName: asset.fileName, savedAt };
          }
          return next;
        });
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function loadSavedGlbSkins(): Promise<
  Record<string, GlbCustomAsset>
> {
  const db = await openSkinsDb();
  if (!db) return {};

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const records = (req.result ?? []) as StoredGlbRecord[];
        const map: Record<string, GlbCustomAsset> = {};
        for (const rec of records) {
          if (!rec.buffer) continue;
          const objectUrl = URL.createObjectURL(new Blob([rec.buffer]));
          map[rec.characterId] = {
            characterId: rec.characterId,
            fileName: rec.fileName,
            objectUrl,
            buffer: rec.buffer,
            detectedClips: rec.detectedClips ?? [],
            hasSpawnPoint: Boolean(rec.hasSpawnPoint),
            spawnPointLocal: rec.spawnPointLocal ?? [0, 0.55, 0.45],
            normalizedScale: rec.normalizedScale ?? 1,
          };
        }
        db.close();
        resolve(map);
      };
      req.onerror = () => {
        db.close();
        resolve({});
      };
    } catch {
      db.close();
      resolve({});
    }
  });
}

export async function deleteGlbSkin(characterId: string): Promise<void> {
  const db = await openSkinsDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(characterId);
      tx.oncomplete = () => {
        db.close();
        updateManifestStorage((prev) => {
          const next = { ...prev };
          delete next[characterId];
          return next;
        });
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
