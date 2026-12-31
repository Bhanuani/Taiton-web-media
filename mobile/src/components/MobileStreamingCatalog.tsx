import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Film, Play } from 'lucide-react';
import {
  captureVideoPosterFrame,
  getSheetIdForVideo,
  useCategoryVideoStore,
  type StoredCategoryVideo,
} from '../data/videoStore';
import { recordVideoWatched, useWatchHistory } from '../data/watchHistoryStore';
import type { CategoryShowcaseItem } from './CategoryShowcaseCarousel';
import { HorizontalMomentumRow } from './HorizontalMomentumRow';
import { VerticalScrollCard } from './VerticalScrollCard';

const LazyMediaDetailModal = lazy(() =>
  import('./MediaDetailModal').then((m) => ({ default: m.MediaDetailModal })),
);

interface DetailModalSession {
  video: StoredCategoryVideo;
  playlist: StoredCategoryVideo[];
  originRect: { left: number; top: number; width: number; height: number } | null;
}

interface MobileStreamingCatalogProps {
  activeSheetId: string;
  categorySheets: CategoryShowcaseItem[];
  onVideoModalOpenChange?: (isOpen: boolean) => void;
  deferPosterCapture?: boolean;
  suspended?: boolean;
}

const DEFAULT_SHELF_HEIGHT_PX = 222;

export const MobileStreamingCatalog = memo(function MobileStreamingCatalog({
  activeSheetId,
  categorySheets,
  onVideoModalOpenChange,
  deferPosterCapture = false,
  suspended = false,
}: MobileStreamingCatalogProps) {
  void activeSheetId;
  const { videos } = useCategoryVideoStore();
  const recentVideos = useWatchHistory(videos);

  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [detailSession, setDetailSession] = useState<DetailModalSession | null>(null);
  const [hydratedShelves, setHydratedShelves] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    const isLow =
      typeof document !== 'undefined' &&
      document.documentElement.dataset.taitonTier === 'low';
    const keepCount = isLow ? 2 : 3;
    for (let i = 0; i < Math.min(keepCount, categorySheets.length); i++) {
      initial.add(categorySheets[i].id);
    }
    return initial;
  });
  const shelfNodeMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const shelfHeightsRef = useRef<Map<string, number>>(new Map());
  const attemptedPosterIdsRef = useRef<Set<string>>(new Set());
  const videosRef = useRef(videos);
  videosRef.current = videos;
  const onVideoModalOpenChangeRef = useRef(onVideoModalOpenChange);
  onVideoModalOpenChangeRef.current = onVideoModalOpenChange;

  // Lazily extract cached landscape video thumbnails without playing simultaneous videos
  useEffect(() => {
    if (deferPosterCapture) return;
    let cancelled = false;
    const missing = videos.filter(
      (v) => !v.thumbnailUrl && !attemptedPosterIdsRef.current.has(v.id),
    );
    if (missing.length === 0) return;

    const loadPosters = async () => {
      let pendingBatch: Record<string, string> = {};
      let pendingCount = 0;
      const flushBatch = () => {
        if (pendingCount === 0 || cancelled) return;
        const batch = pendingBatch;
        pendingBatch = {};
        pendingCount = 0;
        setThumbnails((prev) => ({ ...prev, ...batch }));
      };
      for (const item of missing) {
        if (cancelled) break;
        attemptedPosterIdsRef.current.add(item.id);
        const poster = await captureVideoPosterFrame(item.videoSrc, item.previewTime);
        if (!cancelled && poster) {
          pendingBatch[item.id] = poster;
          pendingCount += 1;
          if (pendingCount >= 4) {
            flushBatch();
          }
        }
        if (!cancelled) {
          await new Promise<void>((r) => window.setTimeout(r, 45));
        }
      }
      flushBatch();
    };

    const delayId = window.setTimeout(() => {
      if (!cancelled) void loadPosters();
    }, 650);

    return () => {
      cancelled = true;
      window.clearTimeout(delayId);
    };
  }, [deferPosterCapture, videos]);

  const videosBySheet = useMemo(() => {
    const map = new Map<string, StoredCategoryVideo[]>();
    for (const sheet of categorySheets) {
      map.set(sheet.id, []);
    }
    for (const video of videos) {
      const targetSheetId = getSheetIdForVideo(video);
      const list = map.get(targetSheetId);
      if (list) {
        list.push(video);
      }
    }
    return map;
  }, [videos, categorySheets]);

  const videosBySheetRef = useRef(videosBySheet);
  videosBySheetRef.current = videosBySheet;

  // Window offscreen video shelves so total DOM stays strictly under budget while preserving exact scrollHeight
  useEffect(() => {
    if (suspended) return;
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      setHydratedShelves(new Set(categorySheets.map((s) => s.id)));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        setHydratedShelves((prev) => {
          let changed = false;
          const next = new Set(prev);
          for (let i = 0; i < entries.length; i++) {
            const entry = entries[i];
            const el = entry.target as HTMLDivElement;
            const id = el.dataset.shelfId;
            if (!id) continue;
            if (entry.isIntersecting) {
              if (!next.has(id)) {
                next.add(id);
                changed = true;
              }
            } else if (next.size > 4 && next.has(id)) {
              const h = el.offsetHeight;
              if (h > 40) shelfHeightsRef.current.set(id, h);
              next.delete(id);
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      },
      { rootMargin: '680px 0px', threshold: 0 },
    );

    shelfNodeMapRef.current.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [categorySheets, suspended]);

  const handleOpenDetail = useCallback(
    (
      video: StoredCategoryVideo,
      playlist?: StoredCategoryVideo[],
      originRect: { left: number; top: number; width: number; height: number } | null = null,
    ) => {
      const resolvedPlaylist =
        playlist && playlist.length > 0
          ? playlist
          : videosBySheetRef.current.get(getSheetIdForVideo(video)) ?? [video];
      setDetailSession({ video, playlist: resolvedPlaylist, originRect });
      onVideoModalOpenChangeRef.current?.(true);
    },
    [],
  );

  const handleCloseDetail = useCallback(() => {
    setDetailSession(null);
    onVideoModalOpenChangeRef.current?.(false);
  }, []);

  useEffect(() => {
    const onOpenVideoEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ videoId?: string }>).detail;
      if (!detail?.videoId) return;
      const match = videosRef.current.find((v) => v.id === detail.videoId);
      if (match) {
        handleOpenDetail(match);
      }
    };
    window.addEventListener('taiton:open-mobile-video', onOpenVideoEvent);
    return () => {
      window.removeEventListener('taiton:open-mobile-video', onOpenVideoEvent);
    };
  }, [handleOpenDetail]);

  const activeDetailVideo = detailSession?.video ?? null;
  const activeDetailSheet = useMemo(
    () =>
      activeDetailVideo
        ? categorySheets.find((s) => s.id === getSheetIdForVideo(activeDetailVideo))
        : undefined,
    [activeDetailVideo, categorySheets],
  );

  const renderVideoCard = (
    video: StoredCategoryVideo,
    keyPrefix: string,
    playlist: StoredCategoryVideo[],
  ) => {
    const posterUrl = video.thumbnailUrl || thumbnails[video.id];
    return (
      <button
        key={`${keyPrefix}-${video.id}`}
        type="button"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          handleOpenDetail(video, playlist, {
            left: r.left,
            top: r.top,
            width: r.width,
            height: r.height,
          });
        }}
        className="taiton-crystal-card taiton-horiz-center-card group relative flex w-[240px] shrink-0 flex-col overflow-hidden text-left hover:border-[#0066CC] active:scale-[0.98]"
      >
        <div className="relative aspect-video w-full overflow-hidden bg-[#F5F5F7]">
          {posterUrl ? (
            <img
              src={posterUrl}
              alt={video.title}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover object-center lg:transition-transform lg:duration-500 lg:group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#F5F5F7]">
              <Film className="h-5 w-5 text-[#86868B]" />
            </div>
          )}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1D1D1F]/[0.28] via-transparent to-transparent"
          />

          <span className="taiton-bronze-pill-primary absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-full shadow-sm">
            <Play className="h-3 w-3 fill-current" />
          </span>
        </div>

        <div className="border-t border-[#D6D6D6] bg-[#FFFFFF] px-3 py-2.5">
          <div className="line-clamp-1 font-display text-xs font-medium tracking-tight text-[#1D1D1F]">
            {video.title}
          </div>
        </div>
      </button>
    );
  };

  return (
    <section
      id="category-video-gallery"
      aria-label="TAITON Video Library"
      className="relative scroll-mt-24 border-b border-[#D6D6D6] bg-transparent px-4 py-6"
    >
      {/* RECENTLY WATCHED (Hidden when viewing history is empty) */}
      {recentVideos.length > 0 && (
        <VerticalScrollCard index={0} className="mb-2 block">
          <div className="w-full">
            <div className="mb-1.5 flex items-center justify-between">
              <h2 className="taiton-liquid-pill inline-flex items-center rounded-full px-3.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.22em] text-[#0066CC]">
                RECENTLY WATCHED
              </h2>
            </div>
            <HorizontalMomentumRow
              snapAlign="start"
              className="taiton-horiz-center-row -mx-4 flex gap-3 overflow-x-auto scroll-px-4 px-4 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {recentVideos.map((video) => renderVideoCard(video, 'recent', recentVideos))}
            </HorizontalMomentumRow>
          </div>
        </VerticalScrollCard>
      )}

      {/* ALL 11 EXISTING TAITON CATEGORIES AS SEPARATE VERTICAL VIDEO SHELVES */}
      <div className="space-y-2">
        {categorySheets.map((sheet, idx) => {
          const sheetVideos = videosBySheet.get(sheet.id) ?? [];
          const isHydrated =
            !suspended && (sheetVideos.length === 0 || hydratedShelves.has(sheet.id));
          const reservedHeight = shelfHeightsRef.current.get(sheet.id) ?? DEFAULT_SHELF_HEIGHT_PX;
          return (
            <VerticalScrollCard key={sheet.id} index={idx + 1}>
              <div
                id={`mobile-cat-${sheet.id}`}
                data-shelf-id={sheet.id}
                ref={(el) => {
                  if (el) shelfNodeMapRef.current.set(sheet.id, el);
                  else shelfNodeMapRef.current.delete(sheet.id);
                }}
                className="taiton-video-shelf w-full space-y-1.5"
                style={!isHydrated ? { minHeight: `${reservedHeight}px` } : undefined}
              >
                {isHydrated ? (
                  <>
                    <h2 className="taiton-liquid-pill inline-flex items-center rounded-full px-3.5 py-1 font-display text-[15px] font-semibold tracking-tight text-[#1D1D1F]">
                      {sheet.title}
                    </h2>

                    {sheetVideos.length > 0 ? (
                      <HorizontalMomentumRow
                        snapAlign="start"
                        className="taiton-horiz-center-row -mx-4 flex gap-3 overflow-x-auto scroll-px-4 px-4 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                      >
                        {sheetVideos.map((video) => renderVideoCard(video, sheet.id, sheetVideos))}
                      </HorizontalMomentumRow>
                    ) : (
                      <p className="taiton-liquid-chip inline-flex rounded-full px-3 py-1 font-mono text-[10px] tracking-[0.14em] text-[#707070]">
                        No videos uploaded yet
                      </p>
                    )}
                  </>
                ) : (
                  <div className="h-full w-full" aria-hidden="true" />
                )}
              </div>
            </VerticalScrollCard>
          );
        })}
      </div>

      {/* OTT-Style Media Detail Screen (lazy-loaded on demand) */}
      {detailSession && activeDetailVideo && (
        <Suspense fallback={null}>
          <LazyMediaDetailModal
            video={activeDetailVideo}
            playlistVideos={detailSession.playlist}
            originRect={detailSession.originRect}
            categoryId={activeDetailSheet?.id}
            categoryName={activeDetailSheet?.title ?? (activeDetailVideo?.category || '')}
            fallbackImage={activeDetailSheet?.image}
            onClose={handleCloseDetail}
            onPlaybackChange={onVideoModalOpenChange}
            onStartPlayback={(vid) => recordVideoWatched(vid.id)}
            onSelectVideo={(vid) =>
              setDetailSession((prev) => (prev ? { ...prev, video: vid } : null))
            }
          />
        </Suspense>
      )}
    </section>
  );
});
