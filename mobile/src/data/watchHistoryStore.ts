import { useMemo, useSyncExternalStore } from 'react';
import type { StoredCategoryVideo } from './videoStore';

const WATCH_HISTORY_STORAGE_KEY = 'taiton_watch_history_v1';
const WATCH_HISTORY_EVENT = 'taiton:watch-history-changed';
const MAX_RECENT_VIDEOS = 20;
const EMPTY_WATCH_HISTORY: WatchHistoryEntry[] = [];

interface WatchHistoryEntry {
  videoId: string;
  watchedAt: number;
}

function readWatchHistory(): WatchHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(WATCH_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is WatchHistoryEntry =>
        Boolean(item) &&
        typeof item.videoId === 'string' &&
        item.videoId.length > 0 &&
        typeof item.watchedAt === 'number'
    );
  } catch {
    return [];
  }
}

function writeWatchHistory(entries: WatchHistoryEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      WATCH_HISTORY_STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_RECENT_VIDEOS))
    );
  } catch {
    // Ignore localStorage quota restrictions
  }
}

/**
 * Records a watched video in local device history:
 * most recently watched first, deduplicated, capped at 20 entries.
 */
export function recordVideoWatched(videoId: string): void {
  if (!videoId || typeof window === 'undefined') return;
  const current = readWatchHistory().filter((entry) => entry.videoId !== videoId);
  const updated: WatchHistoryEntry[] = [
    { videoId, watchedAt: Date.now() },
    ...current,
  ].slice(0, MAX_RECENT_VIDEOS);
  writeWatchHistory(updated);
  window.dispatchEvent(new CustomEvent(WATCH_HISTORY_EVENT));
}

let cachedWatchHistorySnapshot: WatchHistoryEntry[] | null = null;
const watchHistorySubscribers = new Set<() => void>();
let watchHistoryWindowTeardown: (() => void) | null = null;

function refreshWatchHistorySnapshot(): void {
  cachedWatchHistorySnapshot = readWatchHistory();
  watchHistorySubscribers.forEach((listener) => listener());
}

function ensureWatchHistoryListeners(): void {
  if (typeof window === 'undefined' || watchHistoryWindowTeardown) return;
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === WATCH_HISTORY_STORAGE_KEY) {
      refreshWatchHistorySnapshot();
    }
  };
  window.addEventListener(WATCH_HISTORY_EVENT, refreshWatchHistorySnapshot);
  window.addEventListener('storage', onStorage);
  watchHistoryWindowTeardown = () => {
    window.removeEventListener(WATCH_HISTORY_EVENT, refreshWatchHistorySnapshot);
    window.removeEventListener('storage', onStorage);
    watchHistoryWindowTeardown = null;
  };
}

function subscribeWatchHistory(listener: () => void): () => void {
  ensureWatchHistoryListeners();
  watchHistorySubscribers.add(listener);
  return () => {
    watchHistorySubscribers.delete(listener);
    if (watchHistorySubscribers.size === 0) {
      watchHistoryWindowTeardown?.();
      cachedWatchHistorySnapshot = null;
    }
  };
}

function getWatchHistorySnapshot(): WatchHistoryEntry[] {
  if (!cachedWatchHistorySnapshot) {
    cachedWatchHistorySnapshot = readWatchHistory();
  }
  return cachedWatchHistorySnapshot;
}

/**
 * Subscribes to persisted watch history and resolves matching StoredCategoryVideo
 * entries without duplicating media assets.
 */
export function useWatchHistory(allVideos: StoredCategoryVideo[]): StoredCategoryVideo[] {
  const entries = useSyncExternalStore(
    subscribeWatchHistory,
    getWatchHistorySnapshot,
    () => EMPTY_WATCH_HISTORY,
  );

  return useMemo(() => {
    if (entries.length === 0 || allVideos.length === 0) return [];
    const byId = new Map(allVideos.map((v) => [v.id, v]));
    const resolved: StoredCategoryVideo[] = [];
    for (const entry of entries) {
      const match = byId.get(entry.videoId);
      if (match) resolved.push(match);
    }
    return resolved;
  }, [entries, allVideos]);
}
