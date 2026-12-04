import { useCallback, useEffect, useRef, useState } from 'react';
import type { HomepageCategory } from './homepageCatalog';
import {
  UPLOADED_CATEGORY_VIDEOS,
  type CategoryVideoItem,
} from '../components/TaitonCategoryVideoGallery';

export interface StoredCategoryVideo extends CategoryVideoItem {
  sheetId?: string;
  thumbnailUrl?: string;
  isAdminUpload?: boolean;
  createdAt?: number;
}

interface PersistedVideoMeta {
  id: string;
  category: Exclude<HomepageCategory, 'all'>;
  sheetId?: string;
  title: string;
  filename: string;
  description: string;
  videoSrc: string;
  previewTime: number;
  thumbnailUrl?: string;
  hasBlob: boolean;
  createdAt: number;
}

const META_STORAGE_KEY = 'taiton_category_video_uploads_v1';
const DB_NAME = 'taiton_video_storage';
const DB_STORE = 'video_blobs';
const STORE_EVENT = 'taiton:category-videos-changed';

function openVideoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DB_STORE)) {
        db.createObjectStore(DB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open error'));
  });
}

async function saveVideoBlob(id: string, blob: Blob): Promise<void> {
  const db = await openVideoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to store video blob'));
  });
  db.close();
}

async function loadVideoBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openVideoDb();
    const blob = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).get(id);
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return blob;
  } catch {
    return null;
  }
}

async function deleteVideoBlob(id: string): Promise<void> {
  try {
    const db = await openVideoDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage cleanup errors
  }
}

function readPersistedMeta(): PersistedVideoMeta[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePersistedMeta(items: PersistedVideoMeta[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore quota errors
  }
}

/**
 * Extracts a real frame poster from a video URL or local File/Blob without altering playback.
 */
export async function captureVideoPosterFrame(
  src: string,
  preferredTime = 0.6
): Promise<string | undefined> {
  if (typeof document === 'undefined') return undefined;

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'metadata';
  video.crossOrigin = 'anonymous';
  video.src = src;

  try {
    await new Promise<void>((resolve) => {
      const done = () => resolve();
      video.addEventListener('loadeddata', done, { once: true });
      video.addEventListener('error', done, { once: true });
      window.setTimeout(done, 2500);
      video.load();
    });

    if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      return undefined;
    }

    const seekTo =
      video.duration > 0
        ? Math.min(preferredTime, Math.max(0.05, video.duration * 0.25))
        : preferredTime;

    await new Promise<void>((resolve) => {
      const done = () => resolve();
      video.addEventListener('seeked', done, { once: true });
      video.currentTime = seekTo;
      window.setTimeout(done, 600);
    });

    const canvas = document.createElement('canvas');
    const targetW = 720;
    const targetH = Math.max(1, Math.round((targetW * video.videoHeight) / video.videoWidth));
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    ctx.drawImage(video, 0, 0, targetW, targetH);
    return canvas.toDataURL('image/jpeg', 0.85);
  } catch {
    return undefined;
  } finally {
    video.removeAttribute('src');
    video.load();
  }
}

export async function addCategoryVideoUpload(params: {
  category: Exclude<HomepageCategory, 'all'>;
  sheetId?: string;
  title: string;
  description: string;
  file?: File;
  videoUrl?: string;
}): Promise<StoredCategoryVideo> {
  const id = `vid-admin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const createdAt = Date.now();

  let videoSrc = params.videoUrl?.trim() || '';
  let filename = 'uploaded-video.mp4';
  let hasBlob = false;

  if (params.file) {
    filename = params.file.name;
    await saveVideoBlob(id, params.file);
    videoSrc = URL.createObjectURL(params.file);
    hasBlob = true;
  } else if (videoSrc) {
    try {
      const urlPart = videoSrc.split('?')[0].split('/').pop();
      if (urlPart) filename = urlPart;
    } catch {
      // Keep default filename
    }
  }

  const thumbnailUrl = videoSrc ? await captureVideoPosterFrame(videoSrc, 0.8) : undefined;

  const meta: PersistedVideoMeta = {
    id,
    category: params.category,
    sheetId: params.sheetId,
    title: params.title.trim() || filename.replace(/\.[^.]+$/, ''),
    filename,
    description:
      params.description.trim() ||
      'Uploaded architectural hardware demonstration footage.',
    videoSrc: hasBlob ? '' : videoSrc,
    previewTime: 0.8,
    thumbnailUrl,
    hasBlob,
    createdAt,
  };

  const existing = readPersistedMeta();
  writePersistedMeta([meta, ...existing]);
  window.dispatchEvent(new CustomEvent(STORE_EVENT));

  return {
    id: meta.id,
    category: meta.category,
    sheetId: meta.sheetId,
    title: meta.title,
    filename: meta.filename,
    description: meta.description,
    videoSrc,
    previewTime: meta.previewTime,
    thumbnailUrl: meta.thumbnailUrl,
    isAdminUpload: true,
    createdAt: meta.createdAt,
  };
}

export async function removeCategoryVideoUpload(id: string): Promise<void> {
  const existing = readPersistedMeta().filter((item) => item.id !== id);
  writePersistedMeta(existing);
  await deleteVideoBlob(id);
  window.dispatchEvent(new CustomEvent(STORE_EVENT));
}

export function useCategoryVideoStore(): {
  videos: StoredCategoryVideo[];
  addVideo: typeof addCategoryVideoUpload;
  removeVideo: typeof removeCategoryVideoUpload;
} {
  const [adminVideos, setAdminVideos] = useState<StoredCategoryVideo[]>([]);
  const blobUrlsRef = useRef<string[]>([]);

  const revokeActiveBlobUrls = useCallback(() => {
    blobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    blobUrlsRef.current = [];
  }, []);

  const hydrateUploads = useCallback(async () => {
    const metas = readPersistedMeta();
    const resolved: StoredCategoryVideo[] = [];
    const nextBlobUrls: string[] = [];

    for (const meta of metas) {
      let src = meta.videoSrc;
      if (meta.hasBlob) {
        const blob = await loadVideoBlob(meta.id);
        if (!blob) continue;
        src = URL.createObjectURL(blob);
        nextBlobUrls.push(src);
      }
      if (!src) continue;
      resolved.push({
        id: meta.id,
        category: meta.category,
        sheetId: meta.sheetId,
        title: meta.title,
        filename: meta.filename,
        description: meta.description,
        videoSrc: src,
        previewTime: meta.previewTime,
        thumbnailUrl: meta.thumbnailUrl,
        isAdminUpload: true,
        createdAt: meta.createdAt,
      });
    }

    revokeActiveBlobUrls();
    blobUrlsRef.current = nextBlobUrls;
    setAdminVideos(resolved);
  }, [revokeActiveBlobUrls]);

  useEffect(() => {
    let active = true;
    hydrateUploads();
    const onChanged = () => {
      if (active) hydrateUploads();
    };
    window.addEventListener(STORE_EVENT, onChanged);
    window.addEventListener('storage', onChanged);
    return () => {
      active = false;
      window.removeEventListener(STORE_EVENT, onChanged);
      window.removeEventListener('storage', onChanged);
      revokeActiveBlobUrls();
    };
  }, [hydrateUploads, revokeActiveBlobUrls]);

  const videos: StoredCategoryVideo[] = [
    ...adminVideos,
    ...UPLOADED_CATEGORY_VIDEOS.map((item) => ({ ...item, isAdminUpload: false })),
  ];

  return {
    videos,
    addVideo: addCategoryVideoUpload,
    removeVideo: removeCategoryVideoUpload,
  };
}
