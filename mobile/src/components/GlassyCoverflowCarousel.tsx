import React, { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { CategoryRecord } from '../domain/catalogModels';
import { getCategoryBackgroundTheme } from './DynamicCategoryBackground';
import { getCategoryShowcaseTheme } from './CategoryShowcaseCarousel';
import {
  imageStorageAdapter,
  SAFE_FALLBACK_PLACEHOLDER,
} from '../services/storage/imageStorageAdapter';
import { isNativeAndroid } from '../native/capacitorBridge';
import { cancelFrameLoop, scheduleFrameLoop } from '../utils/frameScheduler';
import {
  createVelocityTracker,
  getActiveGestureAxis,
  setActiveGestureAxis,
} from '../utils/smoothScrollMotion';

export interface GlassyCoverflowCarouselProps {
  categories: CategoryRecord[];
  activeId?: string;
  onSelectCategory: (category: CategoryRecord) => void;
  onActivateCategory?: (category: CategoryRecord) => void;
  onDoubleClickCategory?: (category: CategoryRecord) => void;
  className?: string;
}

function getCircularOffset(index: number, pos: number, total: number): number {
  if (total <= 1) return 0;
  let offset = index - pos;
  const half = total / 2;
  while (offset > half) offset -= total;
  while (offset < -half) offset += total;
  return offset;
}

function wrapIndex(idx: number, total: number): number {
  if (total <= 0) return 0;
  return ((idx % total) + total) % total;
}

/**
 * Reusable Apple Clear Glass / iOS Liquid Glass 3D Coverflow Carousel.
 * Driven by continuous 120Hz spring + velocity momentum with zero React re-renders during drag.
 */
export const GlassyCoverflowCarousel = memo(function GlassyCoverflowCarousel({
  categories,
  activeId,
  onSelectCategory,
  onActivateCategory,
  onDoubleClickCategory,
  className = '',
}: GlassyCoverflowCarouselProps) {
  const android = isNativeAndroid();
  const safeCategories = useMemo(
    () => categories.filter((item) => item.isActive),
    [categories],
  );

  const total = safeCategories.length;
  const shouldUseMotionTheme = true;
  void shouldUseMotionTheme;

  const resolvedActiveIndex = useMemo(() => {
    if (total === 0) return 0;
    if (!activeId) return 0;
    const found = safeCategories.findIndex((cat) => cat.id === activeId);
    return found >= 0 ? found : 0;
  }, [activeId, safeCategories, total]);

  const [internalIndex, setInternalIndex] = useState(resolvedActiveIndex);
  const internalIndexRef = useRef(resolvedActiveIndex);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Continuous physics state (never triggers React renders during motion)
  const visualPosRef = useRef(resolvedActiveIndex);
  const targetIdxRef = useRef(resolvedActiveIndex);
  const velocityCardsRef = useRef(0); // cards / ms
  const coverflowLoopId = `coverflow-${useId()}`;
  const springRafRef = useRef(0);
  const isDraggingRef = useRef(false);
  const pointerMoved = useRef(false);

  const onSelectCategoryRef = useRef(onSelectCategory);
  onSelectCategoryRef.current = onSelectCategory;
  const safeCategoriesRef = useRef(safeCategories);
  safeCategoriesRef.current = safeCategories;
  const totalRef = useRef(total);
  totalRef.current = total;

  const applyCardTransforms = useCallback(
    (pos: number) => {
      const count = totalRef.current;
      if (count === 0) return;

      const isMoving = isDraggingRef.current || springRafRef.current !== 0;

      for (let idx = 0; idx < count; idx++) {
        const card = cardRefs.current[idx];
        if (!card) continue;

        const offset = getCircularOffset(idx, pos, count);
        const absOffset = Math.abs(offset);
        const visible = android ? absOffset <= 2.35 || count <= 5 : absOffset <= 2.6 || count <= 5;

        if (!visible) {
          card.style.opacity = '0';
          card.style.pointerEvents = 'none';
          card.style.zIndex = '1';
          if (android) {
            card.style.visibility = 'hidden';
            card.style.willChange = 'auto';
            card.style.transform = '';
          }
          continue;
        }

        const txPercent = offset * 80;
        const translateZ =
          absOffset <= 1 ? 34 - absOffset * 102 : -68 - (absOffset - 1) * 70;
        const rotateY = Math.max(-20, Math.min(20, -offset * 20));
        const scale =
          absOffset <= 1 ? 1 - absOffset * 0.18 : Math.max(0.56, 0.82 - (absOffset - 1) * 0.16);
        const opacity =
          absOffset <= 1
            ? 1 - absOffset * 0.12
            : Math.max(0, 0.88 - (absOffset - 1) * 0.34);
        const zIndex = Math.round(30 - absOffset * 8);

        if (android) {
          card.style.visibility = 'visible';
          card.style.willChange = isMoving ? 'transform, opacity' : 'auto';
        }
        card.style.opacity = opacity.toFixed(3);
        card.style.zIndex = String(zIndex);
        card.style.pointerEvents = opacity > 0.15 ? 'auto' : 'none';
        card.style.transform = `translate3d(${txPercent.toFixed(2)}%, 0, ${translateZ.toFixed(1)}px) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      }
    },
    [android],
  );

  const stopSpring = useCallback(() => {
    if (springRafRef.current) {
      cancelFrameLoop(coverflowLoopId);
      springRafRef.current = 0;
    }
  }, [coverflowLoopId]);

  const startSpringTo = useCallback(
    (targetIdx: number, initialVelCardsPerSec = 0) => {
      stopSpring();
      const count = totalRef.current;
      if (count <= 0) return;

      const wrappedTarget = wrapIndex(targetIdx, count);
      targetIdxRef.current = wrappedTarget;
      let vel = initialVelCardsPerSec;
      let prevTime = performance.now();

      const STIFFNESS = 245;
      const DAMPING = 31;

      const tick = (now: number) => {
        if (isDraggingRef.current || totalRef.current <= 0) {
          springRafRef.current = 0;
          return false;
        }
        const dtSec = Math.min(0.032, Math.max(0.001, (now - prevTime) / 1000));
        prevTime = now;

        const diff = getCircularOffset(wrappedTarget, visualPosRef.current, totalRef.current);
        const accel = diff * STIFFNESS - vel * DAMPING;
        vel += accel * dtSec;
        visualPosRef.current += vel * dtSec;

        if (Math.abs(diff) < 0.0025 && Math.abs(vel) < 0.012) {
          visualPosRef.current = wrappedTarget;
          springRafRef.current = 0;
          applyCardTransforms(wrappedTarget);
          return false;
        }

        applyCardTransforms(visualPosRef.current);
        return true;
      };

      springRafRef.current = 1;
      scheduleFrameLoop(coverflowLoopId, tick);
    },
    [applyCardTransforms, coverflowLoopId, stopSpring],
  );

  useEffect(() => {
    internalIndexRef.current = resolvedActiveIndex;
    setInternalIndex(resolvedActiveIndex);
    if (!isDraggingRef.current) {
      startSpringTo(resolvedActiveIndex, velocityCardsRef.current);
      velocityCardsRef.current = 0;
    }
  }, [resolvedActiveIndex, startSpringTo]);

  useEffect(() => {
    applyCardTransforms(visualPosRef.current);
  }, [safeCategories, applyCardTransforms]);

  useEffect(() => {
    return () => {
      stopSpring();
    };
  }, [stopSpring]);

  const currentIndex = total > 0 ? Math.min(Math.max(internalIndex, 0), total - 1) : 0;
  const activeCategory = safeCategories[currentIndex] ?? null;

  const commitTargetIndex = useCallback(
    (nextIdx: number, releaseVelCardsPerSec = 0) => {
      const count = totalRef.current;
      if (count === 0) return;
      const wrapped = wrapIndex(nextIdx, count);
      internalIndexRef.current = wrapped;
      setInternalIndex(wrapped);
      startSpringTo(wrapped, releaseVelCardsPerSec);
      const picked = safeCategoriesRef.current[wrapped];
      if (picked) {
        onSelectCategoryRef.current(picked);
      }
    },
    [startSpringTo],
  );

  const handlePrev = useCallback(() => {
    commitTargetIndex(internalIndexRef.current - 1);
  }, [commitTargetIndex]);

  const handleNext = useCallback(() => {
    commitTargetIndex(internalIndexRef.current + 1);
  }, [commitTargetIndex]);

  // Unified native touch + mouse drag with axis hysteresis & momentum coast
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const CARD_STRIDE_PX = 164;
    const tracker = createVelocityTracker();

    let activeTouchId: number | null = null;
    let mouseDown = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let dragStartPos = 0;
    let lockState: 'pending' | 'horizontal' | 'yield-vertical' = 'pending';

    const begin = (clientX: number, clientY: number) => {
      stopSpring();
      startX = clientX;
      startY = clientY;
      lastX = clientX;
      dragStartPos = visualPosRef.current;
      lockState = 'pending';
      pointerMoved.current = false;
      tracker.reset();
    };

    const move = (clientX: number, clientY: number, preventDefaultFn?: () => void) => {
      if (getActiveGestureAxis() === 'vertical') {
        lockState = 'yield-vertical';
        return;
      }

      const totalDx = clientX - startX;
      const totalDy = clientY - startY;
      const absX = Math.abs(totalDx);
      const absY = Math.abs(totalDy);

      if (lockState === 'pending') {
        if (absX < 7 && absY < 7) return;
        if (absY >= absX * 1.05) {
          lockState = 'yield-vertical';
          return;
        }
        if (absX >= absY * 1.18) {
          lockState = 'horizontal';
          isDraggingRef.current = true;
          pointerMoved.current = true;
          setActiveGestureAxis('horizontal');
          if (stageRef.current) stageRef.current.dataset.dragging = 'true';
        } else {
          return;
        }
      }

      if (lockState !== 'horizontal') return;
      preventDefaultFn?.();

      const dxFrame = clientX - lastX;
      lastX = clientX;
      tracker.push(dxFrame);

      const deltaCards = -totalDx / CARD_STRIDE_PX;
      visualPosRef.current = dragStartPos + deltaCards;
      applyCardTransforms(visualPosRef.current);
    };

    const finish = () => {
      const wasHorizontal = lockState === 'horizontal';
      const vPxPerMs = wasHorizontal ? tracker.getVelocityPxPerMs() : 0;
      const vCardsPerSec = (-vPxPerMs * 1000) / CARD_STRIDE_PX;

      isDraggingRef.current = false;
      lockState = 'pending';
      if (stageRef.current) delete stageRef.current.dataset.dragging;
      if (getActiveGestureAxis() === 'horizontal') {
        setActiveGestureAxis(null);
      }

      if (wasHorizontal) {
        // Momentum coast: fast flicks naturally glide 1-3 cards cleanly like Reference Video 2
        const projected = visualPosRef.current + vCardsPerSec * 0.22;
        const deltaFromStart = projected - dragStartPos;
        let nextTarget = Math.round(projected);
        if (Math.abs(deltaFromStart) < 0.5 && Math.abs(visualPosRef.current - dragStartPos) > 0.22) {
          nextTarget =
            Math.round(dragStartPos) +
            (visualPosRef.current > dragStartPos ? 1 : -1);
        }
        commitTargetIndex(nextTarget, vCardsPerSec);
        window.setTimeout(() => {
          pointerMoved.current = false;
        }, 80);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        activeTouchId = null;
        return;
      }
      activeTouchId = e.touches[0].identifier;
      begin(e.touches[0].clientX, e.touches[0].clientY);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (activeTouchId === null) return;
      const touch = Array.from(e.touches).find((t) => t.identifier === activeTouchId);
      if (!touch) return;
      move(touch.clientX, touch.clientY, () => {
        if (e.cancelable) e.preventDefault();
      });
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (activeTouchId === null) return;
      const ended = Array.from(e.changedTouches).some((t) => t.identifier === activeTouchId);
      if (!ended) return;
      activeTouchId = null;
      finish();
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      mouseDown = true;
      begin(e.clientX, e.clientY);
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!mouseDown) return;
      move(e.clientX, e.clientY, () => e.preventDefault());
    };

    const onMouseUp = () => {
      if (!mouseDown) return;
      mouseDown = false;
      finish();
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    el.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [applyCardTransforms, commitTargetIndex, stopSpring]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNext();
    } else if (e.key === 'Enter' && activeCategory) {
      e.preventDefault();
      onActivateCategory?.(activeCategory);
    }
  };

  if (total === 0 || !activeCategory) {
    return (
      <div className="taiton-liquid-stage rounded-[28px] p-6 text-center text-[#1D1D1F]">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#707070]">
          No active categories available
        </p>
      </div>
    );
  }

  const activeBgTheme = getCategoryBackgroundTheme(activeCategory?.id);
  const activeShowcaseTheme = getCategoryShowcaseTheme(activeCategory?.id);

  return (
    <div
      ref={stageRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="Category coverflow carousel"
      data-testid="home-reveal-coverflow-shell"
      data-category-theme={activeCategory.id}
      className={`taiton-liquid-stage relative overflow-hidden rounded-[28px] px-3.5 py-4 outline-none focus-visible:ring-2 focus-visible:ring-[#0066CC] sm:rounded-[34px] sm:px-6 sm:py-5 ${className}`}
    >
      {/* Dynamic Category Studio Background & Ambient Spotlight Blooms (smooth crossfade on category switch) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      >
        {safeCategories.map((cat) => {
          const isCatActive = cat.id === activeCategory.id;
          const bgTheme = getCategoryBackgroundTheme(cat.id);
          return (
            <div
              key={cat.id}
              data-carousel-theme-id={cat.id}
              style={{ background: bgTheme.baseGradient }}
              className={`absolute inset-0 transition-opacity duration-[700ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isCatActive ? 'opacity-95' : 'opacity-0'
              }`}
            >
              <div style={{ background: bgTheme.secondaryRim }} className="absolute inset-0" />
              <div style={{ background: bgTheme.ambientGlow }} className="absolute inset-0 opacity-85" />
            </div>
          );
        })}
        <div
          className={`absolute -bottom-20 -right-14 h-60 w-60 rounded-full opacity-55 transition-all duration-700 ${android ? '' : 'blur-2xl'}`}
          style={{
            background: activeShowcaseTheme.spotGlow,
          }}
        />
        <div
          className="absolute inset-x-4 top-0 h-px opacity-85"
          style={{
            background:
              'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.85) 50%, rgba(255,255,255,0) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="hidden"
          style={{ background: activeBgTheme.ambientGlow }}
        />
      </div>

      {/* 3D Liquid Coverflow Stage (arrows hidden on Android; preserve desktop arrows) */}
      <div className="relative z-10 mt-1">
        {!android && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous category"
              className="taiton-liquid-control absolute left-0 top-1/2 z-40 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#1D1D1F] transition-transform active:scale-90 sm:left-1 sm:h-10 sm:w-10"
            >
              <ChevronLeft className="h-4 w-4 stroke-[2.2]" />
            </button>

            <button
              type="button"
              onClick={handleNext}
              aria-label="Next category"
              className="taiton-liquid-control absolute right-0 top-1/2 z-40 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#1D1D1F] transition-transform active:scale-90 sm:right-1 sm:h-10 sm:w-10"
            >
              <ChevronRight className="h-4 w-4 stroke-[2.2]" />
            </button>
          </>
        )}

        <div
          ref={trackRef}
          data-testid="home-reveal-coverflow-cards"
          className="relative flex h-[252px] touch-pan-y select-none items-center justify-center sm:h-[300px] md:h-[336px]"
          style={{ perspective: '1300px', transformStyle: 'preserve-3d' }}
        >
          {/* Ambient soft grey floor contact shadow */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-1 h-7 w-52 rounded-full opacity-70 sm:w-64 ${android ? '' : 'blur-xl'}`}
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(29,29,31,0.14) 0%, rgba(29,29,31,0.04) 55%, rgba(29,29,31,0) 100%)',
            }}
          />

          {safeCategories.map((cat, idx) => {
            const offset = getCircularOffset(idx, currentIndex, total);
            const absOffset = Math.abs(offset);
            const isCenter = offset === 0;

            const resolvedSrc = imageStorageAdapter.resolveImageUrl(
              cat.image || cat.thumbnail,
              SAFE_FALLBACK_PLACEHOLDER,
            );

            return (
              <button
                key={cat.id}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => {
                  if (pointerMoved.current) return;
                  if (isCenter) {
                    onActivateCategory?.(cat);
                  } else {
                    commitTargetIndex(idx);
                  }
                }}
                onDoubleClick={() => {
                  if (isCenter) {
                    onDoubleClickCategory?.(cat);
                  }
                }}
                aria-label={cat.name}
                style={
                  android
                    ? undefined
                    : {
                        willChange: 'transform, opacity',
                        filter: isCenter
                          ? 'brightness(1.04) saturate(1.05)'
                          : 'brightness(0.86) saturate(0.92)',
                      }
                }
                className={`taiton-liquid-card-bezel group absolute overflow-hidden p-[3px] text-left focus:outline-none ${
                  isCenter
                    ? `h-[234px] w-[178px] rounded-[24px] sm:h-[276px] sm:w-[222px] sm:rounded-[28px] md:h-[304px] md:w-[248px] ${
                        android
                          ? 'shadow-[0_12px_24px_-10px_rgba(29,29,31,0.22)]'
                          : 'shadow-[0_20px_44px_-14px_rgba(29,29,31,0.24)]'
                      }`
                    : `h-[222px] w-[168px] rounded-[22px] sm:h-[262px] sm:w-[208px] sm:rounded-[26px] md:h-[290px] md:w-[234px] ${
                        android
                          ? 'shadow-[0_8px_16px_-8px_rgba(29,29,31,0.16)]'
                          : 'shadow-[0_14px_28px_-14px_rgba(29,29,31,0.18)]'
                      }`
                }`}
              >
                <div className="relative h-full w-full overflow-hidden rounded-[21px] border border-[#D6D6D6] bg-[#FAFAFC] sm:rounded-[24px]">
                  <img
                    src={resolvedSrc}
                    alt={cat.imageRef?.alt || cat.name}
                    loading={absOffset <= 1 ? 'eager' : 'lazy'}
                    decoding="async"
                    draggable={false}
                    onError={(e) => {
                      if (e.currentTarget.src !== SAFE_FALLBACK_PLACEHOLDER) {
                        e.currentTarget.src = SAFE_FALLBACK_PLACEHOLDER;
                      }
                    }}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />

                  {/* Subtle specular edge sheen */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-[inherit]"
                    style={{
                      background: isCenter
                        ? 'linear-gradient(135deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 34%, rgba(0,0,0,0) 64%, rgba(0,102,204,0.08) 100%)'
                        : 'linear-gradient(135deg, rgba(245,245,247,0.16) 0%, rgba(29,29,31,0.12) 100%)',
                      boxShadow: isCenter
                        ? 'inset 0 1px 1.5px rgba(255,255,255,0.7), inset 0 -1px 1px rgba(214,214,214,0.6)'
                        : 'inset 0 1px 1px rgba(255,255,255,0.45), inset 0 -1px 1px rgba(214,214,214,0.4)',
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Active Category Title Pill (clean, no numeric counters) */}
      <div className="relative z-10 mt-2.5 flex justify-center sm:mt-3.5">
        <button
          type="button"
          onClick={() => onActivateCategory?.(activeCategory)}
          className="taiton-liquid-pill inline-flex max-w-[92%] items-center justify-center gap-2 rounded-full px-6 py-2 text-center shadow-sm transition-transform active:scale-[0.98] sm:px-8 sm:py-2.5"
        >
          <span
            className="h-2 w-2 shrink-0 rounded-full ring-1 ring-[#1D1D1F]/20 transition-colors duration-500"
            style={{ backgroundColor: activeShowcaseTheme.accentHex }}
            aria-hidden="true"
          />
          <span className="truncate font-display text-[17px] font-semibold tracking-tight text-[#1D1D1F] sm:text-[19px]">
            {activeCategory.name}
          </span>
        </button>
      </div>
    </div>
  );
});
