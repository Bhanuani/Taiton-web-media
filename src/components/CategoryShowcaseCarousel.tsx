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

interface CategoryVisualTheme {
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
const CATEGORY_SHOWCASE_THEMES: Record<string, CategoryVisualTheme> = {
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

interface CategoryShowcaseCarouselProps {
  items: CategoryShowcaseItem[];
  activeSheetId: string;
  onSelectCategory: (item: CategoryShowcaseItem) => void;
  onExploreCategoryVideos: (item: CategoryShowcaseItem) => void;
  onDoubleClickCategory?: (item: CategoryShowcaseItem) => void;
  registerCardRef?: (id: string, el: HTMLElement | null) => void;
}

const arcTransition = {
  duration: 0.72,
  ease: [0.22, 1, 0.36, 1] as const,
};

const arcVariants = {
  enter: (direction: number) => ({
    x: direction >= 0 ? 190 : -190,
    y: 120,
    scale: 0.44,
    rotate: direction >= 0 ? 7 : -7,
    opacity: 0,
  }),
  center: {
    x: 0,
    y: 0,
    scale: 1,
    rotate: 0,
    opacity: 1,
  },
  exit: (direction: number) => ({
    x: direction >= 0 ? -190 : 190,
    y: 120,
    scale: 0.44,
    rotate: direction >= 0 ? -7 : 7,
    opacity: 0,
  }),
};

export function CategoryShowcaseCarousel({
  items,
  activeSheetId,
  onSelectCategory,
  onExploreCategoryVideos,
  onDoubleClickCategory,
  registerCardRef,
}: CategoryShowcaseCarouselProps) {
  const shouldReduceMotion = useReducedMotion();
  const [direction, setDirection] = useState<number>(1);
  const [hoverTilt, setHoverTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });
  const dragStartXRef = useRef<number | null>(null);
  const wheelLockRef = useRef<number>(0);

  const total = items.length;
  const rawIndex = items.findIndex((item) => item.id === activeSheetId);
  const activeIndex = rawIndex >= 0 ? rawIndex : 0;
  const activeItem = items[activeIndex] ?? items[0];
  const nextIndex = total > 0 ? (activeIndex + 1) % total : 0;
  const nextItem = items[nextIndex] ?? activeItem;
  const activeTheme = CATEGORY_SHOWCASE_THEMES[activeItem.id] ?? DEFAULT_THEME;

  const selectIndex = useCallback(
    (targetIndex: number, explicitDir?: number) => {
      if (total === 0) return;
      const normalized = ((targetIndex % total) + total) % total;
      if (normalized === activeIndex) return;

      let inferredDir = explicitDir;
      if (inferredDir === undefined) {
        const forwardDist = (normalized - activeIndex + total) % total;
        const backwardDist = (activeIndex - normalized + total) % total;
        inferredDir = forwardDist <= backwardDist ? 1 : -1;
      }

      setDirection(inferredDir);
      onSelectCategory(items[normalized]);
    },
    [activeIndex, items, onSelectCategory, total]
  );

  const handleStep = useCallback(
    (delta: number) => {
      selectIndex(activeIndex + delta, delta >= 0 ? 1 : -1);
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

  if (total === 0) return null;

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
      <div className="relative z-10 flex min-h-[520px] flex-col justify-between p-6 sm:p-8 lg:h-[510px] lg:min-h-0 lg:p-10 xl:h-[545px] xl:p-12">
        {/* Top Row: Reference Prev/Next Arrows & Active Category Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label="Previous category"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md transition-all duration-200 hover:-translate-x-0.5 hover:border-white/55 hover:bg-white/20"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label="Next category"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md transition-all duration-200 hover:translate-x-0.5 hover:border-white/55 hover:bg-white/20"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <span className="ml-2 font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-white/75">
              {activeItem.indexCode} / {String(total).padStart(2, '0')}
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Category selector pills"
            className="flex flex-wrap items-center gap-1.5"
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
                  className={`rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-[0.14em] transition-all duration-300 ${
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

        {/* Center 3-Column Composition: Left Copy | Center Arc Showcase | Right Metadata + Next Preview */}
        <div className="my-auto grid grid-cols-1 items-center gap-6 py-4 lg:grid-cols-12 lg:gap-8 lg:py-0">
          {/* LEFT COLUMN: Category Title, Copy, and Rounded Pill CTA */}
          <div className="order-2 flex flex-col items-start text-left lg:order-1 lg:col-span-4">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`copy-${activeItem.id}`}
                initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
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

          {/* CENTER COLUMN: Arcing Floating Category Image + Realistic Floor Contact Shadow */}
          <div className="relative order-1 flex h-[230px] items-center justify-center sm:h-[270px] lg:order-2 lg:col-span-5 lg:h-[310px]">
            <AnimatePresence mode="sync" custom={direction} initial={false}>
              <motion.div
                key={`hero-${activeItem.id}`}
                ref={(el) => registerCardRef?.(activeItem.id, el)}
                custom={direction}
                variants={shouldReduceMotion ? undefined : arcVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={shouldReduceMotion ? { duration: 0.15 } : arcTransition}
                onDoubleClick={() => onDoubleClickCategory?.(activeItem)}
                style={{
                  transform: shouldReduceMotion
                    ? undefined
                    : `perspective(900px) rotateX(${hoverTilt.rx}deg) rotateY(${hoverTilt.ry}deg)`,
                }}
                className="group absolute flex flex-col items-center justify-center will-change-transform"
              >
                <div className="relative h-[196px] w-[264px] overflow-hidden rounded-[22px] border border-white/25 bg-black/25 shadow-[0_28px_60px_-14px_rgba(0,0,0,0.72)] transition-transform duration-500 group-hover:scale-[1.03] sm:h-[228px] sm:w-[318px] xl:h-[256px] xl:w-[360px]">
                  <img
                    src={activeItem.image}
                    alt={activeItem.title}
                    draggable={false}
                    className="h-full w-full object-cover object-center"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-white/10"
                  />
                </div>

                {/* Soft Studio Floor Drop Shadow Beneath Floating Visual */}
                <div
                  aria-hidden="true"
                  className="mt-4 h-4 w-[68%] rounded-full bg-black/55 blur-md"
                />
              </motion.div>
            </AnimatePresence>
          </div>

          {/* RIGHT COLUMN: Finish Tag + Bottom-Right Clickable Next-Category Preview Card */}
          <div className="order-3 flex flex-row items-center justify-between gap-4 lg:col-span-3 lg:h-full lg:flex-col lg:items-end lg:justify-between">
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
        </div>

        {/* Bottom Micro Tagline Row (Reference Bottom-Center Anchor) */}
        <div className="flex items-center justify-between border-t border-white/10 pt-3 font-mono text-[10px] tracking-[0.18em] text-white/65">
          <span className="hidden sm:inline">CLICK PILLS, ARROWS OR DRAG TO SWITCH</span>
          <span className="mx-auto text-center text-white/80 sm:mx-0">
            PRECISION ARCHITECTURAL HARDWARE · {activeItem.title.toUpperCase()}
          </span>
          <span className="hidden lg:inline">EDITION 2026</span>
        </div>
      </div>
    </div>
  );
}
