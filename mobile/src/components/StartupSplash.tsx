import { useEffect, useLayoutEffect, useRef } from 'react';
import { TAITON_LOGO_DATA_URL } from '../assets/taitonLogoDataUrl';

const TAITON_WORDMARK_LETTERS = ['T', 'A', 'I', 'T', 'O', 'N'] as const;

/**
 * Pure White (#FFFFFF) fallback splash shown while async chunks or auth state resolve
 * after the launch animation completes or on web Suspense boundaries.
 */
export function StartupSplash() {
  return (
    <div
      data-testid="taiton-startup-splash"
      role="status"
      aria-label="Loading TAITON Architectural Hardware"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#FFFFFF] px-8 select-none"
    >
      <div className="relative flex flex-col items-center gap-4">
        <div className="rounded-2xl border border-[#D6D6D6] bg-[#FFFFFF] px-6 py-3.5 shadow-[0_8px_24px_rgba(29,29,31,0.06)]">
          <img
            src={TAITON_LOGO_DATA_URL}
            alt="TAITON"
            width={299}
            height={64}
            draggable={false}
            decoding="sync"
            className="h-auto w-[212px] max-w-[60vw] object-contain sm:w-[252px]"
          />
        </div>
        <span className="font-display text-xl font-semibold tracking-[0.34em] text-[#1D1D1F] sm:text-2xl">
          TAITON
        </span>
      </div>
    </div>
  );
}

interface SplashToHomeTransitionProps {
  onLogoLanded: () => void;
  onComplete: () => void;
}

/**
 * Android cold-launch cinematic Splash-to-Home reveal (~2.38s total) on one unified GPU WAAPI
 * timeline (zero React frame state, zero main-thread layout thrashing, full animation cleanup):
 * - Phase 1 (0-250ms): Midnight Black (#0B0B0C) surface + subtle Deep Blue (#093E78) ambient depth
 * - Phase 2 (250-800ms): Exact uploaded TAITON logo capsule -> triangular T first -> TAITON wordmark
 * - Phase 3 (800-1700ms): Controlled vertical glitch / split-letter assembly of TAITON wordmark
 * - Phase 4 (1700-2100ms -> 2360ms): Precision brand lockup + smooth crossfade into Home screen
 */
export function SplashToHomeTransition({
  onLogoLanded,
  onComplete,
}: SplashToHomeTransitionProps) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const ambientGlowRef = useRef<HTMLDivElement | null>(null);
  const lockupWrapRef = useRef<HTMLDivElement | null>(null);
  const badgeRef = useRef<HTMLDivElement | null>(null);
  const triangleRef = useRef<HTMLDivElement | null>(null);
  const wordmarkImgRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);
  const dividerRef = useRef<HTMLDivElement | null>(null);
  const letterMainRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const letterGlitchTopRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const letterGlitchBotRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const lockupRuleRef = useRef<HTMLDivElement | null>(null);

  const onLogoLandedRef = useRef(onLogoLanded);
  onLogoLandedRef.current = onLogoLanded;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useLayoutEffect(() => {
    const overlay = overlayRef.current;
    const ambientGlow = ambientGlowRef.current;
    const lockupWrap = lockupWrapRef.current;
    const badge = badgeRef.current;
    const triangle = triangleRef.current;
    const wordmarkImg = wordmarkImgRef.current;
    const sheen = sheenRef.current;
    const divider = dividerRef.current;
    const lockupRule = lockupRuleRef.current;

    let rafId = 0;
    let finished = false;
    const timers: number[] = [];
    const runningAnims: Animation[] = [];

    const track = (anim: Animation | null | undefined): Animation | null => {
      if (anim) runningAnims.push(anim);
      return anim ?? null;
    };

    const cleanupAnimations = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      timers.forEach((id) => window.clearTimeout(id));
      runningAnims.forEach((anim) => anim.cancel());
    };

    const finishTransition = () => {
      if (finished) return;
      finished = true;
      onLogoLandedRef.current();
      onCompleteRef.current();
    };

    const revealUnderlyingHome = () => {
      const targetEl = document.querySelector<HTMLElement>('[data-testid="home-header-logo"]');
      const headerBarEl = document.querySelector<HTMLElement>('[data-testid="home-header-bar"]');
      const heroEl = document.querySelector<HTMLElement>('[data-testid="home-reveal-hero"]');
      const navEl = document.querySelector<HTMLElement>('[data-testid="mobile-bottom-nav"]');
      const coverShellEl =
        document.querySelector<HTMLElement>('[data-testid="home-reveal-coverflow-shell"]') ??
        document.querySelector<HTMLElement>('[data-testid="home-reveal-coverflow"]');
      const coverStageEl =
        document.querySelector<HTMLElement>('[data-testid="home-reveal-coverflow-cards"]') ??
        document.querySelector<HTMLElement>('[data-testid="home-reveal-coverflow-stage"]');

      if (targetEl) {
        targetEl.style.opacity = '1';
        targetEl.style.pointerEvents = 'auto';
      }

      [headerBarEl, heroEl, coverShellEl, coverStageEl, navEl].forEach((el, idx) => {
        if (!el || typeof el.animate !== 'function') return;
        track(
          el.animate(
            [
              { opacity: 0.002, transform: idx === 1 ? 'translate3d(0, 10px, 0)' : 'none' },
              { opacity: 1, transform: idx === 1 ? 'translate3d(0, 0, 0)' : 'none' },
            ],
            {
              duration: 380,
              delay: idx * 35,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'both',
            },
          ),
        );
      });
    };

    const startChoreography = () => {
      if (finished) return;

      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (reducedMotion) {
        if (badge) badge.style.opacity = '1';
        if (triangle) triangle.style.opacity = '1';
        if (wordmarkImg) wordmarkImg.style.opacity = '1';
        if (divider) divider.style.opacity = '1';
        if (lockupRule) lockupRule.style.opacity = '1';
        letterMainRefs.current.forEach((el) => {
          if (el) el.style.opacity = '1';
        });
        revealUnderlyingHome();
        onLogoLandedRef.current();
        if (overlay && typeof overlay.animate === 'function') {
          track(
            overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
              duration: 240,
              delay: 140,
              easing: 'ease-out',
              fill: 'both',
            }),
          );
        }
        timers.push(window.setTimeout(finishTransition, 400));
        return;
      }

      // Phase 1 (0-250ms): Midnight Black surface settle + subtle Deep Blue architectural glow
      if (overlay && typeof overlay.animate === 'function') {
        track(
          overlay.animate([{ opacity: 0.94 }, { opacity: 1 }], {
            duration: 240,
            delay: 0,
            easing: 'ease-out',
            fill: 'both',
          }),
        );
      }
      if (ambientGlow && typeof ambientGlow.animate === 'function') {
        track(
          ambientGlow.animate(
            [
              { opacity: 0, transform: 'scale(0.9)' },
              { opacity: 1, transform: 'scale(1)' },
            ],
            {
              duration: 320,
              delay: 0,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'both',
            },
          ),
        );
      }

      // Phase 2 (250-800ms): Original uploaded TAITON logo capsule -> triangular T first -> TAITON wordmark next
      if (badge && typeof badge.animate === 'function') {
        track(
          badge.animate(
            [
              { opacity: 0, transform: 'translate3d(0, 10px, 0) scale(0.91)' },
              { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
            ],
            {
              duration: 300,
              delay: 240,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'both',
            },
          ),
        );
      }
      if (triangle && typeof triangle.animate === 'function') {
        track(
          triangle.animate(
            [
              { opacity: 0, transform: 'translate3d(0, 6px, 0) scale(0.86)' },
              { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
            ],
            {
              duration: 300,
              delay: 260,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'both',
            },
          ),
        );
      }
      if (wordmarkImg && typeof wordmarkImg.animate === 'function') {
        track(
          wordmarkImg.animate(
            [
              {
                opacity: 0,
                clipPath: 'inset(0 76.25% 0 23.75%)',
                transform: 'translate3d(-6px, 0, 0)',
              },
              {
                opacity: 1,
                clipPath: 'inset(0 0% 0 23.75%)',
                transform: 'translate3d(0, 0, 0)',
              },
            ],
            {
              duration: 340,
              delay: 460,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'both',
            },
          ),
        );
      }
      if (sheen && typeof sheen.animate === 'function') {
        track(
          sheen.animate(
            [
              { opacity: 0, transform: 'translate3d(-130%, 0, 0) skewX(-22deg)' },
              { opacity: 0.72, offset: 0.35 },
              { opacity: 0, transform: 'translate3d(220%, 0, 0) skewX(-22deg)' },
            ],
            {
              duration: 380,
              delay: 720,
              easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
              fill: 'both',
            },
          ),
        );
      }

      // Phase 3 (800-1700ms): Architectural hairline + individual TAITON vertical split-glitch letter assembly
      if (divider && typeof divider.animate === 'function') {
        track(
          divider.animate(
            [
              { opacity: 0, transform: 'scaleX(0)' },
              { opacity: 1, transform: 'scaleX(1)' },
            ],
            {
              duration: 240,
              delay: 780,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'both',
            },
          ),
        );
      }

      TAITON_WORDMARK_LETTERS.forEach((_, idx) => {
        const delay = 830 + idx * 72;
        const fromTop = idx % 2 === 0;
        const mainEl = letterMainRefs.current[idx];
        const topEl = letterGlitchTopRefs.current[idx];
        const botEl = letterGlitchBotRefs.current[idx];

        if (mainEl && typeof mainEl.animate === 'function') {
          track(
            mainEl.animate(
              [
                {
                  opacity: 0,
                  transform: `translate3d(0, ${fromTop ? '-105%' : '105%'}, 0) scaleY(1.18)`,
                },
                {
                  opacity: 1,
                  transform: `translate3d(0, ${fromTop ? '6%' : '-6%'}, 0) scaleY(0.98)`,
                  offset: 0.7,
                },
                {
                  opacity: 1,
                  transform: 'translate3d(0, 0%, 0) scaleY(1)',
                },
              ],
              {
                duration: 460,
                delay,
                easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
                fill: 'both',
              },
            ),
          );
        }

        if (topEl && typeof topEl.animate === 'function') {
          track(
            topEl.animate(
              [
                { opacity: 0, transform: 'translate3d(-6px, -42%, 0)' },
                { opacity: 0.88, transform: 'translate3d(4px, 8%, 0)', offset: 0.38 },
                { opacity: 0.45, transform: 'translate3d(-2px, -3%, 0)', offset: 0.7 },
                { opacity: 0, transform: 'translate3d(0, 0, 0)' },
              ],
              {
                duration: 420,
                delay: delay + 20,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                fill: 'both',
              },
            ),
          );
        }

        if (botEl && typeof botEl.animate === 'function') {
          track(
            botEl.animate(
              [
                { opacity: 0, transform: 'translate3d(6px, 42%, 0)' },
                { opacity: 0.85, transform: 'translate3d(-4px, -8%, 0)', offset: 0.38 },
                { opacity: 0.42, transform: 'translate3d(2px, 3%, 0)', offset: 0.7 },
                { opacity: 0, transform: 'translate3d(0, 0, 0)' },
              ],
              {
                duration: 420,
                delay: delay + 20,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                fill: 'both',
              },
            ),
          );
        }
      });

      // Phase 4 (1700-2100ms): Final completed brand lockup accent + smooth transition into Home (2080-2360ms)
      if (lockupRule && typeof lockupRule.animate === 'function') {
        track(
          lockupRule.animate(
            [
              { opacity: 0, transform: 'scaleX(0)' },
              { opacity: 1, transform: 'scaleX(1)' },
            ],
            {
              duration: 280,
              delay: 1640,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'both',
            },
          ),
        );
      }

      timers.push(
        window.setTimeout(() => {
          if (finished) return;
          revealUnderlyingHome();
          onLogoLandedRef.current();
          if (overlay) {
            overlay.style.pointerEvents = 'none';
          }
        }, 1920),
      );

      if (lockupWrap && typeof lockupWrap.animate === 'function') {
        track(
          lockupWrap.animate(
            [
              { opacity: 1, transform: 'scale(1)' },
              { opacity: 0, transform: 'scale(1.03)' },
            ],
            {
              duration: 260,
              delay: 2080,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'both',
            },
          ),
        );
      }

      if (overlay && typeof overlay.animate === 'function') {
        track(
          overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 280,
            delay: 2080,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both',
          }),
        );
      }

      timers.push(window.setTimeout(finishTransition, 2380));
    };

    // Start immediately on next paint frame while preloading hero poster in parallel (zero delay)
    const base =
      ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.BASE_URL || './').replace(
        /\/?$/,
        '/',
      );
    if (typeof Image !== 'undefined') {
      const preloadHero = new Image();
      preloadHero.src = `${base}videos/hero-poster-mobile.jpg`;
    }

    rafId = window.requestAnimationFrame(() => {
      if (!finished) {
        startChoreography();
      }
    });

    return () => {
      cleanupAnimations();
    };
  }, []);

  // Hard fail-safe guarantee so overlay can never block interaction or stay stuck
  useEffect(() => {
    const emergencyTimer = window.setTimeout(() => {
      onLogoLandedRef.current();
      onCompleteRef.current();
    }, 2900);
    return () => window.clearTimeout(emergencyTimer);
  }, []);

  return (
    <div
      ref={overlayRef}
      data-testid="taiton-splash-transition"
      aria-label="TAITON Launching"
      className="pointer-events-auto fixed inset-0 z-[110] flex items-center justify-center bg-[#FFFFFF] px-6 select-none"
      style={{
        paddingTop: 'max(env(safe-area-inset-top, 0px), var(--taiton-cutout-top, 0px))',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      {/* Subtle Studio Mist ambient depth on clean white canvas */}
      <div
        ref={ambientGlowRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          opacity: 0,
          background:
            'radial-gradient(64% 44% at 50% 48%, rgba(245, 245, 247, 0.9) 0%, rgba(255, 255, 255, 0) 74%)',
        }}
      />

      {/* Centered TAITON Logo + Animated Brand Name Lockup */}
      <div
        ref={lockupWrapRef}
        data-testid="splash-logo-lockup"
        className="relative flex flex-col items-center justify-center"
      >
        {/* Phase 2: Exact Uploaded TAITON Logo inside crisp minimalist card */}
        <div
          ref={badgeRef}
          className="relative overflow-hidden rounded-2xl border border-[#D6D6D6] bg-[#FFFFFF] px-5 py-3 shadow-[0_8px_24px_rgba(29,29,31,0.06)] sm:px-6 sm:py-3.5"
          style={{ opacity: 0 }}
        >
          <div className="relative h-auto w-[228px] max-w-[66vw] sm:w-[272px]" style={{ aspectRatio: '299 / 64' }}>
            {/* Part A: Triangular T symbol revealed first */}
            <div
              ref={triangleRef}
              data-testid="splash-logo-triangle"
              className="absolute inset-0"
              style={{ opacity: 0, clipPath: 'inset(0 76.25% 0 0)' }}
            >
              <img
                src={TAITON_LOGO_DATA_URL}
                alt="TAITON Symbol"
                width={299}
                height={64}
                draggable={false}
                decoding="sync"
                className="h-full w-full object-contain"
              />
            </div>

            {/* Part B: Original TAITON wordmark & red underline revealed second */}
            <div
              ref={wordmarkImgRef}
              data-testid="splash-logo-wordmark"
              className="absolute inset-0"
              style={{ opacity: 0, clipPath: 'inset(0 0 0 23.75%)' }}
            >
              <img
                src={TAITON_LOGO_DATA_URL}
                alt="TAITON Architectural Hardware"
                width={299}
                height={64}
                draggable={false}
                decoding="sync"
                className="h-full w-full object-contain"
              />
            </div>
          </div>

          {/* Subtle studio gleam across badge surface */}
          <div
            ref={sheenRef}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-y-4 left-0 w-16"
            style={{
              opacity: 0,
              background:
                'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.65) 50%, rgba(255,255,255,0) 100%)',
            }}
          />
        </div>

        {/* Precision hairline divider */}
        <div
          ref={dividerRef}
          aria-hidden="true"
          className="mt-5 flex items-center gap-2"
          style={{ opacity: 0 }}
        >
          <span className="h-[1px] w-14 bg-[#D6D6D6]" />
          <span className="h-1.5 w-1.5 rotate-45 bg-[#0066CC]" />
          <span className="h-[1px] w-14 bg-[#D6D6D6]" />
        </div>

        {/* Phase 3: Individual TAITON vertical split-glitch letter assembly */}
        <div
          data-testid="splash-brand-letters"
          aria-label="TAITON"
          className="mt-3.5 flex items-center justify-center gap-2.5 sm:gap-3"
        >
          {TAITON_WORDMARK_LETTERS.map((letter, idx) => (
            <span
              key={`${letter}-${idx}`}
              data-testid={`splash-brand-letter-${idx}`}
              className="relative inline-flex items-center justify-center overflow-hidden px-0.5 py-1"
            >
              {/* Primary sharp Graphite letter */}
              <span
                ref={(el) => {
                  letterMainRefs.current[idx] = el;
                }}
                style={{ opacity: 0 }}
                className="font-display text-[26px] font-semibold leading-none tracking-[0.06em] text-[#1D1D1F] sm:text-[32px]"
              >
                {letter}
              </span>

              {/* Upper controlled glitch slice (Apple Blue #0066CC) */}
              <span
                aria-hidden="true"
                ref={(el) => {
                  letterGlitchTopRefs.current[idx] = el;
                }}
                style={{ opacity: 0, clipPath: 'inset(0 0 50% 0)' }}
                className="pointer-events-none absolute inset-0 flex items-center justify-center font-display text-[26px] font-semibold leading-none tracking-[0.06em] text-[#0066CC] sm:text-[32px]"
              >
                {letter}
              </span>

              {/* Lower controlled glitch slice (Steel Grey #86868B) */}
              <span
                aria-hidden="true"
                ref={(el) => {
                  letterGlitchBotRefs.current[idx] = el;
                }}
                style={{ opacity: 0, clipPath: 'inset(50% 0 0 0)' }}
                className="pointer-events-none absolute inset-0 flex items-center justify-center font-display text-[26px] font-semibold leading-none tracking-[0.06em] text-[#86868B] sm:text-[32px]"
              >
                {letter}
              </span>
            </span>
          ))}
        </div>

        {/* Phase 4: Completed lockup precision accent */}
        <div
          ref={lockupRuleRef}
          aria-hidden="true"
          className="mt-3 flex items-center justify-center gap-1"
          style={{ opacity: 0 }}
        >
          <span className="h-[2px] w-14 rounded-full bg-[#D6D6D6]" />
          <span className="h-[2px] w-4 rounded-full bg-[#0066CC]" />
        </div>
      </div>
    </div>
  );
}
