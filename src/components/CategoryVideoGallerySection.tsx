import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Film, Pause, Play, Trash2 } from 'lucide-react';
import type { HomepageCategory } from '../data/homepageCatalog';
import {
  captureVideoPosterFrame,
  getSheetIdForVideo,
  useCategoryVideoStore,
  type StoredCategoryVideo,
} from '../data/videoStore';
import { recordVideoWatched } from '../data/watchHistoryStore';
import { ScaleYHeading } from './ScaleYHeading';

const LazyMediaDetailModal = lazy(() =>
  import('./MediaDetailModal').then((m) => ({ default: m.MediaDetailModal })),
);

export interface CategorySheetSummary {
  id: string;
  filterCategory: HomepageCategory;
  indexCode: string;
  title: string;
}

interface CategoryVideoGallerySectionProps {
  activeCategory: HomepageCategory;
  activeSheetId: string;
  categorySheets: CategorySheetSummary[];
  onSelectCategory: (category: HomepageCategory) => void;
}

const CATEGORY_TABS: Array<{ id: HomepageCategory; label: string }> = [
  { id: 'all', label: 'All Categories' },
  { id: 'doors-pivots', label: 'Doors & Pivots' },
  { id: 'shower-enclosures', label: 'Shower Enclosures' },
  { id: 'profiles-glass', label: 'Profiles & Glass' },
  { id: 'partitions', label: 'Partitions' },
];

const CATEGORY_GROUP_LABELS: Record<Exclude<HomepageCategory, 'all'>, string> = {
  'doors-pivots': 'Doors & Pivots',
  'shower-enclosures': 'Shower Enclosures',
  'profiles-glass': 'Profiles & Glass',
  partitions: 'Partitions',
};

const ORDERED_CATEGORY_GROUPS: Array<{
  id: Exclude<HomepageCategory, 'all'>;
  code: string;
  label: string;
}> = [
  { id: 'doors-pivots', code: '01', label: 'Doors & Pivots' },
  { id: 'shower-enclosures', code: '02', label: 'Shower Enclosures' },
  { id: 'profiles-glass', code: '03', label: 'Profiles & Glass' },
  { id: 'partitions', code: '04', label: 'Partitions' },
];

function getBentoSpan(index: number, total: number): string {
  const blockStart = Math.floor(index / 5) * 5;
  const inBlock = index % 5;
  const blockCount = Math.min(5, total - blockStart);

  if (blockCount === 1) {
    return 'sm:col-span-2 lg:col-span-4 lg:row-span-2 min-h-[290px]';
  }
  if (blockCount === 2) {
    return inBlock === 0
      ? 'sm:col-span-1 lg:col-span-3 lg:row-span-2 min-h-[260px]'
      : 'sm:col-span-1 lg:col-span-1 lg:row-span-2 min-h-[260px]';
  }
  if (blockCount === 3) {
    if (inBlock === 0) return 'sm:col-span-2 lg:col-span-2 lg:row-span-2 min-h-[280px]';
    return 'sm:col-span-1 lg:col-span-2 lg:row-span-1 min-h-[220px]';
  }
  if (blockCount === 4) {
    if (inBlock === 0) return 'sm:col-span-1 sm:row-span-2 lg:col-span-1 lg:row-span-2 min-h-[280px]';
    if (inBlock === 1) return 'sm:col-span-1 lg:col-span-1 lg:row-span-1 min-h-[220px]';
    if (inBlock === 2) return 'sm:col-span-2 lg:col-span-2 lg:row-span-1 min-h-[220px]';
    return 'sm:col-span-2 lg:col-span-3 lg:row-span-1 min-h-[220px]';
  }

  // Standard 5-card Reverie-inspired asymmetric Bento composition
  if (inBlock === 0) return 'sm:col-span-1 sm:row-span-2 lg:col-span-1 lg:row-span-2 min-h-[300px]';
  if (inBlock === 1) return 'sm:col-span-1 lg:col-span-1 lg:row-span-1 min-h-[220px]';
  if (inBlock === 2) return 'sm:col-span-2 lg:col-span-2 lg:row-span-1 min-h-[220px]';
  if (inBlock === 3) return 'sm:col-span-2 lg:col-span-2 lg:row-span-1 min-h-[220px]';
  return 'sm:col-span-2 lg:col-span-1 lg:row-span-1 min-h-[220px]';
}

export function CategoryVideoGallerySection({
  activeCategory,
  activeSheetId,
  categorySheets,
  onSelectCategory,
}: CategoryVideoGallerySectionProps) {
  const { videos, removeVideo } = useCategoryVideoStore();
  const sectionRef = useRef<HTMLElement>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const posterCacheRef = useRef<Record<string, string>>({});

  const [isInView, setIsInView] = useState(false);
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [videoErrors, setVideoErrors] = useState<Record<string, boolean>>({});
  const [detailVideo, setDetailVideo] = useState<StoredCategoryVideo | null>(null);

  // Lazy-activate thumbnail decoding only once the gallery approaches the viewport
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '380px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const activeSheet = useMemo(
    () => categorySheets.find((s) => s.id === activeSheetId) ?? null,
    [categorySheets, activeSheetId]
  );

  // Group all uploaded videos under their respective category headings
  const groupedSections = useMemo(() => {
    const groupsToShow =
      activeCategory === 'all'
        ? ORDERED_CATEGORY_GROUPS
        : ORDERED_CATEGORY_GROUPS.filter((g) => g.id === activeCategory);

    return groupsToShow
      .map((group) => {
        const items = videos
          .filter((v) => v.category === group.id)
          .sort((a, b) => {
            const aSheetMatch = a.sheetId && a.sheetId === activeSheetId ? 1 : 0;
            const bSheetMatch = b.sheetId && b.sheetId === activeSheetId ? 1 : 0;
            if (aSheetMatch !== bSheetMatch) return bSheetMatch - aSheetMatch;
            return (b.createdAt ?? 0) - (a.createdAt ?? 0);
          });
        return { ...group, videos: items };
      })
      .filter((group) => activeCategory !== 'all' || group.videos.length > 0);
  }, [videos, activeCategory, activeSheetId]);

  const visibleVideos = useMemo<StoredCategoryVideo[]>(
    () => groupedSections.flatMap((group) => group.videos),
    [groupedSections]
  );

  // Lazy-extract poster thumbnails for visible videos and cache across category switches
  useEffect(() => {
    if (!isInView || visibleVideos.length === 0) return;
    let cancelled = false;

    const missing = visibleVideos.filter(
      (v) => !v.thumbnailUrl && !posterCacheRef.current[v.id] && !thumbnails[v.id]
    );
    if (missing.length === 0) return;

    const loadMissingPosters = async () => {
      for (const item of missing) {
        if (cancelled) break;
        const poster = await captureVideoPosterFrame(item.videoSrc, item.previewTime);
        if (!cancelled && poster) {
          posterCacheRef.current[item.id] = poster;
          setThumbnails((prev) => ({ ...prev, [item.id]: poster }));
        }
      }
    };

    loadMissingPosters();
    return () => {
      cancelled = true;
    };
  }, [isInView, visibleVideos, thumbnails]);

  // Pause active playback if category filter changes and hides the playing video
  useEffect(() => {
    if (!playingId) return;
    if (!visibleVideos.some((v) => v.id === playingId)) {
      const el = videoRefs.current[playingId];
      if (el && !el.paused) el.pause();
      setPlayingId(null);
    }
  }, [visibleVideos, playingId]);

  const handleTogglePlay = (id: string) => {
    setPlayingId((prev) => {
      const next = prev === id ? null : id;
      Object.entries(videoRefs.current).forEach(([vidKey, el]) => {
        if (!el) return;
        if (vidKey === next) {
          el.muted = false;
          const playPromise = el.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
              el.muted = true;
              el.play().catch(() => {});
            });
          }
        } else if (!el.paused) {
          el.pause();
        }
      });
      return next;
    });
  };

  const headlinePrimary =
    activeCategory === 'all'
      ? 'Architectural Systems in Motion.'
      : `${CATEGORY_GROUP_LABELS[activeCategory]}.`;

  const headlineSecondary =
    activeCategory === 'all'
      ? 'Select any category above or browse curated hardware films below.'
      : activeSheet && activeSheet.filterCategory === activeCategory
        ? `${activeSheet.indexCode} · ${activeSheet.title} — ${visibleVideos.length} ${visibleVideos.length === 1 ? 'video' : 'videos'}.`
        : `Curated architectural footage — ${visibleVideos.length} ${visibleVideos.length === 1 ? 'video' : 'videos'}.`;

  return (
    <section
      ref={sectionRef}
      id="category-video-gallery"
      aria-label="Category Video Gallery"
      className="relative scroll-mt-24 border-b border-white/20 bg-gradient-to-b from-[#071D49]/35 via-[#0B4F91]/20 to-[#071D49]/55 px-5 py-10 backdrop-blur-[2px] sm:px-8 sm:py-14"
    >
      {/* Editorial Reverie-Inspired Header Row */}
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div className="max-w-3xl">
          <div className="font-mono text-[10px] font-medium tracking-[0.3em] text-[#39BDF5]">
            CATEGORY VIDEO GALLERY // ARCHITECTURAL REELS
          </div>
          <ScaleYHeading
            key={`gallery-heading-${activeCategory}`}
            tag="h2"
            className="mt-2 font-display text-2xl font-medium tracking-tight text-[#FFFFFF] sm:text-4xl"
          >
            {headlinePrimary}
          </ScaleYHeading>
          <p className="mt-1 text-lg font-normal tracking-tight text-[#C8E9FF] sm:text-2xl">
            {headlineSecondary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CATEGORY_TABS.map((tab) => {
            const active = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectCategory(tab.id)}
                className={`rounded-full px-3.5 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.16em] transition-all duration-200 ${
                  active
                    ? 'taiton-liquid-chip-active text-white'
                    : 'taiton-liquid-chip hover:border-[#39BDF5]/60 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category-Grouped Asymmetrical Bento Video Galleries */}
      {visibleVideos.length > 0 ? (
        <div className="mt-9 space-y-12">
          {groupedSections.map((group) => (
            <div key={group.id} className="space-y-4">
              {/* Category Heading Strip */}
              <div className="taiton-crystal-surface flex items-center justify-between px-4 py-3">
                <div className="flex items-center gap-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#FFFFFF]">
                  <span className="text-[#39BDF5]">{group.code} //</span>
                  <span>{group.label}</span>
                </div>
                <span className="font-mono text-[10px] font-medium tracking-[0.2em] text-[#C8E9FF]">
                  {group.videos.length} {group.videos.length === 1 ? 'VIDEO' : 'VIDEOS'}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4 lg:auto-rows-[232px] xl:auto-rows-[252px]">
                {group.videos.map((video, idx) => {
                  const isPlaying = playingId === video.id;
                  const hasError = Boolean(videoErrors[video.id]);
                  const posterUrl =
                    video.thumbnailUrl || thumbnails[video.id] || posterCacheRef.current[video.id];
                  const spanClasses = getBentoSpan(idx, group.videos.length);
                  const inBlock = idx % 5;
                  const categoryLabel = CATEGORY_GROUP_LABELS[video.category];
                  const sheetMatch = video.sheetId
                    ? categorySheets.find((s) => s.id === video.sheetId)
                    : null;

                  return (
                    <article
                      key={video.id}
                      onClick={() => {
                        if (!isPlaying) {
                          setDetailVideo(video);
                        }
                      }}
                      className={`taiton-crystal-card group relative flex flex-col justify-between overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:border-[#39BDF5]/70 hover:shadow-[0_26px_56px_-20px_rgba(57,189,245,0.45)] ${
                        !isPlaying ? 'cursor-pointer' : ''
                      } ${spanClasses}`}
                    >
                      {/* Media Layer: Lazy-decoded poster thumbnail when idle; mounted <video> only on play */}
                      <div className="absolute inset-0 overflow-hidden bg-[#0A1322]">
                        {isPlaying && !hasError ? (
                          <video
                            ref={(el) => {
                              videoRefs.current[video.id] = el;
                            }}
                            src={video.videoSrc}
                            poster={posterUrl}
                            autoPlay
                            controls
                            playsInline
                            disablePictureInPicture
                            onEnded={() => {
                              setPlayingId((curr) => (curr === video.id ? null : curr));
                            }}
                            onError={() => {
                              setVideoErrors((prev) => ({ ...prev, [video.id]: true }));
                              setPlayingId((curr) => (curr === video.id ? null : curr));
                            }}
                            className="relative z-[1] h-full w-full bg-[#070E1A] object-contain object-center"
                          />
                        ) : hasError ? (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-2 font-mono text-[10px] tracking-[0.2em] text-white/60">
                            <Film className="h-5 w-5 text-[#87CEEB]/70" />
                            <span>VIDEO UNAVAILABLE</span>
                          </div>
                        ) : posterUrl ? (
                          <img
                            src={posterUrl}
                            alt={video.title}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_30%_25%,rgba(135,206,235,0.2),rgba(11,22,40,0.95))]">
                            <Film className="h-6 w-6 text-[#87CEEB]/60" />
                          </div>
                        )}
                      </div>

                      {/* Readable Gradient Scrim (fades out cleanly while playing) */}
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-0 z-[2] transition-opacity duration-300 ${
                          isPlaying
                            ? 'opacity-0'
                            : 'bg-gradient-to-b from-[#071020]/65 via-[#071020]/20 to-[#071020]/90 opacity-100 group-hover:via-[#071020]/10'
                        }`}
                      />

                      {/* Top Row: Category Badge & Subtle Corner Indicator / Pause */}
                      <div className="relative z-10 flex items-start justify-between gap-2 p-4 sm:p-5">
                        {!isPlaying ? (
                          <>
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-[#0A1426]/55 px-2.5 py-1 font-mono text-[9px] font-medium uppercase tracking-[0.16em] text-[#EAF6FF] backdrop-blur-md">
                              <span>{sheetMatch ? sheetMatch.title : categoryLabel}</span>
                            </span>

                            <div className="flex items-center gap-1.5">
                              {video.isAdminUpload && (
                                <button
                                  type="button"
                                  aria-label={`Remove uploaded video ${video.title}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    removeVideo(video.id);
                                  }}
                                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-[#0A1426]/65 text-white/80 opacity-0 backdrop-blur-md transition-all hover:border-red-300 hover:bg-red-500/80 hover:text-white group-hover:opacity-100"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/25 bg-[#0A1426]/55 text-white/90 backdrop-blur-md transition-all duration-300 group-hover:border-[#87CEEB] group-hover:bg-[#FFFFFF] group-hover:text-[#14367D]">
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </span>
                            </div>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleTogglePlay(video.id);
                            }}
                            className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-[#0A1426]/80 px-3 py-1 font-mono text-[10px] font-medium tracking-[0.14em] text-white backdrop-blur-md hover:border-white hover:bg-white hover:text-[#14367D]"
                          >
                            <Pause className="h-3 w-3" />
                            <span>Pause</span>
                          </button>
                        )}
                      </div>

                      {/* Bottom Overlay: Title, Subtle Play Indicator, and Hover Description */}
                      <div
                        className={`relative z-10 mt-auto p-4 transition-opacity duration-300 sm:p-5 ${
                          isPlaying ? 'pointer-events-none opacity-0' : 'opacity-100'
                        }`}
                      >
                        <h3
                          className={`font-display font-medium tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)] ${
                            inBlock === 0 || inBlock === 3
                              ? 'text-lg leading-snug sm:text-xl'
                              : 'text-base leading-snug sm:text-lg'
                          }`}
                        >
                          {video.title}
                        </h3>

                        <p className="mt-1 line-clamp-2 max-h-0 overflow-hidden text-xs leading-relaxed text-[#EAF6FF]/85 opacity-0 transition-all duration-300 group-hover:max-h-14 group-hover:opacity-100">
                          {video.description}
                        </p>

                        <div className="mt-3 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            disabled={hasError}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleTogglePlay(video.id);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-[#FFFFFF]/15 px-3.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-white backdrop-blur-md transition-all duration-200 hover:border-white hover:bg-white hover:text-[#14367D] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Play className="h-3 w-3 fill-current" />
                            <span>Play Video</span>
                          </button>

                          <span className="truncate font-mono text-[9px] tracking-[0.14em] text-white/60 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                            {video.filename}
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-8 rounded-2xl border border-[#D5E8F5] bg-[#FFFFFF]/80 px-6 py-14 text-center backdrop-blur-sm">
          <div className="font-mono text-xs tracking-[0.22em] text-[#14367D]">
            NO VIDEOS IN THIS CATEGORY
          </div>
        </div>
      )}

      {detailVideo && (
        <Suspense fallback={null}>
          <LazyMediaDetailModal
            video={detailVideo}
            categoryId={getSheetIdForVideo(detailVideo)}
            categoryName={
              categorySheets.find((s) => s.id === getSheetIdForVideo(detailVideo))?.title ??
              CATEGORY_GROUP_LABELS[detailVideo.category]
            }
            onClose={() => setDetailVideo(null)}
            onStartPlayback={(vid) => recordVideoWatched(vid.id)}
          />
        </Suspense>
      )}
    </section>
  );
}
