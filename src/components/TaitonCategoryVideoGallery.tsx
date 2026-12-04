import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUp, Pause, Play } from 'lucide-react';
import type { HomepageCategory } from '../data/homepageCatalog';

export interface VideoGalleryOriginRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface VideoGallerySession {
  category: HomepageCategory;
  categoryTitle: string;
  categoryLabel: string;
  coverImage: string;
  originRect: VideoGalleryOriginRect;
  savedScrollY: number;
  nonce: number;
}

interface CategoryVideoItem {
  id: string;
  category: Exclude<HomepageCategory, 'all'>;
  title: string;
  filename: string;
  description: string;
  videoSrc: string;
  previewTime: number;
}

interface TaitonCategoryVideoGalleryProps {
  session: VideoGallerySession | null;
  onCloseComplete: () => void;
}

const UPLOADED_VIDEO_FILE = 'hero-banner.mp4';
const UPLOADED_VIDEO_PATH = `${import.meta.env.BASE_URL}videos/${UPLOADED_VIDEO_FILE}`;

const UPLOADED_CATEGORY_VIDEOS: CategoryVideoItem[] = [
  {
    id: 'vid-se-01',
    category: 'shower-enclosures',
    title: 'Frameless Pivot Shower Enclosure',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Frameless 10 mm low-iron architectural glass enclosure with brushed gold 316L pivot hardware and marble backdrop.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 0.4,
  },
  {
    id: 'vid-se-02',
    category: 'shower-enclosures',
    title: 'Brushed Brass Hinge Articulation',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Precision-machined stainless steel pivot hinges carrying dual glass panels with silent self-centering hydraulic action.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 2.2,
  },
  {
    id: 'vid-dp-01',
    category: 'doors-pivots',
    title: 'Tubular Pull Bar & Pivot Door Leaf',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Full-height tempered architectural door leaf paired with milled vertical pull handle and concealed top pivot track.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 3.6,
  },
  {
    id: 'vid-dp-02',
    category: 'doors-pivots',
    title: 'Synchronized Threshold Motion',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Smooth damped pivot swing and flush threshold seal engineered for residential sanctuaries and hospitality suites.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 5.0,
  },
  {
    id: 'vid-pg-01',
    category: 'profiles-glass',
    title: 'Anodized Frame & Perimeter Channel',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Slimline brushed metallic perimeter extrusions uniting concealed wall fixings with edge-polished tempered glazing.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 1.5,
  },
  {
    id: 'vid-pg-02',
    category: 'profiles-glass',
    title: 'Low-Iron Glass Optical Clarity',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Crystal-clear tempered architectural glazing engineered to preserve interior stone veining and warm timber slats.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 4.4,
  },
  {
    id: 'vid-pt-01',
    category: 'partitions',
    title: 'Acoustic Glass Enclosure Division',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Modular glass partition geometry separating serene interior zones without breaking spatial light continuity.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 2.8,
  },
  {
    id: 'vid-pt-02',
    category: 'partitions',
    title: 'Timber Baffle & Stone Interior Suite',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Minimalist corner glazing junction framed between vertical wood battens and dark honed architectural stone walls.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 6.1,
  },
  {
    id: 'vid-se-03',
    category: 'shower-enclosures',
    title: 'Overhead Rain Head & Splash Study',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Dynamic water containment along flush-mounted floor perimeter seals and beveled frameless corner glass joints.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 6.8,
  },
  {
    id: 'vid-se-04',
    category: 'shower-enclosures',
    title: 'Evening Marble Spa Reflection',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Warm ambient hospitality lighting reflected across low-iron tempered glass and brushed metallic 316L fittings.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 7.9,
  },
  {
    id: 'vid-dp-03',
    category: 'doors-pivots',
    title: 'Concealed Hardware Clearance Check',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Calibrated ±0.05 mm hinge reveal maintaining uniform shadow gaps across tall architectural glass openings.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 7.2,
  },
  {
    id: 'vid-pg-03',
    category: 'profiles-glass',
    title: 'Mitered Metallic Corner Joinery',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Continuous 45-degree extruded corners machined for zero-gap glass retention and refined tactile finish.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 8.4,
  },
  {
    id: 'vid-pt-03',
    category: 'partitions',
    title: 'Full-Height Monolithic Sightline',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Minimal bottom rail and concealed ceiling channel delivering unobstructed full-height transparency.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 0.9,
  },
  {
    id: 'vid-dp-04',
    category: 'doors-pivots',
    title: 'Vertical Stile Pull Integration',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Ergonomic solid brass and stainless back-to-back tubular pull mounted through precision CNC glass bores.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 5.7,
  },
  {
    id: 'vid-pg-04',
    category: 'profiles-glass',
    title: 'PVD Brushed Surface Endurance',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Vapour-deposited metallic coat tested for long-term architectural durability in high-moisture interiors.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 3.1,
  },
  {
    id: 'vid-pt-04',
    category: 'partitions',
    title: 'Floor-to-Ceiling Acoustic Seal',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Recessed EPDM perimeter gasket isolating studio and sanctuary spaces with refined edge detailing.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 7.5,
  },
];

type TransitionPhase = 'entering' | 'open' | 'exiting';

function computeOriginTransform(rect: VideoGalleryOriginRect) {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const vx = vw / 2;
  const vy = vh / 2;

  const dx = cx - vx;
  const dy = cy - vy;
  const sx = Math.max(rect.width / vw, 0.14);
  const sy = Math.max(rect.height / vh, 0.18);
  const tiltY = -((cx - vx) / Math.max(vx, 1)) * 12;

  return {
    dx,
    dy,
    sx,
    sy,
    tiltY,
  };
}

export function TaitonCategoryVideoGallery({
  session,
  onCloseComplete,
}: TaitonCategoryVideoGalleryProps) {
  const [phase, setPhase] = useState<TransitionPhase>('entering');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [videoErrors, setVideoErrors] = useState<Record<string, boolean>>({});
  const [scrollTop, setScrollTop] = useState(0);
  const [pullProgress, setPullProgress] = useState(0);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const pullRawRef = useRef(0);
  const pullDecayTimerRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const isClosingRef = useRef(false);

  const categoryVideos = useMemo(() => {
    if (!session) return [];
    if (session.category === 'all') return UPLOADED_CATEGORY_VIDEOS;
    return UPLOADED_CATEGORY_VIDEOS.filter((v) => v.category === session.category);
  }, [session]);

  const originGeometry = useMemo(() => {
    if (!session) return null;
    return computeOriginTransform(session.originRect);
  }, [session]);

  const pauseAllGalleryVideos = useCallback(() => {
    Object.values(videoRefs.current).forEach((el) => {
      if (el && !el.paused) {
        el.pause();
      }
    });
  }, []);

  const triggerReverseClose = useCallback(() => {
    if (isClosingRef.current || !session) return;
    isClosingRef.current = true;
    pauseAllGalleryVideos();
    setPlayingId(null);
    setPullProgress(0);
    pullRawRef.current = 0;
    setPhase('exiting');

    window.setTimeout(() => {
      document.body.style.overflow = '';
      window.scrollTo({ top: session.savedScrollY, behavior: 'auto' });
      onCloseComplete();
    }, 760);
  }, [session, pauseAllGalleryVideos, onCloseComplete]);

  // Enter Parapet-style 3D swoop when category card is clicked
  useEffect(() => {
    if (!session) return;

    isClosingRef.current = false;
    pullRawRef.current = 0;
    setPullProgress(0);
    setScrollTop(0);
    setPlayingId(null);
    setVideoErrors({});
    setPhase('entering');

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }

    const enterTimer = window.setTimeout(() => {
      setPhase('open');
    }, 60);

    return () => {
      window.clearTimeout(enterTimer);
      if (pullDecayTimerRef.current) {
        window.clearTimeout(pullDecayTimerRef.current);
      }
      document.body.style.overflow = prevOverflow;
    };
  }, [session]);

  // Handle wheel/trackpad scroll-up at top of gallery -> exact reverse transition back to category section
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!session || !el) return;

    const handleWheel = (e: WheelEvent) => {
      if (isClosingRef.current || phase !== 'open') return;

      // Scroll up when already at the top of the gallery container
      if (el.scrollTop <= 2 && e.deltaY < 0) {
        e.preventDefault();
        if (pullDecayTimerRef.current) {
          window.clearTimeout(pullDecayTimerRef.current);
        }

        const step = Math.min(Math.abs(e.deltaY), 95) / 150;
        const nextPull = Math.min(1, pullRawRef.current + step);
        pullRawRef.current = nextPull;
        setPullProgress(nextPull);

        if (nextPull >= 0.36) {
          triggerReverseClose();
          return;
        }

        pullDecayTimerRef.current = window.setTimeout(() => {
          pullRawRef.current = 0;
          setPullProgress(0);
        }, 190);
      } else if (pullRawRef.current > 0) {
        pullRawRef.current = 0;
        setPullProgress(0);
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [session, phase, triggerReverseClose]);

  // Touch support for scrolling back up at the top of the gallery on mobile/trackpad touch
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const el = scrollContainerRef.current;
    if (!el || isClosingRef.current || phase !== 'open' || touchStartYRef.current === null) return;

    const currentY = e.touches[0]?.clientY ?? touchStartYRef.current;
    const dy = currentY - touchStartYRef.current;
    if (el.scrollTop <= 2 && dy > 0) {
      const nextPull = Math.min(1, dy / 160);
      pullRawRef.current = nextPull;
      setPullProgress(nextPull);
    }
  };

  const handleTouchEnd = () => {
    if (pullRawRef.current >= 0.34) {
      triggerReverseClose();
    } else {
      pullRawRef.current = 0;
      setPullProgress(0);
    }
    touchStartYRef.current = null;
  };

  // Toggle video playback strictly for one card at a time (no simultaneous multi-play)
  const handleTogglePlayVideo = (id: string) => {
    setPlayingId((prev) => {
      const next = prev === id ? null : id;
      Object.entries(videoRefs.current).forEach(([vidKey, el]) => {
        if (!el) return;
        if (vidKey === next) {
          el.muted = false;
          const p = el.play();
          if (p && typeof p.catch === 'function') {
            p.catch(() => {
              // Fallback to muted inline playback if audio autoplay policy restricts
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

  if (!session || !originGeometry) return null;

  const isMorphing = phase === 'entering' || phase === 'exiting';
  const heroParallaxY = Math.min(scrollTop * 0.22, 44);
  const heroScale = 1 - Math.min(scrollTop * 0.00025, 0.045);

  const transformStyle = isMorphing
    ? `translate3d(${originGeometry.dx}px, ${originGeometry.dy}px, -160px) scale(${originGeometry.sx}, ${originGeometry.sy}) rotateX(15deg) rotateY(${originGeometry.tiltY}deg)`
    : pullProgress > 0
      ? `translate3d(0px, ${pullProgress * 32}px, ${-pullProgress * 80}px) scale(${1 - pullProgress * 0.09}) rotateX(${pullProgress * 9}deg)`
      : 'translate3d(0px, 0px, 0px) scale(1) rotateX(0deg) rotateY(0deg)';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${session.categoryTitle} Video Gallery`}
      className="fixed inset-0 z-50 overflow-hidden"
      style={{ perspective: '1900px' }}
    >
      {/* Cinematic Obsidian Depth Backdrop */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-[#050609] transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          phase === 'exiting'
            ? 'opacity-0'
            : phase === 'entering'
              ? 'opacity-30'
              : 'opacity-100'
        }`}
      />

      {/* Parapet 3D Perspective Expanding / Returning Gallery Container */}
      <div
        ref={scrollContainerRef}
        onScroll={(e) => {
          setScrollTop(e.currentTarget.scrollTop);
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className={`relative h-full w-full overflow-y-auto overscroll-contain bg-[#07080B] text-white ${
          isMorphing
            ? 'overflow-hidden rounded-2xl border border-white/20 shadow-[0_40px_120px_rgba(0,0,0,0.95)]'
            : 'rounded-none border-0'
        }`}
        style={{
          transformStyle: 'preserve-3d',
          transform: transformStyle,
          opacity: phase === 'entering' ? 0.35 : phase === 'exiting' ? 0 : 1,
          transition:
            pullProgress > 0 && phase === 'open'
              ? 'transform 90ms linear, border-radius 650ms cubic-bezier(0.22,1,0.36,1)'
              : 'transform 760ms cubic-bezier(0.22, 1, 0.36, 1), opacity 620ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 720ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {/* Sticky Minimal Top Navigation Bar with Category Return Trigger */}
        <div className="sticky top-0 z-30 border-b border-white/10 bg-[#07080B]/88 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1460px] items-center justify-between gap-4 px-4 py-3.5 sm:px-8">
            <div className="flex items-center gap-3">
              <span className="border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] tracking-[0.2em] text-[#87CEEB]">
                {session.categoryLabel}
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-white/80">
                {session.categoryTitle}
              </span>
            </div>

            <button
              type="button"
              onClick={triggerReverseClose}
              className="inline-flex items-center gap-2 border border-white/20 bg-white/5 px-3.5 py-1.5 font-mono text-[10px] tracking-[0.18em] text-white/85 transition-colors hover:border-white hover:bg-white hover:text-[#07080B]"
            >
              <ArrowUp className="h-3.5 w-3.5" />
              <span>SCROLL UP TO RETURN</span>
            </button>
          </div>
        </div>

        {/* Connected Category Card Header Banner (Parallax Layer on Scroll Down) */}
        <div
          className="relative overflow-hidden border-b border-white/10"
          style={{
            transform: `translate3d(0, ${heroParallaxY}px, 0) scale(${heroScale})`,
            transformOrigin: 'center top',
          }}
        >
          <img
            src={session.coverImage}
            alt={session.categoryTitle}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35 [filter:brightness(0.7)_contrast(1.08)_saturate(0.8)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#07080B]/70 via-[#07080B]/75 to-[#07080B]"
          />

          <div className="relative z-10 mx-auto max-w-[1460px] px-4 py-10 sm:px-8 sm:py-14">
            <div className="font-mono text-[10px] tracking-[0.28em] text-[#87CEEB]">
              TAITON VIDEO ARCHIVE // {session.categoryLabel}
            </div>
            <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-white sm:text-5xl">
              {session.categoryTitle}
            </h2>
            <p className="mt-2.5 max-w-2xl text-sm text-white/70">
              Uploaded category media ({categoryVideos.length}{' '}
              {categoryVideos.length === 1 ? 'video' : 'videos'}). Scroll down to inspect all videos
              or scroll back to the top to return.
            </p>
          </div>
        </div>

        {/* Full-Screen Dark 4-Column Video Gallery Matching Reference Screenshot */}
        <div className="mx-auto max-w-[1460px] px-4 py-8 sm:px-8 sm:py-12">
          {categoryVideos.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {categoryVideos.map((video, idx) => {
                const isPlaying = playingId === video.id;
                const hasError = Boolean(videoErrors[video.id]);

                return (
                  <motion.article
                    key={`${session.category}-${video.id}`}
                    initial={{ opacity: 0, y: 34, scale: 0.96 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={{ root: scrollContainerRef, once: true, amount: 0.12 }}
                    transition={{
                      duration: 0.62,
                      delay: (idx % 4) * 0.06,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="group flex flex-col border border-white/[0.12] bg-[#0B0D11] p-3.5 transition-colors duration-300 hover:border-white/30 hover:bg-[#101319]"
                  >
                    {/* Actual Uploaded Video Thumbnail / Preview Player */}
                    <div
                      onClick={() => {
                        if (!hasError && !isPlaying) handleTogglePlayVideo(video.id);
                      }}
                      className={`relative aspect-video w-full overflow-hidden bg-black ${
                        !isPlaying && !hasError ? 'cursor-pointer' : ''
                      }`}
                    >
                      {!hasError ? (
                        <video
                          ref={(el) => {
                            videoRefs.current[video.id] = el;
                          }}
                          src={`${video.videoSrc}#t=${video.previewTime}`}
                          preload="metadata"
                          muted={!isPlaying}
                          playsInline
                          controls={isPlaying}
                          disablePictureInPicture
                          onEnded={() => {
                            setPlayingId((curr) => (curr === video.id ? null : curr));
                          }}
                          onError={() => {
                            setVideoErrors((prev) => ({ ...prev, [video.id]: true }));
                          }}
                          className="h-full w-full object-contain object-center"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-mono text-[10px] tracking-[0.2em] text-white/55">
                          VIDEO UNAVAILABLE
                        </div>
                      )}

                      {!isPlaying && !hasError && (
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/50 bg-black/65 text-white backdrop-blur-sm">
                            <Play className="ml-0.5 h-4 w-4" />
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Video Title & Uploaded Filename */}
                    <div className="mt-3 flex items-baseline justify-between gap-2">
                      <h3 className="truncate text-[13px] font-medium tracking-tight text-white">
                        {video.title}
                      </h3>
                      <span className="shrink-0 font-mono text-[10px] text-white/45">
                        {video.filename}
                      </span>
                    </div>

                    {/* Dark Recessed Description Panel Matching Reference Screenshot */}
                    <div className="mt-2.5 min-h-[78px] flex-1 border border-white/[0.08] bg-[#12151C] p-3 font-mono text-[11px] leading-relaxed text-white/70">
                      {video.description}
                    </div>

                    {/* Bottom-Right Play Action Button */}
                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleTogglePlayVideo(video.id)}
                        disabled={hasError}
                        className="inline-flex items-center gap-1.5 border border-white/25 bg-[#12151C] px-4 py-1.5 text-[11px] font-medium tracking-wide text-white transition-colors hover:border-white hover:bg-white hover:text-[#07080B] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {isPlaying ? (
                          <>
                            <Pause className="h-3 w-3" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3" />
                            <span>Play Video</span>
                          </>
                        )}
                      </button>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          ) : (
            <div className="border border-white/10 bg-[#0B0D11] px-6 py-16 text-center">
              <div className="font-mono text-xs tracking-[0.22em] text-white/75">
                NO UPLOADED VIDEOS IN THIS CATEGORY
              </div>
              <p className="mt-2 text-xs text-white/50">
                Scroll up to return to the category cards section.
              </p>
            </div>
          )}

          {/* Bottom Scroll Spacer & Gentle Return Prompt */}
          <div className="mt-14 flex items-center justify-between border-t border-white/10 pt-6 font-mono text-[10px] tracking-[0.2em] text-white/45">
            <span>TAITON // {session.categoryTitle.toUpperCase()}</span>
            <button
              type="button"
              onClick={triggerReverseClose}
              className="text-[#87CEEB] transition-colors hover:text-white"
            >
              ↑ RETURN TO CATEGORIES
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
