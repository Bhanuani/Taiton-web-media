/**
 * Isolated vertical scroll animation engine (`shop scrolling.mp4` prototype).
 *
 * Combines:
 * 1. Compositor-friendly CSS spatial depth (`view(block)` curve) with zero flat middle plateau.
 * 2. One-shot `IntersectionObserver` card entry animation (WeakSet anti-repeat guard).
 * 3. Bounded velocity-reactive depth separation + critical-damped settle (~300ms) across
 *    ONLY currently visible `[data-vproto-vel]` inner wrappers (0 WAAPI `card.animate()` calls,
 *    0 `getBoundingClientRect()` loops during scroll, 0 idle rAF loops when settled).
 */

import {
  cancelFrameLoop,
  getCachedViewportMetrics,
  scheduleFrameLoop,
} from './frameScheduler';

export interface VerticalDeckEngineOptions {
  /** Scroll container element (`window` if scrolling document). */
  scrollRoot?: HTMLElement | null;
  /** Maximum dynamic layered vertical offset in CSS px at peak velocity (default 18). */
  maxVelocityOffsetPx?: number;
  /** Maximum dynamic velocity scale compression (default 0.045). */
  maxVelocityScaleDrop?: number;
  /** Optional debug telemetry callback invoked only when telemetry changes significantly. */
  onTelemetryChange?: (stats: { velocityNorm: number; visibleCount: number; settling: boolean }) => void;
}

export function attachVerticalScrollDeck(
  hostEl: HTMLElement,
  options: VerticalDeckEngineOptions = {},
): () => void {
  if (typeof window === 'undefined') return () => {};
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
  if (reducedMotion) return () => {};

  const {
    scrollRoot = null,
    maxVelocityOffsetPx = 18,
    maxVelocityScaleDrop = 0.045,
    onTelemetryChange,
  } = options;

  const CARD_SELECTOR = '[data-vscroll-item="true"], [data-vproto-card="true"]';
  const enteredCards = new WeakSet<HTMLElement>();
  const observedCards = new WeakSet<HTMLElement>();
  const visibleCards = new Map<HTMLElement, { depth: number; parity: number }>();

  let rafActive = false;
  const loopId = `vscroll-${Math.random().toString(36).slice(2, 8)}`;
  let lastScrollTop = scrollRoot ? scrollRoot.scrollTop : window.scrollY;
  let lastScrollTime = performance.now();
  let lastTickTime = lastScrollTime;
  let velocityNorm = 0;
  let targetVelNorm = 0;
  let isTouching = false;
  const entryTimers = new Set<number>();
  let mutationScanQueued = false;

  const resolveCardMeta = (cardEl: HTMLElement) => {
    const rawIdx = Number(cardEl.dataset.vscrollIdx ?? cardEl.dataset.vprotoIdx ?? '0');
    const safeIdx = Number.isFinite(rawIdx) ? rawIdx : 0;
    // Layered stagger tiers: adjacent columns/rows separate and compress with clear visual depth
    const depth = 0.68 + (safeIdx % 4) * 0.26;
    const parity = safeIdx % 2 === 0 ? 0.72 : 1.32;
    return { depth, parity };
  };

  const applyVelocityTransforms = (vel: number, active: boolean) => {
    const absVel = Math.abs(vel);
    // Soft-knee curve keeps slow & medium scrolling clearly expressive without exaggerating extreme flings
    const shapedMag = Math.pow(absVel, 0.68);
    const shapedVel = vel < 0 ? -shapedMag : shapedMag;
    visibleCards.forEach((meta, velEl) => {
      if (!velEl.isConnected) {
        visibleCards.delete(velEl);
        return;
      }
      if (!active || absVel < 0.004) {
        velEl.style.transform = '';
        velEl.style.willChange = 'auto';
        return;
      }
      const dy = -(shapedVel * meta.depth * meta.parity * maxVelocityOffsetPx);
      const scale = 1 - shapedMag * maxVelocityScaleDrop * (0.72 + (meta.depth - 0.68) * 1.05);
      velEl.style.willChange = 'transform';
      velEl.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
    });
  };

  const stepSettle = (now: number) => {
    const dt = Math.min(32, Math.max(1, now - lastTickTime));
    lastTickTime = now;

    // Decay target velocity gently when scroll events pause (~90ms coast window)
    const timeSinceScroll = now - lastScrollTime;
    if (!isTouching && timeSinceScroll > 48) {
      targetVelNorm *= Math.exp(-dt * 0.016);
      if (Math.abs(targetVelNorm) < 0.01) targetVelNorm = 0;
    }

    // Smooth critically-damped tracking toward targetVelNorm (fast attack, silky ~280-340ms settle)
    const blendRate = Math.abs(targetVelNorm) > Math.abs(velocityNorm) ? 0.028 : 0.0135;
    velocityNorm += (targetVelNorm - velocityNorm) * (1 - Math.exp(-dt * blendRate));

    if (!isTouching && targetVelNorm === 0 && Math.abs(velocityNorm) < 0.005) {
      velocityNorm = 0;
      applyVelocityTransforms(0, false);
      onTelemetryChange?.({
        velocityNorm: 0,
        visibleCount: visibleCards.size,
        settling: false,
      });
      rafActive = false;
      return false;
    }

    applyVelocityTransforms(velocityNorm, true);
    onTelemetryChange?.({
      velocityNorm: +velocityNorm.toFixed(3),
      visibleCount: visibleCards.size,
      settling: timeSinceScroll > 48 && Math.abs(velocityNorm) > 0.005,
    });
    return true;
  };

  const ensureRafRunning = () => {
    if (!rafActive) {
      rafActive = true;
      lastTickTime = performance.now();
      scheduleFrameLoop(loopId, stepSettle);
    }
  };

  const onScroll = () => {
    const now = performance.now();
    const curTop = scrollRoot ? scrollRoot.scrollTop : window.scrollY;
    const dy = curTop - lastScrollTop;
    const dt = Math.max(6, now - lastScrollTime);
    lastScrollTop = curTop;
    lastScrollTime = now;

    // Normalize px/ms: ~2.6 px/ms fast flick maps cleanly near +/- 1.0
    const pxPerMs = dy / dt;
    const rawNorm = Math.max(-1, Math.min(1, pxPerMs / 2.4));
    targetVelNorm = targetVelNorm * 0.42 + rawNorm * 0.58;
    ensureRafRunning();
  };

  const onTouchStart = () => {
    isTouching = true;
  };
  const onTouchEnd = () => {
    isTouching = false;
    if (Math.abs(velocityNorm) > 0.005 || Math.abs(targetVelNorm) > 0.005) {
      ensureRafRunning();
    }
  };

  // Single IntersectionObserver handles BOTH one-shot entry animation and visible-set tracking
  let batchQueue: HTMLElement[] = [];
  let batchScheduled = false;

  const flushEntries = () => {
    batchScheduled = false;
    const items = batchQueue;
    batchQueue = [];
    items.forEach((entryEl, orderIdx) => {
      const delayMs = Math.min(110, (orderIdx % 4) * 32);
      entryEl.style.willChange = 'transform, opacity';
      entryEl.style.transition = `transform 400ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms, opacity 320ms ease-out ${delayMs}ms`;
      entryEl.style.transform = 'translate3d(0, 0px, 0) scale(1)';
      entryEl.style.opacity = '1';
      const tid = window.setTimeout(() => {
        entryTimers.delete(tid);
        if (entryEl.isConnected) {
          entryEl.style.willChange = 'auto';
          entryEl.style.transition = '';
          entryEl.style.transform = '';
          entryEl.style.opacity = '';
        }
      }, 430 + delayMs);
      entryTimers.add(tid);
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const cardOuter = entry.target as HTMLElement;
        const velLayer = cardOuter.querySelector<HTMLElement>(
          '[data-vscroll-vel="true"], [data-vproto-vel="true"]',
        );
        const entryLayer = cardOuter.querySelector<HTMLElement>(
          '[data-vscroll-entry="true"], [data-vproto-entry="true"]',
        );

        if (entry.isIntersecting) {
          if (velLayer && !visibleCards.has(velLayer)) {
            visibleCards.set(velLayer, resolveCardMeta(cardOuter));
          }
          if (entryLayer && !enteredCards.has(cardOuter)) {
            enteredCards.add(cardOuter);
            const topThreshold = (entry.rootBounds?.top ?? 0) + 100;
            if (entry.boundingClientRect.top > topThreshold) {
              entryLayer.style.transition = 'none';
              entryLayer.style.transform = 'translate3d(0, 22px, 0) scale(0.93)';
              entryLayer.style.opacity = '0.82';
              batchQueue.push(entryLayer);
              if (!batchScheduled) {
                batchScheduled = true;
                requestAnimationFrame(flushEntries);
              }
            }
          }
        } else if (velLayer) {
          velLayer.style.transform = '';
          velLayer.style.willChange = 'auto';
          visibleCards.delete(velLayer);
        }
      }
    },
    {
      root: scrollRoot,
      rootMargin: '72px 0px',
      threshold: [0, 0.08],
    },
  );

  const scanAndObserveCards = (markInitialVisible: boolean) => {
    const cards = hostEl.querySelectorAll<HTMLElement>(CARD_SELECTOR);
    const viewportH = scrollRoot ? scrollRoot.clientHeight : getCachedViewportMetrics().height;
    const rootTop = scrollRoot ? scrollRoot.getBoundingClientRect().top : 0;
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      if (observedCards.has(card)) continue;
      observedCards.add(card);
      if (markInitialVisible) {
        const rect = card.getBoundingClientRect();
        if (rect.top < rootTop + viewportH && rect.bottom > rootTop) {
          enteredCards.add(card);
        }
      }
      observer.observe(card);
    }
  };

  scanAndObserveCards(true);

  const mutationObserver =
    typeof MutationObserver !== 'undefined'
      ? new MutationObserver(() => {
          if (mutationScanQueued) return;
          mutationScanQueued = true;
          requestAnimationFrame(() => {
            mutationScanQueued = false;
            scanAndObserveCards(false);
          });
        })
      : null;
  mutationObserver?.observe(hostEl, { childList: true, subtree: true });

  const targetScrollNode: HTMLElement | Window = scrollRoot ?? window;
  targetScrollNode.addEventListener('scroll', onScroll, { passive: true });
  targetScrollNode.addEventListener('touchstart', onTouchStart, { passive: true });
  targetScrollNode.addEventListener('touchend', onTouchEnd, { passive: true });
  targetScrollNode.addEventListener('touchcancel', onTouchEnd, { passive: true });

  return () => {
    if (rafActive) {
      cancelFrameLoop(loopId);
      rafActive = false;
    }
    entryTimers.forEach((id) => window.clearTimeout(id));
    entryTimers.clear();
    mutationObserver?.disconnect();
    observer.disconnect();
    applyVelocityTransforms(0, false);
    visibleCards.clear();
    targetScrollNode.removeEventListener('scroll', onScroll);
    targetScrollNode.removeEventListener('touchstart', onTouchStart);
    targetScrollNode.removeEventListener('touchend', onTouchEnd);
    targetScrollNode.removeEventListener('touchcancel', onTouchEnd);
  };
}
