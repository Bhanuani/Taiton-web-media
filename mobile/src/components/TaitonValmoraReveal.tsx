import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  acquireValmoraRuntime,
  disposeValmoraRuntime,
  parkValmoraRuntime,
  resolveRevealGraphicsTier,
  type ValmoraWebGLRuntime,
} from './valmora/valmoraPrewarm';
import type { RevealGraphicsTier } from './valmora/valmoraHallAndCloth';
import taitonCoveredUrl from '../assets/valmora/taiton-covered.webp';
import taitonRevealedUrl from '../assets/valmora/taiton-revealed.webp';

export type RevealTimelinePhase =
  | 'intro'
  | 'revealing'
  | 'REVEAL_COMPLETE'
  | 'transitioning'
  | 'home';

export type { RevealGraphicsTier };

export interface TaitonValmoraRevealProps {
  onRevealComplete: () => void;
  onTransitionStart?: () => void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function TaitonValmoraReveal({
  onRevealComplete,
  onTransitionStart,
}: TaitonValmoraRevealProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const transitionVeilRef = useRef<HTMLDivElement>(null);
  const wakeRenderLoopRef = useRef<(() => void) | null>(null);

  // Strict one-way state lock once 100% REVEAL_COMPLETE is reached:
  // intro <-> revealing (bidirectional) -> REVEAL_COMPLETE (locked) -> transitioning (forward-only) -> home
  const phaseRef = useRef<RevealTimelinePhase>('intro');
  const [phaseUi, setPhaseUi] = useState<RevealTimelinePhase>('intro');
  const graphicsTierRef = useRef<RevealGraphicsTier>(resolveRevealGraphicsTier());
  const revealTargetRef = useRef(0);
  const dampedRevealRef = useRef(0);
  const revealLockedRef = useRef(false);
  const transitionStartNowRef = useRef<number | null>(null);
  const forwardPushRef = useRef(0); // 0 -> 1 strictly monotonic forward camera dolly into Home

  // Unified touch/pointer tracking (one consistent source of truth)
  const pointerActiveRef = useRef(false);
  const pointerLastYRef = useRef(0);
  const mustLiftFingerBeforeProceedRef = useRef(false);
  const postRevealSwipeAccumRef = useRef(0);
  const revealedAtMsRef = useRef(0);
  const homeCalledRef = useRef(false);

  const [webglFallbackProgress, setWebglFallbackProgress] = useState(0);
  const [useCanvasFallback, setUseCanvasFallback] = useState(false);

  const syncPhase = useCallback((nextPhase: RevealTimelinePhase) => {
    if (phaseRef.current === nextPhase) return;
    phaseRef.current = nextPhase;
    setPhaseUi(nextPhase);
  }, []);

  const onRevealCompleteRef = useRef(onRevealComplete);
  onRevealCompleteRef.current = onRevealComplete;
  const onTransitionStartRef = useRef(onTransitionStart);
  onTransitionStartRef.current = onTransitionStart;

  const prefersReducedMotionRef = useRef<boolean>(
    typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches),
  );

  const completeRevealSafely = useCallback(() => {
    if (homeCalledRef.current) return;
    homeCalledRef.current = true;
    revealLockedRef.current = true;
    syncPhase('home');
    onRevealCompleteRef.current();
  }, [syncPhase]);

  const lockRevealComplete = useCallback(
    (now: number) => {
      if (revealLockedRef.current || homeCalledRef.current) return;
      revealLockedRef.current = true;
      revealTargetRef.current = 1;
      dampedRevealRef.current = 1;
      setWebglFallbackProgress(1);
      revealedAtMsRef.current = now;
      mustLiftFingerBeforeProceedRef.current = pointerActiveRef.current;
      postRevealSwipeAccumRef.current = 0;
      syncPhase('REVEAL_COMPLETE');
      wakeRenderLoopRef.current?.();
    },
    [syncPhase],
  );

  const beginForwardHomeTransition = useCallback(() => {
    if (
      !revealLockedRef.current ||
      phaseRef.current !== 'REVEAL_COMPLETE' ||
      homeCalledRef.current
    ) {
      return;
    }
    syncPhase('transitioning');
    transitionStartNowRef.current = performance.now();
    forwardPushRef.current = 0;
    onTransitionStartRef.current?.();
    wakeRenderLoopRef.current?.();
  }, [syncPhase]);

  const applySignedGestureDelta = useCallback(
    (deltaY: number, isContinuousDragGesture: boolean) => {
      const currentPhase = phaseRef.current;
      if (deltaY === 0 || currentPhase === 'transitioning' || currentPhase === 'home') {
        return;
      }

      // Bidirectional reversible cloth interaction strictly before terminal REVEAL_COMPLETE lock
      if (!revealLockedRef.current && (currentPhase === 'intro' || currentPhase === 'revealing')) {
        const swipeSpanPx = Math.max(
          320,
          (typeof window !== 'undefined' ? window.innerHeight : 840) * 0.65,
        );
        const step = deltaY / swipeSpanPx;
        const nextTarget = Math.min(1, Math.max(0, revealTargetRef.current + step));
        revealTargetRef.current = nextTarget;
        if (prefersReducedMotionRef.current) {
          dampedRevealRef.current = nextTarget;
        }
        setWebglFallbackProgress(nextTarget);
        if (nextTarget <= 0.002 && dampedRevealRef.current <= 0.005) {
          syncPhase('intro');
        } else {
          syncPhase('revealing');
        }
        wakeRenderLoopRef.current?.();
        return;
      }

      // Terminal REVEAL_COMPLETE state: ignore reverse/downward gestures, accept only forward proceed
      if (revealLockedRef.current && currentPhase === 'REVEAL_COMPLETE') {
        if (deltaY <= 0) return;
        if (isContinuousDragGesture && mustLiftFingerBeforeProceedRef.current) return;
        const elapsedSinceRevealed = performance.now() - revealedAtMsRef.current;
        if (elapsedSinceRevealed < 180) return;

        postRevealSwipeAccumRef.current += deltaY;
        if (postRevealSwipeAccumRef.current >= 36) {
          beginForwardHomeTransition();
        }
      }
    },
    [beginForwardHomeTransition, syncPhase],
  );

  // Unified Android touch + desktop mouse-drag + scroll-wheel manual gesture handling
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    const beginDrag = (clientY: number) => {
      pointerActiveRef.current = true;
      pointerLastYRef.current = clientY;
    };

    const moveDrag = (clientY: number, isTouchOrMouseDrag: boolean) => {
      const dy = pointerLastYRef.current - clientY; // +ve = bottom-to-top (forward), -ve = top-to-bottom (reverse)
      pointerLastYRef.current = clientY;
      if (Math.abs(dy) > 0.05) {
        applySignedGestureDelta(dy, isTouchOrMouseDrag);
      }
    };

    const endDrag = () => {
      pointerActiveRef.current = false;
      mustLiftFingerBeforeProceedRef.current = false;
      postRevealSwipeAccumRef.current = 0;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      beginDrag(e.touches[0].clientY);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      // Prevent browser/Android overscroll bounce while interacting with the 3D cloth
      if (e.cancelable) e.preventDefault();
      moveDrag(e.touches[0].clientY, true);
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      beginDrag(e.clientY);
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!pointerActiveRef.current) return;
      moveDrag(e.clientY, true);
    };

    const onWheel = (e: WheelEvent) => {
      if (e.cancelable) e.preventDefault();
      if (Math.abs(e.deltaY) > 0.5) {
        applySignedGestureDelta(e.deltaY, false);
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', endDrag, { passive: true });
    el.addEventListener('touchcancel', endDrag, { passive: true });
    el.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mouseup', endDrag, { passive: true });
    window.addEventListener('blur', endDrag);
    el.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', endDrag);
      el.removeEventListener('touchcancel', endDrag);
      el.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', endDrag);
      window.removeEventListener('blur', endDrag);
      el.removeEventListener('wheel', onWheel);
    };
  }, [applySignedGestureDelta]);

  // Real-time 3D WebGL VALMORA reveal & one-way forward camera dolly into Home (100% manual swipe driven)
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const reducedMotion = prefersReducedMotionRef.current;
    const TRANSITION_DURATION_MS = reducedMotion ? 180 : 480;

    let runtime: ValmoraWebGLRuntime | null = null;
    let canvas: HTMLCanvasElement | null = null;
    let renderer: THREE.WebGLRenderer | null = null;
    let stage: ValmoraWebGLRuntime['stage'] | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let clothMirror: THREE.Mesh | null = null;
    let overheadSpot: THREE.SpotLight | null = null;
    let viewportAspect = Math.max(0.42, window.innerWidth / Math.max(1, window.innerHeight));
    let contextLost = false;
    let tabHidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    let needsRender = true;
    let rafId = 0;
    const lookTarget = new THREE.Vector3(0, 0.86, 0);

    const requestFrame = () => {
      needsRender = true;
      if (!rafId && !homeCalledRef.current && !tabHidden && !contextLost) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    wakeRenderLoopRef.current = requestFrame;

    const syncSize = () => {
      if (!renderer || !camera || contextLost) return;
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      viewportAspect = w / h;
      renderer.setSize(w, h, false);
      camera.aspect = viewportAspect;
      camera.fov = viewportAspect < 0.85 ? 48 : 42;
      camera.updateProjectionMatrix();
      requestFrame();
    };

    const updateCameraOneWay = (revealP: number, forwardDollyP: number) => {
      if (!camera) return;
      const portraitFit = viewportAspect < 1 ? Math.min(2.65, 1.15 / Math.max(0.42, viewportAspect)) : 1.0;
      const baseRadius = 8.4 * portraitFit;
      const baseFov = viewportAspect < 0.85 ? 48 : 42;

      let angleDeg = 0;
      let distFactor = 1.0;
      let camY = 1.2;
      let targetY = 0.85;
      let targetX = -0.04;

      // Strictly monotonic inward camera travel across reveal (never pulls backward away from hero)
      const effectiveRevealP = revealLockedRef.current ? 1.0 : revealP;

      if (effectiveRevealP < 0.48) {
        const t = smoothstep(0.0, 0.48, effectiveRevealP);
        angleDeg = lerp(-4, 16, t);
        distFactor = lerp(1.04, 0.97, t);
        camY = lerp(1.52, 1.28, t);
        targetY = lerp(0.86, 0.84, t);
        targetX = lerp(-0.06, 0.12, t);
      } else if (effectiveRevealP < 0.84) {
        const t = smoothstep(0.48, 0.84, effectiveRevealP);
        angleDeg = lerp(16, 0, t);
        distFactor = lerp(0.97, 0.92, t);
        camY = lerp(1.28, 1.18, t);
        targetY = lerp(0.84, 0.85, t);
        targetX = lerp(0.12, -0.04, t);
      } else {
        const t = smoothstep(0.84, 1.0, effectiveRevealP);
        angleDeg = 0;
        distFactor = lerp(0.92, 0.9, t);
        camY = lerp(1.18, 1.16, t);
        targetY = 0.85;
        targetX = -0.04;
      }

      // Forward-only straight camera push-in once REVEAL_COMPLETE proceeds into Home (never zooms/pulls back)
      const pushEase = forwardDollyP * forwardDollyP * (3 - 2 * forwardDollyP);
      const rad = THREE.MathUtils.degToRad(angleDeg);
      const radius = lerp(baseRadius * distFactor, 2.05, pushEase);
      const finalY = lerp(camY + (portraitFit - 1) * 0.48, 0.92, pushEase);

      camera.position.set(
        Math.sin(rad) * radius,
        finalY,
        Math.cos(rad) * radius,
      );
      lookTarget.set(targetX * (1 - pushEase), lerp(targetY, 0.88, pushEase), 0);
      camera.lookAt(lookTarget);

      const targetFov = baseFov - pushEase * 2.5;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
    };

    try {
      const qualityTier = graphicsTierRef.current;
      runtime = acquireValmoraRuntime(qualityTier);
      canvas = runtime.canvas;
      renderer = runtime.renderer;
      scene = runtime.scene;
      camera = runtime.camera;
      stage = runtime.stage;
      clothMirror = runtime.clothMirror;
      overheadSpot = runtime.overheadSpot;

      if (canvas.parentElement !== host) {
        host.innerHTML = '';
        host.appendChild(canvas);
      }

      // Reset dynamic uniform state cleanly in case runtime is reused
      stage.clothMesh.visible = true;
      clothMirror.visible = true;
      stage.clothUniforms.uProgress.value = dampedRevealRef.current;
      stage.clothUniforms.uTime.value = 0;

      syncSize();
      updateCameraOneWay(dampedRevealRef.current, forwardPushRef.current);
      stage.clothUniforms.uCamPos.value.copy(camera.position);
      renderer.render(scene, camera);
      needsRender = false;
    } catch {
      wakeRenderLoopRef.current = null;
      disposeValmoraRuntime();
      setUseCanvasFallback(true);
      return;
    }

    if (!canvas) return;

    window.addEventListener('resize', syncSize, { passive: true });

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
      if (renderer) renderer.shadowMap.needsUpdate = true;
      syncSize();
      requestFrame();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const onVisibilityChange = () => {
      tabHidden = document.visibilityState === 'hidden';
      if (!tabHidden) {
        lastNow = performance.now();
        requestFrame();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    let lastNow = performance.now();
    const startMs = lastNow;

    function tick(now: number) {
      rafId = 0;
      if (homeCalledRef.current || tabHidden || contextLost || !renderer || !scene || !camera || !stage || !clothMirror || !overheadSpot) {
        return;
      }

      const dt = Math.min(0.06, Math.max(0.001, (now - lastNow) * 0.001));
      lastNow = now;
      const elapsed = now - startMs;
      let activeMotion = needsRender;
      needsRender = false;

      // Bidirectional cloth interpolation BEFORE reveal lock; permanently clamped at 1 once locked
      if (!revealLockedRef.current) {
        const targetReveal = revealTargetRef.current;
        const curReveal = dampedRevealRef.current;
        if (Math.abs(targetReveal - curReveal) > 0.0001) {
          activeMotion = true;
          if (reducedMotion) {
            dampedRevealRef.current = targetReveal;
          } else {
            const alpha = 1 - Math.exp(-26.0 * dt);
            const nextReveal = curReveal + (targetReveal - curReveal) * alpha;
            dampedRevealRef.current =
              Math.abs(targetReveal - nextReveal) < 0.001 ? targetReveal : nextReveal;
          }
        }
        if (dampedRevealRef.current <= 0.002 && targetReveal <= 0.002 && phaseRef.current === 'revealing') {
          dampedRevealRef.current = 0;
          syncPhase('intro');
          activeMotion = true;
        }
      }

      const p = revealLockedRef.current ? 1 : dampedRevealRef.current;

      // Terminal one-way lock into REVEAL_COMPLETE once cloth removal reaches 100%
      if (!revealLockedRef.current && p >= 0.985 && phaseRef.current === 'revealing') {
        lockRevealComplete(now);
        activeMotion = true;
      }

      // Advance forward-only camera push-in to Home screen cleanly after proceed swipe in REVEAL_COMPLETE
      if (phaseRef.current === 'transitioning') {
        activeMotion = true;
        const startAt = transitionStartNowRef.current ?? now;
        transitionStartNowRef.current = startAt;
        const nextPush = Math.min(1, Math.max(0, (now - startAt) / TRANSITION_DURATION_MS));
        forwardPushRef.current = Math.max(forwardPushRef.current, nextPush);
        if (transitionVeilRef.current) {
          transitionVeilRef.current.style.opacity = String(smoothstep(0.52, 0.98, forwardPushRef.current));
        }

        if (forwardPushRef.current >= 1 && !homeCalledRef.current) {
          completeRevealSafely();
          return;
        }
      }

      if (activeMotion) {
        updateCameraOneWay(p, forwardPushRef.current);

        // Cloth remains strictly hidden forever once REVEAL_COMPLETE is locked
        const clothVisible =
          !revealLockedRef.current &&
          phaseRef.current !== 'REVEAL_COMPLETE' &&
          phaseRef.current !== 'transitioning' &&
          p < 0.975;
        stage.clothMesh.visible = clothVisible;
        clothMirror.visible = clothVisible;
        if (clothVisible) {
          stage.clothUniforms.uProgress.value = p;
          stage.clothUniforms.uTime.value = elapsed * 0.001;
          stage.clothUniforms.uCamPos.value.copy(camera.position);
        }

        overheadSpot.intensity = 165 + 32 * Math.sin(p * Math.PI);
        renderer.render(scene, camera);

        const stillSettling =
          !revealLockedRef.current &&
          Math.abs(revealTargetRef.current - dampedRevealRef.current) > 0.0001;
        if (stillSettling || phaseRef.current === 'transitioning') {
          rafId = window.requestAnimationFrame(tick);
        }
      }
    }

    return () => {
      wakeRenderLoopRef.current = null;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      window.removeEventListener('resize', syncSize);
      canvas?.removeEventListener('webglcontextlost', onContextLost);
      canvas?.removeEventListener('webglcontextrestored', onContextRestored);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      // Park singleton WebGL runtime cleanly (releasing GPU allocations right away on low tier)
      parkValmoraRuntime(graphicsTierRef.current === 'balanced');
    };
  }, [completeRevealSafely, lockRevealComplete, syncPhase]);

  // Handle CSS fallback bidirectional -> REVEAL_COMPLETE lock if WebGL context is unavailable
  useEffect(() => {
    if (!useCanvasFallback) return;
    if (!revealLockedRef.current && webglFallbackProgress >= 0.985 && phaseRef.current === 'revealing') {
      lockRevealComplete(performance.now());
    }
  }, [useCanvasFallback, webglFallbackProgress, lockRevealComplete]);

  useEffect(() => {
    if (!useCanvasFallback || phaseUi !== 'transitioning') return;
    const transitionMs = prefersReducedMotionRef.current ? 180 : 540;
    const id = window.setTimeout(() => {
      completeRevealSafely();
    }, transitionMs);
    return () => window.clearTimeout(id);
  }, [useCanvasFallback, phaseUi, completeRevealSafely]);

  // Deterministic automation & inspection bridge (mirrors exact bidirectional -> one-way REVEAL_COMPLETE lock)
  useEffect(() => {
    const win = window as unknown as {
      __TAITON_VALMORA__?: {
        getState: () => RevealTimelinePhase;
        getProgress: () => number;
        getGraphicsTier: () => RevealGraphicsTier;
        isRevealLocked: () => boolean;
        setScrollFraction: (fraction: number) => void;
        triggerForwardProceed: () => void;
      };
    };
    win.__TAITON_VALMORA__ = {
      getState: () => phaseRef.current,
      getProgress: () => dampedRevealRef.current,
      getGraphicsTier: () => graphicsTierRef.current,
      isRevealLocked: () => revealLockedRef.current,
      setScrollFraction: (fraction: number) => {
        const clamped = Math.min(1, Math.max(0, fraction));
        if (revealLockedRef.current || phaseRef.current === 'REVEAL_COMPLETE') {
          if (clamped >= 0.95) {
            mustLiftFingerBeforeProceedRef.current = false;
            beginForwardHomeTransition();
          }
          return;
        }
        if (phaseRef.current === 'transitioning' || phaseRef.current === 'home') return;

        const mapped = Math.min(1, clamped / 0.88);
        revealTargetRef.current = mapped;
        dampedRevealRef.current = mapped;
        setWebglFallbackProgress(mapped);
        if (mapped >= 0.985) {
          lockRevealComplete(performance.now() - 300);
          mustLiftFingerBeforeProceedRef.current = false;
        } else {
          syncPhase(mapped <= 0.002 ? 'intro' : 'revealing');
          wakeRenderLoopRef.current?.();
        }
      },
      triggerForwardProceed: () => {
        if (revealLockedRef.current && phaseRef.current === 'REVEAL_COMPLETE') {
          mustLiftFingerBeforeProceedRef.current = false;
          beginForwardHomeTransition();
        }
      },
    };
    return () => {
      delete win.__TAITON_VALMORA__;
    };
  }, [beginForwardHomeTransition, lockRevealComplete, syncPhase]);

  return (
    <div
      ref={rootRef}
      data-testid="taiton-valmora-reveal"
      data-phase={phaseUi}
      data-graphics-tier={graphicsTierRef.current}
      className={`fixed inset-0 z-[120] overflow-hidden touch-none overscroll-none select-none cursor-grab active:cursor-grabbing will-change-[transform,opacity] ${
        phaseUi === 'transitioning' || phaseUi === 'home' ? 'pointer-events-none' : ''
      } ${
        useCanvasFallback && phaseUi === 'transitioning'
          ? 'opacity-0 scale-105 transition-[opacity,transform] duration-[540ms] ease-out'
          : ''
      }`}
    >
      {useCanvasFallback ? (
        <div className="relative h-full w-full bg-[#060709]">
          <img
            src={taitonRevealedUrl}
            alt="TAITON Logo Revealed"
            className="h-full w-full object-cover"
            style={{
              transform: `scale(${1 + 0.045 * Math.sin(webglFallbackProgress * Math.PI)})`,
            }}
          />
          <img
            src={taitonCoveredUrl}
            alt="TAITON Logo Covered"
            className="absolute inset-0 h-full w-full object-cover"
            style={{
              clipPath: `polygon(${Math.min(130, webglFallbackProgress * 145)}% 0%, 100% 0%, 100% 100%, ${Math.max(0, webglFallbackProgress * 110 - 20)}% 100%)`,
            }}
          />
        </div>
      ) : (
        <div ref={canvasHostRef} className="block h-full w-full" />
      )}
      <div
        ref={transitionVeilRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#EAF6FF] opacity-0"
      />
    </div>
  );
}
