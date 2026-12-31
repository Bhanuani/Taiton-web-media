import * as THREE from 'three';

function createSoftGlowTexture(innerRgba: string, midRgba: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.65, 6, size * 0.5, size * 0.52, size * 0.48);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.42, midRgba);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVolumetricBeamTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const hGrad = ctx.createLinearGradient(0, 0, 0, h);
  hGrad.addColorStop(0, 'rgba(232, 242, 255, 0.42)');
  hGrad.addColorStop(0.55, 'rgba(204, 224, 250, 0.14)');
  hGrad.addColorStop(1, 'rgba(180, 208, 244, 0.0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, w, h);

  // Soft horizontal feathering so ray plane edges are completely invisible
  ctx.globalCompositeOperation = 'destination-in';
  const xGrad = ctx.createLinearGradient(0, 0, w, 0);
  xGrad.addColorStop(0, 'rgba(0,0,0,0)');
  xGrad.addColorStop(0.28, 'rgba(0,0,0,0.85)');
  xGrad.addColorStop(0.5, 'rgba(0,0,0,1)');
  xGrad.addColorStop(0.72, 'rgba(0,0,0,0.85)');
  xGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = xGrad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export type RevealGraphicsTier = 'ultra' | 'high' | 'balanced';

function applyTextureSampling(
  tex: THREE.Texture,
  anisotropy: number,
  generateMipmaps = true,
): THREE.Texture {
  tex.generateMipmaps = generateMipmaps;
  tex.minFilter = generateMipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (anisotropy > 1) {
    tex.anisotropy = anisotropy;
  }
  tex.needsUpdate = true;
  return tex;
}

function createVeinedMarbleTextures(tier: RevealGraphicsTier, anisotropy: number): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = tier === 'ultra' ? 1024 : tier === 'high' ? 1024 : 512;
  const w = size;
  const h = size;
  const lowTier = tier === 'balanced';
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rCtx = rCanvas.getContext('2d')!;

  // Rich deep obsidian-black marble base (prevents bright washout)
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.65);
  grad.addColorStop(0, '#0C0F16');
  grad.addColorStop(0.55, '#05070B');
  grad.addColorStop(1, '#020203');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Matte obsidian matrix (~0.74 roughness) so floor stays pitch-dark while mineral veins glint
  rCtx.fillStyle = '#BCBCBC';
  rCtx.fillRect(0, 0, w, h);

  let seed = 3191;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Subtle natural mineral stone mottling
  for (let i = 0; i < (lowTier ? 85 : 170); i++) {
    const cx = rand() * w;
    const cy = rand() * h;
    const rad = 28 + rand() * 88;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    const tint = rand() > 0.5 ? 'rgba(28,34,46,0.08)' : 'rgba(42,32,20,0.06)';
    g.addColorStop(0, tint);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

    const rVal = Math.floor(140 + rand() * 55);
    rCtx.fillStyle = `rgba(${rVal},${rVal},${rVal},0.16)`;
    rCtx.beginPath();
    rCtx.arc(cx, cy, rad * 0.7, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Subtle champagne-gold & slate veins (kept delicate so dark obsidian marble reflection stays sharp)
  for (let i = 0; i < (lowTier ? 32 : 58); i++) {
    const isWarm = i % 3 !== 0;
    ctx.strokeStyle = isWarm
      ? `rgba(218, 174, 112, ${(0.04 + rand() * 0.08).toFixed(3)})`
      : `rgba(175, 198, 226, ${(0.025 + rand() * 0.05).toFixed(3)})`;
    ctx.lineWidth = 0.5 + rand() * 1.4;

    rCtx.strokeStyle = `rgba(${isWarm ? 42 : 52},${isWarm ? 42 : 52},${isWarm ? 42 : 52},0.55)`;
    rCtx.lineWidth = ctx.lineWidth * 1.15;

    ctx.beginPath();
    rCtx.beginPath();
    let x = rand() * w;
    let y = rand() * h;
    ctx.moveTo(x, y);
    rCtx.moveTo(x, y);
    const steps = 18;
    const dx = (rand() - 0.35) * (w * 0.042);
    const dy = (rand() - 0.35) * (h * 0.042);
    for (let s = 0; s < steps; s++) {
      x += dx + (rand() - 0.5) * (w * 0.032);
      y += dy + (rand() - 0.5) * (h * 0.032);
      ctx.lineTo(x, y);
      rCtx.lineTo(x, y);
    }
    ctx.stroke();
    rCtx.stroke();
  }

  const albedo = new THREE.CanvasTexture(canvas);
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(2.5, 2.5);
  albedo.colorSpace = THREE.SRGBColorSpace;
  applyTextureSampling(albedo, anisotropy, true);

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(2.5, 2.5);
  applyTextureSampling(roughness, anisotropy, true);

  return { albedo, roughness };
}

function createSilkWeaveTexture(tier: RevealGraphicsTier, anisotropy: number): THREE.CanvasTexture {
  const size = tier === 'balanced' ? 256 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#DCC096';
  ctx.fillRect(0, 0, size, size);

  let seed = 8821;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Fine satin twill threads (alternating subtle champagne sheen & bronze depth)
  for (let y = 0; y < size; y += 2) {
    const alpha = 0.035 + rand() * 0.065;
    ctx.fillStyle = rand() > 0.48 ? `rgba(255,246,226,${alpha})` : `rgba(108,82,48,${alpha})`;
    ctx.fillRect(0, y, size, 1);
  }
  for (let x = 0; x < size; x += 2) {
    const alpha = 0.025 + rand() * 0.055;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,242,218,${alpha})` : `rgba(92,68,40,${alpha})`;
    ctx.fillRect(x, 0, 1, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  applyTextureSampling(tex, anisotropy, true);
  return tex;
}

const CLOTH_VERTEX_SHADER = /* glsl */ `
  uniform float uProgress;
  uniform float uTime;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec2 vUv;
  varying float vCrestFold;
  varying float vAlphaFade;

  // Height contour of covered TAITON sculpture (100% full envelope clearance so zero blue pokes out at rest)
  float sculptureEnvelope(float x, float z) {
    float zEnv = exp(-pow(z / 0.76, 2.0));

    // Left triangular T peak (sculpted apex around x = -2.74, tapering cleanly into the gap)
    float triDx = abs(x + 2.74);
    float triBase = (1.0 - smoothstep(0.08, 1.48, triDx)) * zEnv;
    float triRidge = 2.04 * pow(max(0.0, triBase), 0.78);

    // Subtle fabric tension across the upper bar and apex
    float tTension = exp(-pow((x + 2.74) / 0.22, 2.0)) * zEnv * 0.1;

    // TAITON wordmark silhouette — broad natural tension span rather than uniform repeating ridges
    float wordMask = smoothstep(-2.05, -1.35, x) * (1.0 - smoothstep(3.55, 4.25, x));
    float organicSpan = 0.055 * sin(x * 1.9 + 0.4) + 0.045 * cos(x * 4.3 - 0.7 + z * 1.6);
    float letterCrest =
      exp(-pow((x + 0.92) / 0.34, 2.0)) * 0.08 +
      exp(-pow((x - 0.05) / 0.36, 2.0)) * 0.10 +
      exp(-pow((x - 1.58) / 0.36, 2.0)) * 0.09 +
      exp(-pow((x - 2.54) / 0.44, 2.0)) * 0.07 +
      exp(-pow((x - 3.58) / 0.42, 2.0)) * 0.08;
    float wordHeight = wordMask * zEnv * (1.64 + organicSpan + letterCrest);

    float h = max(triRidge + tTension, wordHeight);

    // Sculpted radiating perimeter drape sloping naturally onto the marble plinth
    float skirtX = 1.0 - smoothstep(3.62, 5.42, abs(x + 0.12));
    float skirtZ = 1.0 - smoothstep(0.66, 2.48, abs(z));
    float frontPlinthGuard =
      (1.0 - smoothstep(3.6, 4.6, abs(x + 0.12))) * (1.0 - smoothstep(0.54, 1.32, abs(z))) * 0.62;
    float drape = max(max(h, frontPlinthGuard), 0.56 * skirtX * skirtZ);

    // Realistic pinched gravity folds around the hem (asymmetrical radial harmonics, zero pill-bump array)
    float outerFade = 1.0 - smoothstep(2.08, 2.52, abs(z));
    float hemZone = smoothstep(0.55, 1.85, abs(z)) * skirtX * outerFade;
    float midSlopeZone = smoothstep(0.28, 1.15, abs(z)) * (1.0 - smoothstep(1.35, 2.35, abs(z))) * skirtX;
    float angleArg = x * 2.35 + sin(z * 1.9 + x * 0.6) * 1.35;
    float primaryFold = pow(0.5 + 0.5 * cos(angleArg * 1.7 + sin(x * 0.95)), 1.65);
    float secondaryPinch = pow(0.5 + 0.5 * sin(x * 5.8 - z * 3.1 + cos(x * 2.2)), 1.8);
    float slopeCrease = (0.5 + 0.5 * sin(x * 3.4 + z * 4.6)) * 0.048 * midSlopeZone;
    float staticPleats =
      primaryFold * 0.13 * hemZone +
      secondaryPinch * 0.055 * hemZone +
      slopeCrease;

    return max(0.002, drape + staticPleats);
  }

  vec3 computeClothPos(vec2 uv, out float liftAmt, out float foldMetric, out float alphaOut) {
    // Map UV [0..1] to floor footprint [-5.6..5.6] x [-2.55..2.55]
    float x0 = (uv.x - 0.5) * 11.2;
    float z0 = (uv.y - 0.5) * 5.1;
    float y0 = sculptureEnvelope(x0, z0);

    // Bidirectional gesture-locked cloth whip progression: stays visibly peeling all the way to 0.98
    float p = clamp((uProgress - 0.015) / 0.955, 0.0, 1.0);
    float eased = p * p * (3.0 - 2.0 * p);

    // Wave front travels smoothly from bottom-left across TAITON toward upper-right rear
    float diag = uv.x * 0.72 + (1.0 - uv.y) * 0.28;
    float front = mix(-0.02, 1.48, mix(p, eased, 0.52));
    float d = front - diag;

    liftAmt = smoothstep(-0.08, 0.14, d) * step(0.001, p);
    float whipBell = sin(clamp(d / 0.46, 0.0, 1.0) * 3.14159265) * liftAmt;

    // Multi-harmonic flying silk folds + micro-wrinkle ripples responsive to finger displacement
    float wave1 = sin(uv.x * 21.0 - eased * 14.5 + uv.y * 8.5);
    float wave2 = cos(uv.y * 17.0 + eased * 11.0 - uv.x * 11.5);
    float wave3 = sin(uv.x * 34.0 + uv.y * 21.0 - eased * 19.0) * 0.25;
    float billow = (wave1 * 0.58 + wave2 * 0.34 + wave3) * (0.14 + whipBell * 0.6) * liftAmt;

    float pull = max(0.0, d) * liftAmt;
    float x = x0 + pull * 5.95 + billow * 0.58;
    float y = y0 + pow(pull, 1.08) * 5.35 + whipBell * 1.56 + billow * 0.72;
    float z = z0 - pull * 3.15 + whipBell * 0.9 + wave2 * 0.28 * liftAmt;

    // Clean peel-off aligned cleanly with 100% REVEAL_COMPLETE lock
    alphaOut = (1.0 - smoothstep(0.22, 0.76, d)) * (1.0 - smoothstep(0.90, 0.995, p));
    foldMetric = billow + (y0 - 0.02) * 0.14;

    return vec3(x, y, z);
  }

  void main() {
    vUv = uv;
    float liftA = 0.0;
    float foldM = 0.0;
    float alphaM = 1.0;
    vec3 pCenter = computeClothPos(uv, liftA, foldM, alphaM);

    // Finer geometric finite-difference normals for crisp silk specular folds
    float eps = 0.0055;
    float d1, f1, a1, d2, f2, a2;
    vec3 px = computeClothPos(uv + vec2(eps, 0.0), d1, f1, a1);
    vec3 py = computeClothPos(uv + vec2(0.0, eps), d2, f2, a2);
    vec3 tangentX = normalize(px - pCenter);
    vec3 tangentY = normalize(py - pCenter);
    vec3 nObj = normalize(cross(tangentX, tangentY));
    // Ensure upward-facing normal orientation on default ground plane
    if (nObj.y < 0.0 && liftA < 0.25) nObj = -nObj;

    vec4 worldPos = modelMatrix * vec4(pCenter, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * nObj);
    vCrestFold = foldM;
    vAlphaFade = alphaM;

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const CLOTH_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uSilkTex;
  uniform vec3 uCamPos;
  uniform float uProgress;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec2 vUv;
  varying float vCrestFold;
  varying float vAlphaFade;

  void main() {
    if (vAlphaFade <= 0.01) discard;

    vec3 N = normalize(vNormalWorld);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(uCamPos - vWorldPos);

    vec3 weave = texture2D(uSilkTex, vUv * vec2(12.0, 6.5)).rgb;
    float weaveLuma = dot(weave, vec3(0.299, 0.587, 0.114));
    vec3 weaveBias = normalize(N + vec3((weaveLuma - 0.72) * 0.28, (weaveLuma - 0.72) * 0.18, 0.0));
    N = normalize(mix(N, weaveBias, 0.45));

    // Champagne-gold silk palette with satin twill highlight, woven micro-relief & fabric thickness edge
    vec3 baseChampagne = weave * vec3(1.12, 0.94, 0.71);
    vec3 deepShadow = vec3(0.19, 0.12, 0.06);
    vec3 skyTint = vec3(0.89, 0.94, 1.0);
    vec3 warmBounce = vec3(0.98, 0.72, 0.38);

    // Key overhead skylight + warm right/rear hall rim + front marble bounce
    vec3 Lsky = normalize(vec3(-0.08, 1.0, 0.24));
    vec3 Lwarm = normalize(vec3(0.75, 0.28, -0.55));
    vec3 Lfront = normalize(vec3(-0.22, 0.36, 0.88));

    float diffSky = max(dot(N, Lsky), 0.0);
    float diffWarm = max(dot(N, Lwarm), 0.0);
    float diffFront = max(dot(N, Lfront), 0.0);

    // Dual-lobe satin sheen (tight specular ridge + broad grazing silk halo + edge thickness sheen)
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.3);
    vec3 H = normalize(Lsky + V);
    float silkSharp = pow(max(dot(N, H), 0.0), 34.0) * 0.48;
    float silkBroad = pow(max(dot(N, H), 0.0), 8.5) * 0.17;
    float backTranslucency = pow(max(dot(V, -Lsky), 0.0), 2.1) * smoothstep(0.03, 0.25, uProgress) * 0.22;
    float hemEdgeSheen = smoothstep(0.05, 0.45, 1.0 - vAlphaFade) * 0.18;

    // Crevice ambient occlusion in deep folds
    float ao = clamp(0.64 + vCrestFold * 0.44, 0.32, 1.14);

    vec3 col = baseChampagne * (0.24 + diffSky * 0.74 + diffFront * 0.24) * ao;
    col = mix(deepShadow, col, clamp(0.3 + diffSky * 0.7, 0.0, 1.0));
    col += warmBounce * (diffWarm * 0.36 + backTranslucency);
    col += skyTint * (silkSharp + silkBroad + fresnel * 0.26 + hemEdgeSheen);

    // Subtle cool blue hero rim ignition through cloth right as reveal starts (0.06..0.18)
    float ignition = sin(clamp(uProgress / 0.22, 0.0, 1.0) * 3.14159265);
    float logoZone = exp(-pow(vWorldPos.z / 0.55, 2.0)) * (1.0 - smoothstep(0.8, 4.5, abs(vWorldPos.x + 0.2)));
    col += vec3(0.16, 0.48, 1.0) * ignition * logoZone * 0.28;

    gl_FragColor = vec4(col, vAlphaFade);
  }
`;

export interface ValmoraStageAndCloth {
  hallGroup: THREE.Group;
  clothMesh: THREE.Mesh;
  mirrorGeometry: THREE.BufferGeometry;
  clothUniforms: {
    uProgress: { value: number };
    uTime: { value: number };
    uCamPos: { value: THREE.Vector3 };
    uSilkTex: { value: THREE.Texture };
  };
  dispose: () => void;
}

interface CachedHallTextures {
  tierKey: string;
  marbleMaps: { albedo: THREE.CanvasTexture; roughness: THREE.CanvasTexture };
  silkTex: THREE.CanvasTexture;
  warmGlowTex: THREE.CanvasTexture;
  beamTex: THREE.CanvasTexture;
}

let cachedHallTextures: CachedHallTextures | null = null;

function getOrBuildHallTextures(
  tier: RevealGraphicsTier,
  maxAnisotropy: number,
): CachedHallTextures {
  const tierKey = `${tier}:${maxAnisotropy}`;
  if (cachedHallTextures && cachedHallTextures.tierKey === tierKey) {
    return cachedHallTextures;
  }
  if (cachedHallTextures) {
    cachedHallTextures.marbleMaps.albedo.dispose();
    cachedHallTextures.marbleMaps.roughness.dispose();
    cachedHallTextures.silkTex.dispose();
    cachedHallTextures.warmGlowTex.dispose();
    cachedHallTextures.beamTex.dispose();
  }
  cachedHallTextures = {
    tierKey,
    marbleMaps: createVeinedMarbleTextures(tier, maxAnisotropy),
    silkTex: createSilkWeaveTexture(tier, maxAnisotropy),
    warmGlowTex: createSoftGlowTexture('rgba(255, 174, 86, 0.48)', 'rgba(218, 128, 42, 0.18)'),
    beamTex: createVolumetricBeamTexture(),
  };
  return cachedHallTextures;
}

export function warmValmoraHallTextures(
  tier: RevealGraphicsTier,
  maxAnisotropy: number,
): void {
  void getOrBuildHallTextures(tier, maxAnisotropy);
}

export function disposeValmoraHallTextureCache(): void {
  if (!cachedHallTextures) return;
  cachedHallTextures.marbleMaps.albedo.dispose();
  cachedHallTextures.marbleMaps.roughness.dispose();
  cachedHallTextures.silkTex.dispose();
  cachedHallTextures.warmGlowTex.dispose();
  cachedHallTextures.beamTex.dispose();
  cachedHallTextures = null;
}

export function buildValmoraHallAndCloth(
  qualityTier: RevealGraphicsTier | 'low' | 'mid' | boolean = 'ultra',
  maxAnisotropy = 4,
): ValmoraStageAndCloth {
  const tier: RevealGraphicsTier =
    typeof qualityTier === 'boolean'
      ? qualityTier
        ? 'balanced'
        : 'ultra'
      : qualityTier === 'low'
        ? 'balanced'
        : qualityTier === 'mid'
          ? 'high'
          : qualityTier;
  const hallGroup = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const { marbleMaps, silkTex, warmGlowTex, beamTex } = getOrBuildHallTextures(
    tier,
    maxAnisotropy,
  );

  // 1. Physically Based Reflective Dark Obsidian Veined Marble Floor (low envMap wash so blacks stay deep)
  const floorGeo = new THREE.PlaneGeometry(46, 46);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    map: marbleMaps.albedo,
    roughnessMap: marbleMaps.roughness,
    color: new THREE.Color('#D6DFEC'),
    metalness: 0.06,
    roughness: 0.88,
    envMapIntensity: 0.16,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  geometries.push(floorGeo);
  materials.push(floorMat);

  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = 0.0;
  floorMesh.receiveShadow = true;
  floorMesh.renderOrder = 2;
  hallGroup.add(floorMesh);

  // 2. Dark Architectural Showroom Hall Walls & Concrete Colonnade
  const concreteMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#131519'),
    roughness: 0.88,
    metalness: 0.08,
  });
  const warmAccentMat = new THREE.MeshBasicMaterial({
    map: warmGlowTex,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const skyRayMat = new THREE.MeshBasicMaterial({
    map: beamTex,
    transparent: true,
    opacity: 0.68,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const skylightEmissiveMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#EFF6FF'),
  });
  materials.push(concreteMat, warmAccentMat, skyRayMat, skylightEmissiveMat);

  // Rear architectural wall & upper ceiling coffer with open skylight
  const backWallGeo = new THREE.PlaneGeometry(44, 22);
  const pillarGeo = new THREE.BoxGeometry(1.5, 16, 1.5);
  const skylightPanelGeo = new THREE.PlaneGeometry(7.5, 3.2);
  skylightPanelGeo.rotateX(Math.PI / 2);
  const ceilingBeamGeo = new THREE.BoxGeometry(44, 1.2, 6.0);
  geometries.push(backWallGeo, pillarGeo, skylightPanelGeo, ceilingBeamGeo);

  const backWall = new THREE.Mesh(backWallGeo, concreteMat);
  backWall.position.set(0, 8, -11.5);
  hallGroup.add(backWall);

  const backCeiling = new THREE.Mesh(ceilingBeamGeo, concreteMat);
  backCeiling.position.set(0, 9.6, -5.6);
  const frontCeiling = new THREE.Mesh(ceilingBeamGeo, concreteMat);
  frontCeiling.position.set(0, 9.6, 4.4);
  hallGroup.add(backCeiling, frontCeiling);

  const skylight = new THREE.Mesh(skylightPanelGeo, skylightEmissiveMat);
  skylight.position.set(0, 9.5, -0.6);
  hallGroup.add(skylight);

  // Feathered volumetric skylight god-ray curtains angled gently over TAITON hero
  const rayPlaneGeo = new THREE.PlaneGeometry(8.8, 12.6);
  geometries.push(rayPlaneGeo);
  for (let r = 0; r < 3; r++) {
    const ray = new THREE.Mesh(rayPlaneGeo, skyRayMat);
    ray.position.set(-0.2 + r * 0.25, 4.6, -0.5 + (r - 1) * 0.55);
    ray.rotation.z = -0.11;
    ray.rotation.y = (r - 1) * 0.34;
    ray.renderOrder = 3;
    hallGroup.add(ray);
  }

  // Luxury concrete columns with soft radial warm amber uplight halos (zero rectangular hard edges)
  const glowConeGeo = new THREE.PlaneGeometry(5.2, 6.4);
  geometries.push(glowConeGeo);
  const colPositions: Array<[number, number]> = [
    [-8.8, -8.5],
    [-4.8, -9.8],
    [4.8, -9.8],
    [8.8, -8.5],
    [-10.2, -1.5],
    [10.2, -1.5],
  ];
  for (const [cx, cz] of colPositions) {
    const col = new THREE.Mesh(pillarGeo, concreteMat);
    col.position.set(cx, 7.5, cz);
    hallGroup.add(col);

    const warmGlow = new THREE.Mesh(glowConeGeo, warmAccentMat);
    warmGlow.position.set(cx, 2.2, cz + 0.82);
    warmGlow.renderOrder = 3;
    hallGroup.add(warmGlow);
  }

  // 3. Adaptive Ultra / High / Balanced Sculpted Champagne Silk Cloth Mesh
  const segX = tier === 'ultra' ? 192 : tier === 'high' ? 112 : 80;
  const segY = tier === 'ultra' ? 104 : tier === 'high' ? 60 : 44;
  const clothGeo = new THREE.PlaneGeometry(1, 1, segX, segY);
  const mirrorSegX = tier === 'balanced' ? 24 : 40;
  const mirrorSegY = tier === 'balanced' ? 12 : 20;
  const mirrorGeometry = new THREE.PlaneGeometry(1, 1, mirrorSegX, mirrorSegY);
  const clothUniforms = {
    uProgress: { value: 0 },
    uTime: { value: 0 },
    uCamPos: { value: new THREE.Vector3(0, 1.5, 7.0) },
    uSilkTex: { value: silkTex },
  };
  const clothMat = new THREE.ShaderMaterial({
    vertexShader: CLOTH_VERTEX_SHADER,
    fragmentShader: CLOTH_FRAGMENT_SHADER,
    uniforms: clothUniforms,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });
  geometries.push(clothGeo, mirrorGeometry);
  materials.push(clothMat);

  const clothMesh = new THREE.Mesh(clothGeo, clothMat);
  clothMesh.frustumCulled = false;
  clothMesh.renderOrder = 4;

  return {
    hallGroup,
    clothMesh,
    mirrorGeometry,
    clothUniforms,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
