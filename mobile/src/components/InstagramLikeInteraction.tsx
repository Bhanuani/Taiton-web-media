import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Heart } from 'lucide-react';
import { measureCardOriginRect, type OriginCardRect } from './ProductCardSharedTransition';

export type InstagramLikeBurstKind = 'like' | 'unlike';

export interface InstagramLikeBurstState {
  seq: number;
  kind: InstagramLikeBurstKind;
}

interface InstagramHeartOverlayProps {
  burst: InstagramLikeBurstState | null;
}

/**
 * Lightweight Instagram-style centered heart pop overlay scoped strictly to its
 * parent product image bounds. Mounts animated nodes only during an active burst.
 */
export const InstagramHeartOverlay = memo(function InstagramHeartOverlay({
  burst,
}: InstagramHeartOverlayProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {burst && (
        <motion.div
          key={`ig-heart-${burst.seq}`}
          data-testid={`instagram-heart-burst-${burst.kind}`}
          data-like-kind={burst.kind}
          initial={
            shouldReduceMotion
              ? { opacity: 0 }
              : burst.kind === 'like'
                ? { opacity: 0, scale: 0.25, rotate: -14, y: 8 }
                : { opacity: 0, scale: 1.08, y: 0 }
          }
          animate={
            shouldReduceMotion
              ? { opacity: [0, 1, 0] }
              : burst.kind === 'like'
                ? {
                    opacity: [0, 1, 1, 0.95, 0],
                    scale: [0.25, 1.24, 0.94, 1.05, 0.78],
                    rotate: [-14, 7, -3, 0, 0],
                    y: [8, -2, 0, -4, -14],
                  }
                : {
                    opacity: [0, 0.92, 0.75, 0],
                    scale: [1.08, 1.0, 0.86, 0.68],
                    y: [0, 0, 4, 10],
                  }
          }
          transition={{
            duration: shouldReduceMotion ? 0.25 : burst.kind === 'like' ? 0.68 : 0.44,
            ease: [0.22, 1, 0.36, 1],
          }}
          style={{ willChange: 'transform, opacity' }}
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden"
        >
          {burst.kind === 'like' ? (
            <div className="flex h-16 w-16 items-center justify-center drop-shadow-[0_10px_22px_rgba(255,48,79,0.42)] sm:h-20 sm:w-20">
              <Heart
                className="h-14 w-14 fill-[#FF304F] text-[#FF304F] sm:h-16 sm:w-16"
                strokeWidth={1.6}
              />
            </div>
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FFFFFF]/80 shadow-sm backdrop-blur-[2px]">
              <Heart
                className="h-9 w-9 text-[#707070]"
                strokeWidth={2}
              />
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
});

interface UseDoubleTapLikeOptions {
  productId: string;
  isFavorite: boolean;
  onToggleFavorite: (productId: string, event: React.MouseEvent) => void;
  onSingleTapOpen?: (originRect: OriginCardRect | null) => void;
  doubleTapWindowMs?: number;
}

/**
 * Coordinates single-tap navigation vs double-tap like/unlike on product cards & galleries:
 * - Waits `doubleTapWindowMs` (default 250ms) before executing single-tap open.
 * - Cancels the pending open when a second tap arrives within the window.
 * - Ignores inner action buttons so Share / Wishlist buttons stay instantaneous.
 */
export function useDoubleTapLike({
  productId,
  isFavorite,
  onToggleFavorite,
  onSingleTapOpen,
  doubleTapWindowMs = 250,
}: UseDoubleTapLikeOptions) {
  const [burst, setBurst] = useState<InstagramLikeBurstState | null>(null);
  const seqRef = useRef(0);
  const lastTapAtRef = useRef(0);
  const lockUntilRef = useRef(0);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const dragSuppressRef = useRef(false);
  const singleTapTimerRef = useRef<number | null>(null);
  const burstClearTimerRef = useRef<number | null>(null);

  const isFavRef = useRef(isFavorite);
  isFavRef.current = isFavorite;
  const toggleRef = useRef(onToggleFavorite);
  toggleRef.current = onToggleFavorite;
  const openRef = useRef(onSingleTapOpen);
  openRef.current = onSingleTapOpen;

  const cancelPendingSingleTap = useCallback(() => {
    if (singleTapTimerRef.current !== null) {
      window.clearTimeout(singleTapTimerRef.current);
      singleTapTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cancelPendingSingleTap();
      if (burstClearTimerRef.current !== null) {
        window.clearTimeout(burstClearTimerRef.current);
      }
    };
  }, [cancelPendingSingleTap]);

  const handlePointerDownGuard = useCallback((e: React.PointerEvent<HTMLElement>) => {
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    dragSuppressRef.current = false;
  }, []);

  const handleTapInteraction = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      const downPos = pointerDownPosRef.current;
      pointerDownPosRef.current = null;
      if (downPos) {
        const dx = Math.abs(e.clientX - downPos.x);
        const dy = Math.abs(e.clientY - downPos.y);
        if (dx > 10 || dy > 10) {
          dragSuppressRef.current = true;
          cancelPendingSingleTap();
          return;
        }
      }
      if (dragSuppressRef.current) {
        dragSuppressRef.current = false;
        return;
      }

      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest('button, a, input, textarea, [role="button"]')) {
        return;
      }

      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now < lockUntilRef.current) {
        e.stopPropagation();
        return;
      }

      if (lastTapAtRef.current > 0 && now - lastTapAtRef.current <= doubleTapWindowMs) {
        cancelPendingSingleTap();
        lastTapAtRef.current = 0;
        lockUntilRef.current = now + 260;

        const nextKind: InstagramLikeBurstKind = isFavRef.current ? 'unlike' : 'like';
        toggleRef.current(productId, e);

        seqRef.current += 1;
        const seq = seqRef.current;
        setBurst({ seq, kind: nextKind });

        if (burstClearTimerRef.current !== null) {
          window.clearTimeout(burstClearTimerRef.current);
        }
        burstClearTimerRef.current = window.setTimeout(
          () => {
            setBurst((cur) => (cur?.seq === seq ? null : cur));
            burstClearTimerRef.current = null;
          },
          nextKind === 'like' ? 720 : 480,
        );
        return;
      }

      lastTapAtRef.current = now;
      if (!openRef.current) {
        return;
      }

      const originRect = measureCardOriginRect(e.currentTarget);
      cancelPendingSingleTap();
      singleTapTimerRef.current = window.setTimeout(() => {
        singleTapTimerRef.current = null;
        lastTapAtRef.current = 0;
        openRef.current?.(originRect);
      }, doubleTapWindowMs);
    },
    [cancelPendingSingleTap, doubleTapWindowMs, productId],
  );

  return {
    burst,
    handlePointerDownGuard,
    handleTapInteraction,
    cancelPendingSingleTap,
  };
}
