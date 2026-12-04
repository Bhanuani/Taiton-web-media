import { useEffect, useRef, useState, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';
import waveArtworkUrl from '../assets/wave-backdrop.jpg';

gsap.registerPlugin(ScrollTrigger);

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec2 uMouse;
  uniform vec2 uTrailMouse;
  uniform vec2 uVelocity;
  uniform float uActivity;
  uniform float uPlaneAspect;
  uniform float uEntryDepth;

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
    float cursorWave = (primaryLift + secondarySwell) * uActivity * edgeMask;

    // Subtle 3D terrain curvature visible during the forward camera flight; settles to 0 at rest
    float entryTopography =
      (sin(uv.x * 3.14159265) * 0.26 + cos(uv.y * 4.4 + uv.x * 2.8) * 0.14) *
      uEntryDepth *
      edgeMask;

    return cursorWave + entryTopography;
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

    // Feather perimeter cleanly during camera approach so the 3D wave emerges from deep navy without box edges;
    // at settled landing (uEntryReveal == 1.0), perimeterBlend is 1.0 (full uncropped original artwork).
    float borderFade =
      smoothstep(0.0, 0.18, vUv.x) *
      smoothstep(1.0, 0.82, vUv.x) *
      smoothstep(0.0, 0.18, vUv.y) *
      smoothstep(1.0, 0.82, vUv.y);
    float perimeterBlend = mix(borderFade, 1.0, uEntryReveal);
    vec3 finalRgb = mix(vec3(0.024, 0.036, 0.059), shaded, perimeterBlend);

    gl_FragColor = vec4(finalRgb, texColor.a);
    #include <colorspace_fragment>
  }
`;

interface InteractiveWaveSectionProps {
  heroRef: RefObject<HTMLElement | null>;
}

function computeStaticProgress(heroEl: HTMLElement | null): number {
  if (typeof window === 'undefined') return 0;
  const heroHeight = heroEl ? Math.max(heroEl.offsetHeight, 380) : Math.max(window.innerHeight * 0.75, 380);
  return THREE.MathUtils.clamp(window.scrollY / (heroHeight + 220), 0, 1);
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
    scene.background = new THREE.Color('#06090F');

    const startFov = 44;
    const finalFov = 32;
    const startPos = new THREE.Vector3(-0.42, -0.58, 5.15);
    const finalPos = new THREE.Vector3(0, 0, 2.8);
    const startTarget = new THREE.Vector3(0.28, 0.22, -0.35);
    const finalTarget = new THREE.Vector3(0, 0, 0);
    const camTarget = new THREE.Vector3().copy(startTarget);

    const initialW = Math.max(layerEl.clientWidth, 1);
    const initialH = Math.max(layerEl.clientHeight, 1);
    const camera = new THREE.PerspectiveCamera(startFov, initialW / initialH, 0.1, 16);
    camera.position.copy(startPos);
    camera.lookAt(camTarget);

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
      uEntryDepth: { value: 1 },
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

      // Match mesh dimensions to final settled camera (finalPos / finalFov)
      const frustumH = 2 * Math.tan(THREE.MathUtils.degToRad(finalFov) * 0.5) * finalPos.z;
      const frustumW = frustumH * aspect;
      mesh.scale.set(frustumW, frustumH, 1);
      uniforms.uPlaneAspect.value = aspect;
    };

    updateSize();

    // Scroll-scrubbed progress via GSAP ScrollTrigger + smooth exponential damping in animate()
    let targetScrollP = computeStaticProgress(heroRef.current);
    let currentScrollP = targetScrollP;

    const applyCameraFromScroll = (rawProgress: number) => {
      const p = THREE.MathUtils.clamp(rawProgress, 0, 1);
      // Delay camera arrival smoothly so the majority of forward travel happens while the 3D scene is visible
      const camPhase = THREE.MathUtils.clamp((p - 0.08) / 0.92, 0, 1);
      const easedCam = camPhase * camPhase * (3 - 2 * camPhase);

      camera.position.lerpVectors(startPos, finalPos, easedCam);
      camTarget.lerpVectors(startTarget, finalTarget, easedCam);
      camera.lookAt(camTarget);

      const nextFov = THREE.MathUtils.lerp(startFov, finalFov, easedCam);
      if (Math.abs(camera.fov - nextFov) > 0.005) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }

      uniforms.uEntryReveal.value = THREE.MathUtils.smoothstep(easedCam, 0.35, 1.0);
      uniforms.uEntryDepth.value = 1 - easedCam;

      const layerOpacity = THREE.MathUtils.smoothstep(p, 0.02, 0.3);
      layerEl.style.opacity = layerOpacity.toFixed(4);
      layerEl.style.visibility = layerOpacity > 0.002 ? 'visible' : 'hidden';
    };

    applyCameraFromScroll(currentScrollP);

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

      const scrollLerp = 1 - Math.exp(-dt * 6.8);
      currentScrollP += (targetScrollP - currentScrollP) * scrollLerp;
      if (Math.abs(targetScrollP - currentScrollP) < 0.0005) {
        currentScrollP = targetScrollP;
      }
      applyCameraFromScroll(currentScrollP);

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

      const cameraSettling = Math.abs(targetScrollP - currentScrollP) > 0.0005;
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

    const heroEl = heroRef.current;
    const scrollTriggerInstance = heroEl
      ? ScrollTrigger.create({
          trigger: heroEl,
          start: 'top top',
          end: () => `+=${Math.max(heroEl.offsetHeight + 220, 560)}`,
          scrub: true,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            targetScrollP = self.progress;
            scheduleRender();
          },
          onLeave: () => {
            targetScrollP = 1;
            scheduleRender();
          },
          onLeaveBack: () => {
            targetScrollP = 0;
            scheduleRender();
          },
        })
      : null;

    if (scrollTriggerInstance) {
      targetScrollP = scrollTriggerInstance.progress;
      currentScrollP = targetScrollP;
      applyCameraFromScroll(currentScrollP);
    }

    const onWindowScroll = () => {
      if (window.scrollY <= 1 && targetScrollP !== 0) {
        targetScrollP = 0;
        scheduleRender();
      }
    };

    const updatePointerFromClient = (clientX: number, clientY: number) => {
      const heroRect = heroRef.current?.getBoundingClientRect();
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
      ScrollTrigger.refresh();
      targetScrollP = scrollTriggerInstance
        ? scrollTriggerInstance.progress
        : computeStaticProgress(heroEl);
      scheduleRender();
    });
    resizeObserver.observe(layerEl);

    const onReducedMotionChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setUseStaticFallback(true);
      }
    };

    window.addEventListener('scroll', onWindowScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    motionQuery.addEventListener('change', onReducedMotionChange);

    renderSingleFrame();

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      scrollTriggerInstance?.kill();
      resizeObserver.disconnect();
      window.removeEventListener('scroll', onWindowScroll);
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
      const p = computeStaticProgress(heroRef.current);
      const opacity = THREE.MathUtils.smoothstep(p, 0.02, 0.3);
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
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#06090F]"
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
