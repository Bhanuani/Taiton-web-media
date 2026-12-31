import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/* ============================================================================
 * 360° PHOTOREALISTIC MOUNT EVEREST GOLDEN-HOUR SHOWROOM ENVIRONMENT
 * Single unified 360° Himalayan alpine terrain amphitheater + Khumbu glacial
 * valley directly beneath & around all 13 showroom products, paired with a
 * Himalayan sunset sky dome, drifting summit plume clouds, and fine spindrift.
 * Zero black ground planes, zero harsh horizon seams, minimal GPU draw calls.
 * ============================================================================ */

function hash2(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function ridgedFbm2D(x: number, y: number, octaves: number, seed = 0): number {
  let sum = 0;
  let amp = 0.56;
  let freq = 1.0;
  let weight = 1.0;

  let px = x + seed * 13.7;
  let py = y - seed * 9.3;

  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2D(px * freq, py * freq);
    let signal = 1.0 - Math.abs(n * 2.0 - 1.0);
    signal = signal * signal * weight;
    weight = Math.max(0.22, Math.min(1.0, signal * 1.88));
    sum += signal * amp;

    const rx = px * 0.8 - py * 0.6;
    const ry = px * 0.6 + py * 0.8;
    px = rx;
    py = ry;
    freq *= 2.1;
    amp *= 0.5;
  }
  return sum;
}

function distToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 0 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq)) : 0;
  const dx = px - (ax + t * vx);
  const dz = pz - (az + t * vz);
  return Math.sqrt(dx * dx + dz * dz);
}

/**
 * Generates a continuous 360-degree Himalayan amphitheater:
 * - Beneath & close to the viewer (r < 95m): undulating snow-covered glacial basin at y = -18..-10m
 *   so products sit gracefully over sunlit alpine snowfields with zero black void or clipping.
 * - Along -Z (z ≈ -232m): iconic towering Mount Everest 3-ridge pyramid summit (+36m world Y),
 *   flanked by West Shoulder & South Col snowy saddle.
 * - Across all remaining 360° bearings (E, W, S): surrounding snow-capped Himalayan ranges
 *   so 360° camera orbits & tilts always show mountain topography.
 */
function createHimalayan360Geometry(isMobile: boolean): THREE.BufferGeometry {
  const size = 820;
  const seg = isMobile ? 108 : 192;
  const geom = new THREE.PlaneGeometry(size, size, seg, seg);
  geom.rotateX(-Math.PI / 2);

  const pos = geom.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.sqrt(x * x + z * z);

    // Base glacial valley terrain directly under & around camera (-18m..-10m, safely below doors)
    const valleySastrugi = ridgedFbm2D(x * 0.022 + 3.1, z * 0.022 - 1.7, 3, 2.3) * 4.8;
    const moraineWave = valueNoise2D(x * 0.012 - 2.4, z * 0.012 + 4.8) * 3.5;
    let h = -18.5 + valleySastrugi + moraineWave;

    // Gradual bowl wall rising outside central glacial skywalk clearance (r = 55..155m)
    const bowlRise = THREE.MathUtils.smoothstep(r, 55, 165);
    const outerRimTaper = 1.0 - THREE.MathUtils.smoothstep(r, 340, 415);

    // Surrounding 360° Himalayan mountain ring (Lhotse / Nuptse / Makalu flanking peaks)
    const ringChisel = ridgedFbm2D(x * 0.013 + 7.2, z * 0.013 - 4.4, 5, 6.1) * 34.0;
    const ringSubRidges = ridgedFbm2D(x * 0.038 - 1.8, z * 0.038 + 2.9, 4, 3.7) * 9.5;
    const surroundingHeight = (ringChisel + ringSubRidges + 6.0) * bowlRise * outerRimTaper;

    // Iconic Hero Mount Everest Pyramid Massif centered along primary -Z showroom vista
    const hx = (x + 4.0) / 18.0;
    const hz = (z + 236.0) / 18.0;
    const peakDist = Math.sqrt(hx * hx * 0.78 + hz * hz * 1.12);
    const everestMask = Math.exp(-Math.pow(peakDist / 6.2, 2.2));

    const swRidgeD = distToSegment(hx, hz, 0, 0, -4.1, 1.55);
    const wRidgeD = distToSegment(hx, hz, 0, 0, -5.8, -0.95);
    const seRidgeD = distToSegment(hx, hz, 0, 0, 4.4, 0.45);

    const ridgeCrests =
      Math.exp(-swRidgeD * 1.15) * 19.0 +
      Math.exp(-wRidgeD * 1.08) * 15.0 +
      Math.exp(-seRidgeD * 1.05) * 18.0;

    const pyramidPeak =
      51.5 * Math.pow(Math.max(0, 1.0 - peakDist * 0.145), 1.38) * Math.exp(-peakDist * 0.08);
    const westShoulder =
      26.0 * Math.exp(-Math.pow((hx + 3.45) / 2.25, 2)) * Math.exp(-Math.pow((hz - 0.1) / 2.2, 2));
    const rightSaddle =
      22.5 * Math.exp(-Math.pow((hx - 3.65) / 2.85, 2)) * Math.exp(-Math.pow((hz + 0.3) / 2.4, 2));
    const heroChisel = ridgedFbm2D(hx * 0.44 + 2.8, hz * 0.44 - 1.3, 5, 1.6) * 12.0;

    const everestAddition =
      (pyramidPeak + ridgeCrests * 0.65 + westShoulder + rightSaddle + heroChisel) *
      everestMask *
      bowlRise;

    // Gently frame side spurs while keeping an open snowy glacier vista under the doors
    const lateralSpurMask =
      THREE.MathUtils.smoothstep(Math.abs(x), 28, 125) *
      THREE.MathUtils.smoothstep(-z, 55, 145) *
      (1.0 - THREE.MathUtils.smoothstep(-z, 170, 260));
    const spurPeak = ridgedFbm2D(x * 0.028 - 3.1, z * 0.028 + 1.4, 4, 8.2) * 20.0;

    h += surroundingHeight * 0.72 + everestAddition + lateralSpurMask * spurPeak * 0.65;

    // Guarantee central showroom zone never protrudes above y = -9.5m
    const centerKeepClear = 1.0 - THREE.MathUtils.smoothstep(r, 12, 65);
    if (centerKeepClear > 0) {
      h = THREE.MathUtils.lerp(h, Math.min(h, -11.5), centerKeepClear);
    }

    pos.setY(i, h);
  }

  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

const EVEREST_SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const EVEREST_SKY_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = rot * p * 2.04 + vec2(3.7, 2.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 d = normalize(vDir);
    float elev = clamp(d.y, -0.45, 1.0);
    float northBias = smoothstep(0.4, -0.85, d.z);

    // High-altitude crisp Himalayan twilight -> luminous amber/peach sunset horizon
    vec3 zenithSky = vec3(0.18, 0.27, 0.40);
    vec3 midSky = mix(vec3(0.28, 0.37, 0.50), vec3(0.54, 0.50, 0.54), northBias);
    vec3 horizonGlow = mix(vec3(0.44, 0.52, 0.64), vec3(0.92, 0.62, 0.36), northBias);

    vec3 col = mix(horizonGlow, midSky, smoothstep(-0.02, 0.22, elev));
    col = mix(col, zenithSky, smoothstep(0.20, 0.60, elev));

    // Lateral golden sunset scatter illuminating left Himalayan horizon
    vec3 sunVec = normalize(vec3(-0.38, 0.14, -0.91));
    float sunDot = max(dot(d, sunVec), 0.0);
    float broadGlow = pow(sunDot, 4.2);
    float coreGlow = pow(sunDot, 22.0);
    col = mix(col, vec3(0.98, 0.70, 0.38), clamp(broadGlow * 0.44, 0.0, 0.55));
    col += vec3(1.0, 0.82, 0.50) * coreGlow * 0.34;

    // High-altitude wispy sunset clouds & summit banner plume
    vec2 skyUv = vec2(atan(d.x, -d.z) * 1.5, elev * 4.2);
    float cNoise = fbm(vec2(skyUv.x * 2.3 - uTime * 0.010, skyUv.y * 2.7 + uTime * 0.003));
    float plumeFocus = exp(-pow((d.x - 0.10 - uTime * 0.0015) * 3.1, 2.0)) *
                       exp(-pow((elev - 0.16) * 9.0, 2.0)) *
                       step(d.z, -0.2);

    float distantWisps = smoothstep(0.48, 0.80, cNoise) *
                         smoothstep(0.02, 0.10, elev) *
                         (1.0 - smoothstep(0.22, 0.38, elev)) *
                         northBias;
    float cloudMask = clamp(distantWisps * 0.52 + smoothstep(0.34, 0.74, cNoise) * plumeFocus * 0.90, 0.0, 1.0);

    vec3 warmPlume = mix(vec3(0.94, 0.54, 0.40), vec3(1.0, 0.80, 0.48), smoothstep(0.36, 0.78, cNoise));
    vec3 coolCloud = vec3(0.38, 0.43, 0.54);
    col = mix(col, mix(coolCloud, warmPlume, clamp(northBias * 0.7 + 0.3, 0.0, 1.0)), cloudMask * 0.82);

    // Below-horizon soft alpine glacial haze (never pitch-black)
    float belowHorizon = smoothstep(0.02, -0.18, elev);
    col = mix(col, vec3(0.32, 0.42, 0.58), belowHorizon);

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const EVEREST_WORLD_TERRAIN_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vLocalY;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vLocalY = position.y;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const EVEREST_WORLD_TERRAIN_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDir;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vLocalY;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float ridgedDetail(vec2 p) {
    float v = 0.0;
    float a = 0.54;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      float n = 1.0 - abs(noise2(p) * 2.0 - 1.0);
      v += a * (n * n);
      p = rot * p * 2.18 + vec2(1.9, 4.3);
      a *= 0.5;
    }
    return v;
  }

  float smoothFbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = rot * p * 2.07;
      a *= 0.5;
    }
    return v;
  }

  float terrainMicroHeight(vec3 wp, float ly) {
    vec2 couloirUv = wp.xz * 0.22 + vec2(ly * 0.11, -ly * 0.06);
    float chutes = ridgedDetail(couloirUv);
    float strata = sin(ly * 0.85 + smoothFbm(wp.xz * 0.09) * 3.8) * 0.5 + 0.5;
    float rockCrag = ridgedDetail(wp.xz * 0.58 + vec2(7.1, 3.3));
    return chutes * 0.56 + rockCrag * 0.30 + strata * 0.14;
  }

  void main() {
    vec3 geomN = normalize(vWorldNormal);

    // High-resolution procedural rock ribs, glacial crevasses & wind-sculpted snow ripples
    float h0 = terrainMicroHeight(vWorldPos, vLocalY);
    float eps = 0.38;
    float hX = terrainMicroHeight(vWorldPos + vec3(eps, 0.0, 0.0), vLocalY);
    float hZ = terrainMicroHeight(vWorldPos + vec3(0.0, 0.0, eps), vLocalY);
    vec3 microPerturb = vec3((h0 - hX) * 2.75, 0.0, (h0 - hZ) * 2.75);

    float rockExpose = 1.0 - smoothstep(0.68, 0.92, geomN.y);
    vec3 N = normalize(geomN + microPerturb * mix(0.28, 0.72, rockExpose));

    float elevNorm = clamp((vLocalY + 12.0) / 50.0, -0.15, 1.25);
    float slopeUp = clamp(N.y, 0.0, 1.0);

    // Glacial snowfields in lower basins + crisp snow-packed ridge spines vs steep dark granite cliffs
    float snowPattern = smoothFbm(vWorldPos.xz * 0.12 + vec2(2.4, 5.7));
    float snowGully = smoothstep(0.35, 0.68, h0);
    float valleySnowBonus = (1.0 - smoothstep(-16.0, -4.0, vLocalY)) * 0.26;
    float snowBias = slopeUp * 0.88 + snowGully * 0.26 + valleySnowBonus + (snowPattern - 0.5) * 0.26;
    float snowMask = smoothstep(0.56, 0.78, snowBias);

    // Crisp Himalayan slate granite & wind-packed snow/glacial ice
    vec3 granite = mix(vec3(0.065, 0.085, 0.130), vec3(0.21, 0.24, 0.30), smoothstep(0.25, 0.85, h0));
    vec3 alpineSnow = mix(vec3(0.76, 0.85, 0.96), vec3(0.98, 0.99, 1.0), smoothstep(0.30, 0.80, snowPattern));
    vec3 albedo = mix(granite, alpineSnow, snowMask);

    // Unified Golden-Hour Alpenglow + Cool Alpine Sky Bounce (no black artificial shadows)
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float sunFacing = max(dot(N, L), 0.0);
    float summitWarmth = smoothstep(-0.1, 0.55, elevNorm);
    float directSun = pow(sunFacing, 1.05) * (0.28 + 0.86 * summitWarmth);

    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), mix(18.0, 52.0, snowMask)) * mix(0.05, 0.28, snowMask) * directSun;

    vec3 alpenglowSun = mix(vec3(1.0, 0.60, 0.24), vec3(1.0, 0.84, 0.46), summitWarmth);
    vec3 coolSkyFill = mix(vec3(0.18, 0.28, 0.44), vec3(0.46, 0.60, 0.78), clamp(N.y * 0.75 + 0.25, 0.0, 1.0));

    vec3 lit = albedo * (coolSkyFill * 1.12 + alpenglowSun * directSun * 1.92) + alpenglowSun * spec;

    // Warm rim bounce on sunlit snowy arêtes
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
    lit += vec3(0.98, 0.64, 0.32) * fresnel * summitWarmth * sunFacing * 0.26;

    // Natural atmospheric aerial perspective by radial distance (keeps close glaciers sharp & horizon misty)
    float camDist = length(vWorldPos.xz - cameraPosition.xz);
    float aerialHaze = smoothstep(85.0, 395.0, camDist) * 0.56;
    float mistNoise = smoothFbm(vWorldPos.xz * 0.025 + vec2(uTime * 0.014, -uTime * 0.008));
    vec3 hazeColor = mix(vec3(0.38, 0.48, 0.64), vec3(0.84, 0.60, 0.46), clamp(elevNorm * 0.68, 0.0, 1.0));
    vec3 col = mix(lit, hazeColor, clamp(aerialHaze * (0.78 + 0.22 * mistNoise), 0.0, 0.72));

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const SHOWROOM_CLOUD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHOWROOM_CLOUD_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uWarmth;
  uniform float uOpacity;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = rot * p * 2.02;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 c = (vUv - 0.5) * 2.0;
    float radialFade = exp(-dot(c * vec2(1.05, 1.55), c * vec2(1.05, 1.55)) * 1.48);
    float n = fbm(vec2(vUv.x * 3.4 + uSeed + uTime * 0.016, vUv.y * 2.7 + uSeed * 0.5));
    float alpha = smoothstep(0.36, 0.80, n) * radialFade * uOpacity;

    vec3 mistCool = vec3(0.42, 0.52, 0.68);
    vec3 sunsetWarm = mix(vec3(0.96, 0.54, 0.38), vec3(1.0, 0.82, 0.48), smoothstep(0.25, 0.85, vUv.y));
    vec3 col = mix(mistCool, sunsetWarm, uWarmth * (0.45 + 0.55 * n));

    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

const RIDGE_SNOW_VERT = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  uniform float uTime;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    p.x = mod(p.x + uTime * 2.1 + aPhase * 28.0 + 110.0, 220.0) - 110.0;
    p.y = position.y + sin(uTime * 0.42 + aPhase * 6.28) * 1.5 - mod(uTime * 0.5 + aPhase, 7.0) * 0.5;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = aScale * (420.0 / max(-mvPos.z, 25.0));
    vAlpha = 0.14 + 0.20 * (sin(uTime * 0.9 + aPhase * 6.28) * 0.5 + 0.5);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const RIDGE_SNOW_FRAG = /* glsl */ `
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float soft = pow(1.0 - d * 2.0, 1.7);
    gl_FragColor = vec4(1.0, 0.92, 0.82, soft * vAlpha);
  }
`;

const SHOWROOM_CLOUDS = [
  { id: 'sh-plume-r', offset: [24, 24, -242] as [number, number, number], scale: [148, 52, 1] as [number, number, number], seed: 1.4, warmth: 0.96, opacity: 0.58 },
  { id: 'sh-plume-l', offset: [-66, 20, -254] as [number, number, number], scale: [128, 44, 1] as [number, number, number], seed: 4.8, warmth: 0.86, opacity: 0.40 },
  { id: 'sh-mist-l', offset: [-42, -5, -155] as [number, number, number], scale: [130, 32, 1] as [number, number, number], seed: 8.2, warmth: 0.18, opacity: 0.30 },
  { id: 'sh-mist-r', offset: [46, -5, -162] as [number, number, number], scale: [135, 32, 1] as [number, number, number], seed: 11.7, warmth: 0.16, opacity: 0.28 },
];

const cachedBasinGeometryMap = new Map<boolean, THREE.BufferGeometry>();

function getCachedHimalayan360Geometry(isMobile: boolean): THREE.BufferGeometry {
  const cached = cachedBasinGeometryMap.get(isMobile);
  if (cached) return cached;
  const created = createHimalayan360Geometry(isMobile);
  cachedBasinGeometryMap.set(isMobile, created);
  return created;
}

export function EverestShowroomEnvironment({ isMobile }: { isMobile: boolean }) {
  const skyDomeRef = useRef<THREE.Mesh>(null);
  const massifGroupRef = useRef<THREE.Group>(null);
  const snowGroupRef = useRef<THREE.Points>(null);

  const geometries = useMemo(() => {
    const basin360 = getCachedHimalayan360Geometry(isMobile);

    const count = isMobile ? 140 : 210;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (hash2(i, 1.3) - 0.5) * 210;
      positions[i * 3 + 1] = -8 + hash2(i, 2.7) * 52;
      positions[i * 3 + 2] = -25 - hash2(i, 4.9) * 195;
      scales[i] = 0.72 + hash2(i, 6.1) * 1.1;
      phases[i] = hash2(i, 8.3);
    }
    const snowParticles = new THREE.BufferGeometry();
    snowParticles.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    snowParticles.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    snowParticles.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    return { basin360, snowParticles };
  }, [isMobile]);

  const materials = useMemo(() => {
    const sunDir = new THREE.Vector3(-0.88, 0.27, 0.39).normalize();

    const skyMat = new THREE.ShaderMaterial({
      vertexShader: EVEREST_SKY_VERT,
      fragmentShader: EVEREST_SKY_FRAG,
      uniforms: {
        uTime: { value: 0 },
      },
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });

    const terrainMat = new THREE.ShaderMaterial({
      vertexShader: EVEREST_WORLD_TERRAIN_VERT,
      fragmentShader: EVEREST_WORLD_TERRAIN_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: sunDir },
      },
      fog: false,
    });

    const cloudMats = SHOWROOM_CLOUDS.map(
      (c) =>
        new THREE.ShaderMaterial({
          vertexShader: SHOWROOM_CLOUD_VERT,
          fragmentShader: SHOWROOM_CLOUD_FRAG,
          uniforms: {
            uTime: { value: 0 },
            uSeed: { value: c.seed },
            uWarmth: { value: c.warmth },
            uOpacity: { value: c.opacity },
          },
          transparent: true,
          depthWrite: false,
          fog: false,
        })
    );

    const snowMat = new THREE.ShaderMaterial({
      vertexShader: RIDGE_SNOW_VERT,
      fragmentShader: RIDGE_SNOW_FRAG,
      uniforms: {
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });

    return { skyMat, terrainMat, cloudMats, snowMat };
  }, []);

  useEffect(() => {
    return () => {
      // Keep cached basin360 geometry across Showroom re-entries to avoid rebuilding terrain vertices
      geometries.snowParticles.dispose();
      materials.skyMat.dispose();
      materials.terrainMat.dispose();
      for (let i = 0; i < materials.cloudMats.length; i++) {
        materials.cloudMats[i].dispose();
      }
      materials.snowMat.dispose();
    };
  }, [geometries, materials]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const camX = state.camera.position.x;
    const camZ = state.camera.position.z;

    materials.skyMat.uniforms.uTime.value = t;
    materials.terrainMat.uniforms.uTime.value = t;
    materials.snowMat.uniforms.uTime.value = t;
    const cloudMats = materials.cloudMats;
    for (let i = 0; i < cloudMats.length; i++) {
      cloudMats[i].uniforms.uTime.value = t;
    }

    if (skyDomeRef.current) {
      skyDomeRef.current.position.set(camX, -6, camZ);
    }

    if (massifGroupRef.current) {
      massifGroupRef.current.position.set(camX * 0.24, 0, camZ);
    }
    if (snowGroupRef.current) {
      snowGroupRef.current.position.set(camX * 0.35, 0, camZ);
    }
  });

  return (
    <>
      {/* 360° Himalayan Sunset Atmospheric Sky Dome */}
      <mesh ref={skyDomeRef} material={materials.skyMat}>
        <sphereGeometry args={[460, 40, 28]} />
      </mesh>

      {/* Unified 360° Photorealistic Mount Everest Massif, Surrounding Peaks & Khumbu Glacial Valley */}
      <group ref={massifGroupRef}>
        <mesh geometry={geometries.basin360} material={materials.terrainMat} />

        {/* Orographic Summit Banner Clouds & High-Altitude Valley Mist */}
        {SHOWROOM_CLOUDS.map((c, idx) => (
          <mesh
            key={c.id}
            position={c.offset}
            scale={c.scale}
            material={materials.cloudMats[idx]}
          >
            <planeGeometry args={[1, 1]} />
          </mesh>
        ))}
      </group>

      {/* Subtle Wind Spindrift Snow Particles */}
      <points ref={snowGroupRef} geometry={geometries.snowParticles} material={materials.snowMat} />
    </>
  );
}
