import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2 } from 'lucide-react';
import type { HomepageCategory } from '../data/homepageCatalog';

export interface LiquidGlassCarouselItem {
  id: string;
  filterCategory: HomepageCategory;
  indexCode: string;
  title: string;
  image: string;
}

interface LiquidGlassCircleCarouselProps {
  items: LiquidGlassCarouselItem[];
  activeSheetId: string | null;
  onSelectItem: (item: LiquidGlassCarouselItem) => void;
  onDoubleClickItem?: (item: LiquidGlassCarouselItem) => void;
  registerCardRef?: (id: string, el: HTMLElement | null) => void;
}

function getWrappedOffset(index: number, activeIndex: number, total: number): number {
  let delta = (((index - activeIndex) % total) + total) % total;
  if (delta > total / 2) {
    delta -= total;
  }
  return delta;
}

export function LiquidGlassCircleCarousel({
  items,
  activeSheetId,
  onSelectItem,
  onDoubleClickItem,
  registerCardRef,
}: LiquidGlassCircleCarouselProps) {
  const shouldReduceMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageWidth, setStageWidth] = useState<number>(1200);
  const [activeIndex, setActiveIndex] = useState<number>(() => {
    if (!activeSheetId) return 0;
    const found = items.findIndex((item) => item.id === activeSheetId);
    return found >= 0 ? found : 0;
  });
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  // Drag / swipe orbital interaction state
  const dragStartXRef = useRef<number | null>(null);
  const didDragRef = useRef<boolean>(false);
  const [dragOffsetX, setDragOffsetX] = useState<number>(0);

  // Track previous orbital offsets to jump invisibly behind the back arc instead of flying across the front
  const prevOffsetMapRef = useRef<Record<string, number>>({});

  // Sync external category selection (e.g., uploading a video to a category)
  useEffect(() => {
    if (!activeSheetId) return;
    const found = items.findIndex((item) => item.id === activeSheetId);
    if (found >= 0) {
      setActiveIndex((prev) => (prev === found ? prev : found));
      setIsExpanded(false);
    }
  }, [activeSheetId, items]);

  // Measure orbital stage width accurately so circle spacings stay balanced & overflow-free
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      setStageWidth(el.clientWidth || window.innerWidth);
    };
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

  const total = items.length;
  const activeItem = items[activeIndex] ?? items[0];

  const selectByIndex = useCallback(
    (nextIdx: number, expand = false) => {
      if (total === 0) return;
      const normalized = ((nextIdx % total) + total) % total;
      const chosen = items[normalized];
      setActiveIndex(normalized);
      setIsExpanded(expand);
      if (chosen) {
        onSelectItem(chosen);
      }
    },
    [items, total, onSelectItem]
  );

  const stepCarousel = useCallback(
    (stepDelta: number) => {
      selectByIndex(activeIndex + stepDelta, false);
    },
    [activeIndex, selectByIndex]
  );

  // Keyboard Left/Right navigation on carousel stage
  const handleStageKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepCarousel(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepCarousel(-1);
    } else if (e.key === 'Escape' && isExpanded) {
      e.preventDefault();
      setIsExpanded(false);
    }
  };

  // Pointer drag / touch swipe handlers (preserves vertical page scrolling via touch-pan-y)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Ignore drag initiation on buttons/controls inside cards
    if ((e.target as HTMLElement).closest('[data-carousel-control="true"]')) {
      return;
    }
    dragStartXRef.current = e.clientX;
    didDragRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null) return;
    const dx = e.clientX - dragStartXRef.current;
    if (Math.abs(dx) > 6) {
      didDragRef.current = true;
    }
    // Gentle damped orbital follow
    const clamped = Math.max(-72, Math.min(72, dx * 0.42));
    setDragOffsetX(clamped);
  };

  const finishDrag = (clientX?: number) => {
    if (dragStartXRef.current === null) return;
    const dx = clientX !== undefined ? clientX - dragStartXRef.current : 0;
    dragStartXRef.current = null;
    setDragOffsetX(0);

    if (Math.abs(dx) >= 44) {
      const steps = Math.abs(dx) >= 165 ? 2 : 1;
      stepCarousel(dx < 0 ? steps : -steps);
    }
    window.setTimeout(() => {
      didDragRef.current = false;
    }, 50);
  };

  // Compute responsive geometry strictly fitted to stageWidth
  const layoutMetrics = useMemo(() => {
    const isMobile = stageWidth < 640;
    const isTablet = stageWidth >= 640 && stageWidth < 1024;
    const baseDia = isMobile
      ? Math.max(182, Math.min(212, stageWidth * 0.54))
      : isTablet
        ? Math.max(222, Math.min(254, stageWidth * 0.34))
        : Math.max(256, Math.min(292, stageWidth * 0.24));

    const expandSpread = isExpanded ? (isMobile ? 28 : 66) : 0;
    const step1X = (isMobile ? baseDia * 0.78 : isTablet ? baseDia * 0.92 : baseDia * 0.96) + expandSpread;
    const step2X = step1X + baseDia * (isTablet ? 0.65 : 0.72);
    const step3X = step2X + baseDia * 0.56;
    const maxVisibleSteps = isMobile ? 1 : isTablet ? 2 : 3;

    return {
      isMobile,
      isTablet,
      baseDia,
      step1X,
      step2X,
      step3X,
      maxVisibleSteps,
    };
  }, [stageWidth, isExpanded]);

  const springTransition = shouldReduceMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 215, damping: 27, mass: 0.9 };

  // Compute current offsets and store for next render wrap detection
  const currentOffsets = items.map((_, idx) => getWrappedOffset(idx, activeIndex, total));

  useEffect(() => {
    const nextMap: Record<string, number> = {};
    items.forEach((item, idx) => {
      nextMap[item.id] = currentOffsets[idx];
    });
    prevOffsetMapRef.current = nextMap;
  });

  if (total === 0) return null;

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="TAITON Category Liquid Glass Carousel"
      tabIndex={0}
      onKeyDown={handleStageKeyDown}
      className="relative mt-8 overflow-hidden rounded-[28px] border border-[#D5E8F5]/85 bg-gradient-to-b from-[#FFFFFF]/78 via-[#EAF6FF]/60 to-[#FFFFFF]/82 shadow-[0_26px_64px_-22px_rgba(20,54,125,0.22),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14367D]"
    >
      {/* Atmospheric Sky & Radial Highlight Layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 60% at 50% 42%, rgba(135,206,235,0.24) 0%, rgba(234,246,255,0.12) 48%, rgba(255,255,255,0) 80%)',
        }}
      />

      {/* Shallow Concentric Orbital Guide Rings */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[56%] h-[780px] w-[1440px] -translate-x-1/2 -translate-y-1/2 rounded-[100%] border border-[#87CEEB]/30"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[60%] h-[980px] w-[1720px] -translate-x-1/2 -translate-y-1/2 rounded-[100%] border border-dashed border-[#14367D]/15"
      />

      {/* Top Micro Status Strip */}
      <div className="relative z-20 flex items-center justify-between border-b border-[#D5E8F5]/70 bg-[#FFFFFF]/45 px-4 py-2.5 backdrop-blur-sm sm:px-6">
        <span className="font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-[#14367D]">
          ORBITAL CATEGORY CAROUSEL // {activeItem.indexCode} OF {String(total).padStart(2, '0')}
        </span>
        <span className="hidden font-mono text-[10px] uppercase tracking-[0.2em] text-[#476277] sm:inline">
          Click, Drag or Use Arrows
        </span>
      </div>

      {/* Circular Orbital Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishDrag(e.clientX)}
        onPointerCancel={() => finishDrag()}
        className={`relative z-10 flex w-full touch-pan-y select-none items-center justify-center overflow-hidden ${
          dragStartXRef.current !== null ? 'cursor-grabbing' : 'cursor-grab'
        } ${
          layoutMetrics.isMobile
            ? 'h-[286px]'
            : layoutMetrics.isTablet
              ? 'h-[336px]'
              : 'h-[374px] xl:h-[404px]'
        }`}
      >
        {items.map((item, idx) => {
          const delta = currentOffsets[idx];
          const prevDelta = prevOffsetMapRef.current[item.id] ?? delta;
          const isWrappingBack = Math.abs(delta - prevDelta) > Math.floor(total / 2);

          const absDelta = Math.abs(delta);
          const isCenter = delta === 0;
          const isSelectedCard = activeSheetId === item.id;
          const isVisible = absDelta <= layoutMetrics.maxVisibleSteps;

          // Compute exact arc coordinates (shallow orbital curve)
          let x = 0;
          let y = 0;
          let scale = 1;
          let opacity = 1;

          if (absDelta === 1) {
            x = delta * layoutMetrics.step1X;
            y = layoutMetrics.isMobile ? 20 : 24;
            scale = layoutMetrics.isMobile ? 0.58 : layoutMetrics.isTablet ? 0.68 : 0.73;
            opacity = 0.88;
          } else if (absDelta === 2) {
            x = delta * (layoutMetrics.step2X / 2);
            y = layoutMetrics.isTablet ? 58 : 70;
            scale = layoutMetrics.isTablet ? 0.48 : 0.54;
            opacity = 0.72;
          } else if (absDelta === 3) {
            x = delta * (layoutMetrics.step3X / 3);
            y = 128;
            scale = 0.39;
            opacity = 0.48;
          } else if (absDelta > 3) {
            x = Math.sign(delta) * (layoutMetrics.step3X + 120);
            y = 175;
            scale = 0.3;
            opacity = 0;
          }

          // Center orb can smoothly expand into a wider liquid-glass capsule to display extended context cleanly
          const expandedWidth = layoutMetrics.isMobile
            ? Math.min(stageWidth - 28, 340)
            : Math.min(stageWidth - 80, 420);
          const cardWidth = isCenter && isExpanded ? expandedWidth : layoutMetrics.baseDia;
          const cardHeight =
            isCenter && isExpanded
              ? layoutMetrics.isMobile
                ? 222
                : 266
              : layoutMetrics.baseDia;
          const borderRadius = isCenter && isExpanded ? 34 : 9999;

          const zIndex = isCenter ? 30 : 20 - absDelta * 3;
          const liveX = x + dragOffsetX * (isCenter ? 0.85 : 0.55);

          return (
            <motion.button
              key={item.id}
              ref={(el) => registerCardRef?.(item.id, el)}
              type="button"
              role="tab"
              aria-selected={isSelectedCard}
              aria-expanded={isCenter && isExpanded}
              aria-label={`${item.indexCode} ${item.title}`}
              title={item.title}
              tabIndex={isVisible ? 0 : -1}
              initial={false}
              animate={{
                x: liveX,
                y,
                width: cardWidth,
                height: cardHeight,
                scale,
                opacity: isVisible ? opacity : 0,
                borderRadius,
              }}
              transition={isWrappingBack ? { duration: 0 } : springTransition}
              whileHover={
                isVisible && !shouldReduceMotion
                  ? { scale: isCenter ? 1.025 : scale * 1.07 }
                  : undefined
              }
              onClick={() => {
                if (didDragRef.current) return;
                if (isCenter) {
                  setIsExpanded((prev) => !prev);
                  onSelectItem(item);
                } else {
                  selectByIndex(idx, false);
                }
              }}
              onDoubleClick={() => {
                if (isCenter && onDoubleClickItem) {
                  onDoubleClickItem(item);
                }
              }}
              style={{ zIndex }}
              className={`group absolute flex items-center justify-center overflow-hidden p-[7px] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14367D] sm:p-[9px] ${
                isVisible ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
              } ${
                isCenter
                  ? 'border border-white/85 bg-white/42 shadow-[0_32px_72px_-16px_rgba(20,54,125,0.42),0_0_0_2px_rgba(135,206,235,0.55),inset_0_2px_10px_rgba(255,255,255,0.92),inset_0_-8px_20px_rgba(135,206,235,0.34)] backdrop-blur-xl'
                  : 'border border-white/65 bg-white/28 shadow-[0_18px_40px_-14px_rgba(20,54,125,0.28),inset_0_1.5px_6px_rgba(255,255,255,0.82),inset_0_-4px_12px_rgba(135,206,235,0.22)] backdrop-blur-md hover:border-[#87CEEB]/85'
              }`}
            >
              {/* Inner Optical Lens Container */}
              <div
                className={`relative h-full w-full overflow-hidden border border-white/45 transition-[border-radius] duration-500 ${
                  isCenter && isExpanded ? 'rounded-[26px]' : 'rounded-full'
                }`}
              >
                {/* Architectural Hardware Photo */}
                <img
                  src={item.image}
                  alt={item.title}
                  draggable={false}
                  loading="eager"
                  decoding="async"
                  className={`h-full w-full object-cover object-center transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isCenter
                      ? 'scale-100 brightness-95 contrast-105 group-hover:scale-105'
                      : 'scale-105 brightness-[0.82] contrast-105 group-hover:scale-110 group-hover:brightness-95'
                  }`}
                />

                {/* Contrast Vignette Inside Lens */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
                    isCenter
                      ? 'bg-gradient-to-b from-[#0A1833]/35 via-transparent to-[#0A1833]/85'
                      : 'bg-gradient-to-b from-[#0A1833]/25 via-transparent to-[#0A1833]/75'
                  }`}
                />

                {/* Specular Liquid Glass Top-Left Reflection Arc */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(135deg, rgba(255,255,255,0.56) 0%, rgba(255,255,255,0.16) 24%, rgba(255,255,255,0) 52%)',
                  }}
                />

                {/* Bottom Rim Refraction Glow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 shadow-[inset_0_1px_10px_rgba(255,255,255,0.55),inset_0_-10px_22px_rgba(135,206,235,0.28)]"
                />

                {/* Top Index Pill + Expand/Collapse Affordance */}
                <div
                  className={`relative z-10 flex w-full items-center ${
                    isCenter ? 'justify-between px-4 pt-3.5 sm:px-5 sm:pt-4' : 'justify-center pt-3'
                  }`}
                >
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.18em] backdrop-blur-md ${
                      isCenter
                        ? 'border-[#87CEEB]/70 bg-[#14367D]/70 text-white'
                        : 'border-white/50 bg-[#0A1833]/45 text-white/95'
                    }`}
                  >
                    {item.indexCode}
                  </span>

                  {isCenter && (
                    <span
                      aria-hidden="true"
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-white/60 bg-white/20 text-white backdrop-blur-md transition-transform duration-300 group-hover:scale-110"
                    >
                      {isExpanded ? (
                        <Minimize2 className="h-3.5 w-3.5" />
                      ) : (
                        <Maximize2 className="h-3.5 w-3.5" />
                      )}
                    </span>
                  )}
                </div>

                {/* Inner Lens Readout (Center Active Card) */}
                {isCenter && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center justify-end px-4 pb-4 text-center sm:px-6 sm:pb-5">
                    {isExpanded && (
                      <span className="mb-1 font-mono text-[9px] font-medium uppercase tracking-[0.22em] text-[#87CEEB]">
                        SELECTED CATEGORY // {item.indexCode}
                      </span>
                    )}
                    <h3
                      className={`font-display font-semibold tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)] whitespace-normal break-words ${
                        isExpanded
                          ? 'text-lg leading-snug sm:text-xl'
                          : 'max-w-[88%] text-sm leading-tight sm:text-base'
                      }`}
                    >
                      {item.title}
                    </h3>
                  </div>
                )}

                {/* Subtle Side Circle Title Pill */}
                {!isCenter && absDelta <= 1 && (
                  <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 text-center">
                    <span className="inline-block max-w-full truncate rounded-full border border-white/35 bg-[#0A1833]/55 px-2.5 py-0.5 font-display text-[11px] font-medium text-white/95 backdrop-blur-md">
                      {item.title}
                    </span>
                  </div>
                )}
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Bottom Liquid Glass Readout & Orbital Navigation Controls */}
      <div className="relative z-20 flex flex-col items-center gap-3.5 border-t border-[#D5E8F5]/75 bg-[#FFFFFF]/68 px-4 py-4 backdrop-blur-md sm:px-6">
        {/* Selected Category Crisp Full Title Bar + Prev / Next + Expand Controls */}
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            data-carousel-control="true"
            onClick={() => stepCarousel(-1)}
            aria-label="Previous category"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D5E8F5] bg-[#FFFFFF]/90 text-[#14367D] shadow-[0_8px_20px_-8px_rgba(20,54,125,0.28),inset_0_1px_2px_rgba(255,255,255,0.95)] backdrop-blur-md transition-all duration-200 hover:-translate-x-0.5 hover:border-[#87CEEB] hover:bg-[#EAF6FF]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="flex min-w-0 flex-1 flex-col items-center justify-center text-center">
            <div className="font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-[#476277]">
              CATEGORY {activeItem.indexCode} // {activeSheetId === activeItem.id ? 'ACTIVE FILTER' : 'CENTERED'}
            </div>
            <div className="mt-0.5 font-display text-lg font-medium tracking-tight text-[#14367D] sm:text-xl">
              {activeItem.title}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              data-carousel-control="true"
              onClick={() => {
                setIsExpanded((prev) => !prev);
                onSelectItem(activeItem);
              }}
              className="hidden items-center gap-1.5 rounded-full border border-[#D5E8F5] bg-[#EAF6FF]/90 px-3.5 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#14367D] transition-colors hover:border-[#87CEEB] hover:bg-[#FFFFFF] sm:inline-flex"
            >
              {isExpanded ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
              <span>{isExpanded ? 'Circle' : 'Expand'}</span>
            </button>

            <button
              type="button"
              data-carousel-control="true"
              onClick={() => stepCarousel(1)}
              aria-label="Next category"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D5E8F5] bg-[#FFFFFF]/90 text-[#14367D] shadow-[0_8px_20px_-8px_rgba(20,54,125,0.28),inset_0_1px_2px_rgba(255,255,255,0.95)] backdrop-blur-md transition-all duration-200 hover:translate-x-0.5 hover:border-[#87CEEB] hover:bg-[#EAF6FF]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* All 11 Category Quick-Jump Glass Pills */}
        <div
          className="flex max-w-full flex-wrap items-center justify-center gap-1.5"
          aria-label="Jump to category"
        >
          {items.map((item, idx) => {
            const isActivePill = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                data-carousel-control="true"
                onClick={() => selectByIndex(idx, false)}
                title={item.title}
                aria-label={`Select ${item.title}`}
                className={`rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-[0.14em] transition-all duration-300 ${
                  isActivePill
                    ? 'border-[#14367D] bg-[#14367D] text-white shadow-[0_8px_18px_-6px_rgba(20,54,125,0.5)]'
                    : 'border-[#D5E8F5] bg-[#FFFFFF]/80 text-[#476277] hover:border-[#87CEEB] hover:bg-[#EAF6FF] hover:text-[#14367D]'
                }`}
              >
                {item.indexCode}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
