import { useCallback, useEffect, useState } from 'react';

export interface MediaComment {
  id: string;
  author: string;
  text: string;
  createdAt: number;
}

const LIKES_KEY = 'taiton_media_likes_v1';
const COMMENTS_KEY = 'taiton_media_comments_v1';
const INTERACTIONS_EVENT = 'taiton:media-interactions-changed';

function readLikedIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LIKES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeLikedIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LIKES_KEY, JSON.stringify(ids));
    window.dispatchEvent(new CustomEvent(INTERACTIONS_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

function readCommentsMap(): Record<string, MediaComment[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(COMMENTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, MediaComment[]>)
      : {};
  } catch {
    return {};
  }
}

function writeCommentsMap(map: Record<string, MediaComment[]>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COMMENTS_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(INTERACTIONS_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function useMediaInteractions(videoId: string | null) {
  const [likedIds, setLikedIds] = useState<string[]>(() => readLikedIds());
  const [commentsMap, setCommentsMap] = useState<Record<string, MediaComment[]>>(() =>
    readCommentsMap()
  );

  useEffect(() => {
    const sync = () => {
      setLikedIds(readLikedIds());
      setCommentsMap(readCommentsMap());
    };
    window.addEventListener(INTERACTIONS_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(INTERACTIONS_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const liked = videoId ? likedIds.includes(videoId) : false;
  const comments = videoId ? commentsMap[videoId] ?? [] : [];

  const toggleLike = useCallback(() => {
    if (!videoId) return;
    const current = readLikedIds();
    const next = current.includes(videoId)
      ? current.filter((id) => id !== videoId)
      : [...current, videoId];
    setLikedIds(next);
    writeLikedIds(next);
  }, [videoId]);

  const addComment = useCallback(
    (text: string, author = 'You') => {
      if (!videoId) return;
      const trimmed = text.trim();
      if (!trimmed) return;
      const currentMap = readCommentsMap();
      const existing = currentMap[videoId] ?? [];
      const nextComment: MediaComment = {
        id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        author: author.trim() || 'You',
        text: trimmed,
        createdAt: Date.now(),
      };
      const nextMap = {
        ...currentMap,
        [videoId]: [nextComment, ...existing],
      };
      setCommentsMap(nextMap);
      writeCommentsMap(nextMap);
    },
    [videoId]
  );

  return {
    liked,
    comments,
    toggleLike,
    addComment,
  };
}
