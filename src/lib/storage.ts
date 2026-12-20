import type { CalendarSettings, MonthData, PersistedProject, PhotoItem } from '../types';

const DB_NAME = 'mycal-2027-db';
const DB_VERSION = 1;
const STORE_PHOTOS = 'photos';
const STORE_META = 'meta';
const META_KEY = 'project';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
        db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function stripUrls(photo: PhotoItem): Omit<PhotoItem, 'url' | 'thumbUrl'> {
  const { url: _u, thumbUrl: _t, ...rest } = photo;
  void _u;
  void _t;
  return rest;
}

export async function loadSavedState(): Promise<{
  photos: PhotoItem[];
  project: PersistedProject | null;
}> {
  try {
    const db = await openDB();
    const tx = db.transaction([STORE_PHOTOS, STORE_META], 'readonly');

    const photos = await new Promise<PhotoItem[]>((resolve, reject) => {
      const req = tx.objectStore(STORE_PHOTOS).getAll();
      req.onsuccess = () => resolve((req.result as PhotoItem[]) || []);
      req.onerror = () => reject(req.error);
    });

    const project = await new Promise<PersistedProject | null>((resolve, reject) => {
      const req = tx.objectStore(STORE_META).get(META_KEY);
      req.onsuccess = () => resolve((req.result as PersistedProject) ?? null);
      req.onerror = () => reject(req.error);
    });

    db.close();
    const hydrated = photos
      .sort((a, b) => (a.monthIndex !== b.monthIndex ? a.monthIndex - b.monthIndex : a.order - b.order))
      .map((p) => ({
        ...p,
        url: URL.createObjectURL(p.blob),
        thumbUrl: p.thumbBlob ? URL.createObjectURL(p.thumbBlob) : URL.createObjectURL(p.blob),
      }));

    return { photos: hydrated, project };
  } catch {
    return { photos: [], project: null };
  }
}

export async function saveProjectMeta(
  months: MonthData[],
  settings: CalendarSettings
): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_META, 'readwrite');
    const payload: PersistedProject = {
      version: 1,
      months,
      settings,
      updatedAt: Date.now(),
    };
    tx.objectStore(STORE_META).put(payload, META_KEY);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage quota / private mode issues gracefully
  }
}

export async function savePhotos(photos: PhotoItem[]): Promise<void> {
  if (photos.length === 0) return;
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_PHOTOS, 'readwrite');
    const store = tx.objectStore(STORE_PHOTOS);
    for (const p of photos) {
      store.put(stripUrls(p));
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore quota issues gracefully
  }
}

export async function deletePhotoFromDB(id: string): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_PHOTOS, 'readwrite');
    tx.objectStore(STORE_PHOTOS).delete(id);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

export async function clearAllFromDB(): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction([STORE_PHOTOS, STORE_META], 'readwrite');
    tx.objectStore(STORE_PHOTOS).clear();
    tx.objectStore(STORE_META).clear();
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}
