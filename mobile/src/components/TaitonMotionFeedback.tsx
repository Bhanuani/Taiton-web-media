import { memo, useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Home, RotateCcw, ShoppingBag } from 'lucide-react';

function useDocumentActive(): boolean {
  const [visible, setVisible] = useState(
    () => typeof document === 'undefined' || document.visibilityState !== 'hidden',
  );

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const onVisibilityChange = () => {
      setVisible(document.visibilityState !== 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  return visible;
}

interface TaitonOrbitLoaderProps {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  testId?: string;
}

/**
 * Lightweight 4-dot orbital loader inspired by the loading reference, re-themed for
 * Midnight Black (#0B0B0C) + Deep Blue (#093E78) + Orange (#F38C2B) without stock watermarks.
 * Automatically pauses during document backgrounding and respects prefers-reduced-motion.
 */
export const TaitonOrbitLoader = memo(function TaitonOrbitLoader({
  label,
  size = 'md',
  className = '',
  testId = 'taiton-orbit-loader',
}: TaitonOrbitLoaderProps) {
  const shouldReduceMotion = useReducedMotion();
  const isDocActive = useDocumentActive();
  const animateOrbit = !shouldReduceMotion && isDocActive;

  const boxSize = size === 'sm' ? 'h-5 w-5' : size === 'lg' ? 'h-12 w-12' : 'h-8 w-8';
  const dotSize = size === 'sm' ? 'h-1.5 w-1.5' : size === 'lg' ? 'h-3 w-3' : 'h-2 w-2';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label || 'Loading'}
      data-testid={testId}
      className={`inline-flex flex-col items-center justify-center gap-2.5 select-none ${className}`}
    >
      <motion.div
        animate={animateOrbit ? { rotate: 360 } : { rotate: 0 }}
        transition={
          animateOrbit
            ? { duration: 1.15, repeat: Infinity, ease: 'linear' }
            : { duration: 0 }
        }
        className={`relative ${boxSize}`}
      >
        <motion.span
          animate={animateOrbit ? { scale: [1, 1.25, 1] } : { scale: 1 }}
          transition={
            animateOrbit
              ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut', delay: 0 }
              : { duration: 0 }
          }
          className={`absolute left-1/2 top-0 -translate-x-1/2 rounded-full bg-[#0066CC] ${dotSize}`}
        />
        <motion.span
          animate={animateOrbit ? { scale: [1, 1.25, 1] } : { scale: 1 }}
          transition={
            animateOrbit
              ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut', delay: 0.22 }
              : { duration: 0 }
          }
          className={`absolute right-0 top-1/2 -translate-y-1/2 rounded-full bg-[#1D1D1F] ${dotSize}`}
        />
        <motion.span
          animate={animateOrbit ? { scale: [1, 1.25, 1] } : { scale: 1 }}
          transition={
            animateOrbit
              ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut', delay: 0.45 }
              : { duration: 0 }
          }
          className={`absolute bottom-0 left-1/2 -translate-x-1/2 rounded-full bg-[#0071E3] ${dotSize}`}
        />
        <motion.span
          animate={animateOrbit ? { scale: [1, 1.25, 1] } : { scale: 1 }}
          transition={
            animateOrbit
              ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut', delay: 0.67 }
              : { duration: 0 }
          }
          className={`absolute left-0 top-1/2 -translate-y-1/2 rounded-full bg-[#86868B] ${dotSize}`}
        />
      </motion.div>

      {label && (
        <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#707070]">
          {label}
        </span>
      )}
    </div>
  );
});

interface TaitonCardSkeletonGridProps {
  count?: number;
  className?: string;
}

/**
 * Rounded product-card loading skeleton grid inspired by "Cards loading animation.mp4",
 * adapted to TAITON dark crystal surfaces (#15171B / #202630) and shown only while content loads.
 */
export const TaitonCardSkeletonGrid = memo(function TaitonCardSkeletonGrid({
  count = 4,
  className = '',
}: TaitonCardSkeletonGridProps) {
  const shouldReduceMotion = useReducedMotion();
  const isDocActive = useDocumentActive();
  const animateShimmer = !shouldReduceMotion && isDocActive;

  return (
    <div
      role="status"
      aria-label="Loading products"
      data-testid="taiton-cards-skeleton-grid"
      className={`grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 ${className}`}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={`skel-${idx}`}
          className="taiton-crystal-card flex flex-col overflow-hidden p-2"
        >
          <div className="relative aspect-[4/4.6] w-full overflow-hidden rounded-[15px] border border-[#D6D6D6] bg-[#F5F5F7]">
            {animateShimmer && (
              <motion.div
                aria-hidden="true"
                initial={{ x: '-100%' }}
                animate={{ x: '100%' }}
                transition={{
                  duration: 1.25,
                  repeat: Infinity,
                  ease: 'easeInOut',
                  delay: (idx % 4) * 0.12,
                }}
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(245,245,247,0) 0%, rgba(255,255,255,0.8) 50%, rgba(245,245,247,0) 100%)',
                }}
              />
            )}
          </div>
          <div className="px-1.5 pb-1 pt-2.5">
            <div className="h-3.5 w-4/5 rounded-full bg-[#E6E6E8]" />
            <div className="mt-2 h-2.5 w-3/5 rounded-full bg-[#F5F5F7]" />
            <div className="mt-3 flex items-center justify-between border-t border-[#D6D6D6]/60 pt-2">
              <div className="h-2.5 w-16 rounded-full bg-[#0066CC]/25" />
              <div className="h-3 w-3 rounded-full bg-[#E6E6E8]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
});

interface TaitonSuccessCheckmarkProps {
  title?: string;
  subtitle?: string;
  size?: 'sm' | 'md';
  testId?: string;
}

/**
 * One-shot confirmed checkmark burst inspired by "Success Animation.mp4".
 * Renders only after a real submit/confirm operation succeeds; never loops.
 */
export const TaitonSuccessCheckmark = memo(function TaitonSuccessCheckmark({
  title = 'Confirmed',
  subtitle,
  size = 'md',
  testId = 'taiton-success-animation',
}: TaitonSuccessCheckmarkProps) {
  const shouldReduceMotion = useReducedMotion();
  const dim = size === 'sm' ? 'h-11 w-11' : 'h-14 w-14';
  const sparks = [
    { x: -24, y: -22, color: '#0066CC', r: 3.5 },
    { x: 25, y: -20, color: '#0071E3', r: 3 },
    { x: -22, y: 23, color: '#86868B', r: 2.5 },
    { x: 24, y: 22, color: '#0066CC', r: 3.5 },
  ];

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid={testId}
      className="flex flex-col items-center text-center"
    >
      <div className={`relative flex items-center justify-center ${dim}`}>
        {sparks.map((s, idx) => (
          <motion.span
            key={idx}
            aria-hidden="true"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0, x: 0, y: 0 }}
            animate={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: [0, 1, 0], scale: [0.4, 1.1, 0.5], x: s.x, y: s.y }
            }
            transition={{ duration: 0.65, delay: 0.24 + idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
            style={{ backgroundColor: s.color, width: s.r * 2, height: s.r * 2 }}
            className="pointer-events-none absolute rounded-full"
          />
        ))}

        <motion.svg
          viewBox="0 0 64 64"
          className="h-full w-full"
          initial={shouldReduceMotion ? { scale: 1, opacity: 1 } : { scale: 0.72, opacity: 0 }}
          animate={{ scale: [0.72, 1.06, 1], opacity: 1 }}
          transition={{ duration: shouldReduceMotion ? 0.01 : 0.42, ease: [0.22, 1, 0.36, 1] }}
        >
          <circle cx="32" cy="32" r="28" fill="#0066CC" stroke="#0071E3" strokeWidth="2.5" />
          <motion.path
            d="M20 33 L28.5 41.5 L45 24"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={48}
            initial={shouldReduceMotion ? { strokeDashoffset: 0 } : { strokeDashoffset: 48 }}
            animate={{ strokeDashoffset: 0 }}
            transition={{ duration: shouldReduceMotion ? 0.01 : 0.38, delay: 0.14, ease: 'easeOut' }}
          />
        </motion.svg>
      </div>

      {title && (
        <p className="mt-2 font-display text-sm font-semibold text-[#1D1D1F]">{title}</p>
      )}
      {subtitle && <p className="mt-0.5 text-[11px] text-[#707070]">{subtitle}</p>}
    </div>
  );
});

interface TaitonNotFoundAnimationProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  onBackHome?: () => void;
  onBrowseShop?: () => void;
  retryLabel?: string;
  testId?: string;
}

/**
 * Genuine unavailable/404 view inspired by "404 Page not Found.mp4":
 * kinetic particle-framed 404 glyph on Midnight Black (#0B0B0C) with actionable recovery.
 */
export const TaitonNotFoundAnimation = memo(function TaitonNotFoundAnimation({
  title = 'Item or View Unavailable',
  description = 'The requested hardware specification or page could not be located.',
  onRetry,
  onBackHome,
  onBrowseShop,
  retryLabel = 'Retry',
  testId = 'taiton-404-state',
}: TaitonNotFoundAnimationProps) {
  const shouldReduceMotion = useReducedMotion();
  const isDocActive = useDocumentActive();
  const animateOrb = !shouldReduceMotion && isDocActive;

  return (
    <div
      role="alert"
      data-testid={testId}
      className="mx-auto flex max-w-md flex-col items-center rounded-[28px] border border-[#D6D6D6] bg-[#FFFFFF] px-6 py-8 text-center text-[#1D1D1F] shadow-sm"
    >
      <div className="relative flex h-28 w-44 items-center justify-center overflow-hidden rounded-2xl border border-[#D6D6D6] bg-[#F5F5F7]">
        {!shouldReduceMotion &&
          [
            { left: '16%', top: '24%', color: '#0066CC', dx: 6, dy: -4 },
            { left: '80%', top: '22%', color: '#86868B', dx: -6, dy: 5 },
            { left: '22%', top: '76%', color: '#0071E3', dx: 5, dy: 4 },
            { left: '76%', top: '74%', color: '#D6D6D6', dx: -5, dy: -5 },
          ].map((pt, idx) => (
            <motion.span
              key={idx}
              aria-hidden="true"
              animate={
                animateOrb
                  ? {
                      x: [0, pt.dx, 0],
                      y: [0, pt.dy, 0],
                      opacity: [0.45, 0.95, 0.45],
                    }
                  : { opacity: 0.55 }
              }
              transition={
                animateOrb
                  ? { duration: 2.6 + idx * 0.3, repeat: Infinity, ease: 'easeInOut' }
                  : { duration: 0 }
              }
              style={{ left: pt.left, top: pt.top, backgroundColor: pt.color }}
              className="pointer-events-none absolute h-1.5 w-1.5 rounded-full"
            />
          ))}

        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 flex flex-col items-center"
        >
          <span className="font-mono text-[9.5px] uppercase tracking-[0.28em] text-[#0066CC]">
            TAITON // 404
          </span>
          <span className="mt-0.5 font-display text-4xl font-semibold tracking-[0.14em] text-[#1D1D1F]">
            404
          </span>
        </motion.div>
      </div>

      <h2 className="mt-5 font-display text-lg font-semibold text-[#1D1D1F]">{title}</h2>
      <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#707070]">{description}</p>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        {onBackHome && (
          <button
            type="button"
            data-testid="not-found-back-home"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0066CC] px-4 py-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#FFFFFF] transition-transform active:scale-95"
          >
            <Home className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </button>
        )}
        {onBrowseShop && (
          <button
            type="button"
            onClick={onBrowseShop}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-4 py-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#1D1D1F] transition-transform active:scale-95"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-[#0066CC]" />
            <span>Browse Shop</span>
          </button>
        )}
        {onRetry && (
          <button
            type="button"
            data-testid="not-found-retry"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-4 py-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#1D1D1F] transition-transform active:scale-95"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#0066CC]" />
            <span>{retryLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
});
