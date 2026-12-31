import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import type { ProductRecord } from '../domain/catalogModels';
import {
  imageStorageAdapter,
  SAFE_FALLBACK_PLACEHOLDER,
} from '../services/storage/imageStorageAdapter';

export interface OriginCardRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ShopCircularCarouselTransitionProps {
  selectedProduct: ProductRecord;
  categoryProducts: ProductRecord[];
  originRect?: OriginCardRect | null;
  onReadyForDetail: () => void;
  onComplete: () => void;
  onCancel: () => void;
  onWebGLUnavailable: () => void;
}

const MAX_CAROUSEL_CARDS = 8;
const RING_DURATION_MS = 560;
const DETAIL_MOUNT_MS = 220;
const MORPH_START_MS = 560;
const MORPH_END_MS = 860;
const REVEAL_END_MS = 980;
const MAX_DELTA_MS = 34;

const CARD_W = 0.84;
const CARD_H = 1.52;
const CARD_ASPECT = CARD_W / CARD_H;
const CURVE_RADIUS = 1.18;

const CARD_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CARD_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uDepthShade;
  uniform float uOpacity;
  varying vec2 vUv;

  float roundedBoxSDF(vec2 centerPos, vec2 halfSize, float radius) {
    vec2 q = abs(centerPos) - halfSize + radius;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - radius;
  }

  void main() {
    vec2 aspectPos = vec2((vUv.x - 0.5) * 0.5526, vUv.y - 0.5);
    float d = roundedBoxSDF(aspectPos, vec2(0.2763, 0.50), 0.042);
    float mask = 1.0 - smoothstep(-0.004, 0.004, d);
    if (mask < 0.01) discard;

    if (gl_FrontFacing) {
      vec4 tex = texture2D(uMap, vUv);
      float bottomShade = mix(0.84, 1.0, smoothstep(0.0, 0.24, vUv.y));
      vec3 col = tex.rgb * bottomShade * uDepthShade;
      float border = 1.0 - smoothstep(0.001, 0.006, abs(d));
      col = mix(col, vec3(0.82, 0.91, 0.98) * uDepthShade, border * 0.75);
      gl_FragColor = vec4(col, mask * uOpacity);
    } else {
      vec3 backTop = vec3(0.92, 0.96, 1.00);
      vec3 backBottom = vec3(0.78, 0.88, 0.96);
      vec3 backCol = mix(backBottom, backTop, vUv.y) * uDepthShade;
      gl_FragColor = vec4(backCol, mask * uOpacity * 0.95);
    }
  }
`;

/**
 * Builds up to 8 real products strictly from the selected product's category/filter,
 * placing `selectedProduct` at index 0 so rotation lands it dead-center front.
 */
function buildCategoryRingProducts(
  selectedProduct: ProductRecord,
  categoryProducts: ProductRecord[],
): ProductRecord[] {
  const seen = new Set<string>([selectedProduct.id]);
  const siblings: ProductRecord[] = [];
  for (const item of categoryProducts) {
    if (item.categoryId !== selectedProduct.categoryId) continue;
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    siblings.push(item);
    if (siblings.length >= MAX_CAROUSEL_CARDS - 1) break;
  }
  return [selectedProduct, ...siblings];
}

function createCurvedCardGeometry(
  width: number,
  height: number,
  curveRadius: number,
): THREE.BufferGeometry {
  const geom = new THREE.PlaneGeometry(width, height, 10, 1);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const theta = x / curveRadius;
    pos.setX(i, Math.sin(theta) * curveRadius);
    pos.setZ(i, (Math.cos(theta) - 1) * curveRadius);
  }
  pos.needsUpdate = true;
  return geom;
}

function drawProductCardSurface(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement | null,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  if (!img || !img.naturalWidth || !img.naturalHeight) return;

  const padX = w * 0.05;
  const padY = h * 0.06;
  const boxW = w - padX * 2;
  const boxH = h - padY * 2;
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = boxW / boxH;

  let drawW = boxW;
  let drawH = boxH;
  if (imgRatio > boxRatio) {
    drawH = boxW / imgRatio;
  } else {
    drawW = boxH * imgRatio;
  }
  const drawX = (w - drawW) * 0.5;
  const drawY = (h - drawH) * 0.5;
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
}

interface PooledCarouselSlot {
  offscreen: HTMLCanvasElement;
  tex: THREE.CanvasTexture;
  mat: THREE.ShaderMaterial;
  mesh: THREE.Mesh;
}

interface CarouselWebGLPool {
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  carouselGroup: THREE.Group;
  sharedGeo: THREE.BufferGeometry;
  slots: PooledCarouselSlot[];
  sessionToken: number;
  activeContextLostHandler: ((e: Event) => void) | null;
}

let sharedCarouselPool: CarouselWebGLPool | null = null;
let sharedCarouselActiveCount = 0;

function disposeCarouselPool(): void {
  const pool = sharedCarouselPool;
  if (!pool) return;
  sharedCarouselPool = null;
  pool.sessionToken += 1;
  if (pool.activeContextLostHandler) {
    pool.canvas.removeEventListener('webglcontextlost', pool.activeContextLostHandler);
    pool.activeContextLostHandler = null;
  }
  pool.sharedGeo.dispose();
  for (const slot of pool.slots) {
    slot.mat.dispose();
    slot.tex.dispose();
  }
  pool.renderer.dispose();
  if (pool.canvas.parentNode) {
    pool.canvas.parentNode.removeChild(pool.canvas);
  }
}

function getOrCreateCarouselPool(): CarouselWebGLPool | null {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;
  if (sharedCarouselPool) return sharedCarouselPool;

  const canvas = document.createElement('canvas');
  canvas.className = 'block h-full w-full';

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(54, 1, 0.1, 40);
  camera.position.set(0, 0, 5);
  camera.lookAt(0, 0, 0);

  const sharedGeo = createCurvedCardGeometry(CARD_W, CARD_H, CURVE_RADIUS);
  const carouselGroup = new THREE.Group();
  scene.add(carouselGroup);

  const vpW = window.innerWidth || 390;
  const cardTexW = vpW < 768 ? 192 : 320;
  const cardTexH = Math.round(cardTexW / CARD_ASPECT);

  const slots: PooledCarouselSlot[] = [];
  for (let i = 0; i < MAX_CAROUSEL_CARDS; i++) {
    const offscreen = document.createElement('canvas');
    offscreen.width = cardTexW;
    offscreen.height = cardTexH;
    drawProductCardSurface(offscreen, null);

    const tex = new THREE.CanvasTexture(offscreen);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;

    const mat = new THREE.ShaderMaterial({
      vertexShader: CARD_VERTEX_SHADER,
      fragmentShader: CARD_FRAGMENT_SHADER,
      uniforms: {
        uMap: { value: tex },
        uDepthShade: { value: 1.0 },
        uOpacity: { value: 1.0 },
      },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: true,
    });

    const mesh = new THREE.Mesh(sharedGeo, mat);
    mesh.visible = false;
    carouselGroup.add(mesh);
    slots.push({ offscreen, tex, mat, mesh });
  }

  // Pre-compile GLSL shader once outside interaction frames
  try {
    renderer.setSize(Math.max(1, vpW), Math.max(1, window.innerHeight || 844), false);
    renderer.compile(scene, camera);
  } catch {
    // Ignore pre-compile fallback; render will compile normally
  }

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    const currentHandler = sharedCarouselPool?.activeContextLostHandler;
    disposeCarouselPool();
    currentHandler?.(e);
  });

  sharedCarouselPool = {
    canvas,
    renderer,
    scene,
    camera,
    carouselGroup,
    sharedGeo,
    slots,
    sessionToken: 0,
    activeContextLostHandler: null,
  };
  return sharedCarouselPool;
}

/**
 * Safely warms the pooled WebGLRenderer, curved geometry, and shader program while Shop
 * or Category screens are idle so tapping a product card never incurs a 150ms compile spike.
 */
export function warmShopCircularCarousel(): void {
  try {
    void getOrCreateCarouselPool();
  } catch {
    // WebGL unavailable; handled cleanly on product tap
  }
}

/**
 * Releases the pooled WebGL context and GPU textures when returning from Shop to Home,
 * reclaiming GL/EGL memory cleanly unless a carousel transition is actively executing.
 */
export function releaseShopCarouselPool(): void {
  if (sharedCarouselActiveCount > 0) return;
  disposeCarouselPool();
}

function easeInOutQuart(t: number): number {
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Reusable 3D Circular Product Carousel Transition -> Continuous Handoff to ProductDetailScreen.
 * Uses a single temporary WebGLRenderer and disposes all GPU resources immediately upon completion.
 */
export function ShopCircularCarouselTransition({
  selectedProduct,
  categoryProducts,
  originRect = null,
  onReadyForDetail,
  onComplete,
  onCancel,
  onWebGLUnavailable,
}: ShopCircularCarouselTransitionProps) {
  const backdropRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const morphCardRef = useRef<HTMLDivElement>(null);

  const callbacksRef = useRef({
    onReadyForDetail,
    onComplete,
    onCancel,
    onWebGLUnavailable,
  });
  callbacksRef.current = {
    onReadyForDetail,
    onComplete,
    onCancel,
    onWebGLUnavailable,
  };

  const originRectRef = useRef(originRect);
  originRectRef.current = originRect;

  const [ringProducts] = useState(() =>
    buildCategoryRingProducts(selectedProduct, categoryProducts),
  );

  const primaryImageUrl = imageStorageAdapter.resolveImageUrl(
    selectedProduct.mediaUrl || selectedProduct.thumbnail,
    SAFE_FALLBACK_PLACEHOLDER,
  );

  useEffect(() => {
    const handleAndroidBack = (e: Event) => {
      e.preventDefault();
      callbacksRef.current.onCancel();
    };
    window.addEventListener('taiton:android-back', handleAndroidBack);
    return () => {
      window.removeEventListener('taiton:android-back', handleAndroidBack);
    };
  }, []);

  useEffect(() => {
    const canvasHost = canvasHostRef.current;
    const backdrop = backdropRef.current;
    const morphCard = morphCardRef.current;
    if (!canvasHost || !backdrop || !morphCard) return;

    const pool = getOrCreateCarouselPool();
    if (!pool) {
      callbacksRef.current.onWebGLUnavailable();
      return;
    }

    const sessionToken = ++pool.sessionToken;
    sharedCarouselActiveCount += 1;
    const { canvas, renderer, scene, camera, carouselGroup, slots } = pool;

    if (canvas.parentNode !== canvasHost) {
      canvasHost.appendChild(canvas);
    }

    const fovDeg = 54;
    const n = ringProducts.length;
    const radius = n <= 1 ? 0.01 : n <= 3 ? 0.78 : n <= 5 ? 0.94 : 1.08;

    const pendingCardDraws: Array<{ slot: PooledCarouselSlot; img: HTMLImageElement }> = [];
    const cardEntries: Array<{
      mesh: THREE.Mesh;
      mat: THREE.ShaderMaterial;
      localAngle: number;
    }> = [];
    const worldVec = new THREE.Vector3();
    const projTopLeft = new THREE.Vector3();
    const projBottomRight = new THREE.Vector3();
    let disposed = false;

    const isStale = () => disposed || pool.sessionToken !== sessionToken;

    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      if (i >= n) {
        slot.mesh.visible = false;
        continue;
      }

      slot.mesh.visible = true;
      slot.mat.uniforms.uDepthShade.value = 1.0;
      slot.mat.uniforms.uOpacity.value = 1.0;

      const localAngle = n === 1 ? 0 : (i / n) * Math.PI * 2;
      if (n === 1) {
        slot.mesh.position.set(0, 0, 0);
        slot.mesh.rotation.y = 0;
      } else {
        slot.mesh.position.set(Math.sin(localAngle) * radius, 0, Math.cos(localAngle) * radius);
        slot.mesh.rotation.y = localAngle;
      }
      cardEntries.push({ mesh: slot.mesh, mat: slot.mat, localAngle });

      // Reset slot surface cheaply; card 0 draws immediately if cached, siblings stagger across early rAF frames
      drawProductCardSurface(slot.offscreen, null);
      if (i > 0) {
        slot.tex.needsUpdate = true;
      }

      const prod = ringProducts[i];
      const src = imageStorageAdapter.resolveImageUrl(
        prod.thumbnail || prod.mediaUrl,
        SAFE_FALLBACK_PLACEHOLDER,
      );
      const img = new window.Image();
      img.decoding = 'async';
      img.onload = () => {
        if (isStale()) return;
        pendingCardDraws.push({ slot, img });
      };
      img.onerror = () => {
        if (isStale() || img.src === SAFE_FALLBACK_PLACEHOLDER) return;
        img.src = SAFE_FALLBACK_PLACEHOLDER;
      };
      img.src = src;
      if (img.complete && img.naturalWidth > 0) {
        if (i === 0) {
          drawProductCardSurface(slot.offscreen, img);
          slot.tex.needsUpdate = true;
        } else {
          pendingCardDraws.push({ slot, img });
        }
      } else {
        if (i === 0) {
          slot.tex.needsUpdate = true;
        }
        if (typeof img.decode === 'function') {
          void img.decode().catch(() => {});
        }
      }
    }

    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5));
    let camStartZ = 6.2;
    let camEndZ = 2.9;
    let vpW = Math.max(1, window.innerWidth);
    let vpH = Math.max(1, window.innerHeight);

    const syncSize = () => {
      if (isStale()) return;
      vpW = Math.max(1, window.innerWidth);
      vpH = Math.max(1, window.innerHeight);
      const aspect = vpW / vpH;
      renderer.setSize(vpW, vpH, false);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();

      const clampedAspect = Math.min(aspect, 0.85);
      const halfRingW = n === 1 ? CARD_W * 0.55 : radius + CARD_W * 0.28;
      camStartZ = (halfRingW / 0.82) / (tanHalfFov * clampedAspect);
      const endHalfW = (CARD_W * 0.5) / 0.86;
      camEndZ = (n === 1 ? 0 : radius) + endHalfW / (tanHalfFov * clampedAspect);
    };
    syncSize();
    window.addEventListener('resize', syncSize, { passive: true });

    pool.activeContextLostHandler = () => {
      if (!isStale()) {
        callbacksRef.current.onWebGLUnavailable();
      }
    };

    // Compute normalized screen launch offset from tapped card so transition lifts cleanly from origin
    const initialRect = originRectRef.current;
    const normOriginX = initialRect
      ? ((initialRect.left + initialRect.width * 0.5) / vpW - 0.5) * 1.4
      : 0;
    const normOriginY = initialRect
      ? -((initialRect.top + initialRect.height * 0.5) / vpH - 0.5) * 1.8
      : -0.25;

    const startAngle = n === 1 ? -Math.PI * 0.36 : -Math.PI * 1.38;
    let prevNow = performance.now();
    let elapsed = 0;
    let detailMounted = false;
    let finished = false;
    let rafId = 0;
    let capturedHandoffRect: OriginCardRect | null = null;
    let targetDetailRect: OriginCardRect | null = null;
    let targetHeroImgEl: HTMLImageElement | null = null;
    let targetImgReady = false;
    let lastHeroProbeMs = -100;
    let detailWaitExtraMs = 0;
    let morphBoxInitialized = false;

    const probeTargetHeroOnce = (now: number) => {
      if (targetImgReady && targetDetailRect) return;
      if (now - lastHeroProbeMs < 40) return;
      lastHeroProbeMs = now;

      if (!targetDetailRect) {
        const box = document.querySelector('[data-testid="product-detail-hero-box"]');
        if (!box) return;
        const r = box.getBoundingClientRect();
        if (r.width < 40 || r.height < 40) return;
        targetDetailRect = { left: r.left, top: r.top, width: r.width, height: r.height };
        targetHeroImgEl = box.querySelector('img');
      }

      targetImgReady =
        !targetHeroImgEl || (targetHeroImgEl.complete && targetHeroImgEl.naturalWidth > 0);
    };

    const tick = (now: number) => {
      if (isStale()) return;
      const rawDt = now - prevNow;
      prevNow = now;
      const dt = Math.min(Math.max(rawDt, 0), MAX_DELTA_MS);
      elapsed += dt;

      // Draw & upload at most 2 sibling card canvases per frame during spin to prevent tap frame spikes
      if (pendingCardDraws.length > 0 && elapsed < MORPH_START_MS - 36) {
        let flushed = 0;
        while (pendingCardDraws.length > 0 && flushed < 2) {
          const item = pendingCardDraws.shift();
          if (item) {
            drawProductCardSurface(item.slot.offscreen, item.img);
            item.slot.tex.needsUpdate = true;
            flushed += 1;
          }
        }
      }

      // Mount preloaded ProductDetailScreen quietly underneath while backdrop is opaque
      if (!detailMounted && elapsed >= DETAIL_MOUNT_MS) {
        detailMounted = true;
        callbacksRef.current.onReadyForDetail();
      }

      // Cache hero rect once mounted so rAF never polls getBoundingClientRect every frame
      if (detailMounted) {
        probeTargetHeroOnce(now);
      }
      if (elapsed >= MORPH_END_MS && (!targetDetailRect || !targetImgReady) && detailWaitExtraMs < 360) {
        elapsed = MORPH_END_MS;
        detailWaitExtraMs += dt;
      }

      // 1. Backdrop sky opacity: smooth fade in (0..150ms), solid behind ring, smooth fade out (820..980ms)
      let bgAlpha = 0.98;
      if (elapsed < 150) {
        bgAlpha = easeOutCubic(elapsed / 150) * 0.98;
      } else if (elapsed > 820) {
        const revealT = Math.min(1, (elapsed - 820) / (REVEAL_END_MS - 820));
        bgAlpha = (1 - easeInOutCubic(revealT)) * 0.98;
      }
      backdrop.style.background = `linear-gradient(180deg, rgba(227,242,253,${bgAlpha}) 0%, rgba(242,249,255,${bgAlpha}) 50%, rgba(213,232,245,${bgAlpha}) 100%)`;

      // 2. WebGL 3D circular carousel phase (0..MORPH_START_MS) -> smooth dolly & ring rotation
      if (elapsed <= MORPH_START_MS + 60) {
        const liftT = Math.min(1, elapsed / 220);
        const liftEase = easeOutCubic(liftT);
        carouselGroup.position.set(
          normOriginX * (1 - liftEase),
          normOriginY * (1 - liftEase),
          0,
        );
        carouselGroup.scale.setScalar(THREE.MathUtils.lerp(0.68, 1.0, liftEase));

        const spinT = Math.min(1, elapsed / RING_DURATION_MS);
        carouselGroup.rotation.y = startAngle * (1 - easeInOutQuart(spinT));

        const dollyT = Math.min(1, Math.max(0, (elapsed - 200) / (MORPH_START_MS - 180)));
        const dollyEase = easeInOutCubic(dollyT);
        const camZ = THREE.MathUtils.lerp(camStartZ, camEndZ, dollyEase);
        const camY = THREE.MathUtils.lerp(0.64, 0.0, dollyEase);
        const lookZ = THREE.MathUtils.lerp(0.0, n === 1 ? 0.0 : radius, dollyEase);
        camera.position.set(0, camY, camZ);
        camera.lookAt(0, 0, lookZ);
        camera.updateMatrixWorld();

        for (const entry of cardEntries) {
          if (n === 1) {
            entry.mat.uniforms.uDepthShade.value = 1.0;
            entry.mat.uniforms.uOpacity.value = 1.0;
            continue;
          }
          entry.mesh.getWorldPosition(worldVec);
          const depthNorm = THREE.MathUtils.clamp((worldVec.z + radius) / (2 * radius), 0, 1);
          entry.mat.uniforms.uDepthShade.value = 0.68 + 0.32 * depthNorm;
          const isTarget = entry.localAngle === 0;
          entry.mat.uniforms.uOpacity.value = isTarget ? 1.0 : Math.max(0, 1.0 - dollyEase * 0.92);
        }

        // Capture exact projected screen coordinates of the front-center 3D card right at handoff to morph layer
        if (elapsed >= MORPH_START_MS - 32 && !capturedHandoffRect) {
          const zCard = (n === 1 ? 0 : radius) + carouselGroup.position.z;
          projTopLeft.set(-CARD_W * 0.5, CARD_H * 0.5, zCard).project(camera);
          projBottomRight.set(CARD_W * 0.5, -CARD_H * 0.5, zCard).project(camera);
          const x1 = ((projTopLeft.x + 1) * 0.5) * vpW;
          const y1 = ((1 - projTopLeft.y) * 0.5) * vpH;
          const x2 = ((projBottomRight.x + 1) * 0.5) * vpW;
          const y2 = ((1 - projBottomRight.y) * 0.5) * vpH;
          capturedHandoffRect = {
            left: x1,
            top: y1,
            width: Math.max(80, x2 - x1),
            height: Math.max(100, y2 - y1),
          };
        }

        renderer.render(scene, camera);
      }

      // 3. GPU-composited shared-element morph from 3D front-center card -> cached ProductDetail hero box
      if (elapsed >= MORPH_START_MS) {
        const fromRect: OriginCardRect = capturedHandoffRect ?? {
          left: vpW * 0.08,
          top: vpH * 0.22,
          width: vpW * 0.84,
          height: vpH * 0.56,
        };
        if (!morphBoxInitialized) {
          morphBoxInitialized = true;
          morphCard.style.width = `${fromRect.width}px`;
          morphCard.style.height = `${fromRect.height}px`;
        }
        const toRect: OriginCardRect = targetDetailRect ?? fromRect;
        const morphT = Math.min(1, Math.max(0, (elapsed - MORPH_START_MS) / (MORPH_END_MS - MORPH_START_MS)));
        const morphEase = easeInOutCubic(morphT);

        // Hide WebGL canvas immediately once morph card aligns at front center
        const canvasAlpha = 1 - Math.min(1, (elapsed - MORPH_START_MS) / 55);
        canvas.style.opacity = String(canvasAlpha);

        const curLeft = THREE.MathUtils.lerp(fromRect.left, toRect.left, morphEase);
        const curTop = THREE.MathUtils.lerp(fromRect.top, toRect.top, morphEase);
        const curW = THREE.MathUtils.lerp(fromRect.width, toRect.width, morphEase);
        const curH = THREE.MathUtils.lerp(fromRect.height, toRect.height, morphEase);
        const scaleX = curW / Math.max(1, fromRect.width);
        const scaleY = curH / Math.max(1, fromRect.height);

        let morphOpacity = Math.min(1, (elapsed - MORPH_START_MS) / 45);
        if (elapsed > 870) {
          morphOpacity = Math.max(0, 1 - (elapsed - 870) / (REVEAL_END_MS - 870));
        }

        morphCard.style.opacity = String(morphOpacity);
        morphCard.style.transform = `translate3d(${curLeft}px, ${curTop}px, 0) scale3d(${scaleX}, ${scaleY}, 1)`;
      } else {
        canvas.style.opacity = '1';
        morphCard.style.opacity = '0';
      }

      if (elapsed >= REVEAL_END_MS && !finished) {
        finished = true;
        callbacksRef.current.onComplete();
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      sharedCarouselActiveCount = Math.max(0, sharedCarouselActiveCount - 1);
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncSize);
      if (pool.sessionToken === sessionToken) {
        pool.activeContextLostHandler = null;
        for (const slot of slots) {
          slot.mesh.visible = false;
        }
        canvas.style.opacity = '1';
        if (canvas.parentNode === canvasHost) {
          canvasHost.removeChild(canvas);
        }
      }
    };
  }, [ringProducts]);

  const overlay = (
    <div
      ref={backdropRef}
      data-testid="shop-circular-carousel-transition"
      aria-hidden="true"
      className="fixed inset-0 z-[150] overflow-hidden touch-none select-none"
    >
      <div ref={canvasHostRef} className="block h-full w-full" />
      <div
        ref={morphCardRef}
        className="pointer-events-none fixed left-0 top-0 overflow-hidden rounded-[28px] border border-[#D5E8F5] bg-[#FFFFFF] shadow-[0_18px_42px_-14px_rgba(20,54,125,0.16)]"
        style={{ opacity: 0, transformOrigin: 'top left', willChange: 'transform, opacity' }}
      >
        <img
          src={primaryImageUrl}
          alt={selectedProduct.productCode || selectedProduct.title}
          decoding="async"
          className="h-full w-full object-contain object-center"
        />
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(overlay, document.body) : overlay;
}
