import { useEffect, useRef, useState, type RefObject } from 'react';
import * as THREE from 'three';
import waveArtworkUrl from '../assets/wave-backdrop.jpg';

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec2 uMouse;
  uniform vec2 uTrailMouse;
  uniform vec2 uVelocity;
  uniform float uActivity;
  uniform float uPlaneAspect;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying float vElevation;

  float computeElevation(vec2 uv) {
    vec2 aspectScale = vec2(uPlaneAspect, 1.0);
    vec2 diffPrimary = (uv - uMouse) * aspectScale;
    vec2 diffTrail = (uv - uTrailMouse) * aspectScale;

    float distPrimary = length(diffPrimary);
    float distTrail = length(diffTrail);

    float edgeMask =
      smoothstep(0.0, 0.08, uv.x) *
      smoothstep(1.0, 0.92, uv.x) *
      smoothstep(0.0, 0.08, uv.y) *
      smoothstep(1.0, 0.92, uv.y);

    float primaryFalloff = exp(-distPrimary * distPrimary * 7.0);
    float speedMag = clamp(length(uVelocity), 0.0, 2.2);
    float directionalPush = dot(diffPrimary, uVelocity) * exp(-distPrimary * distPrimary * 5.8);

    float ripplePhase = distPrimary * 21.0 - uTime * 3.8;
    float primaryRipple = sin(ripplePhase) * exp(-distPrimary * 5.0) * (0.017 + speedMag * 0.015);

    float secondaryFalloff = exp(-distTrail * distTrail * 2.5);
    float secondarySwell =
      sin(distTrail * 12.0 - uTime * 2.4 + uv.x * 3.0) *
      secondaryFalloff *
      0.015;

    float primaryLift = primaryFalloff * (0.07 + speedMag * 0.032) + directionalPush * 0.048 + primaryRipple;
    return (primaryLift + secondarySwell) * uActivity * edgeMask;
  }

  void main() {
    vUv = uv;

    float elev = computeElevation(uv);
    float eps = 0.008;
    float elevRight = computeElevation(uv + vec2(eps, 0.0));
    float elevUp = computeElevation(uv + vec2(0.0, eps));

    vec3 displaced = vec3(position.x, position.y, position.z + elev);

    float dx = (elevRight - elev) / (eps * max(uPlaneAspect, 0.5));
    float dy = (elevUp - elev) / eps;
    vNormal = normalize(vec3(-dx * 1.45, -dy * 1.45, 1.0));
    vElevation = elev;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTexture;
  uniform float uPlaneAspect;
  uniform float uTexAspect;
  uniform float uActivity;
  uniform float uEntryReveal;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying float vElevation;

  vec2 computeCoverUv(vec2 uv, float containerAspect, float imageAspect) {
    vec2 scale = vec2(1.0);
    if (containerAspect > imageAspect) {
      scale.y = imageAspect / containerAspect;
    } else {
      scale.x = containerAspect / imageAspect;
    }
    return (uv - 0.5) * scale + 0.5;
  }

  void main() {
    vec2 coverUv = computeCoverUv(vUv, uPlaneAspect, uTexAspect);

    vec2 refractedUv = clamp(
      coverUv + vNormal.xy * (0.015 * uActivity),
      vec2(0.001),
      vec2(0.999)
    );

    vec4 texColor = texture2D(uTexture, refractedUv);

    vec3 lightDir = normalize(vec3(-0.35, 0.55, 0.75));
    float diff = clamp(dot(vNormal, lightDir), 0.0, 1.0);
    float restDiff = clamp(lightDir.z, 0.0, 1.0);
    float lightingDelta = (diff - restDiff) * 0.24 * uActivity;

    vec3 viewDir = vec3(0.0, 0.0, 1.0);
    vec3 halfVec = normalize(lightDir + viewDir);
    float spec = pow(max(dot(vNormal, halfVec), 0.0), 22.0) * 0.06 * uActivity;

    vec3 shaded = clamp(texColor.rgb * (1.0 + lightingDelta) + vec3(spec) + vElevation * 0.14 * uActivity, 0.0, 1.0);

    // During hero-to-3D forward camera entry, feather perimeter into deep backdrop so no edges clip;
    // at settled resting position (uEntryReveal == 1.0), edgeMask evaluates to 1.0 (zero modification).
    float borderFade =
      smoothstep(0.0, 0.14, vUv.x) *
      smoothstep(1.0, 0.86, vUv.x) *
      smoothstep(0.0, 0.14, vUv.y) *
      smoothstep(1.0, 0.86, vUv.y);
    float perimeterBlend = mix(borderFade, 1.0, uEntryReveal);
    vec3 finalRgb = mix(vec3(0.027, 0.043, 0.063), shaded, perimeterBlend);

    gl_FragColor = vec4(finalRgb, texColor.a);
    #include <colorspace_fragment>
  }
`;

interface InteractiveWaveSectionProps {
  heroRef: RefObject<HTMLElement | null>;
}

function getHeroTransitionProgress(heroEl: HTMLElement | null): number {
  if (typeof window === 'undefined') return 0;
  const heroHeight = heroEl ? Math.max(heroEl.offsetHeight, 380) : Math.max(window.innerHeight * 0.75, 380);
  return THREE.MathUtils.clamp(window.scrollY / heroHeight, 0, 1);
}

export function InteractiveWaveSection({ heroRef }: InteractiveWaveSectionProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [useStaticFallback, setUseStaticFallback] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches) {
      setUseStaticFallback(true);
      return;
    }

    const layerEl = layerRef.current;
    const canvasEl = canvasRef.current;
    if (!layerEl || !canvasEl) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvasEl,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setUseStaticFallback(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#070B10');

    const finalFov = 32;
    const startFov = 36;
    const finalCamZ = 2.8;
    const startCamZ = 3.55;

    const initialW = Math.max(layerEl.clientWidth, 1);
    const initialH = Math.max(layerEl.clientHeight, 1);
    const camera = new THREE.PerspectiveCamera(startFov, initialW / initialH, 0.1, 12);
    camera.position.set(0, -0.12, startCamZ);

    const isNarrow = initialW < 768;
    const geometry = new THREE.PlaneGeometry(1, 1, isNarrow ? 96 : 160, isNarrow ? 64 : 96);

    const uniforms = {
      uTexture: { value: null as THREE.Texture | null },
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uTrailMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uVelocity: { value: new THREE.Vector2(0, 0) },
      uActivity: { value: 0 },
      uPlaneAspect: { value: initialW / initialH },
      uTexAspect: { value: 1024 / 573 },
      uEntryReveal: { value: 0 },
    };

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
    });

    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    const updateSize = () => {
      const w = Math.max(layerEl.clientWidth, 1);
      const h = Math.max(layerEl.clientHeight, 1);
      const aspect = w / h;

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);

      camera.aspect = aspect;
      camera.updateProjectionMatrix();

      // Size plane to match exact final settled camera view (finalCamZ / finalFov)
      const frustumH = 2 * Math.tan(THREE.MathUtils.degToRad(finalFov) * 0.5) * finalCamZ;
      const frustumW = frustumH * aspect;
      mesh.scale.set(frustumW, frustumH, 1);
      uniforms.uPlaneAspect.value = aspect;
    };

    updateSize();

    let targetScrollProgress = getHeroTransitionProgress(heroRef.current);
    let currentScrollProgress = targetScrollProgress;

    const applyCameraFromProgress = (rawProgress: number) => {
      const p = THREE.MathUtils.clamp(rawProgress, 0, 1);
      const eased = 1 - Math.pow(1 - p, 3);

      camera.position.z = THREE.MathUtils.lerp(startCamZ, finalCamZ, eased);
      camera.position.y = THREE.MathUtils.lerp(-0.12, 0, eased);
      camera.rotation.x = THREE.MathUtils.lerp(0.045, 0, eased);

      const nextFov = THREE.MathUtils.lerp(startFov, finalFov, eased);
      if (Math.abs(camera.fov - nextFov) > 0.005) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }

      uniforms.uEntryReveal.value = eased;

      // Gradually reveal the fixed 3D wave layer as the user scrolls down out of the hero
      const layerOpacity = THREE.MathUtils.smoothstep(p, 0.02, 0.52);
      layerEl.style.opacity = layerOpacity.toFixed(4);
      layerEl.style.visibility = layerOpacity > 0.002 ? 'visible' : 'hidden';
    };

    applyCameraFromProgress(currentScrollProgress);

    const targetMouse = new THREE.Vector2(0.5, 0.5);
    const prevMouse = new THREE.Vector2(0.5, 0.5);
    const targetVelocity = new THREE.Vector2(0, 0);
    let targetActivity = 0;
    let isPointerInside = false;
    let lastMoveTime = 0;
    let rafId: number | null = null;
    let lastFrameTime = performance.now();

    const renderSingleFrame = () => {
      renderer.render(scene, camera);
    };

    const animate = (now: number) => {
      rafId = null;

      const dt = Math.min((now - lastFrameTime) * 0.001, 0.05);
      lastFrameTime = now;
      uniforms.uTime.value += dt;

      // Smooth damped hero-to-3D forward camera travel; stops once at 1.0
      const scrollLerp = 1 - Math.exp(-dt * 8.5);
      currentScrollProgress += (targetScrollProgress - currentScrollProgress) * scrollLerp;
      if (Math.abs(targetScrollProgress - currentScrollProgress) < 0.0004) {
        currentScrollProgress = targetScrollProgress;
      }
      applyCameraFromProgress(currentScrollProgress);

      const timeSinceMove = now - lastMoveTime;
      if (!isPointerInside || timeSinceMove > 140) {
        targetActivity = 0;
        targetVelocity.set(0, 0);
      }

      const mouseLerp = 1 - Math.exp(-dt * 9.5);
      const trailLerp = 1 - Math.exp(-dt * 3.8);
      const velLerp = 1 - Math.exp(-dt * 7.5);
      const actLerp =
        targetActivity > uniforms.uActivity.value
          ? 1 - Math.exp(-dt * 10.0)
          : 1 - Math.exp(-dt * 2.4);

      uniforms.uMouse.value.lerp(targetMouse, mouseLerp);
      uniforms.uTrailMouse.value.lerp(uniforms.uMouse.value, trailLerp);
      uniforms.uVelocity.value.lerp(targetVelocity, velLerp);
      uniforms.uActivity.value += (targetActivity - uniforms.uActivity.value) * actLerp;

      if (uniforms.uActivity.value < 0.0008 && targetActivity === 0) {
        uniforms.uActivity.value = 0;
        uniforms.uVelocity.value.set(0, 0);
      }

      renderer.render(scene, camera);

      const cameraSettling = Math.abs(targetScrollProgress - currentScrollProgress) > 0.0004;
      const surfaceSettling =
        uniforms.uActivity.value > 0.0008 ||
        uniforms.uVelocity.value.lengthSq() > 0.00001 ||
        targetActivity > 0;

      if (cameraSettling || surfaceSettling) {
        rafId = window.requestAnimationFrame(animate);
      }
    };

    const scheduleRender = () => {
      if (rafId === null) {
        lastFrameTime = performance.now();
        rafId = window.requestAnimationFrame(animate);
      }
    };

    const textureLoader = new THREE.TextureLoader();
    const texture = textureLoader.load(waveArtworkUrl, (loadedTex) => {
      if (loadedTex.image && loadedTex.image.width && loadedTex.image.height) {
        uniforms.uTexAspect.value = loadedTex.image.width / loadedTex.image.height;
      }
      renderSingleFrame();
    });
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    uniforms.uTexture.value = texture;

    const onScroll = () => {
      const next = getHeroTransitionProgress(heroRef.current);
      if (Math.abs(next - targetScrollProgress) > 0.0002) {
        targetScrollProgress = next;
        scheduleRender();
      }
    };

    const updatePointerFromClient = (clientX: number, clientY: number) => {
      const heroRect = heroRef.current?.getBoundingClientRect();
      // Only deform background wave once cursor is below hero banner (or after camera entered 3D background)
      const waveTopBound = heroRect ? Math.max(0, heroRect.bottom) : 0;
      const rect = layerEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const insideWaveView =
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= Math.max(rect.top, waveTopBound) &&
        clientY <= rect.bottom;

      if (!insideWaveView) {
        if (isPointerInside) {
          isPointerInside = false;
          targetActivity = 0;
          targetVelocity.set(0, 0);
          scheduleRender();
        }
        return;
      }

      const nx = THREE.MathUtils.clamp((clientX - rect.left) / rect.width, 0, 1);
      const ny = THREE.MathUtils.clamp(1 - (clientY - rect.top) / rect.height, 0, 1);

      if (!isPointerInside) {
        uniforms.uMouse.value.set(nx, ny);
        uniforms.uTrailMouse.value.set(nx, ny);
        prevMouse.set(nx, ny);
        isPointerInside = true;
      }

      const dx = nx - prevMouse.x;
      const dy = ny - prevMouse.y;
      prevMouse.set(nx, ny);
      targetMouse.set(nx, ny);

      if (Math.abs(dx) + Math.abs(dy) > 0.0002) {
        targetVelocity.set(
          THREE.MathUtils.clamp(dx * 32, -2.0, 2.0),
          THREE.MathUtils.clamp(dy * 32, -2.0, 2.0)
        );
        targetActivity = 1;
        lastMoveTime = performance.now();
      }

      scheduleRender();
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointerFromClient(e.clientX, e.clientY);
    };

    const onPointerLeave = () => {
      isPointerInside = false;
      targetActivity = 0;
      targetVelocity.set(0, 0);
      scheduleRender();
    };

    const onTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      isPointerInside = false;
      updatePointerFromClient(touch.clientX, touch.clientY);
    };

    const onTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      updatePointerFromClient(touch.clientX, touch.clientY);
    };

    const onTouchEnd = () => {
      onPointerLeave();
    };

    const resizeObserver = new ResizeObserver(() => {
      updateSize();
      targetScrollProgress = getHeroTransitionProgress(heroRef.current);
      renderSingleFrame();
    });
    resizeObserver.observe(layerEl);

    const onReducedMotionChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setUseStaticFallback(true);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    motionQuery.addEventListener('change', onReducedMotionChange);

    renderSingleFrame();

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      motionQuery.removeEventListener('change', onReducedMotionChange);
      geometry.dispose();
      material.dispose();
      texture.dispose();
      renderer.dispose();
    };
  }, [heroRef, useStaticFallback]);

  useEffect(() => {
    if (!useStaticFallback || typeof window === 'undefined') return;
    const layerEl = layerRef.current;
    if (!layerEl) return;

    const syncStaticOpacity = () => {
      const p = getHeroTransitionProgress(heroRef.current);
      const opacity = THREE.MathUtils.smoothstep(p, 0.02, 0.52);
      layerEl.style.opacity = opacity.toFixed(4);
      layerEl.style.visibility = opacity > 0.002 ? 'visible' : 'hidden';
    };

    syncStaticOpacity();
    window.addEventListener('scroll', syncStaticOpacity, { passive: true });
    window.addEventListener('resize', syncStaticOpacity, { passive: true });
    return () => {
      window.removeEventListener('scroll', syncStaticOpacity);
      window.removeEventListener('resize', syncStaticOpacity);
    };
  }, [heroRef, useStaticFallback]);

  return (
    <div
      ref={layerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#070B10]"
      style={{ opacity: 0, visibility: 'hidden' }}
    >
      {useStaticFallback ? (
        <img
          src={waveArtworkUrl}
          alt=""
          className="h-full w-full select-none object-cover object-center"
          draggable={false}
        />
      ) : (
        <canvas ref={canvasRef} className="block h-full w-full" />
      )}
    </div>
  );
}
