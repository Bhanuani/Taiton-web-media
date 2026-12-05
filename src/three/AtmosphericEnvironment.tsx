import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer, MeshReflectorMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { getProceduralTextures } from './textures';
import { JOURNEY_STEP_Y, JOURNEY_STEP_Z, SCENES } from '../data/scenes';
import type { DeviceTier } from '../types/scene';

interface AtmosphericEnvironmentProps {
  scrollProgressRef: React.MutableRefObject<number>;
  deviceTier: DeviceTier;
}

const NOISE_GLSL = /* glsl */ `
  float hash31(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  vec3 hash33(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);

    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    mat3 rot = mat3(
      0.80, -0.60, 0.00,
      0.60,  0.80, 0.00,
      0.00,  0.00, 1.00
    );
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = rot * p * 2.07 + vec3(13.1, 7.7, 5.3);
      a *= 0.5;
    }
    return v;
  }

  float starLayer(vec3 dir, float scale, float sharpness) {
    vec3 p = dir * scale;
    vec3 id = floor(p);
    vec3 f = fract(p) - 0.5;
    vec3 rnd = hash33(id);
    vec3 offset = (rnd - 0.5) * 0.68;
    float d = length(f - offset);
    float mag = pow(rnd.x, 4.2);
    return exp(-d * d * sharpness) * mag;
  }
`;

const SPACE_SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SPACE_SKY_FRAG = /* glsl */ `
  varying vec3 vDir;
  ${NOISE_GLSL}

  void main() {
    vec3 d = normalize(vDir);

    // Deep obsidian cosmos base (high contrast, zero flat blue washout)
    vec3 obsidian = vec3(0.004, 0.010, 0.026);
    vec3 deepCosmos = vec3(0.009, 0.026, 0.068);
    vec3 col = mix(deepCosmos, obsidian, smoothstep(-0.08, 0.45, d.y));

    // Domain-warped volumetric cosmic nebulae matching Reference Image 2
    vec3 q = d * 3.8 + vec3(fbm3(d * 2.1), fbm3(d * 2.3 + 4.2), fbm3(d * 2.2 - 3.1)) * 1.15;
    float nebNoise = fbm3(q * 1.45);
    float dustLane = smoothstep(0.36, 0.68, fbm3(q * 3.1 + vec3(5.2, 1.8, 9.4)));

    float leftCloud = exp(-length((d.xy - vec2(-0.46, 0.11)) * vec2(1.45, 2.3)) * 3.4) * step(d.z, 0.15);
    float rightCloud = exp(-length((d.xy - vec2(0.54, 0.05)) * vec2(1.5, 2.4)) * 3.6) * step(d.z, 0.15);
    float milkyBand = exp(-abs(d.y * 0.85 + d.x * 0.34 - 0.06) * 4.5) * step(d.z, 0.25);

    float nebulaField = (leftCloud * 1.25 + rightCloud * 1.1 + milkyBand * 0.42) * smoothstep(0.28, 0.82, nebNoise);
    float cloudDensity = nebulaField * (1.0 - dustLane * 0.55);

    col += vec3(0.035, 0.16, 0.42) * cloudDensity * 1.35;
    col += vec3(0.14, 0.52, 0.96) * pow(cloudDensity, 1.55) * 1.15;
    col += vec3(0.68, 0.90, 1.0) * pow(cloudDensity, 3.0) * 0.65;

    // Bright icy-cyan nebula core knots on left and right flanks
    float leftKnot = exp(-length((d.xy - vec2(-0.48, 0.12)) * vec2(3.6, 4.2)) * 4.8) * step(d.z, 0.15);
    float rightKnot = exp(-length((d.xy - vec2(0.56, 0.06)) * vec2(3.8, 4.5)) * 5.2) * step(d.z, 0.15);
    col += vec3(0.36, 0.78, 1.0) * (leftKnot + rightKnot * 0.85) * (0.55 + nebNoise * 0.65) * 0.72;

    // Multi-tier pinpoint starfield (crisp sub-pixel stars, zero blurry dots)
    float s1 = starLayer(d, 72.0, 260.0);
    float s2 = starLayer(d + vec3(0.37, 0.19, 0.61), 135.0, 320.0);
    float s3 = starLayer(d + vec3(0.83, 0.41, 0.17), 220.0, 420.0);
    float brightStar = starLayer(d + vec3(0.11, 0.73, 0.29), 34.0, 190.0);

    vec3 starTint = mix(vec3(0.75, 0.88, 1.0), vec3(1.0, 0.92, 0.78), hash31(floor(d * 72.0)));
    col += starTint * (s1 * 1.15 + s2 * 0.85 + s3 * 0.55);
    col += vec3(0.88, 0.95, 1.0) * brightStar * 2.4;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const GALAXY_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GALAXY_FRAG = /* glsl */ `
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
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

  float fbm2(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 m = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = m * p * 2.05 + vec2(7.3, 4.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    // Inclined elliptical disk coordinates
    vec2 uv = (vUv - 0.5) * 2.0;
    vec2 disk = vec2(uv.x, uv.y * 1.95);
    float r = length(disk);
    if (r > 0.98) discard;

    float angle = atan(disk.y, abs(disk.x) < 1e-5 ? 1e-5 : disk.x);
    float warp = fbm2(disk * 5.5 + vec2(1.4, 2.9));
    float fineDust = fbm2(disk * 14.0 + vec2(warp * 1.5));

    // Logarithmic spiral structure with fine organic arm filamentation (zero cartoon S-shape)
    float logR = log(max(r, 0.025));
    float phase = angle * 2.0 - logR * 5.6 + (warp - 0.5) * 1.65;
    float armMain = pow(0.5 + 0.5 * cos(phase), 2.4);
    float armSecondary = pow(0.5 + 0.5 * cos(phase * 2.0 + 1.2 + warp * 2.0), 3.0);
    float dustAbsorption = smoothstep(0.38, 0.72, fineDust);

    float diskFade = smoothstep(0.96, 0.14, r);
    float armDensity = (armMain * 0.78 + armSecondary * 0.36) * diskFade * (1.0 - dustAbsorption * 0.58);
    armDensity *= smoothstep(0.06, 0.24, r);

    // Warm golden galactic bulge + luminous lavender-blue outer spiral arms
    float bulge = exp(-r * 6.8) + exp(-r * 16.0) * 0.95;
    vec3 coreCol = vec3(1.0, 0.90, 0.74);
    vec3 armCol = mix(vec3(0.32, 0.56, 0.96), vec3(0.76, 0.88, 1.0), fineDust);
    vec3 haloCol = vec3(0.14, 0.34, 0.76) * exp(-r * 3.1) * diskFade;

    // Fine resolved star clusters along spiral ridges
    float knots = pow(max(noise2(disk * 36.0) - 0.52, 0.0) * 2.1, 2.2) * armDensity;

    vec3 col = haloCol * 0.55 + armCol * armDensity * 0.92 + coreCol * bulge * 1.25 + vec3(0.9, 0.95, 1.0) * knots * 1.3;
    float alpha = clamp((bulge + armDensity + exp(-r * 3.5) * 0.32) * diskFade, 0.0, 1.0);

    gl_FragColor = vec4(col, alpha);
  }
`;

const MOON_VERT = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vLocalPos = normalize(position);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const MOON_FRAG = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  ${NOISE_GLSL}

  float craterField(vec3 p, float scale) {
    vec3 sp = p * scale;
    vec3 id = floor(sp);
    vec3 f = fract(sp);
    vec3 base = floor(f + 0.5) - 1.0;
    float minD = 1.6;
    float seed = 0.0;
    for (int z = 0; z <= 1; z++) {
      for (int y = 0; y <= 1; y++) {
        for (int x = 0; x <= 1; x++) {
          vec3 n = base + vec3(float(x), float(y), float(z));
          vec3 cell = id + n;
          vec3 rnd = hash33(cell);
          vec3 pt = n + 0.22 + 0.56 * rnd - f;
          float d = length(pt);
          if (d < minD) {
            minD = d;
            seed = rnd.x;
          }
        }
      }
    }
    float radius = 0.24 + seed * 0.28;
    float t = clamp(minD / radius, 0.0, 1.4);
    // Depressed crater floor + sharp raised rim
    float bowl = -smoothstep(0.95, 0.12, t) * 0.55;
    float rim = exp(-pow((t - 0.96) * 6.5, 2.0)) * 0.35;
    return (bowl + rim) * smoothstep(0.25, 0.78, seed);
  }

  float lunarHeight(vec3 p) {
    float mariaMask = fbm3(p * 2.2 + vec3(1.8, -0.7, 3.1));
    float regolith = fbm3(p * 11.5) * 0.24 + fbm3(p * 28.0) * 0.1;
    float largeCraters = craterField(p + vec3(0.4), 3.6) * 0.65;
    float medCraters = craterField(p + vec3(2.1), 8.2) * 0.34;
    float microCraters = craterField(p + vec3(5.7), 18.0) * 0.14;
    return mariaMask * 0.25 + regolith + largeCraters + medCraters + microCraters;
  }

  void main() {
    vec3 p = normalize(vLocalPos);
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);

    // Finite-difference tangent-space normal perturbation for razor-sharp crater relief
    vec3 upRef = abs(p.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 T = normalize(cross(upRef, p));
    vec3 B = normalize(cross(p, T));
    float eps = 0.008;
    float h0 = lunarHeight(p);
    float hx = lunarHeight(normalize(p + T * eps));
    float hy = lunarHeight(normalize(p + B * eps));

    vec3 wUp = abs(N.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 wT = normalize(cross(wUp, N));
    vec3 wB = normalize(cross(N, wT));
    float bumpStrength = 2.6;
    vec3 N_bump = normalize(N - (wT * (hx - h0) + wB * (hy - h0)) / eps * bumpStrength * 0.028);

    // Basaltic maria vs bright highland anorthosite albedo
    float maria = smoothstep(0.42, 0.68, fbm3(p * 2.3 + vec3(1.8, -0.7, 3.1)) + fbm3(p * 6.0) * 0.18);
    vec3 mariaCol = vec3(0.24, 0.28, 0.35);
    vec3 highlandCol = vec3(0.76, 0.81, 0.89);
    vec3 albedo = mix(highlandCol, mariaCol, maria);
    albedo *= 0.84 + 0.32 * fbm3(p * 24.0);

    // Crisp upper-left solar illumination creating crescent terminator shadow
    vec3 sunDir = normalize(vec3(-0.82, 0.36, 0.44));
    float ndotl = max(dot(N_bump, sunDir), 0.0);
    float macroShadow = smoothstep(-0.04, 0.16, dot(N, sunDir));
    float lunarDiffuse = pow(ndotl, 0.72) * macroShadow;

    // Subtle Earthshine + cool space atmospheric rim glow
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.4);
    vec3 sunlit = albedo * lunarDiffuse * 1.48;
    vec3 nightSide = albedo * vec3(0.015, 0.032, 0.068) * (1.0 - macroShadow * 0.5);
    vec3 rimGlow = vec3(0.32, 0.64, 0.96) * rim * (0.28 + 0.55 * macroShadow);

    vec3 col = sunlit + nightSide + rimGlow;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const EARTH_HORIZON_VERT = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vLocalPos = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const EARTH_HORIZON_FRAG = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  ${NOISE_GLSL}

  void main() {
    vec3 p = normalize(vLocalPos);
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewDir);

    // Continental shelves & deep twilight oceans
    vec3 warp = vec3(fbm3(p * 3.8), fbm3(p * 3.9 + 5.1), fbm3(p * 3.7 - 2.4));
    float cont = fbm3(p * 4.8 + warp * 0.85);
    float landMask = smoothstep(0.49, 0.59, cont);

    vec3 deepOcean = vec3(0.014, 0.055, 0.145);
    vec3 shelfOcean = vec3(0.032, 0.145, 0.34);
    vec3 continentCol = vec3(0.048, 0.115, 0.21);
    vec3 surface = mix(mix(deepOcean, shelfOcean, smoothstep(0.34, 0.49, cont)), continentCol, landMask);

    // Swirled cyclonic cloud bands lit softly along planetary twilight
    vec3 cloudP = vec3(p.x * 7.5, p.y * 14.0, p.z * 7.5) + warp * 1.4;
    float clouds = smoothstep(0.46, 0.78, fbm3(cloudP));
    float ndotv = max(dot(N, V), 0.0);
    float horizonSun = pow(1.0 - ndotv, 1.75);

    vec3 cloudLight = mix(vec3(0.18, 0.38, 0.65), vec3(0.84, 0.94, 1.0), horizonSun);
    vec3 col = mix(surface, cloudLight, clouds * 0.68);

    // Warm golden night-side city light networks & metropolitan hubs
    float metroRegion = smoothstep(0.46, 0.72, fbm3(p * 11.0 + vec3(2.4, 8.1, 4.7)));
    float filaments = pow(max(1.0 - abs(fbm3(p * 38.0) - 0.5) * 4.5, 0.0), 2.4);
    float cityNodes = pow(max(noise3(p * 115.0) - 0.58, 0.0) * 2.38, 2.2);
    float hubGlow = pow(max(noise3(p * 26.0) - 0.56, 0.0) * 2.27, 2.0);
    float cityMask = landMask * metroRegion * (1.0 - clouds * 0.75) * smoothstep(0.02, 0.26, ndotv);

    vec3 cityCol = vec3(1.0, 0.78, 0.40) * (filaments * 0.55 + hubGlow * 0.85) + vec3(1.0, 0.92, 0.72) * cityNodes * 1.5;
    col += cityCol * cityMask * 1.45;

    // Photorealistic Rayleigh & Mie atmospheric limb scatter matching Reference Image 2
    float fresnel = 1.0 - ndotv;
    float rayleigh = pow(fresnel, 2.2);
    float mieLimb = pow(fresnel, 5.0);
    col += vec3(0.09, 0.44, 0.92) * rayleigh * 1.15;
    col += vec3(0.32, 0.78, 1.0) * pow(fresnel, 3.6) * 1.15;
    col += vec3(0.82, 0.96, 1.0) * mieLimb * 1.25;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const EARTH_ATMO_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const EARTH_ATMO_FRAG = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    float ndotv = dot(normalize(vNormal), normalize(vViewDir));
    // BackSide outer shell (R=256.5) around Earth (R=252): abs(ndotv) is 0 at outer border and ~0.186 at Earth limb
    float edgeT = clamp(abs(ndotv) / 0.186, 0.0, 1.0);
    float halo = pow(edgeT, 2.2) * step(ndotv, 0.0);
    vec3 col = mix(vec3(0.08, 0.42, 0.96), vec3(0.72, 0.94, 1.0), pow(edgeT, 2.8));
    gl_FragColor = vec4(col, halo * 0.9);
  }
`;

const PARTICLE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  attribute float aScale;
  attribute float aSpeed;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    pos.y += sin(uTime * aSpeed + pos.x * 0.7) * 0.22;
    pos.x += cos(uTime * aSpeed * 0.7 + pos.z * 0.4) * 0.16;
    pos.z += sin(uScroll * 6.2831 + pos.y) * 0.4;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aScale * (24.0 / max(-mvPosition.z, 2.0));
    gl_Position = projectionMatrix * mvPosition;

    float distFade = smoothstep(38.0, 8.0, -mvPosition.z);
    vAlpha = distFade * (0.08 + 0.08 * sin(uTime * 1.1 + aScale * 12.0));
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    float circle = smoothstep(0.5, 0.05, d);
    vec3 col = vec3(0.76, 0.90, 1.0);
    gl_FragColor = vec4(col, circle * clamp(vAlpha, 0.0, 0.18));
  }
`;

function createSpaceSceneTextures() {
  // 1. Continuous Dark Metallic-Glass Platform Albedo + Roughness (radial horizon fade, architectural panel joints)
  const size = 1024;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  // Smooth distance vignette so the platform melts imperceptibly into the Earth horizon with zero hard border
  const vignette = aCtx.createRadialGradient(size * 0.5, size * 0.62, size * 0.08, size * 0.5, size * 0.52, size * 0.52);
  vignette.addColorStop(0, '#142947');
  vignette.addColorStop(0.45, '#0B1B33');
  vignette.addColorStop(0.82, '#040C1C');
  vignette.addColorStop(1, '#020610');
  aCtx.fillStyle = vignette;
  aCtx.fillRect(0, 0, size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#363636';
  rCtx.fillRect(0, 0, size, size);

  // Subtle architectural radial & rectilinear metallic panel expansion seams
  aCtx.strokeStyle = 'rgba(130, 192, 255, 0.10)';
  aCtx.lineWidth = 1.2;
  rCtx.strokeStyle = '#686868';
  rCtx.lineWidth = 1.5;

  const gridCount = 24;
  const step = size / gridCount;
  for (let i = 1; i < gridCount; i++) {
    const pos = i * step;
    aCtx.beginPath();
    aCtx.moveTo(pos, 0);
    aCtx.lineTo(pos, size);
    aCtx.moveTo(0, pos);
    aCtx.lineTo(size, pos);
    aCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(pos, 0);
    rCtx.lineTo(pos, size);
    rCtx.moveTo(0, pos);
    rCtx.lineTo(size, pos);
    rCtx.stroke();
  }

  // Subtle micro-brushed directional streaks on the metallic glass surface
  let seed = 5519;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 18 + rand() * 85;
    const v = Math.floor(38 + rand() * 34);
    rCtx.strokeStyle = `rgba(${v},${v},${v},0.16)`;
    rCtx.lineWidth = 0.8;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + len, y + (rand() - 0.5) * 2);
    rCtx.stroke();
  }

  const floorAlbedoTex = new THREE.CanvasTexture(albedoCanvas);
  floorAlbedoTex.colorSpace = THREE.SRGBColorSpace;
  floorAlbedoTex.anisotropy = 8;

  const floorRoughnessTex = new THREE.CanvasTexture(roughCanvas);
  floorRoughnessTex.anisotropy = 8;

  // 2. Razor-crisp Precision Glowing Circular Floor Ring matching Reference Image 2
  const ringSize = 1024;
  const ringCanvas = document.createElement('canvas');
  ringCanvas.width = ringSize;
  ringCanvas.height = ringSize;
  const ringCtx = ringCanvas.getContext('2d')!;
  const half = ringSize * 0.5;
  const ringRadius = ringSize * 0.42;

  const rGrad = ringCtx.createRadialGradient(half, half, ringRadius - 22, half, half, ringRadius + 22);
  rGrad.addColorStop(0, 'rgba(65, 175, 255, 0)');
  rGrad.addColorStop(0.32, 'rgba(85, 195, 255, 0.14)');
  rGrad.addColorStop(0.46, 'rgba(165, 232, 255, 0.62)');
  rGrad.addColorStop(0.5, 'rgba(245, 252, 255, 1.0)');
  rGrad.addColorStop(0.54, 'rgba(165, 232, 255, 0.62)');
  rGrad.addColorStop(0.68, 'rgba(85, 195, 255, 0.14)');
  rGrad.addColorStop(1, 'rgba(65, 175, 255, 0)');
  ringCtx.fillStyle = rGrad;
  ringCtx.fillRect(0, 0, ringSize, ringSize);

  const floorRingTex = new THREE.CanvasTexture(ringCanvas);
  floorRingTex.colorSpace = THREE.SRGBColorSpace;
  floorRingTex.anisotropy = 8;

  return {
    floorAlbedoTex,
    floorRoughnessTex,
    floorRingTex,
    dispose: () => {
      floorAlbedoTex.dispose();
      floorRoughnessTex.dispose();
      floorRingTex.dispose();
    },
  };
}

export function AtmosphericEnvironment({
  scrollProgressRef,
  deviceTier,
}: AtmosphericEnvironmentProps) {
  const textures = useMemo(() => getProceduralTextures(), []);
  const spaceTextures = useMemo(() => createSpaceSceneTextures(), []);
  const keyLightRef = useRef<THREE.SpotLight>(null);
  const rimLightRef = useRef<THREE.DirectionalLight>(null);
  const ambientDustRef = useRef<THREE.Points>(null);
  const bgColorRef = useRef<THREE.Color>(null);
  const fogRef = useRef<THREE.FogExp2>(null);

  const skyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SPACE_SKY_VERT,
        fragmentShader: SPACE_SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    []
  );

  const galaxyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: GALAXY_VERT,
        fragmentShader: GALAXY_FRAG,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    []
  );

  const moonMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: MOON_VERT,
        fragmentShader: MOON_FRAG,
        fog: false,
      }),
    []
  );

  const earthMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: EARTH_HORIZON_VERT,
        fragmentShader: EARTH_HORIZON_FRAG,
        fog: false,
      }),
    []
  );

  const earthAtmoMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: EARTH_ATMO_VERT,
        fragmentShader: EARTH_ATMO_FRAG,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    []
  );

  const atmosphereStops = useMemo(
    () => ({
      bgHero: new THREE.Color('#020714'),
      bgMid: new THREE.Color('#040D1E'),
      bgFinale: new THREE.Color('#020816'),
    }),
    []
  );

  const particleUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uScroll: { value: 0 },
    }),
    []
  );

  const particleGeometry = useMemo(() => {
    const count = Math.min(deviceTier.particleCount, 90);
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const speeds = new Float32Array(count);

    let seed = 9001;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * 28;
      positions[i * 3 + 1] = rand() * 8.5 + 0.35;
      positions[i * 3 + 2] = 10 - rand() * 72;
      scales[i] = 0.25 + rand() * 0.45;
      speeds[i] = 0.2 + rand() * 0.4;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    return geo;
  }, [deviceTier.particleCount]);

  const starGeometry = useMemo(() => {
    const starCount = deviceTier.isMobile ? 450 : 900;
    const pos = new Float32Array(starCount * 3);
    let seed = 4817;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < starCount; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = rand() * Math.PI * 0.47;
      const r = 215;
      pos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      pos[i * 3 + 1] = Math.cos(phi) * r + 1.0;
      pos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r - 22;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return geo;
  }, [deviceTier.isMobile]);

  const particleMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: particleUniforms,
        vertexShader: PARTICLE_VERT,
        fragmentShader: PARTICLE_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [particleUniforms]
  );

  // Reusable brushed-aluminium & polished-silver materials for architectural pillars
  const pillarMaterials = useMemo(() => {
    const brushedSilver = new THREE.MeshStandardMaterial({
      color: '#D8E3F0',
      metalness: 0.91,
      roughness: 0.26,
      roughnessMap: textures.brushedRoughness,
      bumpMap: textures.brushedBump,
      bumpScale: 0.012,
      envMapIntensity: 1.55,
    });

    const polishedEdgeTrim = new THREE.MeshStandardMaterial({
      color: '#EEF5FF',
      metalness: 0.97,
      roughness: 0.1,
      envMapIntensity: 1.85,
    });

    const darkShadowChannel = new THREE.MeshStandardMaterial({
      color: '#102038',
      metalness: 0.85,
      roughness: 0.34,
      envMapIntensity: 1.1,
    });

    const subtleChannelGlow = new THREE.MeshStandardMaterial({
      color: '#C8ECFF',
      emissive: '#78C8FF',
      emissiveIntensity: 0.72,
      roughness: 0.22,
      metalness: 0.2,
    });

    const darkPlinthCollar = new THREE.MeshStandardMaterial({
      color: '#0A1628',
      metalness: 0.88,
      roughness: 0.28,
      envMapIntensity: 1.2,
    });

    return {
      brushedSilver,
      polishedEdgeTrim,
      darkShadowChannel,
      subtleChannelGlow,
      darkPlinthCollar,
      dispose: () => {
        brushedSilver.dispose();
        polishedEdgeTrim.dispose();
        darkShadowChannel.dispose();
        subtleChannelGlow.dispose();
        darkPlinthCollar.dispose();
      },
    };
  }, [textures.brushedRoughness, textures.brushedBump]);

  useEffect(() => {
    return () => {
      skyMaterial.dispose();
      galaxyMaterial.dispose();
      moonMaterial.dispose();
      earthMaterial.dispose();
      earthAtmoMaterial.dispose();
      spaceTextures.dispose();
      particleGeometry.dispose();
      starGeometry.dispose();
      particleMaterial.dispose();
      pillarMaterials.dispose();
    };
  }, [
    skyMaterial,
    galaxyMaterial,
    moonMaterial,
    earthMaterial,
    earthAtmoMaterial,
    spaceTextures,
    particleGeometry,
    starGeometry,
    particleMaterial,
    pillarMaterials,
  ]);

  useFrame((state) => {
    const p = scrollProgressRef.current;
    particleUniforms.uTime.value = state.clock.elapsedTime;
    particleUniforms.uScroll.value = p;

    if (bgColorRef.current && fogRef.current) {
      const midW = THREE.MathUtils.smoothstep(p, 0.24, 0.45) * (1 - THREE.MathUtils.smoothstep(p, 0.72, 0.88));
      const finW = THREE.MathUtils.smoothstep(p, 0.85, 0.95);
      bgColorRef.current
        .copy(atmosphereStops.bgHero)
        .lerp(atmosphereStops.bgMid, midW)
        .lerp(atmosphereStops.bgFinale, finW);
      fogRef.current.color.copy(bgColorRef.current);
    }

    if (keyLightRef.current) {
      const zFocus = THREE.MathUtils.lerp(2, -144, p);
      const yFocus = THREE.MathUtils.lerp(1.4, 9.2, p);
      keyLightRef.current.position.set(
        4.5 + Math.sin(p * Math.PI * 3) * 3.0,
        yFocus + 7.6,
        zFocus + 6
      );
      keyLightRef.current.target.position.set(0, yFocus, zFocus);
      keyLightRef.current.target.updateMatrixWorld();
      keyLightRef.current.intensity = 120 + Math.sin(p * Math.PI * 6) * 14;
    }

    if (rimLightRef.current) {
      rimLightRef.current.intensity = 1.75 + Math.cos(p * Math.PI * 4) * 0.2;
    }
  });

  return (
    <>
      <color ref={bgColorRef} attach="background" args={['#020714']} />
      <fogExp2 ref={fogRef} attach="fog" args={['#020714', deviceTier.isMobile ? 0.0042 : 0.0028]} />

      {/* 360-Degree Photorealistic Deep-Space Skybox with Nebulae & Pinpoint Stars */}
      <mesh position={[0, 1.5, -22]} material={skyMaterial}>
        <sphereGeometry args={[320, 48, 32]} />
      </mesh>

      {/* Subtle Parallax Foreground Pinpoint Stars */}
      <points geometry={starGeometry}>
        <pointsMaterial
          color="#DCEEFF"
          size={0.22}
          sizeAttenuation
          transparent
          opacity={0.78}
          fog={false}
          depthWrite={false}
        />
      </points>

      {/* Photorealistic Inclined Spiral Galaxy (Upper-Left Space Vault) */}
      <mesh position={[-46, 36, -165]} rotation={[0.35, 0.24, 0.48]} material={galaxyMaterial}>
        <planeGeometry args={[58, 42]} />
      </mesh>

      {/* Detailed Cratered Photographic Moon (Upper-Right Space Vault) */}
      <mesh position={[47.4, 29.7, -160]} material={moonMaterial}>
        <sphereGeometry args={[13.6, 64, 48]} />
      </mesh>

      {/* Massive Curved Planet Earth Horizon + Rayleigh Atmospheric Scatter Limb */}
      <group position={[0, -230, -215]} rotation={[0.08, -0.35, 0]}>
        <mesh material={earthMaterial}>
          <sphereGeometry args={[252, 96, 48, 0, Math.PI * 2, 0, 1.05]} />
        </mesh>
        <mesh material={earthAtmoMaterial}>
          <sphereGeometry args={[256.5, 64, 32, 0, Math.PI * 2, 0, 1.08]} />
        </mesh>
      </group>

      {/* Photorealistic HDR Space & Architectural Studio Reflection Environment */}
      <Environment resolution={deviceTier.envResolution} frames={1}>
        <mesh scale={50}>
          <sphereGeometry args={[1, 24, 16]} />
          <meshBasicMaterial color="#030B1C" side={THREE.BackSide} />
        </mesh>
        <group>
          {/* Crisp overhead cool-white softbox for clean silver specular edges */}
          <Lightformer
            form="rect"
            intensity={2.6}
            color="#F0F7FF"
            position={[0, 11, -6]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[24, 3.2, 1]}
          />
          {/* Left & Right vertical architectural kicker strips for pillar edge reflections */}
          <Lightformer
            form="rect"
            intensity={3.0}
            color="#DCEEFF"
            position={[-14, 5, -14]}
            rotation={[0, Math.PI / 2.4, 0]}
            scale={[18, 8, 1]}
          />
          <Lightformer
            form="rect"
            intensity={2.8}
            color="#C4E4FF"
            position={[14, 5, -14]}
            rotation={[0, -Math.PI / 2.4, 0]}
            scale={[18, 8, 1]}
          />
          {/* Distant Earth-limb cyan horizon bounce */}
          <Lightformer
            form="rect"
            intensity={2.2}
            color="#1E7AE0"
            position={[0, 2.2, -24]}
            scale={[38, 4.5, 1]}
          />
          <Lightformer
            form="ring"
            intensity={0.9}
            color="#0B2E5C"
            position={[0, -6, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={22}
          />
        </group>
      </Environment>

      {/* Balanced Cool Space Illumination & Crisp Showroom Key Spotlight */}
      <ambientLight intensity={0.22} color="#68A2DE" />
      <directionalLight
        ref={rimLightRef}
        position={[-8, 9, -16]}
        intensity={1.75}
        color="#7AC8FF"
      />
      <spotLight
        ref={keyLightRef}
        position={[4.5, 9.2, 6]}
        angle={0.44}
        penumbra={0.9}
        intensity={118}
        distance={38}
        decay={1.85}
        color="#F0F7FF"
        castShadow={!deviceTier.isMobile}
        shadow-mapSize-width={deviceTier.shadowMapSize}
        shadow-mapSize-height={deviceTier.shadowMapSize}
        shadow-bias={-0.0002}
        shadow-normalBias={0.035}
        shadow-radius={3}
      />

      {/* Continuous Reflective Metallic-Glass Platform blending into Earth Horizon */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -80]} receiveShadow>
        <planeGeometry args={[240, 260]} />
        {deviceTier.isMobile ? (
          <meshPhysicalMaterial
            map={spaceTextures.floorAlbedoTex}
            roughnessMap={spaceTextures.floorRoughnessTex}
            color="#D8E8FA"
            metalness={0.84}
            roughness={0.48}
            clearcoat={0.92}
            clearcoatRoughness={0.14}
            envMapIntensity={1.55}
          />
        ) : (
          <MeshReflectorMaterial
            blur={[260, 80]}
            resolution={deviceTier.isTablet ? 512 : 1024}
            mixBlur={0.72}
            mixStrength={2.15}
            roughness={0.48}
            roughnessMap={spaceTextures.floorRoughnessTex}
            map={spaceTextures.floorAlbedoTex}
            depthScale={0.85}
            minDepthThreshold={0.35}
            maxDepthThreshold={1.35}
            color="#D4E6FA"
            metalness={0.85}
            mirror={0.82}
          />
        )}
      </mesh>

      {/* Razor-Sharp Architectural Light Ring encircling Hero Sliding Door */}
      <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12.8, 12.8]} />
        <meshBasicMaterial
          map={spaceTextures.floorRingTex}
          transparent
          opacity={0.92}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Subtle Specular Perspective Floor Seam Inlays spanning full 13-scene corridor */}
      {[-3.4, 3.4].map((x) => (
        <mesh key={x} position={[x, -0.014, -72]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.016, 168]} />
          <meshBasicMaterial color="#4FA8E8" transparent opacity={0.22} depthWrite={false} />
        </mesh>
      ))}

      {/* Ascending Architectural Staircase Promenade (2017 Step 01 -> 2027 Step 13) */}
      <group>
        {SCENES.map((scene, idx) => {
          const stepY = idx * JOURNEY_STEP_Y;
          const stepZ = -idx * JOURNEY_STEP_Z;
          const hasNext = idx < SCENES.length - 1;
          const subTreads = [0, 1, 2, 3];

          return (
            <group key={scene.id}>
              {/* Monumental Terrace Landing under each chronological milestone */}
              {idx > 0 && (
                <group position={[0, stepY / 2 - 0.01, stepZ]}>
                  <mesh receiveShadow material={pillarMaterials.darkPlinthCollar}>
                    <boxGeometry args={[6.6, stepY + 0.02, 6.2]} />
                  </mesh>
                  <mesh position={[0, stepY / 2 + 0.008, 3.09]} material={pillarMaterials.subtleChannelGlow}>
                    <boxGeometry args={[6.4, 0.024, 0.03]} />
                  </mesh>
                </group>
              )}

              {/* 4 Rising Stair Treads bridging Landing idx to Landing idx + 1 */}
              {hasNext &&
                subTreads.map((treadIdx) => {
                  const treadY = stepY + (treadIdx + 1) * (JOURNEY_STEP_Y / 4);
                  const treadZ = stepZ - 3.6 - treadIdx * 1.45;
                  return (
                    <group key={treadIdx} position={[0, treadY / 2 - 0.01, treadZ]}>
                      <mesh receiveShadow material={pillarMaterials.darkPlinthCollar}>
                        <boxGeometry args={[5.4, treadY + 0.02, 1.42]} />
                      </mesh>
                      <mesh
                        position={[0, treadY / 2 + 0.008, 0.7]}
                        material={pillarMaterials.subtleChannelGlow}
                      >
                        <boxGeometry args={[5.2, 0.02, 0.026]} />
                      </mesh>
                    </group>
                  );
                })}
            </group>
          );
        })}
      </group>

      {/* Brushed Aluminium & Polished Silver Architectural Pillars spanning full journey */}
      {[-6, -20, -34, -48, -62, -76, -90, -104, -118, -132, -146].map((z) =>
        [-10.5, 10.5].map((x) => {
          const innerSign = x < 0 ? 1 : -1;
          return (
            <group key={`${x}_${z}`} position={[x, -0.02, z]}>
              {/* Dark Anodized Floor Shadow-Gap Base Plinth (Grounded Flush at y = -0.02) */}
              <mesh position={[0, 0.03, 0]} material={pillarMaterials.darkPlinthCollar} receiveShadow>
                <boxGeometry args={[0.62, 0.06, 1.42]} />
              </mesh>

              {/* Main Brushed Silver-Aluminium Architectural Column */}
              <mesh position={[0, 8.23, 0]} material={pillarMaterials.brushedSilver} receiveShadow>
                <boxGeometry args={[0.58, 16.4, 1.38]} />
              </mesh>

              {/* Polished Silver Specular Edge Bevel Strips for Crisp Natural Rim Reflections */}
              <mesh
                position={[innerSign * 0.285, 8.23, 0.675]}
                material={pillarMaterials.polishedEdgeTrim}
              >
                <boxGeometry args={[0.028, 16.4, 0.036]} />
              </mesh>
              <mesh
                position={[innerSign * 0.285, 8.23, -0.675]}
                material={pillarMaterials.polishedEdgeTrim}
              >
                <boxGeometry args={[0.028, 16.4, 0.036]} />
              </mesh>

              {/* Recessed Architectural Reveal Channel + Soft Indirect Bounce Strip */}
              <mesh
                position={[innerSign * 0.291, 8.15, 0]}
                material={pillarMaterials.darkShadowChannel}
              >
                <boxGeometry args={[0.016, 15.8, 0.14]} />
              </mesh>
              <mesh
                position={[innerSign * 0.296, 8.15, 0]}
                material={pillarMaterials.subtleChannelGlow}
              >
                <boxGeometry args={[0.008, 15.6, 0.045]} />
              </mesh>
            </group>
          );
        })
      )}

      {/* Ultra-Subtle Fine Atmospheric Dust Motes */}
      <points ref={ambientDustRef} geometry={particleGeometry} material={particleMaterial} />
    </>
  );
}
