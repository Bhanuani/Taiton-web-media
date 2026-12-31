import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { HomepageCategory } from '../data/homepageCatalog';

export interface CategoryShowcaseItem {
  id: string;
  filterCategory: HomepageCategory;
  indexCode: string;
  title: string;
  image: string;
}

export interface CategoryVisualTheme {
  radialBg: string;
  spotGlow: string;
  materialTag: string;
  summary: string;
  accentHex: string;
}

/**
 * Distinct studio radial spotlight themes inspired by the reference video,
 * tailored to all 11 existing TAITON categories without altering order or media.
 */
export const CATEGORY_SHOWCASE_THEMES: Record<string, CategoryVisualTheme> = {
  'glass-door-fittings': {
    radialBg:
      'radial-gradient(circle at 52% 48%, #2C4866 0%, #17273B 54%, #0B1420 100%)',
    spotGlow:
      'radial-gradient(circle at 52% 45%, rgba(135,206,235,0.28) 0%, rgba(255,255,255,0) 64%)',
    materialTag: 'Steel Azure // 316L',
    summary:
      'Precision patch fittings, structural clamps, and heavy-duty glass hardware machined for seamless entry spans.',
    accentHex: '#87CEEB',
  },
  'shower-cubicle-fittings': {
    radialBg:
      'radial-gradient(circle at 52% 48%, #346078 0%, #1B3647 54%, #0E1D28 100%)',
    spotGlow:
      'radial-gradient(circle at 52% 45%, rgba(154,232,255,0.3) 0%, rgba(255,255,255,0) 64%)',
    materialTag: 'Hydro Silver // Chrome',
    summary:
      'Corrosion-resistant frameless enclosure hinges, stabilizing bars, and hydraulic perimeter seals.',
    accentHex: '#9FE8FF',
  },
  'door-control-hardware': {
    radialBg:
      'radial-gradient(circle at 52% 48%, #9C531D 0%, #5B2E0D 54%, #2B1304 100%)',
    spotGlow:
      'radial-gradient(circle at 52% 45%, rgba(255,190,118,0.28) 0%, rgba(255,255,255,0) 64%)',
    materialTag: 'Anodized Amber Bronze',
    summary:
      'Controlled closing kinetics, concealed overhead closers, and zero-sag floor springs calibrated for poise.',
    accentHex: '#F3B878',
  },
  hinges: {
    radialBg:
      'radial-gradient(circle at 52% 48%, #4F5761 0%, #2C3138 54%, #15181C 100%)',
    spotGlow:
      'radial-gradient(circle at 52% 45%, rgba(215,226,238,0.24) 0%, rgba(255,255,255,0) 64%)',
    materialTag: 'Brushed Gunmetal',
    summary:
      '3D-adjustable concealed barrels and marine-grade load-bearing pivots engineered for silent articulation.',
    accentHex: '#D5E2EE',
  },
  'automatic-sensor-doors': {
    radialBg:
      'radial-gradient(circle at 52% 48%, #1D5588 0%, #103152 54%, #07192D 100%)',
    spotGlow:
      'radial-gradient(circle at 52% 45%, rgba(92,202,245,0.32) 0%, rgba(255,255,255,0) 64%)',
    materialTag: 'Kinetic Cerulean',
    summary:
      'Low-profile sensor operators and belt-driven synchronized carriages built for effortless architectural flow.',
    accentHex: '#7CD8FA',
  },
  'acoustic-movable-partition': {
    radialBg:
      'radial-gradient(circle at 52% 48%, #59412D 0%, #342418 54%, #191009 100%)',
    spotGlow:
      'radial-gradient(circle at 52% 45%, rgba(226,189,149,0.26) 0%, rgba(255,255,255,0) 64%)',
    materialTag: 'Warm Espresso Bronze',
    summary:
      'Modular operable acoustic walls combining STC 44 dampening performance with concealed ceiling suspension.',
    accentHex: '#DFBE9C',
  },
  'rfid-card-locks-digital-locks': {
    radialBg:
      'radial-gradient(circle at 52% 48%, #832934 0%, #4D151D 54%, #24080C 100%)',
    spotGlow:
      'radial-gradient(circle at 52% 45%, rgba(244,148,160,0.26) 0%, rgba(255,255,255,0) 64%)',
    materialTag: 'Bordeaux Anodized',
    summary:
      'Tactile encrypted credential readers and slimline architectural smart locks engineered for hospitality suites.',
    accentHex: '#F0A4AE',
  },
  tavic: {
    radialBg:
      'radial-gradient(circle at 52% 48%, #25272C 0%, #14161A 54%, #090A0C 100%)',
    spotGlow:
      'radial-gradient(circle at 52% 45%, rgba(218,196,158,0.24) 0%, rgba(255,255,255,0) 64%)',
    materialTag: 'Obsidian Matte // TAVIC',
    summary:
      'Signature telescopic slimline framing, synchro tracks, and bespoke interior architectural hardware systems.',
    accentHex: '#D8C29D',
  },
  'office-partition': {
    radialBg:
      'radial-gradient(circle at 52% 48%, #3B4E63 0%, #1F2B38 54%, #0F151D 100%)',
    spotGlow:
      'radial-gradient(circle at 52% 45%, rgba(164,196,230,0.26) 0%, rgba(255,255,255,0) 64%)',
    materialTag: 'Executive Steel Slate',
    summary:
      'Narrow-sightline acoustic glazing profiles dividing serene studio workspaces without sacrificing daylight.',
    accentHex: '#B6D0EC',
  },
  railing: {
    radialBg:
      'radial-gradient(circle at 52% 48%, #77838F 0%, #48525B 54%, #252B31 100%)',
    spotGlow:
      'radial-gradient(circle at 52% 45%, rgba(242,247,252,0.28) 0%, rgba(255,255,255,0) 64%)',
    materialTag: 'Architectural Cool Silver',
    summary:
      'Frameless spigot channels, clear-line base shoes, and continuous extruded handrails for open sightlines.',
    accentHex: '#E5EDF5',
  },
  '5d-embossed-glass-printing': {
    radialBg:
      'radial-gradient(circle at 52% 48%, #473C6A 0%, #27203F 54%, #120E20 100%)',
    spotGlow:
      'radial-gradient(circle at 52% 45%, rgba(202,188,248,0.28) 0%, rgba(255,255,255,0) 64%)',
    materialTag: 'Prismatic Pearl Violet',
    summary:
      'Layered dimensional surface printing over tempered low-iron glass crafted for tactile bespoke interiors.',
    accentHex: '#C9BCF5',
  },
};

const DEFAULT_THEME: CategoryVisualTheme = CATEGORY_SHOWCASE_THEMES['glass-door-fittings'];

export function getCategoryShowcaseTheme(sheetId?: string | null): CategoryVisualTheme {
  if (!sheetId) return DEFAULT_THEME;
  return CATEGORY_SHOWCASE_THEMES[sheetId] ?? DEFAULT_THEME;
}

interface CategoryShowcaseCarouselProps {
  items: CategoryShowcaseItem[];
  activeSheetId: string;
  onSelectCategory: (item: CategoryShowcaseItem) => void;
  onExploreCategoryVideos: (item: CategoryShowcaseItem) => void;
  onDoubleClickCategory?: (item: CategoryShowcaseItem) => void;
  registerCardRef?: (id: string, el: HTMLElement | null) => void;
  compactMobile?: boolean;
}

function getWrappedDelta(index: number, activeIndex: number, total: number): number {
  let delta = (((index - activeIndex) % total) + total) % total;
  if (delta > total / 2) {
    delta -= total;
  }
  return delta;
}

const perspectiveTransition = {
  duration: 0.68,
  ease: [0.22, 1, 0.36, 1] as const,
};

export function CategoryShowcaseCarousel({
  items,
  activeSheetId,
  onSelectCategory,
  onExploreCategoryVideos,
  onDoubleClickCategory,
  registerCardRef,
  compactMobile = false,
}: CategoryShowcaseCarouselProps) {
  const shouldReduceMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageWidth, setStageWidth] = useState<number>(560);
  const [hoverTilt, setHoverTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });
  const dragStartXRef = useRef<number | null>(null);
  const wheelLockRef = useRef<number>(0);
  const prevDeltaMapRef = useRef<Record<string, number>>({});

  const total = items.length;
  const rawIndex = items.findIndex((item) => item.id === activeSheetId);
  const activeIndex = rawIndex >= 0 ? rawIndex : 0;
  const activeItem = items[activeIndex] ?? items[0];
  const nextIndex = total > 0 ? (activeIndex + 1) % total : 0;
  const nextItem = items[nextIndex] ?? activeItem;
  const activeTheme = CATEGORY_SHOWCASE_THEMES[activeItem.id] ?? DEFAULT_THEME;

  // Measure center stage width smoothly so the 5-card perspective fan stays balanced across breakpoints
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => setStageWidth(el.clientWidth || 560);
    updateSize();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateSize);
      return () => window.removeEventListener('resize', updateSize);
    }

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setStageWidth(entry.contentRect.width);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const selectIndex = useCallback(
    (targetIndex: number) => {
      if (total === 0) return;
      const normalized = ((targetIndex % total) + total) % total;
      if (normalized === activeIndex) return;
      onSelectCategory(items[normalized]);
    },
    [activeIndex, items, onSelectCategory, total]
  );

  const handleStep = useCallback(
    (delta: number) => {
      selectIndex(activeIndex + delta);
    },
    [activeIndex, selectIndex]
  );

  // Clean keyboard navigation when showcase is focused
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleStep(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handleStep(-1);
    }
  };

  // Gentle mouse pointer hover parallax on stage
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (shouldReduceMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
    setHoverTilt({ rx: -ny * 4.5, ry: nx * 5.5 });
  };

  // Swipe support for mouse/touch horizontal drag without blocking vertical scroll
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragStartXRef.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null) return;
    const dx = e.clientX - dragStartXRef.current;
    dragStartXRef.current = null;
    if (Math.abs(dx) >= 42) {
      handleStep(dx < 0 ? 1 : -1);
    }
  };

  // Horizontal wheel gesture support when user scrolls sideways over showcase
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 18) {
      return;
    }
    const now = performance.now();
    if (now - wheelLockRef.current < 480) return;
    wheelLockRef.current = now;
    handleStep(e.deltaX > 0 ? 1 : -1);
  };

  // Reset hover tilt cleanly when switching away
  useEffect(() => {
    setHoverTilt({ rx: 0, ry: 0 });
  }, [activeItem.id]);

  // Compute wrapped orbital slot offsets and remember previous offsets for seamless back-edge wrap
  const currentDeltas = items.map((_, idx) => getWrappedDelta(idx, activeIndex, total));
  useEffect(() => {
    const nextMap: Record<string, number> = {};
    items.forEach((item, idx) => {
      nextMap[item.id] = currentDeltas[idx];
    });
    prevDeltaMapRef.current = nextMap;
  });

  if (total === 0) return null;

  const isCompactStage = stageWidth < 460;
  const slot1X = isCompactStage
    ? Math.max(96, stageWidth * 0.27)
    : Math.max(122, Math.min(162, stageWidth * 0.255));
  const slot2X = isCompactStage
    ? Math.max(170, stageWidth * 0.46)
    : Math.max(216, Math.min(282, stageWidth * 0.435));
  const maxVisibleSlot = isCompactStage ? 1 : 2;

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="TAITON Category Showcase"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHoverTilt({ rx: 0, ry: 0 })}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onWheel={handleWheel}
      className="relative mt-8 overflow-hidden rounded-[26px] border border-white/15 bg-[#121822] text-white shadow-[0_32px_84px_-22px_rgba(10,18,32,0.58)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#87CEEB]"
    >
      {/* Smooth Opacity-Crossfaded Category Studio Backgrounds (all 11 themes pre-mounted so rapid switches never flicker) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {items.map((item) => {
          const theme = CATEGORY_SHOWCASE_THEMES[item.id] ?? DEFAULT_THEME;
          const isActive = item.id === activeItem.id;
          return (
            <div
              key={item.id}
              data-showcase-bg={item.id}
              style={{ background: theme.radialBg }}
              className={`absolute inset-0 will-change-[opacity] transition-opacity duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isActive ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <div style={{ background: theme.spotGlow }} className="absolute inset-0" />
            </div>
          );
        })}

        {/* Subtle Architectural Grid & Corner Edge Vignette */}
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.4) 1px, transparent 1px)',
            backgroundSize: '84px 84px',
          }}
        />
      </div>

      {/* Main 3-Zone Reference Stage */}
      <div
        className={`relative z-10 flex flex-col justify-between ${
          compactMobile
            ? 'gap-3 p-4'
            : 'min-h-[520px] p-6 sm:p-8 lg:h-[510px] lg:min-h-0 lg:p-10 xl:h-[545px] xl:p-12'
        }`}
      >
        {/* Top Row: Reference Prev/Next Arrows (left), 01 / 11 Counter (right corner), and 01–11 Chips */}
        <div className={`flex flex-wrap items-center justify-between ${compactMobile ? 'gap-2.5' : 'gap-4'}`}>
          <div className="order-1 flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label="Previous category"
              className={`flex items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md transition-all duration-200 hover:-translate-x-0.5 hover:border-white/55 hover:bg-white/20 ${
                compactMobile ? 'h-8 w-8' : 'h-9 w-9'
              }`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label="Next category"
              className={`flex items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md transition-all duration-200 hover:translate-x-0.5 hover:border-white/55 hover:bg-white/20 ${
                compactMobile ? 'h-8 w-8' : 'h-9 w-9'
              }`}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <span
            className={
              compactMobile
                ? 'taiton-glass-label-dark order-2 ml-auto inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-[#EAF6FF]'
                : 'order-2 ml-auto font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-white/75 lg:order-3 lg:ml-0'
            }
          >
            {activeItem.indexCode} / {String(total).padStart(2, '0')}
          </span>

          <div
            role="tablist"
            aria-label="Category selector pills"
            className="order-3 flex w-full flex-wrap items-center gap-1.5 lg:order-2 lg:w-auto"
          >
            {items.map((item, idx) => {
              const selected = item.id === activeItem.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  title={item.title}
                  aria-label={`Select ${item.title}`}
                  onClick={() => selectIndex(idx)}
                  className={`rounded-full border font-mono text-[10px] font-semibold tracking-[0.14em] transition-all duration-300 ${
                    compactMobile ? 'px-2 py-0.5' : 'px-2.5 py-1'
                  } ${
                    selected
                      ? 'border-white bg-white text-[#14367D] shadow-[0_8px_20px_-6px_rgba(255,255,255,0.55)]'
                      : 'border-white/20 bg-white/10 text-white/80 hover:border-white/50 hover:bg-white/20 hover:text-white'
                  }`}
                >
                  {item.indexCode}
                </button>
              );
            })}
          </div>
        </div>

        {/* Center 3-Column Composition: Left Copy | Center 5-Card Perspective Stage | Right Metadata + Next Preview */}
        <div
          className={
            compactMobile
              ? 'flex flex-col items-center gap-2 py-1'
              : 'my-auto grid grid-cols-1 items-center gap-6 py-4 lg:grid-cols-[minmax(250px,1fr)_minmax(420px,1.5fr)_minmax(190px,0.75fr)] lg:gap-6 lg:py-0'
          }
        >
          {/* LEFT COLUMN: Category Title, Copy, and Rounded Pill CTA */}
          {!compactMobile && (
          <div className="order-2 flex flex-col items-start text-left lg:order-1">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`copy-${activeItem.id}`}
                initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.44, ease: [0.22, 1, 0.36, 1] }}
                className="w-full"
              >
                <div
                  style={{ color: activeTheme.accentHex }}
                  className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.26em]"
                >
                  CATEGORY {activeItem.indexCode} // TAITON PORTFOLIO
                </div>
                <h3 className="font-display text-2xl font-semibold leading-[1.08] tracking-tight text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.45)] sm:text-3xl xl:text-[40px]">
                  {activeItem.title}
                </h3>
                <p className="mt-3 max-w-sm text-xs font-normal leading-relaxed text-white/80 sm:text-sm">
                  {activeTheme.summary}
                </p>
              </motion.div>
            </AnimatePresence>

            <button
              type="button"
              onClick={() => onExploreCategoryVideos(activeItem)}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold tracking-wide text-[#172B3A] shadow-[0_14px_30px_-10px_rgba(0,0,0,0.5)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#EAF6FF]"
            >
              <span>View Category Videos</span>
              <ChevronRight className="h-3.5 w-3.5 text-[#14367D]" />
            </button>
          </div>
          )}

          {/* CENTER COLUMN: Pinterest-Inspired 5-Card 3D Perspective Conveyor & Portrait Category Frames */}
          <div
            ref={stageRef}
            className={`relative flex w-full items-center justify-center overflow-hidden ${
              compactMobile
                ? 'h-[214px]'
                : 'order-1 h-[284px] sm:h-[318px] lg:order-2 lg:h-[348px] lg:overflow-visible'
            }`}
          >
            {items.map((item, idx) => {
              const delta = currentDeltas[idx];
              const prevDelta = prevDeltaMapRef.current[item.id] ?? delta;
              const isWrappingBack = Math.abs(delta - prevDelta) > Math.floor(total / 2);

              const absDelta = Math.abs(delta);
              const isCenter = delta === 0;
              const isVisible = absDelta <= maxVisibleSlot;

              // Exact symmetrical 5-card perspective fan (slot 0 flat center, ±1 & ±2 tapered inward)
              let x = 0;
              let scale = 1;
              let rotateY = 0;
              let opacity = 1;
              let brightness = 1;

              if (absDelta === 1) {
                x = delta * slot1X;
                scale = 0.83;
                rotateY = delta < 0 ? 18 : -18;
                opacity = 0.94;
                brightness = 0.72;
              } else if (absDelta === 2) {
                x = (delta / 2) * slot2X;
                scale = 0.67;
                rotateY = delta < 0 ? 25 : -25;
                opacity = 0.8;
                brightness = 0.54;
              } else if (absDelta > 2) {
                x = Math.sign(delta) * (slot2X + 90);
                scale = 0.54;
                rotateY = delta < 0 ? 30 : -30;
                opacity = 0;
                brightness = 0.42;
              }

              const zIndex = isCenter ? 30 : absDelta === 1 ? 20 : absDelta === 2 ? 10 : 1;

              return (
                <motion.button
                  key={item.id}
                  ref={(el) => registerCardRef?.(item.id, el)}
                  type="button"
                  aria-label={`Select ${item.title}`}
                  aria-pressed={isCenter}
                  tabIndex={isVisible ? 0 : -1}
                  initial={false}
                  animate={{
                    x,
                    scale,
                    rotateY: isCenter && !shouldReduceMotion ? hoverTilt.ry : rotateY,
                    rotateX: isCenter && !shouldReduceMotion ? hoverTilt.rx : 0,
                    opacity: isVisible ? opacity : 0,
                  }}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0.15 }
                      : isWrappingBack
                        ? { duration: 0 }
                        : perspectiveTransition
                  }
                  whileHover={
                    isVisible && !shouldReduceMotion && !isCenter
                      ? { scale: scale * 1.04 }
                      : undefined
                  }
                  onClick={() => {
                    if (!isCenter) {
                      selectIndex(idx);
                    }
                  }}
                  onDoubleClick={() => {
                    if (isCenter) onDoubleClickCategory?.(item);
                  }}
                  style={{ zIndex, transformPerspective: 1100 }}
                  className={`group absolute flex flex-col items-center justify-center focus:outline-none will-change-transform ${
                    isVisible ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
                  }`}
                >
                  <div
                    style={{ filter: `brightness(${brightness})` }}
                    className={`relative aspect-[2/3] overflow-hidden rounded-xl border transition-[box-shadow,filter,border-color] duration-500 ${
                      compactMobile ? 'w-[126px]' : 'w-[166px] sm:w-[186px] xl:w-[214px]'
                    } ${
                      isCenter
                        ? 'border-white/35 bg-black/25 shadow-[0_28px_60px_-14px_rgba(0,0,0,0.82)]'
                        : 'border-white/15 bg-black/35 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.68)] group-hover:border-white/40'
                    }`}
                  >
                    <img
                      src={item.image}
                      alt={item.title}
                      draggable={false}
                      className={`h-full w-full object-cover object-center transition-transform duration-700 ease-out ${
                        isCenter ? 'scale-100 group-hover:scale-[1.03]' : 'scale-[1.02]'
                      }`}
                    />
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
                        isCenter
                          ? 'bg-gradient-to-t from-black/45 via-transparent to-white/10'
                          : 'bg-gradient-to-t from-black/60 via-black/15 to-transparent'
                      }`}
                    />
                  </div>

                  {isCenter && (
                    <div
                      aria-hidden="true"
                      className="mt-3 h-3.5 w-[72%] rounded-full bg-black/55 blur-md"
                    />
                  )}
                </motion.button>
              );
            })}
          </div>

          {/* Compact Mobile Title Only Directly Below Image */}
          {compactMobile && (
            <AnimatePresence mode="wait" initial={false}>
              <motion.h3
                key={`compact-title-${activeItem.id}`}
                initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="taiton-glass-label-dark inline-flex max-w-full items-center justify-center rounded-full px-4 py-1.5 text-center font-display text-[17px] font-semibold tracking-tight text-white"
              >
                {activeItem.title}
              </motion.h3>
            </AnimatePresence>
          )}

          {/* RIGHT COLUMN: Finish Tag + Bottom-Right Clickable Next-Category Preview Card */}
          {!compactMobile && (
          <div className="order-3 flex flex-row items-center justify-between gap-4 lg:h-full lg:flex-col lg:items-end lg:justify-between">
            <div className="text-left lg:text-right">
              <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-white/60">
                STUDIO PALETTE
              </div>
              <div className="mt-1 text-sm font-medium text-white">
                {activeTheme.materialTag}
              </div>
              <div className="mt-1 hidden font-mono text-[10px] tracking-[0.14em] text-white/65 lg:block">
                TAITON // SERIES {activeItem.indexCode}
              </div>
            </div>

            {/* Bottom-Right Floating Next-Category Thumbnail (Reference Preview Behaviour) */}
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label={`Next category: ${nextItem.title}`}
              className="group relative flex items-center gap-3 rounded-2xl border border-white/20 bg-white/10 p-2 text-left backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-white/45 hover:bg-white/15"
            >
              <div className="relative h-14 w-16 shrink-0 overflow-hidden rounded-xl border border-white/20 sm:h-16 sm:w-20">
                <img
                  src={nextItem.image}
                  alt={nextItem.title}
                  draggable={false}
                  className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="hidden min-w-0 max-w-[120px] pr-1.5 sm:block">
                <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/65">
                  NEXT · {nextItem.indexCode}
                </div>
                <div className="mt-0.5 line-clamp-2 text-xs font-medium leading-snug text-white">
                  {nextItem.title}
                </div>
              </div>
            </button>
          </div>
          )}
        </div>

        {/* Bottom Micro Tagline Row (Reference Bottom-Center Anchor) */}
        {!compactMobile && (
        <div className="flex items-center justify-between border-t border-white/10 pt-3 font-mono text-[10px] tracking-[0.18em] text-white/65">
          <span className="hidden sm:inline">CLICK PILLS, ARROWS OR DRAG TO SWITCH</span>
          <span className="mx-auto text-center text-white/80 sm:mx-0">
            PRECISION ARCHITECTURAL HARDWARE · {activeItem.title.toUpperCase()}
          </span>
          <span className="hidden lg:inline">EDITION 2026</span>
        </div>
        )}
      </div>
    </div>
  );
}
