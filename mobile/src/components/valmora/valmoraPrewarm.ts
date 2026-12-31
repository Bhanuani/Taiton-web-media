import * as THREE from 'three';
import { getValmoraMetalTextures } from '../../three/textures';
import {
  buildTaitonHeroAssembly,
  disposeSharedTaitonHeroCache,
  warmTaitonHeroGeometryCache,
  type TaitonHeroAssembly,
} from './taitonBrandGeometry';
import {
  buildValmoraHallAndCloth,
  disposeValmoraHallTextureCache,
  warmValmoraHallTextures,
  type RevealGraphicsTier,
  type ValmoraStageAndCloth,
} from './valmoraHallAndCloth';

export interface ValmoraWebGLRuntime {
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  envMap: { texture: THREE.Texture; dispose: () => void };
  heroPrimary: TaitonHeroAssembly;
  heroMirror: TaitonHeroAssembly;
  stage: ValmoraStageAndCloth;
  clothMirror: THREE.Mesh;
  overheadSpot: THREE.SpotLight;
  qualityTier: RevealGraphicsTier;
}

let cachedRuntime: ValmoraWebGLRuntime | null = null;
let prewarmPromise: Promise<void> | null = null;
let prewarmCancelled = false;

export function resolveRevealGraphicsTier(): RevealGraphicsTier {
  if (typeof window === 'undefined') return 'high';
  const tierAttr = document.documentElement.dataset.taitonTier;
  const prefersReduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  const nav = navigator as Navigator & { deviceMemory?: number };
  const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined;
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined;

  if (
    prefersReduced ||
    tierAttr === 'low' ||
    (mem !== undefined && mem <= 4) ||
    (cores !== undefined && cores <= 4)
  ) {
    return 'balanced';
  }
  if (tierAttr === 'mid' || (mem !== undefined && mem < 6) || (cores !== undefined && cores < 6)) {
    return 'high';
  }
  return 'ultra';
}

/**
 * Synthesizes the exact 7-panel luxury-atrium IBL environment as a compact 128x64
 * equirectangular DataTexture and convolves it once with PMREMGenerator.
 * Eliminates runtime Scene + 7 Mesh draw calls while keeping sapphire & chrome reflections faithful.
 */
function createCompactShowroomEnvMap(renderer: THREE.WebGLRenderer): {
  texture: THREE.Texture;
  dispose: () => void;
} {
  const width = 256;
  const height = 128;
  const data = new Uint8Array(width * height * 4);

  // Exact sRGB colors matched to original envScene planes (#090C12 base)
  const BG: [number, number, number] = [9, 12, 18];
  const SKY: [number, number, number] = [242, 247, 255]; // #F2F7FF
  const WARM: [number, number, number] = [255, 192, 120]; // #FFC078
  const COOL: [number, number, number] = [158, 200, 255]; // #9EC8FF
  const FLOOR: [number, number, number] = [27, 34, 48]; // #1B2230

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    // Exact inverse of Three.js equirectUv(v): v = asin(dy)/PI + 0.5, u = atan(dz, dx)/(2*PI) + 0.5
    const lat = (v - 0.5) * Math.PI;
    const cosLat = Math.cos(lat);
    const dy = Math.sin(lat);

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const lon = (u - 0.5) * Math.PI * 2;
      const dx = cosLat * Math.cos(lon);
      const dz = cosLat * Math.sin(lon);

      let bestT = Infinity;
      let rgb = BG;

      // Overhead sky: y = 8, x in [-5.5, 5.5], z in [-1.9, 1.9]
      if (dy > 0.001) {
        const t = 8 / dy;
        const hx = dx * t;
        const hz = dz * t;
        if (Math.abs(hx) <= 5.5 && Math.abs(hz) <= 1.9 && t < bestT) {
          bestT = t;
          rgb = SKY;
        }
      }
      // Floor bounce: y = -6, x in [-11, 11], z in [-11, 11]
      if (dy < -0.001) {
        const t = -6 / dy;
        const hx = dx * t;
        const hz = dz * t;
        if (Math.abs(hx) <= 11 && Math.abs(hz) <= 11 && t < bestT) {
          bestT = t;
          rgb = FLOOR;
        }
      }
      // Front key: z = 9, x in [-9, 9], y in [-1.65, 6.85]
      if (dz > 0.001) {
        const t = 9 / dz;
        const hx = dx * t;
        const hy = dy * t;
        if (Math.abs(hx) <= 9 && hy >= -1.65 && hy <= 6.85 && t < bestT) {
          bestT = t;
          rgb = SKY;
        }
        // Horizon specular: z = 9.5, x in [-8.5, 9.5], y in [-0.1, 2.3]
        const t2 = 9.5 / dz;
        const hx2 = dx * t2;
        const hy2 = dy * t2;
        if (hx2 >= -8.5 && hx2 <= 9.5 && hy2 >= -0.1 && hy2 <= 2.3 && t2 < bestT) {
          bestT = t2;
          rgb = SKY;
        }
      }
      // Rear rim: z = -9, x in [-7, 7], y in [1.5, 5.5]
      if (dz < -0.001) {
        const t = -9 / dz;
        const hx = dx * t;
        const hy = dy * t;
        if (Math.abs(hx) <= 7 && hy >= 1.5 && hy <= 5.5 && t < bestT) {
          bestT = t;
          rgb = COOL;
        }
      }
      // Warm left: x = -10, z in [-8, 4], y in [0, 5]
      if (dx < -0.001) {
        const t = -10 / dx;
        const hz = dz * t;
        const hy = dy * t;
        if (hz >= -8 && hz <= 4 && hy >= 0 && hy <= 5 && t < bestT) {
          bestT = t;
          rgb = WARM;
        }
      }
      // Warm right: x = 10, z in [-8, 4], y in [0, 5]
      if (dx > 0.001) {
        const t = 10 / dx;
        const hz = dz * t;
        const hy = dy * t;
        if (hz >= -8 && hz <= 4 && hy >= 0 && hy <= 5 && t < bestT) {
          bestT = t;
          rgb = WARM;
        }
      }

      const idx = (y * width + x) * 4;
      data[idx] = rgb[0];
      data[idx + 1] = rgb[1];
      data[idx + 2] = rgb[2];
      data[idx + 3] = 255;
    }
  }

  const eqTex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  eqTex.mapping = THREE.EquirectangularReflectionMapping;
  eqTex.colorSpace = THREE.SRGBColorSpace;
  eqTex.magFilter = THREE.LinearFilter;
  eqTex.minFilter = THREE.LinearFilter;
  eqTex.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const renderTarget = pmrem.fromEquirectangular(eqTex);
  eqTex.dispose();
  pmrem.dispose();

  return {
    texture: renderTarget.texture,
    dispose: () => renderTarget.dispose(),
  };
}

function yieldIdleSlice(timeoutMs = 120): Promise<void> {
  return new Promise((resolve) => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof win.requestIdleCallback === 'function') {
      win.requestIdleCallback(() => resolve(), { timeout: timeoutMs });
    } else {
      window.setTimeout(resolve, 16);
    }
  });
}

function createOrUpdateRuntime(qualityTier: RevealGraphicsTier): ValmoraWebGLRuntime {
  if (cachedRuntime) {
    return cachedRuntime;
  }

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', 'TAITON 3D Brand Unveiling');
  canvas.className = 'block h-full w-full';

  const isBalancedTier = qualityTier === 'balanced';
  const renderer = new THREE.WebGLRenderer({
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

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#050608');
  scene.fog = new THREE.FogExp2('#06080C', 0.028);

  const envMap = createCompactShowroomEnvMap(renderer);
  scene.environment = envMap.texture;

  const camera = new THREE.PerspectiveCamera(44, 1, 0.2, 80);

  const heroPrimary = buildTaitonHeroAssembly(true);
  const heroMirror = buildTaitonHeroAssembly(false);
  heroMirror.group.scale.y = -1;
  heroMirror.group.position.y = -0.004;
  scene.add(heroPrimary.group);
  scene.add(heroMirror.group);

  const stage = buildValmoraHallAndCloth(qualityTier, stageAnisotropy);
  const clothMirror = new THREE.Mesh(stage.mirrorGeometry, stage.clothMesh.material);
  clothMirror.scale.y = -1;
  clothMirror.position.y = -0.002;
  clothMirror.frustumCulled = false;
  clothMirror.renderOrder = 1;

  scene.add(stage.hallGroup);
  scene.add(stage.clothMesh);
  scene.add(clothMirror);

  const ambient = new THREE.AmbientLight('#BCD3EE', 0.42);
  const overheadSpot = new THREE.SpotLight('#F5F9FF', 175, 36, Math.PI * 0.25, 0.72, 1.42);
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

  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < 0.85 ? 48 : 42;
  camera.updateProjectionMatrix();
  camera.position.set(0, 1.52, 8.4);
  camera.lookAt(0, 0.86, 0);
  renderer.shadowMap.needsUpdate = true;

  cachedRuntime = {
    canvas,
    renderer,
    scene,
    camera,
    envMap,
    heroPrimary,
    heroMirror,
    stage,
    clothMirror,
    overheadSpot,
    qualityTier,
  };
  return cachedRuntime;
}

export function acquireValmoraRuntime(qualityTier: RevealGraphicsTier): ValmoraWebGLRuntime {
  prewarmCancelled = true;
  return createOrUpdateRuntime(qualityTier);
}

export function parkValmoraRuntime(disposeTexturesOnLowTier = false): void {
  if (!cachedRuntime) return;
  if (cachedRuntime.canvas.parentElement) {
    cachedRuntime.canvas.parentElement.removeChild(cachedRuntime.canvas);
  }
  if (disposeTexturesOnLowTier) {
    disposeValmoraRuntime();
  }
}

export function disposeValmoraRuntime(): void {
  prewarmCancelled = true;
  prewarmPromise = null;
  if (cachedRuntime) {
    if (cachedRuntime.canvas.parentElement) {
      cachedRuntime.canvas.parentElement.removeChild(cachedRuntime.canvas);
    }
    cachedRuntime.heroPrimary.dispose();
    cachedRuntime.heroMirror.dispose();
    cachedRuntime.stage.dispose();
    cachedRuntime.envMap.dispose();
    cachedRuntime.renderer.dispose();
    cachedRuntime = null;
  }
  disposeValmoraHallTextureCache();
  disposeSharedTaitonHeroCache();
  const metal = getValmoraMetalTextures();
  metal.dispose();
}

/**
 * Warms Valmora textures, hero ExtrudeGeometry cache, compact PMREM envMap, and
 * compiled shader programs across idle slices while the user is on LoginScreen.
 */
export function scheduleValmoraIdlePrewarm(): () => void {
  prewarmCancelled = false;
  if (!prewarmPromise && !cachedRuntime) {
    prewarmPromise = (async () => {
      try {
        await yieldIdleSlice(350);
        if (prewarmCancelled || cachedRuntime) return;
        getValmoraMetalTextures();

        await yieldIdleSlice(200);
        if (prewarmCancelled || cachedRuntime) return;
        warmTaitonHeroGeometryCache();

        const tier = resolveRevealGraphicsTier();
        await yieldIdleSlice(200);
        if (prewarmCancelled || cachedRuntime) return;
        warmValmoraHallTextures(tier, tier === 'ultra' ? 8 : tier === 'high' ? 4 : 1);

        await yieldIdleSlice(200);
        if (prewarmCancelled || cachedRuntime) return;
        const rt = createOrUpdateRuntime(tier);
        await yieldIdleSlice(150);
        if (prewarmCancelled) return;
        const rendererAny = rt.renderer as THREE.WebGLRenderer & {
          compileAsync?: (s: THREE.Scene, c: THREE.Camera) => Promise<THREE.Scene>;
        };
        if (typeof rendererAny.compileAsync === 'function') {
          await rendererAny.compileAsync(rt.scene, rt.camera);
        } else {
          rt.renderer.compile(rt.scene, rt.camera);
        }
        rt.renderer.shadowMap.needsUpdate = true;
      } catch {
        // Ignore prewarm failures cleanly; TaitonValmoraReveal handles CSS fallback safely
      }
    })();
  }
  return () => {
    prewarmCancelled = true;
  };
}
