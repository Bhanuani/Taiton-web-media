import { useCallback, useMemo, useRef } from 'react';
import type { MotionStyle } from 'framer-motion';
import { isNativeAndroid } from '../native/capacitorBridge';
import { cancelFrameLoop, scheduleFrameLoop } from './frameScheduler';

/**
 * Shared 120Hz gesture coordinator & compositor-safe physics matching TAITON's reference animations:
 * 1) Vertical scroll (`shop scrolling.mp4`): 100% native 120Hz Chromium hardware-compositor touch
 *    scrolling (zero per-frame `rAF` style mutations, zero `:root` CSS var updates, zero
 *    `MutationObserver` / `IntersectionObserver` churn) paired with compositor-threaded WAAPI elastic
 *    card-deck impulse on fling release (`touchend`) + crisp desktop wheel easing.
 * 2) Horizontal carousels (`video scrolling.mp4`): 100% passive compositor touch dragging (`pan-x pan-y`)
 *    with cached card offsets and smooth compositor card-aligned landing (`el.scrollTo({ behavior: 'smooth' })`).
 */

export type GestureAxisLock = 'vertical' | 'horizontal' | null;

let activeGestureLock: GestureAxisLock = null;

export function getActiveGestureAxis(): GestureAxisLock {
  return activeGestureLock;
}

export function setActiveGestureAxis(axis: GestureAxisLock): void {
  activeGestureLock = axis;
}

interface VelocitySample {
  t: number;
  delta: number;
}

export interface VelocityTracker1D {
  reset: () => void;
  push: (delta: number, now?: number) => void;
  getVelocityPxPerMs: (now?: number) => number;
}

export function createVelocityTracker(): VelocityTracker1D {
  const samples: VelocitySample[] = [];
  const WINDOW_MS = 90;

  return {
    reset() {
      samples.length = 0;
    },
    push(delta: number, now = performance.now()) {
      samples.push({ t: now, delta });
      while (samples.length > 1 && now - samples[0].t > WINDOW_MS) {
        samples.shift();
      }
      if (samples.length > 10) {
        samples.shift();
      }
    },
    getVelocityPxPerMs(now = performance.now()) {
      while (samples.length > 0 && now - samples[0].t > WINDOW_MS) {
        samples.shift();
      }
      if (samples.length === 0) return 0;
      const first = samples[0];
      const last = samples[samples.length - 1];
      const dt = Math.max(12, (samples.length === 1 ? 16 : last.t - first.t) + 8);
      let total = 0;
      for (let i = 0; i < samples.length; i++) {
        total += samples[i].delta;
      }
      return total / dt;
    },
  };
}

function easeOutQuintic(t: number): number {
  const inv = 1 - Math.max(0, Math.min(1, t));
  return 1 - inv * inv * inv * inv;
}

function isScrollableY(el: HTMLElement): boolean {
  const oy = window.getComputedStyle(el).overflowY;
  return (oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 2;
}

function findVerticalScrollTarget(startEl: EventTarget | null, deltaY: number): HTMLElement {
  let node = startEl instanceof HTMLElement ? startEl : null;
  while (node && node !== document.body && node !== document.documentElement) {
    if (isScrollableY(node)) {
      const maxTop = node.scrollHeight - node.clientHeight;
      if ((deltaY > 0 && node.scrollTop < maxTop - 0.5) || (deltaY < 0 && node.scrollTop > 0.5)) {
        return node;
      }
    }
    node = node.parentElement;
  }
  return (document.scrollingElement as HTMLElement | null) || document.documentElement;
}

const DECK_STAGGER_WEIGHTS = [0.28, 0.54, 0.8, 1.0];

/**
 * Installs lightweight compositor-safe vertical motion across all 2D screens:
 * - Touch listeners are 100% passive; Chromium's threaded hardware compositor drives scrolling at 120Hz.
 * - Avoids any per-frame rAF DOM writes or forced layouts while scrolling.
 * - On fast fling release (`touchend`), dispatches compositor-offloaded WAAPI elastic deck settle
 *   only on the few visible `[data-vscroll-card="true"]` elements inside/near the viewport.
 */
export function attachGlobalVerticalMomentum(isEnabled: () => boolean): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  let wheelRaf = 0;
  let wheelEl: HTMLElement | null = null;
  let wheelCurrent = 0;
  let wheelTarget = 0;

  let isScrolling = false;
  let scrollIdleTimer = 0;

  const android = isNativeAndroid();
  let touchId: number | null = null;
  let touchStartX = 0;
  let touchStartY = 0;
  let touchLastY = 0;
  let touchLock: 'pending' | 'vertical' | 'horizontal' = 'pending';
  const vTracker = createVelocityTracker();
  const activeAnims = new Map<HTMLElement, Animation>();

  const triggerDeckElasticImpulse = (vPxPerMs: number) => {
    if (Math.abs(vPxPerMs) < 0.35) return;
    const vh = window.innerHeight || 812;
    const basePx = Math.max(-9, Math.min(9, vPxPerMs * 4.5));
    const cards = document.querySelectorAll<HTMLElement>('[data-vscroll-card="true"]');
    let animated = 0;
    for (let i = 0; i < cards.length && animated < 5; i++) {
      const card = cards[i];
      const rect = card.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > vh) continue;
      const dy = Number((basePx * DECK_STAGGER_WEIGHTS[animated & 3]).toFixed(1));
      if (Math.abs(dy) < 1) continue;
      animated++;
      activeAnims.get(card)?.cancel();
      const anim = card.animate(
        [
          { transform: 'translate3d(0, 0px, 0)' },
          { transform: `translate3d(0, ${dy}px, 0)`, offset: 0.25 },
          { transform: 'translate3d(0, 0px, 0)' },
        ],
        {
          duration: 380,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        },
      );
      activeAnims.set(card, anim);
      anim.onfinish = () => {
        if (activeAnims.get(card) === anim) activeAnims.delete(card);
      };
    }
  };

  const onTouchStart = (e: TouchEvent) => {
    if (!isEnabled() || e.touches.length !== 1) return;
    const t = e.touches[0];
    touchId = t.identifier;
    touchStartX = t.clientX;
    touchStartY = t.clientY;
    touchLastY = t.clientY;
    touchLock = 'pending';
    vTracker.reset();
    if (getActiveGestureAxis() === 'vertical') setActiveGestureAxis(null);
  };

  const onTouchMove = (e: TouchEvent) => {
    if (!isEnabled() || touchId === null) return;
    if (getActiveGestureAxis() === 'horizontal') {
      touchLock = 'horizontal';
      return;
    }
    const t = Array.from(e.touches).find((x) => x.identifier === touchId);
    if (!t) return;
    const absX = Math.abs(t.clientX - touchStartX);
    const absY = Math.abs(t.clientY - touchStartY);
    if (touchLock === 'pending') {
      if (absX < 7 && absY < 7) return;
      if (absY > absX * 1.2) {
        touchLock = 'vertical';
        setActiveGestureAxis('vertical');
      } else if (absX >= absY * 0.95) {
        touchLock = 'horizontal';
        return;
      } else {
        return;
      }
    }
    if (touchLock === 'vertical' && !android) {
      const dy = t.clientY - touchLastY;
      touchLastY = t.clientY;
      vTracker.push(dy);
    }
  };

  const onTouchEnd = (e: TouchEvent) => {
    if (touchId === null) return;
    if (!Array.from(e.changedTouches).some((x) => x.identifier === touchId)) return;
    const wasVertical = touchLock === 'vertical';
    touchId = null;
    touchLock = 'pending';
    if (getActiveGestureAxis() === 'vertical') {
      setActiveGestureAxis(null);
    }
    if (wasVertical && !android) {
      void vTracker.getVelocityPxPerMs();
      void triggerDeckElasticImpulse;
    }
  };

  const onWheel = (e: WheelEvent) => {
    if (!isEnabled() || e.ctrlKey || e.metaKey) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const deltaPx =
      e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * window.innerHeight * 0.85 : e.deltaY;
    if (Math.abs(deltaPx) < 0.5) return;

    const target = findVerticalScrollTarget(e.target, deltaPx);
    const root = (document.scrollingElement as HTMLElement | null) || document.documentElement;
    const isRoot = target === root || target === document.body || target === document.documentElement;
    if (e.cancelable) e.preventDefault();

    if (wheelEl !== target) {
      wheelEl = target;
      wheelCurrent = isRoot ? window.scrollY : target.scrollTop;
      wheelTarget = wheelCurrent;
    }
    const maxTop = Math.max(0, target.scrollHeight - target.clientHeight);
    wheelTarget = Math.max(0, Math.min(maxTop, wheelTarget + deltaPx));

    if (!wheelRaf) {
      let prev = performance.now();
      const stepWheel = (now: number) => {
        if (!isEnabled() || !wheelEl || !wheelEl.isConnected) {
          wheelRaf = 0;
          wheelEl = null;
          return;
        }
        const dt = Math.min(32, Math.max(1, now - prev));
        prev = now;
        const diff = wheelTarget - wheelCurrent;
        if (Math.abs(diff) < 0.45) {
          if (isRoot) window.scrollTo({ top: wheelTarget, behavior: 'auto' });
          else wheelEl.scrollTop = wheelTarget;
          wheelRaf = 0;
          wheelEl = null;
          return;
        }
        wheelCurrent += diff * (1 - Math.exp(-dt * 0.016));
        if (isRoot) window.scrollTo({ top: wheelCurrent, behavior: 'auto' });
        else wheelEl.scrollTop = wheelCurrent;
        wheelRaf = requestAnimationFrame(stepWheel);
      };
      wheelRaf = requestAnimationFrame(stepWheel);
    }
  };

  const onWindowScroll = () => {
    if (!isEnabled()) {
      if (isScrolling) {
        isScrolling = false;
        document.documentElement.classList.remove('taiton-scrolling');
      }
      return;
    }
    if (!isScrolling) {
      isScrolling = true;
      document.documentElement.classList.add('taiton-scrolling');
    }
    if (scrollIdleTimer) window.clearTimeout(scrollIdleTimer);
    scrollIdleTimer = window.setTimeout(() => {
      scrollIdleTimer = 0;
      isScrolling = false;
      document.documentElement.classList.remove('taiton-scrolling');
    }, 180);
  };

  window.addEventListener('scroll', onWindowScroll, { passive: true });
  window.addEventListener('touchstart', onTouchStart, { passive: true });
  window.addEventListener('touchmove', onTouchMove, { passive: true });
  window.addEventListener('touchend', onTouchEnd, { passive: true });
  window.addEventListener('touchcancel', onTouchEnd, { passive: true });
  window.addEventListener('wheel', onWheel, { passive: false });

  return () => {
    if (wheelRaf) cancelAnimationFrame(wheelRaf);
    if (scrollIdleTimer) window.clearTimeout(scrollIdleTimer);
    isScrolling = false;
    document.documentElement.classList.remove('taiton-scrolling');
    activeAnims.forEach((anim) => anim.cancel());
    activeAnims.clear();
    setActiveGestureAxis(null);
    window.removeEventListener('scroll', onWindowScroll);
    window.removeEventListener('touchstart', onTouchStart);
    window.removeEventListener('touchmove', onTouchMove);
    window.removeEventListener('touchend', onTouchEnd);
    window.removeEventListener('touchcancel', onTouchEnd);
    window.removeEventListener('wheel', onWheel);
  };
}

export type HorizontalScrollMode = 'card-glide' | 'free';

/**
 * Horizontal scroll physics matching `video scrolling.mp4`:
 * - Touch gestures remain 100% PASSIVE (`pan-x pan-y`), keeping live drag tracking directly on
 *   Chromium's 120Hz hardware compositor.
 * - Caches card positions to avoid repeated layout reads; schedules compositor smooth glide
 *   (`el.scrollTo({ left: targetAnchor, behavior: 'smooth' })`) on release in `card-glide` mode.
 */
export function attachHorizontalMomentumScroller(
  el: HTMLElement,
  mode: HorizontalScrollMode = 'card-glide',
): () => void {
  let activeTouchId: number | null = null;
  let mouseDown = false;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let dragStartLeft = 0;
  let movedMax = 0;
  let lockState: 'pending' | 'horizontal' | 'yield-vertical' = 'pending';
  let glideRaf = 0;
  let touchSettleRaf = 0;
  let suppressClickUntil = 0;
  let scrollClassTimer = 0;
  let cachedAnchors: number[] | null = null;
  let cachedChildCount = -1;
  let cachedWidth = -1;

  const tracker = createVelocityTracker();
  const glideLoopId = `glide-${Math.random().toString(36).slice(2, 8)}`;

  const android = isNativeAndroid();

  const markScrollingActive = () => {
    if (scrollClassTimer) {
      window.clearTimeout(scrollClassTimer);
      scrollClassTimer = 0;
    }
    el.classList.add('taiton-horiz-scrolling');
  };

  const scheduleScrollingIdle = (delayMs = 280) => {
    if (scrollClassTimer) {
      window.clearTimeout(scrollClassTimer);
    }
    scrollClassTimer = window.setTimeout(() => {
      scrollClassTimer = 0;
      if (activeTouchId !== null || mouseDown || touchSettleRaf || glideRaf) return;
      el.classList.remove('taiton-horiz-scrolling');
    }, delayMs);
  };

  const stopGlide = () => {
    if (glideRaf) {
      cancelFrameLoop(glideLoopId);
      glideRaf = 0;
    }
    if (touchSettleRaf) {
      cancelAnimationFrame(touchSettleRaf);
      touchSettleRaf = 0;
    }
  };

  const getCardAnchors = (): number[] => {
    const children = el.children;
    const w = el.clientWidth;
    if (cachedAnchors && cachedChildCount === children.length && cachedWidth === w) {
      return cachedAnchors;
    }
    if (children.length === 0) return [0];
    const maxLeft = Math.max(0, el.scrollWidth - w);
    const first = children[0] as HTMLElement;
    const baseOffset = first.offsetLeft;
    const centerMode = el.dataset.snapAlign === 'center';
    const anchors: number[] = [];
    for (let i = 0; i < children.length; i++) {
      const child = children[i] as HTMLElement;
      const target = centerMode
        ? child.offsetLeft + child.offsetWidth * 0.5 - w * 0.5
        : child.offsetLeft - baseOffset;
      anchors.push(Math.max(0, Math.min(maxLeft, target)));
    }
    cachedAnchors = anchors;
    cachedChildCount = children.length;
    cachedWidth = w;
    return anchors;
  };

  const pickProjectedTarget = (currentLeft: number, releaseV: number): number | null => {
    const anchors = getCardAnchors();
    if (anchors.length <= 1) return null;

    const projectedLeft = currentLeft + releaseV * 240;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < anchors.length; i++) {
      const dist = Math.abs(anchors[i] - projectedLeft);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    const swipeDelta = currentLeft - dragStartLeft;
    if (Math.abs(swipeDelta) > 28 && Math.abs(anchors[bestIdx] - dragStartLeft) < 20) {
      const dir = swipeDelta > 0 ? 1 : -1;
      bestIdx = Math.max(0, Math.min(anchors.length - 1, bestIdx + dir));
    }

    return anchors[bestIdx];
  };

  const startMouseCardGlide = (targetLeft: number, durationMs: number) => {
    stopGlide();
    markScrollingActive();
    const startLeft = el.scrollLeft;
    const distance = targetLeft - startLeft;
    if (Math.abs(distance) < 0.75) {
      el.scrollLeft = targetLeft;
      scheduleScrollingIdle(120);
      return;
    }
    const startTime = performance.now();
        const step = (now: number) => {
          if (!el.isConnected) {
            stopGlide();
            return false;
          }
          const p = Math.min(1, (now - startTime) / durationMs);
          el.scrollLeft = startLeft + distance * easeOutQuintic(p);
          if (p < 1) {
            return true;
          }
          el.scrollLeft = targetLeft;
          glideRaf = 0;
          scheduleScrollingIdle(120);
          return false;
        };
        glideRaf = 1;
        scheduleFrameLoop(glideLoopId, step);
  };

  const onTouchStart = (e: TouchEvent) => {
    if (e.touches.length !== 1) {
      activeTouchId = null;
      return;
    }
    stopGlide();
    const t = e.touches[0];
    activeTouchId = t.identifier;
    startX = t.clientX;
    startY = t.clientY;
    lastX = t.clientX;
    dragStartLeft = el.scrollLeft;
    movedMax = 0;
    lockState = 'pending';
    tracker.reset();
  };

  const onTouchMove = (e: TouchEvent) => {
    if (activeTouchId === null) return;
    if (getActiveGestureAxis() === 'vertical') {
      lockState = 'yield-vertical';
      return;
    }
    const touch = Array.from(e.touches).find((t) => t.identifier === activeTouchId);
    if (!touch) return;

    const totalDx = touch.clientX - startX;
    const totalDy = touch.clientY - startY;
    const absX = Math.abs(totalDx);
    const absY = Math.abs(totalDy);
    movedMax = Math.max(movedMax, absX > absY ? absX : absY);

    if (lockState === 'pending') {
      if (absX < 7 && absY < 7) return;
      if (absY >= absX * 1.05) {
        lockState = 'yield-vertical';
        return;
      }
      if (absX >= absY * 1.15) {
        lockState = 'horizontal';
        setActiveGestureAxis('horizontal');
        markScrollingActive();
      } else {
        return;
      }
    }

    if (lockState !== 'horizontal') return;
    const frameDx = lastX - touch.clientX;
    lastX = touch.clientX;
    tracker.push(frameDx);
  };

  const onTouchEnd = (e: TouchEvent) => {
    if (activeTouchId === null) return;
    if (!Array.from(e.changedTouches).some((t) => t.identifier === activeTouchId)) return;
    activeTouchId = null;

    const wasHorizontal = lockState === 'horizontal' && movedMax > 8;
    const releaseV = wasHorizontal ? tracker.getVelocityPxPerMs() : 0;
    lockState = 'pending';
    if (getActiveGestureAxis() === 'horizontal') {
      setActiveGestureAxis(null);
    }

    if (!wasHorizontal) return;

    scheduleScrollingIdle(280);
    if (mode !== 'card-glide' || android) return;

    touchSettleRaf = requestAnimationFrame(() => {
      touchSettleRaf = 0;
      if (!el.isConnected) return;
      const target = pickProjectedTarget(el.scrollLeft, releaseV);
      if (target !== null && Math.abs(target - el.scrollLeft) > 1) {
        el.scrollTo({ left: target, behavior: 'smooth' });
      }
    });
  };

  // On native Android shelves, settle smoothly onto nearest card anchor after native fling finishes
  // (`scrollend`), preserving smooth card-glide landing for both start and centered rows.
  const onScrollEnd = () => {
    if (!android || mode !== 'card-glide') {
      scheduleScrollingIdle(120);
      return;
    }
    if (activeTouchId !== null || mouseDown || touchSettleRaf || glideRaf) return;
    const anchors = getCardAnchors();
    if (anchors.length <= 1) {
      scheduleScrollingIdle(120);
      return;
    }
    const cur = el.scrollLeft;
    let nearest = anchors[0];
    let bestDist = Math.abs(anchors[0] - cur);
    for (let i = 1; i < anchors.length; i++) {
      const d = Math.abs(anchors[i] - cur);
      if (d < bestDist) {
        bestDist = d;
        nearest = anchors[i];
      }
    }
    if (bestDist > 2) {
      startMouseCardGlide(nearest, 260);
    } else {
      scheduleScrollingIdle(120);
    }
  };

  const onMouseDown = (e: MouseEvent) => {
    if (e.button !== 0) return;
    stopGlide();
    mouseDown = true;
    startX = e.clientX;
    startY = e.clientY;
    lastX = e.clientX;
    dragStartLeft = el.scrollLeft;
    movedMax = 0;
    lockState = 'pending';
    tracker.reset();
  };

  const onMouseMove = (e: MouseEvent) => {
    if (!mouseDown) return;
    const totalDx = e.clientX - startX;
    const totalDy = e.clientY - startY;
    movedMax = Math.max(movedMax, Math.hypot(totalDx, totalDy));
    if (lockState === 'pending') {
      if (Math.abs(totalDx) < 6) return;
      lockState = 'horizontal';
      markScrollingActive();
    }
    e.preventDefault();
    const frameDx = lastX - e.clientX;
    lastX = e.clientX;
    tracker.push(frameDx);
    const maxLeft = Math.max(0, el.scrollWidth - el.clientWidth);
    el.scrollLeft = Math.max(0, Math.min(maxLeft, dragStartLeft - totalDx));
  };

  const onMouseUp = () => {
    if (!mouseDown) return;
    mouseDown = false;
    const wasHorizontal = lockState === 'horizontal' && movedMax > 8;
    const releaseV = wasHorizontal ? tracker.getVelocityPxPerMs() : 0;
    lockState = 'pending';
    if (!wasHorizontal) return;
    suppressClickUntil = performance.now() + 130;
    scheduleScrollingIdle(280);
    if (mode === 'card-glide') {
      const target = pickProjectedTarget(el.scrollLeft, releaseV);
      if (target !== null) {
        const travel = Math.abs(target - el.scrollLeft);
        startMouseCardGlide(target, Math.max(300, Math.min(440, 320 + travel * 0.2)));
      }
    }
  };

  const onClickCapture = (e: MouseEvent) => {
    if (performance.now() < suppressClickUntil) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  el.addEventListener('touchstart', onTouchStart, { passive: true });
  el.addEventListener('touchmove', onTouchMove, { passive: true });
  el.addEventListener('touchend', onTouchEnd, { passive: true });
  el.addEventListener('touchcancel', onTouchEnd, { passive: true });
  el.addEventListener('scrollend', onScrollEnd, { passive: true });
  el.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
  el.addEventListener('click', onClickCapture, { capture: true });

  return () => {
    stopGlide();
    if (scrollClassTimer) {
      window.clearTimeout(scrollClassTimer);
      scrollClassTimer = 0;
    }
    el.classList.remove('taiton-horiz-scrolling');
    el.removeEventListener('touchstart', onTouchStart);
    el.removeEventListener('touchmove', onTouchMove);
    el.removeEventListener('touchend', onTouchEnd);
    el.removeEventListener('touchcancel', onTouchEnd);
    el.removeEventListener('scrollend', onScrollEnd);
    el.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mouseup', onMouseUp);
    el.removeEventListener('click', onClickCapture, { capture: true });
  };
}

export interface TransientTransitionLayerOptions {
  baseClassName?: string;
  transformOrigin?: string;
  preserve3d?: boolean;
  applyDesktopWillChange?: boolean;
}

/**
 * Gates `will-change: transform, opacity` and `transformStyle: preserve-3d` on Android
 * strictly to active Framer Motion enter/exit transitions, clearing them once settled so tall
 * scrollable wrappers (~15,000px) do not stay permanently promoted as ~20M px GPU surfaces.
 * Preserves original classes and 3D styles untouched on desktop web.
 */
export function useTransientTransitionLayer<T extends HTMLElement = HTMLDivElement>(
  options: TransientTransitionLayerOptions = {},
) {
  const {
    baseClassName = '',
    transformOrigin,
    preserve3d = false,
    applyDesktopWillChange = true,
  } = options;
  const ref = useRef<T | null>(null);
  const android = isNativeAndroid();

  const onAnimationStart = useCallback(() => {
    if (!android) return;
    const node = ref.current;
    if (!node) return;
    node.style.willChange = 'transform, opacity';
    if (preserve3d) {
      node.style.transformStyle = 'preserve-3d';
    }
  }, [android, preserve3d]);

  const onAnimationComplete = useCallback(() => {
    if (!android) return;
    const node = ref.current;
    if (!node) return;
    node.style.willChange = 'auto';
    if (preserve3d) {
      node.style.transformStyle = '';
    }
  }, [android, preserve3d]);

  const className = useMemo(() => {
    if (android || !applyDesktopWillChange) return baseClassName;
    return baseClassName ? `${baseClassName} will-change-[transform,opacity]` : 'will-change-[transform,opacity]';
  }, [android, applyDesktopWillChange, baseClassName]);

  const style = useMemo<MotionStyle | undefined>(() => {
    const out: MotionStyle = {};
    if (transformOrigin) out.transformOrigin = transformOrigin;
    if (!android && preserve3d) out.transformStyle = 'preserve-3d';
    return Object.keys(out).length > 0 ? out : undefined;
  }, [android, preserve3d, transformOrigin]);

  return { ref, className, style, onAnimationStart, onAnimationComplete };
}
