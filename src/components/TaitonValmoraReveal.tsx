import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { buildTaitonHeroAssembly } from './valmora/taitonBrandGeometry';
import { buildValmoraHallAndCloth, type RevealGraphicsTier } from './valmora/valmoraHallAndCloth';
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

function resolveRevealGraphicsTier(): RevealGraphicsTier {
  if (typeof window === 'undefined') return 'high';
  const tierAttr = document.documentElement.dataset.taitonTier;
  const prefersReduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  const nav = navigator as Navigator & { deviceMemory?: number };
  const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined;
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined;

  if (prefersReduced || tierAttr === 'low' || (mem !== undefined && mem <= 4) || (cores !== undefined && cores <= 4)) {
    return 'balanced';
  }
  if (tierAttr === 'mid' || (mem !== undefined && mem < 6) || (cores !== undefined && cores < 6)) {
    return 'high';
  }
  return 'ultra';
}

/**
 * Architectural luxury-atrium IBL environment map via PMREMGenerator so
 * TAITON's sapphire-blue faces and chrome bevels reflect skylight & warm sconces.
 */
function createShowroomEnvMap(renderer: THREE.WebGLRenderer): {
  texture: THREE.Texture;
  dispose: () => void;
} {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#090C12');

  const rectGeo = new THREE.PlaneGeometry(1, 1);
  const skyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#F2F7FF'), side: THREE.DoubleSide });
  const warmMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFC078'), side: THREE.DoubleSide });
  const coolFillMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#9EC8FF'), side: THREE.DoubleSide });
  const floorBounceMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#1B2230'), side: THREE.DoubleSide });

  const overheadSky = new THREE.Mesh(rectGeo, skyMat);
  overheadSky.position.set(0, 8, 0);
  overheadSky.rotation.x = Math.PI / 2;
  overheadSky.scale.set(11, 3.8, 1);

  const frontKey = new THREE.Mesh(rectGeo, skyMat);
  frontKey.position.set(0, 2.6, 9);
  frontKey.scale.set(18, 8.5, 1);

  const horizonSpecular = new THREE.Mesh(rectGeo, skyMat);
  horizonSpecular.position.set(0.5, 1.1, 9.5);
  horizonSpecular.scale.set(18, 2.4, 1);

  const warmLeft = new THREE.Mesh(rectGeo, warmMat);
  warmLeft.position.set(-10, 2.5, -2);
  warmLeft.rotation.y = Math.PI / 2;
  warmLeft.scale.set(12, 5, 1);

  const warmRight = new THREE.Mesh(rectGeo, warmMat);
  warmRight.position.set(10, 2.5, -2);
  warmRight.rotation.y = -Math.PI / 2;
  warmRight.scale.set(12, 5, 1);

  const rearRim = new THREE.Mesh(rectGeo, coolFillMat);
  rearRim.position.set(0, 3.5, -9);
  rearRim.scale.set(14, 4, 1);

  const floorBounce = new THREE.Mesh(rectGeo, floorBounceMat);
  floorBounce.position.set(0, -6, 0);
  floorBounce.rotation.x = -Math.PI / 2;
  floorBounce.scale.set(22, 22, 1);

  envScene.add(overheadSky, frontKey, horizonSpecular, warmLeft, warmRight, rearRim, floorBounce);

  const renderTarget = pmrem.fromScene(envScene, 0.03);

  rectGeo.dispose();
  skyMat.dispose();
  warmMat.dispose();
  coolFillMat.dispose();
  floorBounceMat.dispose();
  pmrem.dispose();

  return {
    texture: renderTarget.texture,
    dispose: () => renderTarget.dispose(),
  };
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
  const canvasRef = useRef<HTMLCanvasElement>(null);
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
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion = prefersReducedMotionRef.current;
    const TRANSITION_DURATION_MS = reducedMotion ? 180 : 480;

    let renderer: THREE.WebGLRenderer | null = null;
    let envMap: { texture: THREE.Texture; dispose: () => void } | null = null;
    let heroPrimary: ReturnType<typeof buildTaitonHeroAssembly> | null = null;
    let heroMirror: ReturnType<typeof buildTaitonHeroAssembly> | null = null;
    let stage: ReturnType<typeof buildValmoraHallAndCloth> | null = null;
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
      const isBalancedTier = qualityTier === 'balanced';
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: isBalancedTier ? 'default' : 'high-performance',
      });

      const maxDpr = qualityTier === 'ultra' ? 2.0 : qualityTier === 'high' ? 1.45 : 1.15;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.24;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.shadowMap.autoUpdate = false;

      const deviceMaxAniso = renderer.capabilities.getMaxAnisotropy?.() ?? 1;
      const stageAnisotropy =
        qualityTier === 'ultra'
          ? Math.min(8, deviceMaxAniso)
          : qualityTier === 'high'
            ? Math.min(4, deviceMaxAniso)
            : 1;

      scene = new THREE.Scene();
      scene.background = new THREE.Color('#050608');
      scene.fog = new THREE.FogExp2('#06080C', 0.028);

      envMap = createShowroomEnvMap(renderer);
      scene.environment = envMap.texture;

      camera = new THREE.PerspectiveCamera(44, 1, 0.2, 80);

      // 1. Upgraded PBR 3D TAITON Hero Sculpture + Contact Shadow + Mirror Reflection
      heroPrimary = buildTaitonHeroAssembly(true);
      heroMirror = buildTaitonHeroAssembly(false);
      heroMirror.group.scale.y = -1;
      heroMirror.group.position.y = -0.004;
      scene.add(heroPrimary.group);
      scene.add(heroMirror.group);

      // 2. Adaptive Ultra / High / Balanced Luxury Atrium, PBR Veined Marble & 3D Silk Cloth
      stage = buildValmoraHallAndCloth(qualityTier, stageAnisotropy);
      clothMirror = new THREE.Mesh(stage.mirrorGeometry, stage.clothMesh.material);
      clothMirror.scale.y = -1;
      clothMirror.position.y = -0.002;
      clothMirror.frustumCulled = false;
      clothMirror.renderOrder = 1;

      scene.add(stage.hallGroup);
      scene.add(stage.clothMesh);
      scene.add(clothMirror);

      // 3. Calibrated Showroom Lighting (Static shadow depth pass computed once at init)
      const ambient = new THREE.AmbientLight('#BCD3EE', 0.42);
      overheadSpot = new THREE.SpotLight('#F5F9FF', 175, 36, Math.PI * 0.25, 0.72, 1.42);
      overheadSpot.position.set(0.2, 11.5, 1.4);
      overheadSpot.castShadow = true;
      const shadowSize = qualityTier === 'ultra' ? 2048 : 512;
      overheadSpot.shadow.mapSize.set(shadowSize, shadowSize);
      overheadSpot.shadow.bias = -0.00022;

      const leftWarmLight = new THREE.PointLight('#FF9C40', 42, 22, 1.7);
      leftWarmLight.position.set(-7.5, 2.8, -5.5);

      const rightWarmLight = new THREE.PointLight('#FFA44A', 42, 22, 1.7);
      rightWarmLight.position.set(7.5, 2.8, -5.5);

      const frontHeroFill = new THREE.DirectionalLight('#F2F7FF', 2.45);
      frontHeroFill.position.set(0.4, 2.4, 10.2);

      scene.add(ambient, overheadSpot, leftWarmLight, rightWarmLight, frontHeroFill);

      renderer.shadowMap.needsUpdate = true;
      syncSize();
      updateCameraOneWay(dampedRevealRef.current, forwardPushRef.current);
      renderer.render(scene, camera);
      needsRender = false;
    } catch {
      wakeRenderLoopRef.current = null;
      heroPrimary?.dispose();
      heroMirror?.dispose();
      stage?.dispose();
      envMap?.dispose();
      renderer?.dispose();
      setUseCanvasFallback(true);
      return;
    }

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
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      heroPrimary?.dispose();
      heroMirror?.dispose();
      stage?.dispose();
      envMap?.dispose();
      renderer?.dispose();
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
        <canvas
          ref={canvasRef}
          aria-label="TAITON 3D Brand Unveiling"
          className="block h-full w-full"
        />
      )}
      <div
        ref={transitionVeilRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#EAF6FF] opacity-0"
      />
    </div>
  );
}
