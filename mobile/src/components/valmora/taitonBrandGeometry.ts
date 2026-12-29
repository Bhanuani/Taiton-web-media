import * as THREE from 'three';
import { getValmoraMetalTextures } from '../../three/textures';

const LETTER_EXTRUDE_SETTINGS: THREE.ExtrudeGeometryOptions = {
  depth: 0.42,
  bevelEnabled: true,
  bevelThickness: 0.045,
  bevelSize: 0.032,
  bevelSegments: 4,
  curveSegments: 28,
};

function makeTriangleOuterRimGeometry(): THREE.BufferGeometry {
  // Exact aligned double-frame triangle rim (same origin, zero independent center() drift)
  const outer = new THREE.Shape();
  outer.moveTo(0, 1.05);
  outer.lineTo(1.22, -0.78);
  outer.lineTo(-1.22, -0.78);
  outer.closePath();

  const innerHole = new THREE.Path();
  innerHole.moveTo(0, 0.8);
  innerHole.lineTo(-0.96, -0.62);
  innerHole.lineTo(0.96, -0.62);
  innerHole.closePath();
  outer.holes.push(innerHole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.042,
    bevelSize: 0.032,
    bevelSegments: 4,
  });
  geo.translate(0, 0, -0.22);
  return geo;
}

function makeTriangleBlueCoreGeometry(): THREE.BufferGeometry {
  const tri = new THREE.Shape();
  tri.moveTo(0, 0.83);
  tri.lineTo(0.99, -0.64);
  tri.lineTo(-0.99, -0.64);
  tri.closePath();

  const geo = new THREE.ExtrudeGeometry(tri, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.018,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -0.18);
  return geo;
}

function makeTShape(scale = 1): THREE.Shape {
  const s = new THREE.Shape();
  const topW = 0.44 * scale;
  const topY = 0.5 * scale;
  const barBot = 0.36 * scale;
  const serifDrop = 0.25 * scale;
  const stemW = 0.095 * scale;
  const footW = 0.23 * scale;
  const footTop = -0.43 * scale;
  const footY = -0.5 * scale;

  s.moveTo(-topW, topY);
  s.lineTo(topW, topY);
  s.lineTo(topW, serifDrop);
  s.lineTo(topW - 0.065 * scale, serifDrop);
  s.quadraticCurveTo(topW - 0.09 * scale, barBot, stemW + 0.04 * scale, barBot);
  s.lineTo(stemW, barBot - 0.03 * scale);
  s.lineTo(stemW, footTop);
  s.quadraticCurveTo(stemW + 0.03 * scale, footY + 0.04 * scale, footW, footY);
  s.lineTo(-footW, footY);
  s.quadraticCurveTo(-stemW - 0.03 * scale, footY + 0.04 * scale, -stemW, footTop);
  s.lineTo(-stemW, barBot - 0.03 * scale);
  s.lineTo(-stemW - 0.04 * scale, barBot);
  s.quadraticCurveTo(-topW + 0.09 * scale, barBot, -topW + 0.065 * scale, serifDrop);
  s.lineTo(-topW, serifDrop);
  s.closePath();
  return s;
}

function makeAShape(): THREE.Shape {
  const s = new THREE.Shape();
  // Classical Roman serif A with left hairline, thick right leg, crossbar, and foot serifs
  s.moveTo(-0.04, 0.52);
  s.lineTo(0.06, 0.52);
  s.lineTo(0.41, -0.44);
  s.lineTo(0.49, -0.46);
  s.lineTo(0.49, -0.5);
  s.lineTo(0.14, -0.5);
  s.lineTo(0.14, -0.46);
  s.lineTo(0.22, -0.44);
  s.lineTo(0.13, -0.17);
  s.lineTo(-0.16, -0.17);
  s.lineTo(-0.26, -0.44);
  s.lineTo(-0.17, -0.46);
  s.lineTo(-0.17, -0.5);
  s.lineTo(-0.48, -0.5);
  s.lineTo(-0.48, -0.46);
  s.lineTo(-0.39, -0.44);
  s.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-0.01, 0.25);
  hole.lineTo(0.1, -0.08);
  hole.lineTo(-0.13, -0.08);
  hole.closePath();
  s.holes.push(hole);
  return s;
}

function makeIShape(): THREE.Shape {
  const s = new THREE.Shape();
  const stem = 0.1;
  const serif = 0.23;
  s.moveTo(-serif, 0.5);
  s.lineTo(serif, 0.5);
  s.lineTo(serif, 0.45);
  s.quadraticCurveTo(stem + 0.03, 0.42, stem, 0.36);
  s.lineTo(stem, -0.36);
  s.quadraticCurveTo(stem + 0.03, -0.42, serif, -0.45);
  s.lineTo(serif, -0.5);
  s.lineTo(-serif, -0.5);
  s.lineTo(-serif, -0.45);
  s.quadraticCurveTo(-stem - 0.03, -0.42, -stem, -0.36);
  s.lineTo(-stem, 0.36);
  s.quadraticCurveTo(-stem - 0.03, 0.42, -serif, 0.45);
  s.closePath();
  return s;
}

function makeOShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.absellipse(0, 0, 0.46, 0.51, 0, Math.PI * 2, false, 0);
  const hole = new THREE.Path();
  hole.absellipse(0, 0, 0.24, 0.38, 0, Math.PI * 2, true, 0);
  s.holes.push(hole);
  return s;
}

function makeNShape(): THREE.Shape {
  const s = new THREE.Shape();
  // Roman serif N with clean top/bottom bracketed serifs and bold diagonal stroke
  s.moveTo(-0.44, 0.5);
  s.lineTo(-0.18, 0.5);
  s.lineTo(0.24, -0.22);
  s.lineTo(0.24, 0.38);
  s.quadraticCurveTo(0.24, 0.44, 0.15, 0.46);
  s.lineTo(0.15, 0.5);
  s.lineTo(0.45, 0.5);
  s.lineTo(0.45, 0.46);
  s.quadraticCurveTo(0.36, 0.44, 0.36, 0.38);
  s.lineTo(0.36, -0.5);
  s.lineTo(0.25, -0.5);
  s.lineTo(-0.24, 0.29);
  s.lineTo(-0.24, -0.38);
  s.quadraticCurveTo(-0.24, -0.44, -0.14, -0.46);
  s.lineTo(-0.14, -0.5);
  s.lineTo(-0.44, -0.5);
  s.lineTo(-0.44, -0.46);
  s.quadraticCurveTo(-0.35, -0.44, -0.35, -0.38);
  s.lineTo(-0.35, 0.38);
  s.quadraticCurveTo(-0.35, 0.44, -0.44, 0.46);
  s.closePath();
  return s;
}

export interface TaitonHeroAssembly {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Builds the 3D TAITON hero sculpture matching the revealed composition:
 * Double-beveled silver & sapphire-blue triangular T emblem + extruded TAITON
 * serif wordmark with silver bevels & royal-blue front faces + crimson underline plinth + ® badge.
 */
function createContactShadowTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 16, w * 0.5, h * 0.5, w * 0.49);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.scale(1, 0.25);
  ctx.translate(-w * 0.5, -h * 0.5);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h * 4);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface SharedHeroGeometryAndMaterialCache {
  rimGeo: THREE.BufferGeometry;
  coreGeo: THREE.BufferGeometry;
  innerTGeo: THREE.BufferGeometry;
  wordGeos: Array<{ geo: THREE.BufferGeometry; x: number; scaleX?: number }>;
  regRingGeo: THREE.BufferGeometry;
  regCoreGeo: THREE.BufferGeometry;
  redBarGeo: THREE.BufferGeometry;
  royalBlueFaceMat: THREE.MeshPhysicalMaterial;
  chromeBevelMat: THREE.MeshPhysicalMaterial;
  redUnderlineMat: THREE.MeshPhysicalMaterial;
}

let sharedHeroCache: SharedHeroGeometryAndMaterialCache | null = null;

function getSharedHeroCache(): SharedHeroGeometryAndMaterialCache {
  if (sharedHeroCache) return sharedHeroCache;

  const textures = getValmoraMetalTextures();

  const royalBlueFaceMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1152D4'),
    emissive: new THREE.Color('#081D5E'),
    emissiveIntensity: 0.44,
    metalness: 0.72,
    roughness: 0.16,
    roughnessMap: textures.brushedRoughness,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
    envMapIntensity: 2.95,
  });

  const chromeBevelMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#F2F7FC'),
    emissive: new THREE.Color('#162233'),
    emissiveIntensity: 0.16,
    metalness: 0.96,
    roughness: 0.09,
    roughnessMap: textures.brushedRoughness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.0014,
    clearcoat: 0.95,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
    envMapIntensity: 3.1,
  });

  const redUnderlineMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#D4111B'),
    emissive: new THREE.Color('#420408'),
    emissiveIntensity: 0.32,
    metalness: 0.42,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 0.98,
    envMapIntensity: 2.3,
  });

  const rimGeo = makeTriangleOuterRimGeometry();
  const coreGeo = makeTriangleBlueCoreGeometry();
  const innerTGeo = new THREE.ExtrudeGeometry(makeTShape(0.86), {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.018,
    bevelSegments: 3,
  });
  innerTGeo.center();

  const wordmarkSpecs: Array<{ shape: THREE.Shape; x: number; scaleX?: number }> = [
    { shape: makeTShape(1.0), x: -0.92 },
    { shape: makeAShape(), x: 0.05 },
    { shape: makeIShape(), x: 0.84 },
    { shape: makeTShape(1.0), x: 1.58 },
    { shape: makeOShape(), x: 2.54 },
    { shape: makeNShape(), x: 3.58 },
  ];
  const wordGeos = wordmarkSpecs.map((spec) => {
    const geo = new THREE.ExtrudeGeometry(spec.shape, LETTER_EXTRUDE_SETTINGS);
    geo.center();
    return { geo, x: spec.x, scaleX: spec.scaleX };
  });

  const regRingGeo = new THREE.TorusGeometry(0.11, 0.024, 12, 28);
  const regCoreGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.05, 16);
  regCoreGeo.rotateX(Math.PI / 2);

  const redBarShape = new THREE.Shape();
  const barW = 2.74;
  const barH = 0.092;
  redBarShape.moveTo(-barW, -barH);
  redBarShape.lineTo(barW, -barH);
  redBarShape.lineTo(barW, barH);
  redBarShape.lineTo(-barW, barH);
  redBarShape.closePath();

  const redBarGeo = new THREE.ExtrudeGeometry(redBarShape, {
    depth: 0.56,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.02,
    bevelSegments: 3,
  });
  redBarGeo.center();

  sharedHeroCache = {
    rimGeo,
    coreGeo,
    innerTGeo,
    wordGeos,
    regRingGeo,
    regCoreGeo,
    redBarGeo,
    royalBlueFaceMat,
    chromeBevelMat,
    redUnderlineMat,
  };
  return sharedHeroCache;
}

export function warmTaitonHeroGeometryCache(): void {
  void getSharedHeroCache();
}

export function disposeSharedTaitonHeroCache(): void {
  if (!sharedHeroCache) return;
  sharedHeroCache.rimGeo.dispose();
  sharedHeroCache.coreGeo.dispose();
  sharedHeroCache.innerTGeo.dispose();
  sharedHeroCache.wordGeos.forEach((w) => w.geo.dispose());
  sharedHeroCache.regRingGeo.dispose();
  sharedHeroCache.regCoreGeo.dispose();
  sharedHeroCache.redBarGeo.dispose();
  sharedHeroCache.royalBlueFaceMat.dispose();
  sharedHeroCache.chromeBevelMat.dispose();
  sharedHeroCache.redUnderlineMat.dispose();
  sharedHeroCache = null;
}

export function buildTaitonHeroAssembly(includeReflectionLights = false): TaitonHeroAssembly {
  const group = new THREE.Group();
  const localGeometries: THREE.BufferGeometry[] = [];
  const localMaterials: THREE.Material[] = [];
  const cache = getSharedHeroCache();
  const contactShadowTex = includeReflectionLights ? createContactShadowTexture() : null;

  if (contactShadowTex) {
    const contactPlaneGeo = new THREE.PlaneGeometry(8.6, 1.45);
    contactPlaneGeo.rotateX(-Math.PI / 2);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    localGeometries.push(contactPlaneGeo);
    localMaterials.push(contactMat);
    const contactShadow = new THREE.Mesh(contactPlaneGeo, contactMat);
    contactShadow.position.set(0.62, 0.004, 0.02);
    contactShadow.renderOrder = 1;
    group.add(contactShadow);
  }

  // 1. Triangular T Emblem (left of wordmark, sitting cleanly on y = 0 marble floor)
  const emblemGroup = new THREE.Group();
  emblemGroup.position.set(-2.78, 0.85, 0.02);
  emblemGroup.scale.setScalar(1.02);

  const rimMesh = new THREE.Mesh(cache.rimGeo, cache.chromeBevelMat);
  rimMesh.castShadow = includeReflectionLights;
  rimMesh.receiveShadow = includeReflectionLights;

  const coreMesh = new THREE.Mesh(cache.coreGeo, cache.royalBlueFaceMat);
  coreMesh.castShadow = includeReflectionLights;
  coreMesh.receiveShadow = includeReflectionLights;

  const innerTMesh = new THREE.Mesh(cache.innerTGeo, cache.chromeBevelMat);
  innerTMesh.position.set(0, -0.1, 0.21);
  innerTMesh.castShadow = includeReflectionLights;

  emblemGroup.add(rimMesh, coreMesh, innerTMesh);
  group.add(emblemGroup);

  // 2. 3D Extruded Wordmark: T A I T O N (reuses shared geometries/materials across primary & reflection)
  const letterPairMats = [cache.royalBlueFaceMat, cache.chromeBevelMat];
  for (const spec of cache.wordGeos) {
    const mesh = new THREE.Mesh(spec.geo, letterPairMats);
    mesh.position.set(spec.x, 0.84, 0.0);
    if (spec.scaleX) mesh.scale.x = spec.scaleX;
    mesh.castShadow = includeReflectionLights;
    mesh.receiveShadow = includeReflectionLights;
    group.add(mesh);
  }

  // 3. ® Registered badge above top-right of N
  const regGroup = new THREE.Group();
  regGroup.position.set(4.06, 1.44, 0.04);
  regGroup.add(
    new THREE.Mesh(cache.regRingGeo, cache.chromeBevelMat),
    new THREE.Mesh(cache.regCoreGeo, cache.chromeBevelMat),
  );
  group.add(regGroup);

  // 4. Glossy Crimson Red Underline Bar sitting cleanly on marble beneath T..N
  const redBarMesh = new THREE.Mesh(cache.redBarGeo, cache.redUnderlineMat);
  redBarMesh.position.set(1.34, 0.14, 0.02);
  redBarMesh.castShadow = includeReflectionLights;
  redBarMesh.receiveShadow = includeReflectionLights;
  group.add(redBarMesh);

  if (includeReflectionLights) {
    // Subtle sapphire rim kick on sculpture front during cloth ignition
    const accentLight = new THREE.PointLight('#3B8BFF', 1.8, 7.5, 2.0);
    accentLight.position.set(0.4, 0.85, 2.2);
    group.add(accentLight);
  }

  // Center entire TAITON sculpture nicely around X = 0 (Triangle at -2.78, N+® at +4.06 -> shift -0.25, scale 0.88 for clean mobile framing)
  group.scale.setScalar(0.88);
  group.position.set(-0.22, 0.02, 0);

  return {
    group,
    dispose: () => {
      localGeometries.forEach((g) => g.dispose());
      localMaterials.forEach((m) => m.dispose());
      contactShadowTex?.dispose();
    },
  };
}
