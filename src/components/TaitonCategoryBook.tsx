import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, X } from 'lucide-react';
import type { HomepageCategory } from '../data/homepageCatalog';
import imgAllSystems from '../assets/categories/all-systems.jpg';
import imgDoorsPivots from '../assets/categories/doors-pivots.jpg';
import imgProfilesGlass from '../assets/categories/profiles-glass.jpg';
import imgPartitions from '../assets/categories/partitions.jpg';
import imgShowerEnclosures from '../assets/categories/shower-enclosures.jpg';

export interface BookTriggerSession {
  category: HomepageCategory;
  nonce: number;
}

interface TaitonCategoryBookProps {
  session: BookTriggerSession | null;
  onRequestReturnToCategories: () => void;
  onDismiss: () => void;
}

interface BookChapterPage {
  code: string;
  chapterTag: string;
  title: string;
  caption: string;
  specLabel: string;
  specValue: string;
  videoSrc: string;
  posterSrc: string;
}

interface CategoryBookData {
  editionTitle: string;
  coverLabel: string;
  coverSubtitle: string;
  coverImage: string;
  pages: BookChapterPage[];
}

const UPLOADED_VIDEO_SRC = `${import.meta.env.BASE_URL}videos/hero-banner.mp4`;

const BOOK_DATA_BY_CATEGORY: Record<HomepageCategory, CategoryBookData> = {
  all: {
    editionTitle: 'All Systems',
    coverLabel: '01 / COLLECTION',
    coverSubtitle: 'Architectural Hardware Monograph · Complete 2026 Portfolio',
    coverImage: imgAllSystems,
    pages: [
      {
        code: '01',
        chapterTag: 'OVERVIEW // THRESHOLD',
        title: 'Spatial Continuity',
        caption:
          'Concealed multi-track glazing, heavy-duty stainless pivots, and bespoke extruded frames unified across one architectural system.',
        specLabel: 'TOLERANCE',
        specValue: '±0.05 mm CNC Machined',
        videoSrc: UPLOADED_VIDEO_SRC,
        posterSrc: imgAllSystems,
      },
      {
        code: '02',
        chapterTag: 'MOVEMENT // ARTICULATION',
        title: 'Synchronized Motion',
        caption:
          'Precision ball-race carriages and damped soft-close actuators engineered for whisper-quiet, effortless travel under load.',
        specLabel: 'LOAD RATING',
        specValue: 'Up to 180 kg / Leaf',
        videoSrc: UPLOADED_VIDEO_SRC,
        posterSrc: imgDoorsPivots,
      },
      {
        code: '03',
        chapterTag: 'ALLOY // FINISH',
        title: 'Marine 316L & 6060-T66',
        caption:
          'Salt-mist resilient stainless castings paired with 25 µm deep-anodized architectural aluminium extrusions.',
        specLabel: 'FINISH',
        specValue: 'PVD Satin / Obsidian Anodized',
        videoSrc: UPLOADED_VIDEO_SRC,
        posterSrc: imgProfilesGlass,
      },
      {
        code: '04',
        chapterTag: 'ATELIER // EDITION',
        title: 'Bespoke Residences',
        caption:
          'Tailored hardware suites installed in flagship villas, hospitality spas, and contemporary glass towers worldwide.',
        specLabel: 'SERIES',
        specValue: 'TAITON Architectural 2026',
        videoSrc: UPLOADED_VIDEO_SRC,
        posterSrc: imgShowerEnclosures,
      },
    ],
  },
  'doors-pivots': {
    editionTitle: 'Doors & Pivots',
    coverLabel: '02 / KINETIC & ENTRY',
    coverSubtitle: 'Sliding-Folding Channels, Concealed Pivots & Timber Slabs',
    coverImage: imgDoorsPivots,
    pages: [
      {
        code: '01',
        chapterTag: 'PIVOT // CONCEALED',
        title: 'Monolithic Entry Leaves',
        caption:
          'Full-height 2,740 mm timber and anodized aluminium door slabs turning smoothly on zero-sag hydraulic bottom pivots.',
        specLabel: 'HEIGHT',
        specValue: 'Up to 2,740 mm Continuous',
        videoSrc: UPLOADED_VIDEO_SRC,
        posterSrc: imgDoorsPivots,
      },
      {
        code: '02',
        chapterTag: 'TRACK // BI-PARTING',
        title: 'Twin-Track Gliding',
        caption:
          'Concealed top header tracks carry tempered low-iron glass leaves in synchronized parting geometry without bottom rails.',
        specLabel: 'RUN LIFE',
        specValue: '100,000+ Tested Cycles',
        videoSrc: UPLOADED_VIDEO_SRC,
        posterSrc: imgAllSystems,
      },
      {
        code: '03',
        chapterTag: 'HARDWARE // HANDLES',
        title: 'Machined Pull Architecture',
        caption:
          'Solid milled tubular pull bars with micro-chamfered standoffs align cleanly with anodized vertical stiles.',
        specLabel: 'ALLOY',
        specValue: 'AISI 316L + EN AW-6060',
        videoSrc: UPLOADED_VIDEO_SRC,
        posterSrc: imgProfilesGlass,
      },
    ],
  },
  'profiles-glass': {
    editionTitle: 'Profiles & Glass',
    coverLabel: '03 / EXTRUSIONS',
    coverSubtitle: 'Series T-45 / T-80 Thermal-Break Profiles & Structural Glazing',
    coverImage: imgProfilesGlass,
    pages: [
      {
        code: '01',
        chapterTag: 'SECTION // T-45 / T-80',
        title: 'Multi-Chamber Extrusions',
        caption:
          '2.0 mm uniform structural wall thickness with dual polyamide PA66 GF25 thermal barriers and recessed EPDM grooves.',
        specLabel: 'SIGHTLINE',
        specValue: '28 mm Ultra-Narrow',
        videoSrc: UPLOADED_VIDEO_SRC,
        posterSrc: imgProfilesGlass,
      },
      {
        code: '02',
        chapterTag: 'GLAZING // OPTICS',
        title: 'Low-Iron Tempered Glass',
        caption:
          'Diamond-polished 10 mm to 16 mm acoustic safety panes seated cleanly inside concealed perimeter gasket pockets.',
        specLabel: 'ACOUSTICS',
        specValue: 'STC 40 – 44 Insulation',
        videoSrc: UPLOADED_VIDEO_SRC,
        posterSrc: imgPartitions,
      },
      {
        code: '03',
        chapterTag: 'CORNER // CRIMPING',
        title: 'Precision Miter Joinery',
        caption:
          'Rigid internal aluminium cleats ensure zero-gap 45° corners across floor-to-ceiling glass spans.',
        specLabel: 'TOLERANCE',
        specValue: '±0.05 mm Milled Joint',
        videoSrc: UPLOADED_VIDEO_SRC,
        posterSrc: imgAllSystems,
      },
    ],
  },
  partitions: {
    editionTitle: 'Partitions',
    coverLabel: '04 / ACOUSTIC',
    coverSubtitle: 'Slimline Modular Acoustic Walls & Vision-Slot Thresholds',
    coverImage: imgPartitions,
    pages: [
      {
        code: '01',
        chapterTag: 'SUITE // EXECUTIVE',
        title: 'Acoustic Glass Divisions',
        caption:
          'Floor-to-ceiling frameless acoustic glass modules divide quiet executive rooms without interrupting natural light.',
        specLabel: 'RATING',
        specValue: 'STC 44 Acoustic Isolation',
        videoSrc: UPLOADED_VIDEO_SRC,
        posterSrc: imgPartitions,
      },
      {
        code: '02',
        chapterTag: 'SLAB // VISION',
        title: 'Linear Shadow Inlays',
        caption:
          'Matte charcoal slabs and stone-beige architectural leaves integrate recessed anodized shadow grooves and magnetic latches.',
        specLabel: 'THICKNESS',
        specValue: '54 mm Acoustic Leaf Core',
        videoSrc: UPLOADED_VIDEO_SRC,
        posterSrc: imgDoorsPivots,
      },
      {
        code: '03',
        chapterTag: 'SYSTEM // MODULAR',
        title: 'Concealed Perimeter Seals',
        caption:
          'Brushless drop-down acoustic seals engage automatically at closure for uninterrupted studio quiet.',
        specLabel: 'FINISH',
        specValue: 'Obsidian Matte / Warm Ash',
        videoSrc: UPLOADED_VIDEO_SRC,
        posterSrc: imgProfilesGlass,
      },
    ],
  },
  'shower-enclosures': {
    editionTitle: 'Shower Enclosures',
    coverLabel: '05 / FRAMELESS 316L',
    coverSubtitle: 'Frameless Marine-Steel Pivot Enclosures & Hydraulic Seals',
    coverImage: imgShowerEnclosures,
    pages: [
      {
        code: '01',
        chapterTag: 'ENCLOSURE // FRAMELESS',
        title: 'Architectural Glass Sanctuary',
        caption:
          'Minimalist tempered enclosures showcase continuous stone and timber architecture with crystal clarity.',
        specLabel: 'GLASS',
        specValue: '10 mm Tempered Low-Iron',
        videoSrc: UPLOADED_VIDEO_SRC,
        posterSrc: imgShowerEnclosures,
      },
      {
        code: '02',
        chapterTag: 'HINGE // MARINE 316L',
        title: 'Self-Centering Pivot Hinge',
        caption:
          'Precision CNC-machined marine stainless hinges deliver smooth 90° dual-swing articulation with zero-drip perimeter sealing.',
        specLabel: 'CAPACITY',
        specValue: '65 kg / Pivot Panel',
        videoSrc: UPLOADED_VIDEO_SRC,
        posterSrc: imgAllSystems,
      },
      {
        code: '03',
        chapterTag: 'SURFACE // PVD',
        title: 'Brushed Gold & Obsidian',
        caption:
          'Multi-layer PVD metallic coatings resist steam corrosion, lime residue, and daily wear for decades.',
        specLabel: 'CORROSION',
        specValue: '1,000 hr Salt-Spray Tested',
        videoSrc: UPLOADED_VIDEO_SRC,
        posterSrc: imgProfilesGlass,
      },
    ],
  },
};

type BookPhase =
  | 'closed'
  | 'opening-forward'
  | 'open'
  | 'opening-reverse-start'
  | 'reversing-to-front'
  | 'auto-closing'
  | 'manual-closing';

const PAGE_TURN_MS = 860;
const SEQUENCE_STEP_MS = 740;

export function TaitonCategoryBook({
  session,
  onRequestReturnToCategories,
  onDismiss,
}: TaitonCategoryBookProps) {
  const activeBook = useMemo(
    () => (session ? BOOK_DATA_BY_CATEGORY[session.category] : BOOK_DATA_BY_CATEGORY.all),
    [session]
  );
  const totalPages = activeBook.pages.length;

  // Number of leaves currently turned over to the left:
  // 0 = Book completely closed (Cover on right/center)
  // 1 = Cover open, Spread 0 (Page 01) active
  // k = Page (k-1) active (k in [1 .. totalPages])
  const [turnedLeaves, setTurnedLeaves] = useState(0);
  const [turningLeaf, setTurningLeaf] = useState<number | null>(null);
  const [phase, setPhase] = useState<BookPhase>('closed');
  const [isTurning, setIsTurning] = useState(false);
  const [videoErrors, setVideoErrors] = useState<Record<number, boolean>>({});
  const [videoProgress, setVideoProgress] = useState(0);

  // Track which categories completed forward playback naturally via video `onEnded`
  const completedForwardRef = useRef<Partial<Record<HomepageCategory, boolean>>>({});
  const videoRefs = useRef<Record<number, HTMLVideoElement | null>>({});
  const savedTimesRef = useRef<Record<string, number>>({});
  const timersRef = useRef<number[]>([]);
  const mountedCategoryRef = useRef<HomepageCategory>('all');

  const activePageIdx = Math.max(0, Math.min(totalPages - 1, turnedLeaves - 1));
  const isCoverOpen = turnedLeaves >= 1;

  const clearScheduledTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const pauseAllVideos = useCallback(
    (saveProgressForPageIdx?: number) => {
      Object.entries(videoRefs.current).forEach(([keyStr, el]) => {
        if (!el) return;
        const idx = Number(keyStr);
        if (
          saveProgressForPageIdx !== undefined &&
          idx === saveProgressForPageIdx &&
          Number.isFinite(el.currentTime) &&
          el.duration > 0 &&
          el.currentTime < el.duration - 0.15
        ) {
          savedTimesRef.current[`${mountedCategoryRef.current}:${idx}`] = el.currentTime;
        }
        if (!el.paused) {
          el.pause();
        }
      });
    },
    []
  );

  // Open / Reopen state machine whenever a category card is clicked
  useEffect(() => {
    if (!session) return;

    clearScheduledTimers();
    pauseAllVideos();
    mountedCategoryRef.current = session.category;
    setVideoErrors({});
    setVideoProgress(0);

    const shouldRewindFromEnd = Boolean(completedForwardRef.current[session.category]);
    const pagesLen = BOOK_DATA_BY_CATEGORY[session.category].pages.length;

    if (shouldRewindFromEnd) {
      // Section 6: Reopen directly onto the last video page, then step reverse page turns to page 1
      setTurnedLeaves(0);
      setPhase('opening-reverse-start');
      setIsTurning(true);

      scheduleTimer(() => {
        setTurnedLeaves(pagesLen);

        let step = pagesLen;
        const stepBack = () => {
          if (step <= 1) {
            completedForwardRef.current[session.category] = false;
            setTurningLeaf(null);
            setPhase('open');
            setIsTurning(false);
            return;
          }
          step -= 1;
          setTurningLeaf(step);
          setPhase('reversing-to-front');
          setTurnedLeaves(step);
          scheduleTimer(stepBack, SEQUENCE_STEP_MS);
        };

        scheduleTimer(stepBack, PAGE_TURN_MS + 140);
      }, 120);
    } else {
      // Standard cinematic opening from closed cover -> Page 01
      setTurnedLeaves(0);
      setTurningLeaf(null);
      setPhase('opening-forward');
      setIsTurning(true);

      scheduleTimer(() => {
        setTurningLeaf(0);
        setTurnedLeaves(1);
        scheduleTimer(() => {
          setTurningLeaf(null);
          setPhase('open');
          setIsTurning(false);
        }, PAGE_TURN_MS);
      }, 120);
    }

    return clearScheduledTimers;
  }, [session, clearScheduledTimers, pauseAllVideos, scheduleTimer]);

  // Synchronize HTML5 video playback strictly with the single settled active spread
  useEffect(() => {
    if (!session || phase !== 'open' || isTurning || turnedLeaves < 1) {
      return;
    }

    const activeIdx = turnedLeaves - 1;
    Object.entries(videoRefs.current).forEach(([idxStr, el]) => {
      if (!el) return;
      const idx = Number(idxStr);
      if (idx !== activeIdx) {
        if (!el.paused) el.pause();
        return;
      }

      const key = `${session.category}:${idx}`;
      const saved = savedTimesRef.current[key];
      if (typeof saved === 'number' && saved > 0.05 && Math.abs(el.currentTime - saved) > 0.4) {
        try {
          el.currentTime = saved;
        } catch {
          // Ignore seek errors before metadata is ready
        }
      }

      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Autoplay handled gracefully via muted + playsInline attributes
        });
      }
    });
  }, [session, phase, isTurning, turnedLeaves]);

  // Trigger reverse page-turn closing sequence (used both on final video ended & manual close)
  const runCloseSequence = useCallback(
    (autoCompleted: boolean) => {
      if (!session || isTurning || turnedLeaves <= 0) return;

      clearScheduledTimers();
      pauseAllVideos(autoCompleted ? undefined : activePageIdx);
      setIsTurning(true);
      setPhase(autoCompleted ? 'auto-closing' : 'manual-closing');

      if (autoCompleted) {
        completedForwardRef.current[session.category] = true;
        // Clear saved times so reverse rewind starts fresh when clicking forward again
        for (let i = 0; i < totalPages; i++) {
          delete savedTimesRef.current[`${session.category}:${i}`];
        }
      }

      let remaining = turnedLeaves;
      const closeStep = () => {
        if (remaining <= 0) {
          setTurningLeaf(null);
          setPhase('closed');
          setIsTurning(false);
          scheduleTimer(() => {
            onRequestReturnToCategories();
            scheduleTimer(onDismiss, 680);
          }, 260);
          return;
        }
        remaining -= 1;
        setTurningLeaf(remaining);
        setTurnedLeaves(remaining);
        scheduleTimer(closeStep, remaining === 0 ? PAGE_TURN_MS : Math.min(460, SEQUENCE_STEP_MS));
      };

      scheduleTimer(closeStep, 180);
    },
    [
      session,
      isTurning,
      turnedLeaves,
      clearScheduledTimers,
      pauseAllVideos,
      activePageIdx,
      totalPages,
      scheduleTimer,
      onRequestReturnToCategories,
      onDismiss,
    ]
  );

  const handleTurnNext = useCallback(() => {
    if (isTurning || phase !== 'open') return;
    if (turnedLeaves >= totalPages) return;

    pauseAllVideos(activePageIdx);
    setIsTurning(true);
    setVideoProgress(0);
    setTurningLeaf(turnedLeaves);
    setTurnedLeaves((prev) => Math.min(totalPages, prev + 1));

    scheduleTimer(() => {
      setTurningLeaf(null);
      setIsTurning(false);
    }, PAGE_TURN_MS);
  }, [isTurning, phase, turnedLeaves, totalPages, pauseAllVideos, activePageIdx, scheduleTimer]);

  const handleTurnPrev = useCallback(() => {
    if (isTurning || phase !== 'open') return;
    if (turnedLeaves <= 1) return;

    pauseAllVideos(activePageIdx);
    setIsTurning(true);
    setVideoProgress(0);
    const prevIdx = Math.max(1, turnedLeaves - 1);
    setTurningLeaf(prevIdx);
    setTurnedLeaves(prevIdx);

    scheduleTimer(() => {
      setTurningLeaf(null);
      setIsTurning(false);
    }, PAGE_TURN_MS);
  }, [isTurning, phase, turnedLeaves, pauseAllVideos, activePageIdx, scheduleTimer]);

  // Keyboard navigation while book is open
  useEffect(() => {
    if (!session || phase === 'closed') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') handleTurnNext();
      if (e.key === 'ArrowLeft') handleTurnPrev();
      if (e.key === 'Escape') runCloseSequence(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session, phase, handleTurnNext, handleTurnPrev, runCloseSequence]);

  if (!session) return null;

  const currentChapter = activeBook.pages[activePageIdx];
  const canTurnNext = phase === 'open' && !isTurning && turnedLeaves < totalPages;
  const canTurnPrev = phase === 'open' && !isTurning && turnedLeaves > 1;

  return (
    <section
      id="category-book-experience"
      aria-label={`${activeBook.editionTitle} Interactive 3D Monograph`}
      className="relative overflow-hidden border-y border-[#1C2738] bg-[#0E1117] px-4 py-10 text-white sm:px-8 sm:py-14"
    >
      {/* Studio Overhead Lighting & Ambient Vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 72% 62% at 50% 44%, rgba(135, 206, 235, 0.08) 0%, rgba(20, 54, 125, 0.09) 38%, rgba(11, 14, 19, 0.96) 78%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-[1260px]">
        {/* Subtle Minimal Header Controls */}
        <div className="mb-6 flex items-center justify-between gap-4 sm:mb-8">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center rounded-full border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] tracking-[0.2em] text-[#87CEEB]">
              3D EDITION
            </span>
            <span className="font-mono text-[11px] tracking-[0.2em] text-white/70">
              {activeBook.coverLabel} · {activeBook.editionTitle.toUpperCase()}
            </span>
          </div>

          <button
            type="button"
            onClick={() => runCloseSequence(false)}
            disabled={isTurning && (phase === 'auto-closing' || phase === 'manual-closing')}
            aria-label="Close 3D architectural book"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white/90 backdrop-blur-md transition-all duration-200 hover:border-white/50 hover:bg-white hover:text-[#0E1117] disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ================================================================
            3D PERSPECTIVE BOOK STAGE
           ================================================================ */}
        <div
          className="relative mx-auto flex w-full items-center justify-center py-2 sm:py-4"
          style={{ perspective: '2400px' }}
        >
          {/* Studio Ground Shadow beneath the Physical Book */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -bottom-3 left-1/2 h-10 -translate-x-1/2 rounded-full bg-black/80 blur-2xl transition-all duration-700 ${
              isCoverOpen ? 'w-[86%] max-w-[980px] opacity-90' : 'w-[44%] max-w-[460px] opacity-75'
            }`}
          />

          {/* Desktop 2-Page Physical Book Container (md+) / Single Folio Mobile */}
          <div
            className={`relative h-[430px] w-full max-w-[420px] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] md:h-[500px] md:max-w-[960px] lg:h-[540px] lg:max-w-[1040px] ${
              isCoverOpen ? 'md:translate-x-0' : 'md:-translate-x-[25%]'
            }`}
            style={{ transformStyle: 'preserve-3d' }}
          >
            {/* Rigid Layered Back-Board Depth & Page Edges Stack */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-1.5 right-0 hidden rounded-r-xl border border-white/10 bg-[#181D26] shadow-2xl transition-opacity duration-500 md:block ${
                isCoverOpen ? 'left-[50%] opacity-100' : 'left-[50%] opacity-0'
              }`}
              style={{ transform: 'translateZ(-10px)' }}
            >
              {/* Layered paper thickness along fore edge */}
              <div className="absolute inset-y-1 -right-1.5 w-1.5 rounded-r-sm bg-gradient-to-r from-[#C8D0DC] via-[#E5EAF2] to-[#98A2B0] opacity-75" />
            </div>
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-1.5 left-0 hidden w-[50%] rounded-l-xl border border-white/10 bg-[#181D26] shadow-2xl transition-opacity duration-500 md:block ${
                isCoverOpen ? 'opacity-100' : 'opacity-0'
              }`}
              style={{ transform: 'translateZ(-10px)' }}
            >
              <div className="absolute inset-y-1 -left-1.5 w-1.5 rounded-l-sm bg-gradient-to-l from-[#C8D0DC] via-[#E5EAF2] to-[#98A2B0] opacity-75" />
            </div>

            {/* ----------------------------------------------------------------
                LEAF 0: HARDCOVER FRONT COVER & PAGE 01 LEFT EDITORIAL ENDLEAF
               ---------------------------------------------------------------- */}
            <div
              className="absolute inset-y-0 left-0 w-full md:left-[50%] md:w-[50%]"
              style={{
                transformOrigin: 'left center',
                transformStyle: 'preserve-3d',
                transform: `translateZ(${
                  turningLeaf === 0 ? totalPages + 14 : turnedLeaves >= 1 ? 0 : totalPages + 2
                }px) rotateY(${turnedLeaves >= 1 ? -180 : 0}deg)`,
                zIndex: turningLeaf === 0 ? totalPages + 20 : turnedLeaves >= 1 ? 1 : totalPages + 5,
                transition: `transform ${PAGE_TURN_MS}ms cubic-bezier(0.24, 0.84, 0.34, 1)`,
                pointerEvents: turnedLeaves >= 1 ? 'none' : 'auto',
              }}
            >
              {/* Front of Cover (Visible when book is closed) */}
              <div
                className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-xl border border-white/15 bg-[#101A2E] p-6 shadow-2xl sm:p-8"
                style={{ backfaceVisibility: 'hidden' }}
              >
                <img
                  src={activeBook.coverImage}
                  alt={activeBook.editionTitle}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 [filter:saturate(0.75)_contrast(1.08)]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0F2147]/90 via-[#101929]/88 to-[#090D16]/95"
                />
                {/* Vertical Spine Cloth Crease */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-5 bg-gradient-to-r from-black/55 via-white/10 to-transparent"
                />
                {/* 3D Extruded Fore-Edge Thickness Slab */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0.5 right-0 w-[6px] origin-right bg-gradient-to-b from-[#D5DCE6] via-[#B4C0CE] to-[#8C98A8]"
                  style={{ transform: 'rotateY(90deg)' }}
                />

                <div className="relative z-10 flex items-center justify-between font-mono text-[10px] tracking-[0.26em] text-[#87CEEB]">
                  <span>{activeBook.coverLabel}</span>
                  <span>EDITION 2026</span>
                </div>

                <div className="relative z-10 my-auto flex flex-col items-center text-center">
                  {/* Minimalist TAITON Geometric Mark */}
                  <svg width="36" height="36" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                    <polygon
                      points="24,5 43,39 5,39"
                      stroke="#87CEEB"
                      strokeOpacity="0.85"
                      strokeWidth="1.6"
                    />
                    <path d="M17 24H31M24 24V35" stroke="#FFFFFF" strokeWidth="1.6" />
                  </svg>
                  <div className="mt-5 font-display text-2xl font-medium tracking-[0.06em] text-white sm:text-3xl">
                    {activeBook.editionTitle}
                  </div>
                  <p className="mt-2.5 max-w-xs font-mono text-[10px] leading-relaxed tracking-[0.18em] text-white/70 uppercase">
                    {activeBook.coverSubtitle}
                  </p>
                </div>

                <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-3 font-mono text-[9px] tracking-[0.24em] text-white/60">
                  <span>TAITON // ARCHITECTURAL</span>
                  <span className="text-[#87CEEB]">OPENING</span>
                </div>
              </div>

              {/* Back of Cover (Inside Left Page when Page 01 is active) */}
              <div
                onClick={canTurnPrev ? handleTurnPrev : undefined}
                className="absolute inset-0 hidden flex-col justify-between overflow-hidden rounded-l-xl border border-white/10 bg-[#171A21] p-7 text-white md:flex lg:p-9"
                style={{
                  backfaceVisibility: 'hidden',
                  transform: 'rotateY(180deg)',
                  pointerEvents: turnedLeaves === 1 ? 'auto' : 'none',
                }}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-20"
                  style={{
                    backgroundImage: 'radial-gradient(rgba(135,206,235,0.45) 1px, transparent 1px)',
                    backgroundSize: '18px 18px',
                  }}
                />
                {/* Spine Gutter Shading */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-black/60 via-black/20 to-transparent"
                />

                <div className="relative z-10">
                  <div className="font-mono text-[10px] tracking-[0.24em] text-[#87CEEB]">
                    {activeBook.pages[0].code} · {activeBook.pages[0].chapterTag}
                  </div>
                  <h3 className="mt-4 font-display text-3xl font-medium leading-tight tracking-tight text-white">
                    {activeBook.pages[0].title}
                  </h3>
                  <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/75">
                    {activeBook.pages[0].caption}
                  </p>
                </div>

                <div className="relative z-10 mt-auto border-t border-white/10 pt-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="block font-mono text-[9px] tracking-[0.22em] text-white/50">
                        {activeBook.pages[0].specLabel}
                      </span>
                      <span className="mt-0.5 block font-mono text-xs text-[#87CEEB]">
                        {activeBook.pages[0].specValue}
                      </span>
                    </div>
                    <span className="font-mono text-[9px] tracking-[0.2em] text-white/45">
                      TAITON ARCHIVE
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* ----------------------------------------------------------------
                INNER PAGES (LEAF 1 .. LEAF N)
               ---------------------------------------------------------------- */}
            {activeBook.pages.map((page, idx) => {
              const leafNum = idx + 1; // Leaf 1..totalPages
              const isTurnedLeft = turnedLeaves > leafNum;
              const isCurrentVideoPage = isCoverOpen && activePageIdx === idx;
              const nextChapter = activeBook.pages[idx + 1];
              const isLastLeaf = idx === totalPages - 1;
              const shouldMountVideo = Math.abs(idx - activePageIdx) <= 1 && isCoverOpen;

              // Calculate proper stacking order with elevated Z during active 3D leaf rotation
              const isLeafTurning = turningLeaf === leafNum;
              const zIndex = isLeafTurning ? totalPages + 20 : isTurnedLeft ? leafNum + 1 : totalPages - idx + 3;
              const zDepth = isLeafTurning ? totalPages + 14 : isTurnedLeft ? leafNum * 0.6 : (totalPages - idx) * 0.6;

              return (
                <div
                  key={`${session.category}-${page.code}`}
                  className="absolute inset-y-0 left-0 w-full md:left-[50%] md:w-[50%]"
                  style={{
                    transformOrigin: 'left center',
                    transformStyle: 'preserve-3d',
                    transform: `translateZ(${zDepth}px) rotateY(${isTurnedLeft ? -180 : 0}deg)`,
                    zIndex,
                    transition: `transform ${PAGE_TURN_MS}ms cubic-bezier(0.24, 0.84, 0.34, 1)`,
                    pointerEvents:
                      isCurrentVideoPage || (turnedLeaves === leafNum + 1 && canTurnPrev)
                        ? 'auto'
                        : 'none',
                  }}
                >
                  {/* FRONT FACE OF LEAF (Right Page when active) -> Hosts Assigned Uploaded Video */}
                  <div
                    onClick={() => {
                      if (canTurnNext && isCurrentVideoPage) {
                        handleTurnNext();
                      }
                    }}
                    className={`group absolute inset-0 flex flex-col justify-between overflow-hidden rounded-xl border border-white/15 bg-[#15181F] p-5 shadow-xl sm:p-7 md:rounded-l-none md:rounded-r-xl ${
                      canTurnNext && isCurrentVideoPage ? 'cursor-pointer' : ''
                    }`}
                    style={{ backfaceVisibility: 'hidden' }}
                  >
                    {/* Physical Fore-Edge Board Thickness (Visible Mid-Turn) */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0.5 right-0 w-[4px] origin-right bg-gradient-to-b from-[#DDE3EB] via-[#B8C2CE] to-[#8C95A2]"
                      style={{ transform: 'rotateY(90deg)' }}
                    />
                    {/* Realistic Left Spine Gutter Shadow */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 w-9 bg-gradient-to-r from-black/60 via-black/15 to-transparent"
                    />

                    {/* Page Header */}
                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] tracking-[0.22em] text-white/75">
                        {page.code} / {String(totalPages).padStart(2, '0')}
                      </span>
                      <span className="font-mono text-[9px] tracking-[0.2em] text-[#87CEEB]">
                        {isCurrentVideoPage ? 'NOW PLAYING' : page.chapterTag}
                      </span>
                    </div>

                    {/* Mobile Title Header (since Left Spread is hidden on < md) */}
                    <div className="relative z-10 mt-2 md:hidden">
                      <div className="font-display text-lg font-medium text-white">{page.title}</div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-white/70">{page.caption}</p>
                    </div>

                    {/* Crisp 16:9 Video Stage — Zero Cropping / Zero Stretching (`object-contain`) */}
                    <div className="relative z-10 my-auto flex flex-col justify-center">
                      <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-white/10 bg-black shadow-[0_14px_34px_-12px_rgba(0,0,0,0.85)]">
                        {shouldMountVideo && !videoErrors[idx] ? (
                          <video
                            ref={(el) => {
                              videoRefs.current[idx] = el;
                            }}
                            src={page.videoSrc}
                            poster={page.posterSrc}
                            muted
                            playsInline
                            preload={isCurrentVideoPage ? 'auto' : 'metadata'}
                            disablePictureInPicture
                            onLoadedMetadata={(e) => {
                              const el = e.currentTarget;
                              const saved = savedTimesRef.current[`${session.category}:${idx}`];
                              if (typeof saved === 'number' && saved > 0.05) {
                                try {
                                  el.currentTime = saved;
                                } catch {
                                  // Ignore
                                }
                              }
                            }}
                            onTimeUpdate={(e) => {
                              if (!isCurrentVideoPage) return;
                              const el = e.currentTarget;
                              if (el.duration > 0) {
                                setVideoProgress((el.currentTime / el.duration) * 100);
                              }
                            }}
                            onEnded={() => {
                              if (!isCurrentVideoPage || phase !== 'open') return;
                              if (idx === totalPages - 1) {
                                // Section 5: Final uploaded video completed -> auto reverse-close book
                                runCloseSequence(true);
                              } else {
                                // Advance to next page when non-final video finishes naturally or wait?
                                // Hold end frame cleanly so user clicks single page turn (Section 4), OR keep paused on end frame:
                                savedTimesRef.current[`${session.category}:${idx}`] = 0;
                              }
                            }}
                            onError={() => {
                              setVideoErrors((prev) => ({ ...prev, [idx]: true }));
                            }}
                            className="pointer-events-none h-full w-full object-contain object-center"
                          />
                        ) : (
                          <div className="relative h-full w-full">
                            <img
                              src={page.posterSrc}
                              alt={page.title}
                              className="h-full w-full object-cover opacity-75"
                            />
                            {videoErrors[idx] && (
                              <div className="absolute inset-0 flex items-center justify-center bg-black/55 font-mono text-[10px] tracking-[0.2em] text-white/80">
                                MEDIA STREAM UNAVAILABLE
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Subtle Video Progress Bar */}
                      <div className="mt-3 h-[2px] w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full bg-gradient-to-r from-[#87CEEB] to-white transition-[width] duration-200"
                          style={{ width: isCurrentVideoPage ? `${videoProgress}%` : '0%' }}
                        />
                      </div>
                    </div>

                    {/* Right Page Bottom Action Hint */}
                    <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-3 font-mono text-[9px] tracking-[0.2em] text-white/65">
                      <span>{activeBook.editionTitle.toUpperCase()}</span>
                      {!isLastLeaf ? (
                        <span className="inline-flex items-center gap-1 text-[#87CEEB] transition-transform duration-300 group-hover:translate-x-0.5">
                          <span>CLICK PAGE TO TURN</span>
                          <ChevronRight className="h-3 w-3" />
                        </span>
                      ) : (
                        <span className="text-[#87CEEB]">FINAL CHAPTER · AUTO-CLOSES AT END</span>
                      )}
                    </div>
                  </div>

                  {/* BACK FACE OF LEAF (Left Page of Next Spread when turned to -180deg) */}
                  <div
                    onClick={() => {
                      if (canTurnPrev && turnedLeaves === leafNum + 1) {
                        handleTurnPrev();
                      }
                    }}
                    className={`group absolute inset-0 hidden flex-col justify-between overflow-hidden rounded-l-xl border border-white/10 bg-[#171A21] p-7 text-white md:flex lg:p-9 ${
                      canTurnPrev && turnedLeaves === leafNum + 1 ? 'cursor-pointer' : ''
                    }`}
                    style={{
                      backfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg)',
                    }}
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 opacity-20"
                      style={{
                        backgroundImage:
                          'radial-gradient(rgba(135,206,235,0.45) 1px, transparent 1px)',
                        backgroundSize: '18px 18px',
                      }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-black/60 via-black/20 to-transparent"
                    />

                    {nextChapter ? (
                      <>
                        <div className="relative z-10">
                          <div className="font-mono text-[10px] tracking-[0.24em] text-[#87CEEB]">
                            {nextChapter.code} · {nextChapter.chapterTag}
                          </div>
                          <h3 className="mt-4 font-display text-3xl font-medium leading-tight tracking-tight text-white">
                            {nextChapter.title}
                          </h3>
                          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/75">
                            {nextChapter.caption}
                          </p>
                        </div>

                        <div className="relative z-10 mt-auto border-t border-white/10 pt-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <span className="block font-mono text-[9px] tracking-[0.22em] text-white/50">
                                {nextChapter.specLabel}
                              </span>
                              <span className="mt-0.5 block font-mono text-xs text-[#87CEEB]">
                                {nextChapter.specValue}
                              </span>
                            </div>
                            <span className="inline-flex items-center gap-1 font-mono text-[9px] tracking-[0.2em] text-white/55 transition-transform duration-300 group-hover:-translate-x-0.5 group-hover:text-white">
                              <ChevronLeft className="h-3 w-3" />
                              <span>PREV PAGE</span>
                            </span>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="relative z-10 my-auto text-center font-mono text-xs tracking-[0.2em] text-white/50">
                        TAITON ARCHITECTURAL HARDWARE
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Minimal Page Navigation & Status Bar */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTurnPrev}
              disabled={!canTurnPrev}
              aria-label="Previous page"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition-colors hover:border-white/40 hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-1.5 px-2" aria-label="Book page indicators">
              {activeBook.pages.map((p, idx) => {
                const isActive = isCoverOpen && activePageIdx === idx;
                return (
                  <span
                    key={p.code}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      isActive ? 'w-6 bg-[#87CEEB]' : 'w-1.5 bg-white/25'
                    }`}
                  />
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleTurnNext}
              disabled={!canTurnNext}
              aria-label="Next page"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition-colors hover:border-white/40 hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-4 font-mono text-[10px] tracking-[0.2em] text-white/65">
            {phase === 'reversing-to-front' || phase === 'opening-reverse-start' ? (
              <span className="inline-flex items-center gap-1.5 text-[#87CEEB]">
                <RotateCcw className="h-3 w-3 animate-spin" />
                <span>REVERSING TO PAGE 01</span>
              </span>
            ) : phase === 'auto-closing' || phase === 'manual-closing' ? (
              <span className="text-[#87CEEB]">CLOSING BOOK</span>
            ) : (
              <span>
                PAGE {currentChapter.code} / {String(totalPages).padStart(2, '0')}
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
