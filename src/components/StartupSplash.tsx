import { useEffect, useLayoutEffect, useRef } from 'react';
import { TAITON_LOGO_DATA_URL } from '../assets/taitonLogoDataUrl';

/**
 * Clean white splash screen showing the exact centered TAITON logo while startup auth
 * state finishes validating (prevents any premature Home flash).
 */
export function StartupSplash() {
  return (
    <div
      data-testid="taiton-startup-splash"
      role="status"
      aria-label="Loading TAITON Architectural Hardware"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#FFFFFF] px-8 select-none"
    >
      <img
        src={TAITON_LOGO_DATA_URL}
        alt="TAITON Architectural Hardware"
        width={988}
        height={282}
        draggable={false}
        decoding="sync"
        className="h-auto w-[208px] max-w-[58vw] object-contain sm:w-[250px]"
      />
    </div>
  );
}

interface SplashToHomeTransitionProps {
  onLogoLanded: () => void;
  onComplete: () => void;
}

/**
 * Android-only cold-launch Splash-to-Home reveal reproducing the reference choreography on one
 * unified WAAPI timeline (zero competing CSS animations, zero per-frame React state or layout reads):
 * Waits two paint frames + Hero poster decode underneath the opaque white curtain (~40ms) so the
 * lightweight above-the-fold Home layers are GPU-committed, then runs:
 * - Soft logo shadow + metallic sheen (`0ms -> 490ms`)
 * - Continuous diagonal logo glide (`50ms -> 1170ms`, smooth S-curve)
 * - Progressive white mist reveal (`240ms -> 1180ms`) synchronized with Hero (`360ms -> 1220ms`),
 *   header bar (`560ms -> 1180ms`), and bottom nav (`720ms -> 1300ms`)
 * - Progressive Coverflow shell (`960ms -> 1500ms`) and center card bloom (`1220ms -> 2040ms`).
 */
export function SplashToHomeTransition({
  onLogoLanded,
  onComplete,
}: SplashToHomeTransitionProps) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const logoWrapRef = useRef<HTMLDivElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const curtainRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);

  const onLogoLandedRef = useRef(onLogoLanded);
  onLogoLandedRef.current = onLogoLanded;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useLayoutEffect(() => {
    const overlay = overlayRef.current;
    const logoWrap = logoWrapRef.current;
    const logoImg = logoImgRef.current;
    const curtain = curtainRef.current;
    const shadow = shadowRef.current;
    const sheen = sheenRef.current;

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

    let landedTargetEl: HTMLElement | null = null;
    const finishTransition = () => {
      if (finished) return;
      finished = true;
      if (landedTargetEl) {
        landedTargetEl.style.opacity = '';
        landedTargetEl.style.pointerEvents = '';
      }
      onLogoLandedRef.current();
      onCompleteRef.current();
    };

    const revealElementsImmediately = (elems: (HTMLElement | null)[]) => {
      elems.forEach((el) => {
        if (!el || typeof el.animate !== 'function') return;
        track(
          el.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: 240,
            easing: 'ease-out',
            fill: 'both',
          }),
        );
      });
    };

    const startChoreography = () => {
      if (finished) return;

      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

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

      const sourceRect = logoImg?.getBoundingClientRect();
      const targetRect = targetEl?.getBoundingClientRect();

      if (
        reducedMotion ||
        !logoWrap ||
        !curtain ||
        !sourceRect ||
        !targetRect ||
        sourceRect.height <= 0 ||
        targetRect.height <= 0
      ) {
        onLogoLandedRef.current();
        revealElementsImmediately([headerBarEl, heroEl, navEl, coverShellEl, coverStageEl]);
        if (curtain && typeof curtain.animate === 'function') {
          track(
            curtain.animate([{ opacity: 1 }, { opacity: 0 }], {
              duration: reducedMotion ? 180 : 280,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'both',
            }),
          );
        }
        if (logoWrap && typeof logoWrap.animate === 'function') {
          track(
            logoWrap.animate([{ opacity: 1 }, { opacity: 0 }], {
              duration: reducedMotion ? 160 : 240,
              easing: 'ease-out',
              fill: 'both',
            }),
          );
        }
        timers.push(window.setTimeout(finishTransition, reducedMotion ? 200 : 300));
        return;
      }

      // Exact center-to-center FLIP transform so final height matches header logo (28px)
      const targetScale = targetRect.height / sourceRect.height;
      const sourceCenterX = sourceRect.left + sourceRect.width / 2;
      const sourceCenterY = sourceRect.top + sourceRect.height / 2;
      const targetCenterX = targetRect.left + targetRect.width / 2;
      const targetCenterY = targetRect.top + targetRect.height / 2;
      const dx = targetCenterX - sourceCenterX;
      const dy = targetCenterY - sourceCenterY;

      // 1. Soft shadow lift + metallic sheen on the shared WAAPI timeline (zero CSS competition)
      if (shadow && typeof shadow.animate === 'function') {
        track(
          shadow.animate(
            [
              { opacity: 0.2, transform: 'scale(0.92)' },
              { opacity: 0.72, transform: 'scale(1)', offset: 0.28 },
              { opacity: 0, transform: 'scale(0.85)' },
            ],
            {
              duration: 360,
              delay: 0,
              easing: 'cubic-bezier(0.35, 0, 0.28, 1)',
              fill: 'both',
            },
          ),
        );
      }
      if (sheen && typeof sheen.animate === 'function') {
        track(
          sheen.animate(
            [
              { opacity: 0, transform: 'translate3d(-120%, 0, 0) skewX(-24deg)' },
              { opacity: 0.9, offset: 0.2 },
              { opacity: 0.9, offset: 0.8 },
              { opacity: 0, transform: 'translate3d(160%, 0, 0) skewX(-24deg)' },
            ],
            {
              duration: 420,
              delay: 20,
              easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
              fill: 'both',
            },
          ),
        );
      }

      // 2. Continuous diagonal logo flight across screen (0ms -> 1120ms)
      const flightAnim = track(
        logoWrap.animate(
          [
            { transform: 'translate3d(0px, 0px, 0px) scale(1)' },
            {
              transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0px) scale(${targetScale.toFixed(5)})`,
            },
          ],
          {
            duration: 1120,
            delay: 0,
            easing: 'cubic-bezier(0.32, 0.04, 0.22, 1.0)',
            fill: 'both',
          },
        ),
      );

      // 3. Gradual white mist backdrop reveal synchronized with logo flight (180ms -> 1100ms)
      track(
        curtain.animate([{ opacity: 0.998 }, { opacity: 0 }], {
          duration: 920,
          delay: 180,
          easing: 'cubic-bezier(0.34, 0.0, 0.24, 1.0)',
          fill: 'both',
        }),
      );

      // 4. Header surface chrome gentle fade-in as logo approaches header (480ms -> 1060ms)
      if (headerBarEl && typeof headerBarEl.animate === 'function') {
        track(
          headerBarEl.animate([{ opacity: 0.002 }, { opacity: 1 }], {
            duration: 580,
            delay: 480,
            easing: 'cubic-bezier(0.33, 0.0, 0.25, 1.0)',
            fill: 'both',
          }),
        );
      }

      // 5. Hero image & CTA buttons progressive reveal through clearing mist (280ms -> 1120ms)
      if (heroEl && typeof heroEl.animate === 'function') {
        track(
          heroEl.animate(
            [
              { opacity: 0.002, transform: 'translate3d(0, 14px, 0) scale(0.97)' },
              { opacity: 1, transform: 'translate3d(0, 0px, 0) scale(1)' },
            ],
            {
              duration: 840,
              delay: 280,
              easing: 'cubic-bezier(0.33, 0.0, 0.25, 1.0)',
              fill: 'both',
            },
          ),
        );
      }

      // 6. Floating Bottom Navigation smooth reveal (600ms -> 1140ms)
      if (navEl && typeof navEl.animate === 'function') {
        track(
          navEl.animate([{ opacity: 0.002 }, { opacity: 1 }], {
            duration: 540,
            delay: 600,
            easing: 'cubic-bezier(0.33, 0.0, 0.25, 1.0)',
            fill: 'both',
          }),
        );
      }

      // 7. Coverflow white glass container arrival before cards bloom (720ms -> 1260ms)
      if (coverShellEl && typeof coverShellEl.animate === 'function') {
        track(
          coverShellEl.animate(
            [
              { opacity: 0.002, transform: 'translate3d(0, 12px, 0) scale(0.97)' },
              { opacity: 1, transform: 'translate3d(0, 0px, 0) scale(1)' },
            ],
            {
              duration: 540,
              delay: 720,
              easing: 'cubic-bezier(0.35, 0.0, 0.25, 1.0)',
              fill: 'both',
            },
          ),
        );
      }

      // 8. Coverflow category cards center bloom inside settled glass shell (1000ms -> 1820ms)
      if (coverStageEl && typeof coverStageEl.animate === 'function') {
        track(
          coverStageEl.animate(
            [
              { opacity: 0.002, transform: 'translate3d(0, 8px, 0) scale(0.45)' },
              { opacity: 1, transform: 'translate3d(0, 0px, 0) scale(1)' },
            ],
            {
              duration: 820,
              delay: 1000,
              easing: 'cubic-bezier(0.28, 0.08, 0.22, 1.0)',
              fill: 'both',
            },
          ),
        );
      }

      // 9. Atomic single-logo handoff upon docking (~1120ms) with zero React re-render during Coverflow bloom
      if (flightAnim) {
        flightAnim.onfinish = () => {
          if (finished) return;
          if (overlay) {
            overlay.style.pointerEvents = 'none';
          }
          if (targetEl) {
            landedTargetEl = targetEl;
            targetEl.style.opacity = '1';
            targetEl.style.pointerEvents = 'auto';
          }
          window.requestAnimationFrame(() => {
            if (finished || !logoWrapRef.current) return;
            track(
              logoWrapRef.current.animate([{ opacity: 1 }, { opacity: 0 }], {
                duration: 40,
                easing: 'ease-out',
                fill: 'both',
              }),
            );
          });
        };
      }

      // Clean unmount right after Coverflow bloom completes (~1900ms after settled start)
      timers.push(window.setTimeout(finishTransition, 1900));
    };

    // Pre-decode Hero poster + eager Coverflow card images behind solid white splash, then wait
    // for 2 settled compositor frames (<= 32ms apart, capped cleanly) so initial WebView/GPU
    // upload finishes before starting the WAAPI flight clock.
    const preloadAboveFoldAssets = () =>
      new Promise<void>((resolve) => {
        if (typeof Image === 'undefined') {
          resolve();
          return;
        }
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolve();
        };

        const tasks: Promise<unknown>[] = [];
        const base =
          ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.BASE_URL ||
            './').replace(/\/?$/, '/');

        tasks.push(
          new Promise<void>((res) => {
            const img = new Image();
            img.onload = () => {
              if (typeof img.decode === 'function') {
                void img.decode().catch(() => undefined).finally(res);
              } else {
                res();
              }
            };
            img.onerror = () => res();
            img.src = `${base}videos/hero-poster-mobile.jpg`;
          }),
        );

        const eagerImgs = document.querySelectorAll<HTMLImageElement>(
          '[data-testid="home-reveal-hero"] img, [data-testid="home-reveal-coverflow"] img',
        );
        eagerImgs.forEach((el) => {
          if (el.loading === 'lazy' && !el.complete) return;
          if (el.complete) {
            if (typeof el.decode === 'function') {
              tasks.push(el.decode().catch(() => undefined));
            }
          } else {
            tasks.push(
              new Promise<void>((res) => {
                const onDone = () => {
                  el.removeEventListener('load', onDone);
                  el.removeEventListener('error', onDone);
                  if (typeof el.decode === 'function') {
                    void el.decode().catch(() => undefined).finally(res);
                  } else {
                    res();
                  }
                };
                el.addEventListener('load', onDone, { once: true });
                el.addEventListener('error', onDone, { once: true });
              }),
            );
          }
        });

        timers.push(window.setTimeout(finish, 180));
        void Promise.all(tasks).finally(finish);
      });

    const waitForSettledCompositor = () =>
      new Promise<void>((resolve) => {
        const mountedAt = performance.now();
        let done = false;
        let streak = 0;
        let prev = 0;
        const finish = () => {
          if (done) return;
          done = true;
          resolve();
        };
        timers.push(window.setTimeout(finish, 520));
        const step = (now: number) => {
          if (done || cancelledSetup) return;
          if (now - mountedAt >= 260 && prev > 0 && now - prev <= 24) {
            streak += 1;
            if (streak >= 2) {
              finish();
              return;
            }
          } else if (now - prev > 24) {
            streak = 0;
          }
          prev = now;
          rafId = window.requestAnimationFrame(step);
        };
        rafId = window.requestAnimationFrame(step);
      });

    let cancelledSetup = false;
    rafId = window.requestAnimationFrame(() => {
      if (cancelledSetup) return;
      void Promise.all([preloadAboveFoldAssets(), waitForSettledCompositor()]).then(() => {
        if (!cancelledSetup) {
          startChoreography();
        }
      });
    });

    return () => {
      cancelledSetup = true;
      cleanupAnimations();
    };
  }, []);

  // Hard fail-safe guarantee so overlay can never block interaction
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
      aria-hidden="true"
      className="pointer-events-auto fixed inset-0 z-[110] flex items-center justify-center select-none"
    >
      {/* Pure white splash backdrop clearing progressively during logo travel */}
      <div ref={curtainRef} className="absolute inset-0 bg-[#FFFFFF]" style={{ opacity: 0.998 }} />

      {/* Single animated TAITON logo traveling smoothly into header */}
      <div
        ref={logoWrapRef}
        className="relative flex items-center justify-center px-8"
        style={{ transformOrigin: 'center center' }}
      >
        {/* Ambient soft elevation shadow (zero per-frame blur cost) */}
        <div
          ref={shadowRef}
          className="pointer-events-none absolute inset-x-10 -bottom-2.5 h-5 rounded-full opacity-0"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(20,54,125,0.22) 0%, rgba(20,54,125,0.08) 48%, rgba(20,54,125,0) 76%)',
          }}
        />

        <div className="relative flex items-center justify-center">
          <img
            ref={logoImgRef}
            src={TAITON_LOGO_DATA_URL}
            alt="TAITON Architectural Hardware"
            width={988}
            height={282}
            draggable={false}
            decoding="sync"
            className="h-auto w-[208px] max-w-[58vw] object-contain sm:w-[250px]"
          />

          {/* Diagonal specular highlight masked strictly inside logo silhouette */}
          <div
            className="pointer-events-none absolute inset-0 overflow-hidden"
            style={{
              WebkitMaskImage: `url("${TAITON_LOGO_DATA_URL}")`,
              maskImage: `url("${TAITON_LOGO_DATA_URL}")`,
              WebkitMaskSize: 'contain',
              maskSize: 'contain',
              WebkitMaskRepeat: 'no-repeat',
              maskRepeat: 'no-repeat',
              WebkitMaskPosition: 'center',
              maskPosition: 'center',
            }}
          >
            <div
              ref={sheenRef}
              className="absolute -inset-y-4 left-0 w-16 opacity-0"
              style={{
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.68) 48%, rgba(234,246,255,0.28) 65%, rgba(255,255,255,0) 100%)',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
