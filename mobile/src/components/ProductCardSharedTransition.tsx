import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { ProductRecord } from '../domain/catalogModels';
import {
  imageStorageAdapter,
  SAFE_FALLBACK_PLACEHOLDER,
} from '../services/storage/imageStorageAdapter';
import { getCachedStudioCutout } from '../utils/studioCutoutCache';

export interface OriginCardRect {
  left: number;
  top: number;
  width: number;
  height: number;
  mediaRect?: {
    left: number;
    top: number;
    width: number;
    height: number;
  } | null;
}

export interface ProductShowcaseJob {
  seq: number;
  mode: 'open' | 'close';
  product: ProductRecord;
  imageSrc: string;
  fallbackImageSrc?: string;
  imageFilter?: string;
  imageHasAlpha?: boolean;
  categoryName?: string;
  originRect?: OriginCardRect | null;
  detailHeroRect?: OriginCardRect | null;
}

export interface CapturedDetailHeroSnapshot {
  detailHeroRect: OriginCardRect | null;
  imageSrc: string;
  imageFilter?: string;
  imageHasAlpha?: boolean;
}

/**
 * Captures the live active Product Detail hero bounds, image URL, studio-cutout alpha flag,
 * and active finish CSS filter synchronously before unmounting Detail for a reverse transition.
 */
export function captureActiveProductDetailHero(
  fallbackProduct: ProductRecord,
): CapturedDetailHeroSnapshot {
  const heroBoxEl = document.querySelector<HTMLElement>('[data-testid="product-detail-hero-box"]');
  const heroImgs = document.querySelectorAll<HTMLImageElement>('[data-testid="product-detail-hero-img"]');
  const heroImgEl = heroImgs.length > 0 ? heroImgs[heroImgs.length - 1] : null;
  const hb = heroBoxEl?.getBoundingClientRect();
  const detailHeroRect: OriginCardRect | null =
    hb && hb.width > 0 && hb.height > 0
      ? { left: hb.left, top: hb.top, width: hb.width, height: hb.height }
      : null;

  const imageSrc =
    heroBoxEl?.dataset.activeHeroSrc?.trim() ||
    heroImgEl?.currentSrc ||
    heroImgEl?.getAttribute('src') ||
    imageStorageAdapter.resolveImageUrl(
      fallbackProduct.mediaUrl || fallbackProduct.thumbnail,
      SAFE_FALLBACK_PLACEHOLDER,
    );

  const imageFilter =
    heroBoxEl?.dataset.activeFinishFilter?.trim() ||
    heroImgEl?.style.filter?.trim() ||
    undefined;

  const rawAlpha = heroBoxEl?.dataset.activeHeroHasAlpha;
  const imageHasAlpha =
    rawAlpha === 'true' ? true : rawAlpha === 'false' ? false : undefined;

  return { detailHeroRect, imageSrc, imageFilter, imageHasAlpha };
}

const OPEN_TOTAL_MS = 480;
const OPEN_REVEAL_DETAIL_MS = 320;
const CLOSE_TOTAL_MS = 330;
const REDUCED_MOTION_MS = 130;

/** Measures both the card box and its inner `[data-product-card-media]` frame. */
export function measureCardOriginRect(cardEl: HTMLElement | null): OriginCardRect | null {
  if (!cardEl || typeof cardEl.getBoundingClientRect !== 'function') return null;
  const r = cardEl.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return null;
  const mediaEl = cardEl.querySelector<HTMLElement>('[data-product-card-media="true"]');
  const mr = mediaEl?.getBoundingClientRect();
  return {
    left: r.left,
    top: r.top,
    width: r.width,
    height: r.height,
    mediaRect:
      mr && mr.width > 0 && mr.height > 0
        ? { left: mr.left, top: mr.top, width: mr.width, height: mr.height }
        : null,
  };
}

/**
 * Computes the responsive target bounding rect for `[data-testid="product-detail-hero-box"]`
 * matching ProductDetailScreen geometry across mobile (360-639px), tablet, and desktop.
 */
export function computeProductDetailHeroRect(isAndroid: boolean): OriginCardRect {
  if (typeof window === 'undefined') {
    return { left: 14, top: 88, width: 364, height: 436 };
  }
  const vw = window.innerWidth;
  const maxContainer = Math.min(vw, 768);
  const horizontalPad = vw >= 640 ? 48 : 30;
  const width = Math.max(220, maxContainer - horizontalPad * 2);
  const height = Math.min(410, Math.round((width * 4.9) / 5));
  const left = Math.round((vw - width) / 2);

  let safeTopPx = 0;
  if (isAndroid) {
    const rawSafe = getComputedStyle(document.documentElement)
      .getPropertyValue('--cap-safe-top')
      .trim();
    const parsed = Number.parseFloat(rawSafe);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed < 100) {
      safeTopPx = parsed;
    }
  }
  // Matches sticky header (~54px) + Android top bucket clearance (48px) vs Web padding
  const top = Math.round(isAndroid ? 54 + safeTopPx + 48 : 66);
  return { left, top, width, height };
}

interface ProductCardSharedTransitionOverlayProps {
  job: ProductShowcaseJob;
  shouldReduceMotion: boolean;
  onRevealDetail: (seq: number) => void;
  onComplete: (seq: number) => void;
}

/**
 * Shared-element GPU FLIP Product Card <-> Product Detail transition inspired by Animation.mp4:
 * - Forward: expands the exact tapped product card into the Product Detail hero showcase frame
 *   over a subtly dimmed & blurred studio backdrop, enlarging the product cutout first so
 *   details and finish variants reveal sequentially right after landing.
 * - Reverse (Back): captures live Detail hero bounds and shrinks smoothly directly back into
 *   the source Shop / Category product card slot while preserving scroll & filters.
 */
export function ProductCardSharedTransitionOverlay({
  job,
  shouldReduceMotion,
  onRevealDetail,
  onComplete,
}: ProductCardSharedTransitionOverlayProps) {
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const mediaImgRef = useRef<HTMLImageElement | null>(null);
  const metaBadgeRef = useRef<HTMLDivElement | null>(null);

  const revealRef = useRef(onRevealDetail);
  revealRef.current = onRevealDetail;
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;

  const isCloseMode = job.mode === 'close';
  const primarySrc = imageStorageAdapter.resolveImageUrl(
    job.imageSrc || job.product.mediaUrl || job.product.thumbnail,
    SAFE_FALLBACK_PLACEHOLDER,
  );
  const baseThumbSrc = job.fallbackImageSrc
    ? imageStorageAdapter.resolveImageUrl(job.fallbackImageSrc, SAFE_FALLBACK_PLACEHOLDER)
    : null;
  const hasDistinctThumb = Boolean(
    baseThumbSrc &&
      baseThumbSrc !== primarySrc &&
      baseThumbSrc !== SAFE_FALLBACK_PLACEHOLDER,
  );

  // Use the tapped product image container rect when available for exact picture-to-picture alignment
  const sourceRect = job.originRect?.mediaRect ?? job.originRect ?? null;
  const defaultTargetRect = computeProductDetailHeroRect(
    typeof document !== 'undefined' && document.documentElement.classList.contains('cap-android'),
  );
  const heroRect = job.detailHeroRect ?? defaultTargetRect;

  // For open mode, layout box sits at heroRect; for close mode, layout box sits at sourceRect (or heroRect fallback)
  const anchorRect = isCloseMode ? (sourceRect ?? heroRect) : heroRect;

  useLayoutEffect(() => {
    const backdropEl = backdropRef.current;
    const cardEl = cardRef.current;
    const imgEl = mediaImgRef.current;
    const metaEl = metaBadgeRef.current;
    if (!backdropEl || !cardEl) return;

    let finished = false;
    let unmounted = false;
    let revealTimerId: number | null = null;
    let safetyTimerId: number | null = null;
    const animations: Animation[] = [];

    const finalize = () => {
      if (finished || unmounted) return;
      finished = true;
      if (revealTimerId !== null) window.clearTimeout(revealTimerId);
      if (safetyTimerId !== null) window.clearTimeout(safetyTimerId);
      completeRef.current(job.seq);
    };

    const totalMs = shouldReduceMotion
      ? REDUCED_MOTION_MS
      : isCloseMode
        ? CLOSE_TOTAL_MS
        : OPEN_TOTAL_MS;

    if (!isCloseMode) {
      const revealAtMs = shouldReduceMotion ? 40 : OPEN_REVEAL_DETAIL_MS;
      revealTimerId = window.setTimeout(() => {
        if (!unmounted && !finished) {
          revealRef.current(job.seq);
        }
      }, revealAtMs);
    }

    if (shouldReduceMotion) {
      const bAnim = backdropEl.animate(
        isCloseMode
          ? [{ opacity: 0.78 }, { opacity: 0 }]
          : [{ opacity: 0 }, { opacity: 0.85 }, { opacity: 0 }],
        { duration: totalMs, easing: 'ease-out', fill: 'forwards' },
      );
      const cAnim = cardEl.animate(
        isCloseMode
          ? [{ opacity: 0.95 }, { opacity: 0 }]
          : [{ opacity: 0.25 }, { opacity: 1 }, { opacity: 0 }],
        { duration: totalMs, easing: 'ease-out', fill: 'forwards' },
      );
      animations.push(bAnim, cAnim);
      bAnim.onfinish = finalize;
      safetyTimerId = window.setTimeout(finalize, totalMs + 60);
      return () => {
        unmounted = true;
        if (revealTimerId !== null) window.clearTimeout(revealTimerId);
        if (safetyTimerId !== null) window.clearTimeout(safetyTimerId);
        animations.forEach((a) => a.cancel());
      };
    }

    if (isCloseMode) {
      // Reverse shared-element transition: Detail Hero -> Origin Shop / Category Card slot
      const fromRect = heroRect;
      const toRect = sourceRect;
      const dx = toRect
        ? fromRect.left + fromRect.width / 2 - (toRect.left + toRect.width / 2)
        : 0;
      const dy = toRect
        ? fromRect.top + fromRect.height / 2 - (toRect.top + toRect.height / 2)
        : -24;
      const sx = toRect && toRect.width > 0 ? fromRect.width / toRect.width : 1;
      const sy = toRect && toRect.height > 0 ? fromRect.height / toRect.height : 1;

      const bAnim = backdropEl.animate(
        [
          { offset: 0, opacity: 0.88, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
          { offset: 0.65, opacity: 0.4, easing: 'ease-out' },
          { offset: 1, opacity: 0 },
        ],
        { duration: totalMs, fill: 'forwards' },
      );

      const cAnim = cardEl.animate(
        toRect
          ? [
              {
                offset: 0,
                opacity: 1,
                transform: `perspective(1200px) translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)}) rotateX(0deg)`,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              },
              {
                offset: 0.82,
                opacity: 1,
                transform: 'perspective(1200px) translate3d(0px, 0px, 0) scale(1, 1) rotateX(1.5deg)',
                easing: 'ease-out',
              },
              {
                offset: 1,
                opacity: 0,
                transform: 'perspective(1200px) translate3d(0px, 0px, 0) scale(1, 1) rotateX(0deg)',
              },
            ]
          : [
              { offset: 0, opacity: 1, transform: 'perspective(1200px) translate3d(0, 0, 0) scale(1)' },
              { offset: 1, opacity: 0, transform: 'perspective(1200px) translate3d(0, 22px, -40px) scale(0.86)' },
            ],
        { duration: totalMs, fill: 'forwards' },
      );

      animations.push(bAnim, cAnim);
      cAnim.onfinish = finalize;
    } else {
      // Forward shared-element FLIP: Origin Product Card -> Detail Hero Frame (Animation.mp4)
      const fromRect = sourceRect;
      const toRect = heroRect;
      const dx = fromRect
        ? fromRect.left + fromRect.width / 2 - (toRect.left + toRect.width / 2)
        : 0;
      const dy = fromRect
        ? fromRect.top + fromRect.height / 2 - (toRect.top + toRect.height / 2)
        : 28;
      const sx = fromRect && toRect.width > 0 ? fromRect.width / toRect.width : 0.72;
      const sy = fromRect && toRect.height > 0 ? fromRect.height / toRect.height : 0.72;

      const bAnim = backdropEl.animate(
        [
          { offset: 0, opacity: 0, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
          { offset: 0.32, opacity: 1, easing: 'linear' },
          { offset: 0.72, opacity: 1, easing: 'ease-out' },
          { offset: 1, opacity: 0 },
        ],
        { duration: totalMs, fill: 'forwards' },
      );

      const cAnim = cardEl.animate(
        [
          {
            offset: 0,
            opacity: fromRect ? 0.96 : 0.25,
            transform: fromRect
              ? `perspective(1200px) translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)}) rotateX(3deg)`
              : 'perspective(1200px) translate3d(0px, 24px, -60px) scale(0.86, 0.86) rotateX(4deg)',
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          },
          {
            offset: 0.68,
            opacity: 1,
            transform: 'perspective(1200px) translate3d(0px, 0px, 0) scale(1, 1) rotateX(0deg)',
            easing: 'linear',
          },
          {
            offset: 0.86,
            opacity: 1,
            transform: 'perspective(1200px) translate3d(0px, 0px, 0) scale(1, 1) rotateX(0deg)',
            easing: 'ease-out',
          },
          {
            offset: 1,
            opacity: 0,
            transform: 'perspective(1200px) translate3d(0px, 0px, 0) scale(1, 1) rotateX(0deg)',
          },
        ],
        { duration: totalMs, fill: 'forwards' },
      );

      animations.push(bAnim, cAnim);

      if (imgEl) {
        const iAnim = imgEl.animate(
          [
            { offset: 0, transform: 'translate3d(0, 0, 0) scale(0.96)', easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
            { offset: 0.56, transform: 'translate3d(0, -6px, 0) scale(1.05)', easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
            { offset: 0.85, transform: 'translate3d(0, 0, 0) scale(1)' },
          ],
          { duration: totalMs, fill: 'forwards' },
        );
        animations.push(iAnim);
      }

      if (metaEl) {
        const mAnim = metaEl.animate(
          [
            { offset: 0, opacity: 0, transform: 'translate3d(0, 10px, 0)' },
            { offset: 0.38, opacity: 0, transform: 'translate3d(0, 8px, 0)', easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
            { offset: 0.68, opacity: 1, transform: 'translate3d(0, 0, 0)' },
            { offset: 1, opacity: 0, transform: 'translate3d(0, 0, 0)' },
          ],
          { duration: totalMs, fill: 'forwards' },
        );
        animations.push(mAnim);
      }

      cAnim.onfinish = finalize;
    }

    safetyTimerId = window.setTimeout(finalize, totalMs + 80);

    return () => {
      unmounted = true;
      if (revealTimerId !== null) window.clearTimeout(revealTimerId);
      if (safetyTimerId !== null) window.clearTimeout(safetyTimerId);
      animations.forEach((a) => a.cancel());
    };
  }, [job.seq, shouldReduceMotion, isCloseMode]);

  if (typeof document === 'undefined') return null;

  const displayCode = job.product.productCode || job.product.title;
  const activeImageStyle = job.imageFilter ? { filter: job.imageFilter } : undefined;

  return createPortal(
    <div
      data-testid="product-showcase-opening-overlay"
      data-transition-product-id={job.product.id}
      data-transition-mode={job.mode}
      aria-hidden="true"
      className="pointer-events-auto fixed inset-0 z-[76] overflow-hidden select-none"
    >
      {/* Clean Apple Frosted Studio Backdrop */}
      <div
        ref={backdropRef}
        data-testid="product-showcase-backdrop"
        className="pointer-events-none absolute inset-0 will-change-[opacity]"
        style={{
          backgroundColor: 'rgba(255, 255, 255, 0.86)',
          WebkitBackdropFilter: 'blur(14px)',
          backdropFilter: 'blur(14px)',
        }}
      />

      {/* Shared-Element Product Hero Card (anchorRect placed at exact Detail Hero / Target Card box) */}
      <div
        ref={cardRef}
        data-testid="product-showcase-card"
        style={{
          position: 'fixed',
          left: `${anchorRect.left}px`,
          top: `${anchorRect.top}px`,
          width: `${anchorRect.width}px`,
          height: `${anchorRect.height}px`,
          transformOrigin: 'center center',
          willChange: 'transform, opacity',
          background: '#FAFAFC',
        }}
        className="overflow-hidden rounded-[28px] border border-[#D6D6D6] shadow-[0_24px_54px_-16px_rgba(29,29,31,0.22)]"
      >
        {/* Subtle clean Paper Frost studio rim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 rounded-[28px]"
          style={{
            background:
              'radial-gradient(ellipse 68% 62% at 50% 42%, rgba(255, 255, 255, 0.72) 0%, rgba(245, 245, 247, 0.16) 58%, rgba(245, 245, 247, 0) 80%)',
            boxShadow:
              'inset 0 1px 1px rgba(255, 255, 255, 0.9), inset 0 -1px 8px rgba(29, 29, 31, 0.04)',
          }}
        />

        {(() => {
          const cachedCutout = getCachedStudioCutout(primarySrc);
          const hasAlpha = job.imageHasAlpha ?? Boolean(cachedCutout?.hasAlpha);
          const resolvedPrimary = cachedCutout?.hasAlpha ? cachedCutout.src : primarySrc;
          return (
            <div
              className="relative z-10 flex h-full w-full items-center justify-center overflow-hidden p-3"
              style={
                hasAlpha
                  ? {
                      filter:
                        'contrast(1.03) brightness(1.01) saturate(1.03) drop-shadow(0 16px 22px rgba(29, 29, 31, 0.16))',
                    }
                  : undefined
              }
            >
              {!isCloseMode && hasDistinctThumb && baseThumbSrc && (
                <img
                  src={baseThumbSrc}
                  alt=""
                  loading="eager"
                  decoding="sync"
                  draggable={false}
                  style={hasAlpha ? undefined : { mixBlendMode: 'multiply' }}
                  className="pointer-events-none absolute inset-0 h-full w-full object-contain object-center"
                />
              )}
              <img
                ref={mediaImgRef}
                src={resolvedPrimary}
                alt={displayCode}
                loading="eager"
                decoding="sync"
                draggable={false}
                style={{
                  ...(hasAlpha
                    ? {}
                    : {
                        mixBlendMode: 'multiply',
                        WebkitMaskImage:
                          'radial-gradient(ellipse 76% 74% at 50% 50%, #000 50%, rgba(0,0,0,0.68) 70%, transparent 90%)',
                        maskImage:
                          'radial-gradient(ellipse 76% 74% at 50% 50%, #000 50%, rgba(0,0,0,0.68) 70%, transparent 90%)',
                      }),
                  ...activeImageStyle,
                }}
                onError={(e) => {
                  if (e.currentTarget.src !== SAFE_FALLBACK_PLACEHOLDER) {
                    e.currentTarget.src = SAFE_FALLBACK_PLACEHOLDER;
                  }
                }}
                className="relative h-full w-full object-contain object-center will-change-transform"
              />
            </div>
          );
        })()}

        {/* Frosted studio pill caption preview during expansion */}
        {!isCloseMode && (
          <div
            ref={metaBadgeRef}
            className="pointer-events-none absolute inset-x-3 bottom-3 z-30 flex items-center justify-between gap-2 rounded-2xl border border-[#D6D6D6] bg-[#FFFFFF]/95 px-3.5 py-2 text-[#1D1D1F] shadow-md backdrop-blur-md"
          >
            <div className="min-w-0">
              {job.categoryName && (
                <div className="truncate font-mono text-[9px] uppercase tracking-[0.16em] text-[#0066CC]">
                  {job.categoryName}
                </div>
              )}
              <div className="truncate font-display text-sm font-semibold leading-tight text-[#1D1D1F]">
                {displayCode}
              </div>
            </div>
            <span className="taiton-bronze-pill-primary shrink-0 rounded-full px-2.5 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.12em]">
              View Specs
            </span>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
