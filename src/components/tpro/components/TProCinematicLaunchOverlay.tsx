import React, { useEffect, useRef } from 'react';
import type { TProAnimationLifecycleState } from '../tproTypes';

interface TProCinematicLaunchOverlayProps {
  /** Visible while launching into T-Pro AI Room Studio */
  active: boolean;
  /** Signals whether lazy TProStudioModal chunk is loaded and safe to reveal behind shutter */
  studioReady: boolean;
  /** Fired at iris shutter peak closure so TProStudioModal becomes visible beneath opening blades */
  onRevealStudio: () => void;
  /** Fired once iris wipe completes revealing Studio seamlessly */
  onFinishLaunch: () => void;
  /** Fired if user presses Android Back / Escape during launch */
  onCancelLaunch: () => void;
}

const WELCOME_END_MS = 1480;
const ENTERING_END_MS = 2720;
const IRIS_CLOSE_END_MS = 3160;
const IRIS_HOLD_MS = 3240;
const IRIS_OPEN_DURATION_MS = 380;

const BLADE_COUNT = 12;

function easeOutExpo(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c === 1 ? 1 : 1 - Math.pow(2, -10 * c);
}

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

/**
 * High-framerate GPU-composited launch sequence reproducing Reference Video 1
 * (`WELCOME TO / T-PRO` -> `ENTERING / 3D ROOM` -> 12-blade mechanical aperture iris reveal).
 * Drives DOM transforms, opacity, letter-spacing & iris shutter geometry in a single rAF loop
 * with zero per-frame React re-renders so Poco F7 HyperOS 3 sustains 60 FPS effortlessly.
 */
export const TProCinematicLaunchOverlay: React.FC<TProCinematicLaunchOverlayProps> = ({
  active,
  studioReady,
  onRevealStudio,
  onFinishLaunch,
  onCancelLaunch,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const bgLayerRef = useRef<HTMLDivElement | null>(null);
  const haloCenterRef = useRef<HTMLDivElement | null>(null);
  const haloTopRef = useRef<HTMLDivElement | null>(null);
  const haloBottomRef = useRef<HTMLDivElement | null>(null);

  const welcomeGroupRef = useRef<HTMLDivElement | null>(null);
  const welcomeEyebrowRef = useRef<HTMLSpanElement | null>(null);
  const welcomeTitleRef = useRef<HTMLSpanElement | null>(null);

  const enteringGroupRef = useRef<HTMLDivElement | null>(null);
  const enteringEyebrowRef = useRef<HTMLSpanElement | null>(null);
  const enteringTitleRef = useRef<HTMLSpanElement | null>(null);

  const irisGroupRef = useRef<SVGGElement | null>(null);
  const bladeRefs = useRef<(SVGPolygonElement | null)[]>([]);

  const studioReadyRef = useRef(studioReady);
  studioReadyRef.current = studioReady;

  const onRevealStudioRef = useRef(onRevealStudio);
  onRevealStudioRef.current = onRevealStudio;
  const onFinishLaunchRef = useRef(onFinishLaunch);
  onFinishLaunchRef.current = onFinishLaunch;
  const onCancelLaunchRef = useRef(onCancelLaunch);
  onCancelLaunchRef.current = onCancelLaunch;

  const revealFiredRef = useRef(false);
  const finishFiredRef = useRef(false);

  // Android Back & Escape cancel support during launch
  useEffect(() => {
    if (!active) return;
    const onBack = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation?.();
      onCancelLaunchRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancelLaunchRef.current();
      }
    };
    window.addEventListener('taiton:android-back', onBack, { capture: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('taiton:android-back', onBack, { capture: true });
      window.removeEventListener('keydown', onKey);
    };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    revealFiredRef.current = false;
    finishFiredRef.current = false;

    const startTime = performance.now();
    let irisHoldEndMs = IRIS_HOLD_MS;
    let rafId = 0;

    const setLifecycleAttr = (next: TProAnimationLifecycleState) => {
      if (rootRef.current && rootRef.current.dataset.tproLifecycleState !== next) {
        rootRef.current.dataset.tproLifecycleState = next;
      }
    };

    const step = (now: number) => {
      const t = now - startTime;

      // 1. Background fade-in (0..180ms) & hold until iris opens
      const bgAlpha =
        t < 180
          ? easeOutExpo(t / 180)
          : t > IRIS_CLOSE_END_MS && revealFiredRef.current
          ? 0
          : 1;
      if (bgLayerRef.current) {
        bgLayerRef.current.style.opacity = bgAlpha.toFixed(3);
      }

      // Subtle atmospheric halo breath across Welcome & Entering stages
      const breath = Math.sin(t * 0.0024);
      const splitMix = easeInOutCubic((t - 700) / 800);
      if (haloCenterRef.current) {
        const sX = 1 + breath * 0.045;
        const sY = 1 - breath * 0.03 + splitMix * 0.08;
        haloCenterRef.current.style.transform = `translate3d(-50%, -50%, 0) scale3d(${sX.toFixed(3)}, ${sY.toFixed(3)}, 1)`;
        haloCenterRef.current.style.opacity = String((0.92 + breath * 0.08).toFixed(3));
      }
      if (haloTopRef.current && haloBottomRef.current) {
        const arcOpacity = 0.25 + splitMix * 0.45 + breath * 0.06;
        haloTopRef.current.style.opacity = arcOpacity.toFixed(3);
        haloBottomRef.current.style.opacity = arcOpacity.toFixed(3);
      }

      // 2. Phase tracking: WELCOME_ANIMATION -> ENTERING_ROOM -> Iris wipe
      if (t < WELCOME_END_MS) {
        setLifecycleAttr('WELCOME_ANIMATION');
      } else {
        setLifecycleAttr('ENTERING_ROOM');
      }

      // Stage 1: WELCOME TO / T-PRO (horizontal outward-inward tracking sweep like Ref Video 1)
      if (welcomeGroupRef.current && welcomeEyebrowRef.current && welcomeTitleRef.current) {
        const outP = easeInOutCubic((t - (WELCOME_END_MS - 120)) / 320);
        const inTitleP = easeOutExpo((t - 90) / 480);
        const inEyebrowP = easeOutExpo((t - 320) / 360);

        const titleOpacity = t < WELCOME_END_MS - 120 ? inTitleP : Math.max(0, 1 - outP);
        const eyebrowOpacity = t < WELCOME_END_MS - 120 ? inEyebrowP : Math.max(0, 1 - outP * 1.15);

        // Wide letter spacing & slight horizontal spread zooming cleanly into center lock
        const spreadScaleX = 1.24 - 0.24 * inTitleP + outP * 0.08;
        const spreadScaleY = 0.96 + 0.04 * inTitleP + outP * 0.05;
        const trackEm = 0.46 - 0.30 * inTitleP + outP * 0.14;
        const ySlide = (1 - inTitleP) * 4 - outP * 10;

        welcomeTitleRef.current.style.letterSpacing = `${trackEm.toFixed(3)}em`;
        welcomeTitleRef.current.style.transform = `translate3d(0, ${ySlide.toFixed(1)}px, 0) scale3d(${spreadScaleX.toFixed(3)}, ${spreadScaleY.toFixed(3)}, 1)`;
        welcomeTitleRef.current.style.opacity = titleOpacity.toFixed(3);

        welcomeEyebrowRef.current.style.opacity = eyebrowOpacity.toFixed(3);
        welcomeEyebrowRef.current.style.transform = `translate3d(0, ${((1 - inEyebrowP) * 6 - outP * 8).toFixed(1)}px, 0)`;
        welcomeGroupRef.current.style.visibility = titleOpacity > 0.01 || eyebrowOpacity > 0.01 ? 'visible' : 'hidden';
      }

      // Stage 2: ENTERING / 3D ROOM morph (1460ms..3200ms)
      if (enteringGroupRef.current && enteringEyebrowRef.current && enteringTitleRef.current) {
        const enterInP = easeOutExpo((t - (WELCOME_END_MS - 40)) / 420);
        const titleScale = 0.92 + 0.08 * enterInP;
        const trackEm = 0.34 - 0.20 * enterInP;
        const titleY = (1 - enterInP) * 12;

        const isPastHold = t > IRIS_CLOSE_END_MS && revealFiredRef.current;
        const enterOpacity = isPastHold ? 0 : enterInP;

        enteringTitleRef.current.style.letterSpacing = `${trackEm.toFixed(3)}em`;
        enteringTitleRef.current.style.transform = `translate3d(0, ${titleY.toFixed(1)}px, 0) scale3d(${titleScale.toFixed(3)}, ${titleScale.toFixed(3)}, 1)`;
        enteringTitleRef.current.style.opacity = enterOpacity.toFixed(3);

        const eyeInP = easeOutExpo((t - (WELCOME_END_MS + 40)) / 360);
        enteringEyebrowRef.current.style.opacity = (isPastHold ? 0 : eyeInP).toFixed(3);
        enteringEyebrowRef.current.style.transform = `translate3d(0, ${((1 - eyeInP) * 8).toFixed(1)}px, 0)`;
        enteringGroupRef.current.style.visibility = enterOpacity > 0.01 ? 'visible' : 'hidden';
      }

      // Stage 3: 12-Blade Mechanical Camera Aperture Iris Wipe (2720ms..end)
      if (irisGroupRef.current) {
        let apertureOpenFrac = 1; // 1 = open wide (offscreen), 0 = dead center closed
        let rotDeg = 0;

        if (t >= ENTERING_END_MS && t < IRIS_CLOSE_END_MS) {
          const closeP = easeInOutCubic((t - ENTERING_END_MS) / (IRIS_CLOSE_END_MS - ENTERING_END_MS));
          apertureOpenFrac = 1 - closeP;
          rotDeg = closeP * 26;
        } else if (t >= IRIS_CLOSE_END_MS) {
          if (!revealFiredRef.current && studioReadyRef.current) {
            revealFiredRef.current = true;
            // Ensure React commits & paints TProStudioModal behind closed blades before opening
            irisHoldEndMs = Math.max(irisHoldEndMs, t + 90);
            onRevealStudioRef.current();
          }
          if (!revealFiredRef.current || t < irisHoldEndMs) {
            // Stay cleanly shutter-closed until lazy Studio bundle finishes mounting behind blades
            apertureOpenFrac = 0;
            rotDeg = 26;
            if (!studioReadyRef.current) {
              irisHoldEndMs = Math.max(irisHoldEndMs, t + 90);
            }
          } else {
            const openP = easeInOutCubic((t - irisHoldEndMs) / IRIS_OPEN_DURATION_MS);
            apertureOpenFrac = openP;
            rotDeg = 26 + openP * 18;
            if (openP >= 1 && !finishFiredRef.current) {
              finishFiredRef.current = true;
              onFinishLaunchRef.current();
              return;
            }
          }
        }

        const showBlades = t >= ENTERING_END_MS && apertureOpenFrac < 0.995;
        irisGroupRef.current.style.display = showBlades ? 'block' : 'none';
        if (showBlades) {
          // Each triangular/wedge shutter blade slides diagonally inward toward R=0 center
          // Over-sized outer span guarantees complete viewport coverage across tall portrait screens
          const radialSlide = apertureOpenFrac * 560;
          irisGroupRef.current.setAttribute('transform', `rotate(${rotDeg.toFixed(2)})`);
          for (let i = 0; i < BLADE_COUNT; i += 1) {
            const b = bladeRefs.current[i];
            if (!b) continue;
            const angleDeg = i * (360 / BLADE_COUNT);
            b.setAttribute(
              'transform',
              `rotate(${angleDeg}) translate(0, ${radialSlide.toFixed(2)})`
            );
          }
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [active]);

  if (!active) return null;

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Launching T-Pro 3D Room"
      data-testid="tpro-launch-overlay"
      data-tpro-lifecycle-state="WELCOME_ANIMATION"
      className="fixed inset-0 z-[140] overflow-hidden select-none pointer-events-auto"
      style={{
        paddingTop: 'var(--cap-safe-top, 0px)',
        paddingBottom: 'var(--cap-safe-bottom, 0px)',
      }}
    >
      {/* Full-bleed atmospheric obsidian & cobalt radial backdrop matching Reference Images 2 & 3 */}
      <div
        ref={bgLayerRef}
        className="absolute inset-0 bg-[#030509] overflow-hidden"
        style={{ opacity: 0, willChange: 'opacity' }}
      >
        {/* Top subtle curved horizon halo reflection */}
        <div
          ref={haloTopRef}
          className="pointer-events-none absolute left-1/2 -top-[16%] -translate-x-1/2 w-[135vw] h-[34vh] rounded-[100%]"
          style={{
            background:
              'radial-gradient(ellipse 68% 58% at 50% 50%, rgba(14, 96, 174, 0.52) 0%, rgba(7, 45, 86, 0.22) 55%, rgba(3, 5, 9, 0) 85%)',
            opacity: 0.28,
            willChange: 'opacity',
          }}
        />

        {/* Primary central electric cobalt atmospheric glow */}
        <div
          ref={haloCenterRef}
          className="pointer-events-none absolute left-1/2 top-1/2 w-[140vw] h-[54vh] min-h-[340px]"
          style={{
            transform: 'translate3d(-50%, -50%, 0)',
            background:
              'radial-gradient(ellipse 62% 52% at 50% 50%, rgba(18, 114, 198, 0.78) 0%, rgba(11, 72, 138, 0.52) 40%, rgba(6, 36, 74, 0.24) 68%, rgba(3, 5, 9, 0) 92%)',
            willChange: 'transform, opacity',
          }}
        />

        {/* Bottom subtle curved horizon halo reflection */}
        <div
          ref={haloBottomRef}
          className="pointer-events-none absolute left-1/2 -bottom-[16%] -translate-x-1/2 w-[135vw] h-[34vh] rounded-[100%]"
          style={{
            background:
              'radial-gradient(ellipse 68% 58% at 50% 50%, rgba(14, 96, 174, 0.48) 0%, rgba(7, 45, 86, 0.20) 55%, rgba(3, 5, 9, 0) 85%)',
            opacity: 0.28,
            willChange: 'opacity',
          }}
        />

        {/* Screen 1: WELCOME TO / T-PRO */}
        <div
          ref={welcomeGroupRef}
          data-testid="tpro-launch-welcome-screen"
          className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
        >
          <span
            ref={welcomeEyebrowRef}
            className="uppercase font-normal block mb-1.5"
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(13px, 3.6vw, 17px)',
              letterSpacing: '0.42em',
              color: '#B6D5F4',
              opacity: 0,
              willChange: 'transform, opacity',
            }}
          >
            WELCOME TO
          </span>
          <span
            ref={welcomeTitleRef}
            className="uppercase font-extrabold block leading-none"
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(36px, 10vw, 48px)',
              letterSpacing: '0.46em',
              backgroundImage: 'linear-gradient(180deg, #F6FAFF 0%, #D2E8FF 52%, #86C0F9 100%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              filter: 'drop-shadow(0 0 18px rgba(100, 178, 255, 0.4))',
              opacity: 0,
              willChange: 'transform, opacity, letter-spacing',
            }}
          >
            T-PRO
          </span>
        </div>

        {/* Screen 2: ENTERING / 3D ROOM */}
        <div
          ref={enteringGroupRef}
          data-testid="tpro-launch-entering-screen"
          className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
          style={{ visibility: 'hidden' }}
        >
          <span
            ref={enteringEyebrowRef}
            className="uppercase font-normal block mb-1.5"
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(13px, 3.6vw, 17px)',
              letterSpacing: '0.42em',
              color: '#B6D5F4',
              opacity: 0,
              willChange: 'transform, opacity',
            }}
          >
            ENTERING
          </span>
          <span
            ref={enteringTitleRef}
            className="uppercase font-extrabold block leading-none"
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(34px, 9.6vw, 46px)',
              letterSpacing: '0.34em',
              backgroundImage: 'linear-gradient(180deg, #F6FAFF 0%, #D2E8FF 52%, #86C0F9 100%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              filter: 'drop-shadow(0 0 18px rgba(100, 178, 255, 0.4))',
              opacity: 0,
              willChange: 'transform, opacity, letter-spacing',
            }}
          >
            3D ROOM
          </span>
        </div>
      </div>

      {/* 12-Blade Mechanical Camera Aperture Iris Shutter SVG Overlay */}
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full"
        viewBox="-450 -450 900 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <g ref={irisGroupRef} style={{ display: 'none' }}>
          {Array.from({ length: BLADE_COUNT }).map((_, i) => (
            <polygon
              key={i}
              ref={(el) => {
                bladeRefs.current[i] = el;
              }}
              points="0,-2 620,0 620,660 -180,660"
              fill={i % 2 === 0 ? '#0D1015' : '#11151B'}
              stroke="rgba(255, 255, 255, 0.035)"
              strokeWidth="1.2"
            />
          ))}
        </g>
      </svg>
    </div>
  );
};
