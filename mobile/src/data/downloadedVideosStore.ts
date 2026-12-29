import { useSyncExternalStore } from 'react';
import type { HomepageCategory } from './homepageCatalog';

const EMPTY_DOWNLOADS: DownloadedVideoRecord[] = [];

export interface DownloadedVideoRecord {
  videoId: string;
  title: string;
  category: Exclude<HomepageCategory, 'all'>;
  sheetId: string;
  filename: string;
  localDataPath: string;
  publicDisplayPath: string;
  downloadedAt: number;
  bytesWritten: number;
}

const STORAGE_KEY = 'taiton_downloaded_videos_v1';
const DOWNLOADS_EVENT = 'taiton:downloads-changed';

export function readDownloadedVideos(): DownloadedVideoRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DownloadedVideoRecord[]) : [];
  } catch {
    return [];
  }
}

export function upsertDownloadedVideo(record: DownloadedVideoRecord): void {
  if (typeof window === 'undefined') return;
  const current = readDownloadedVideos().filter((item) => item.videoId !== record.videoId);
  const next = [record, ...current];
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new Event(DOWNLOADS_EVENT));
}

export function getDownloadedVideoRecord(videoId: string): DownloadedVideoRecord | undefined {
  return readDownloadedVideos().find((item) => item.videoId === videoId);
}

let cachedDownloadsSnapshot: DownloadedVideoRecord[] | null = null;
const downloadsSubscribers = new Set<() => void>();
let downloadsWindowTeardown: (() => void) | null = null;

function refreshDownloadsSnapshot(): void {
  cachedDownloadsSnapshot = readDownloadedVideos();
  downloadsSubscribers.forEach((listener) => listener());
}

function ensureDownloadsListeners(): void {
  if (typeof window === 'undefined' || downloadsWindowTeardown) return;
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === STORAGE_KEY) {
      refreshDownloadsSnapshot();
    }
  };
  window.addEventListener(DOWNLOADS_EVENT, refreshDownloadsSnapshot);
  window.addEventListener('storage', onStorage);
  downloadsWindowTeardown = () => {
    window.removeEventListener(DOWNLOADS_EVENT, refreshDownloadsSnapshot);
    window.removeEventListener('storage', onStorage);
    downloadsWindowTeardown = null;
  };
}

function subscribeDownloads(listener: () => void): () => void {
  ensureDownloadsListeners();
  downloadsSubscribers.add(listener);
  return () => {
    downloadsSubscribers.delete(listener);
    if (downloadsSubscribers.size === 0) {
      downloadsWindowTeardown?.();
      cachedDownloadsSnapshot = null;
    }
  };
}

function getDownloadsSnapshot(): DownloadedVideoRecord[] {
  if (!cachedDownloadsSnapshot) {
    cachedDownloadsSnapshot = readDownloadedVideos();
  }
  return cachedDownloadsSnapshot;
}

export function useDownloadedVideos(): DownloadedVideoRecord[] {
  return useSyncExternalStore(
    subscribeDownloads,
    getDownloadsSnapshot,
    () => EMPTY_DOWNLOADS,
  );
}
