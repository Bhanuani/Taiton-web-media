import * as THREE from 'three';
import type {
  TrillionsApertureType,
  TrillionsDoorDesignRecord,
  TrillionsFinishSwatch,
  TrillionsHingeSide,
  TrillionsInlayPattern,
  TrillionsOpeningDirection,
  TrillionsProfileSpec,
} from '../data/aluminiumDoorTypes';

export interface ReconstructedDoorConfig {
  design: TrillionsDoorDesignRecord;
  profile: TrillionsProfileSpec;
  finish: TrillionsFinishSwatch;
  handleSku: string;
  handleFinishHex: string;
  hingeSku: string;
  hingeFinishHex: string;
  hingeSide: TrillionsHingeSide;
  openingDirection: TrillionsOpeningDirection;
  openingWidthMm: number;
  openingHeightMm: number;
  viewportWidthWorld: number;
  viewportHeightWorld: number;
}

export interface DoorMetricProportions {
  outerWidth: number;
  outerHeight: number;
  frameFaceWidth: number;
  frameDepth: number;
  transomHeight: number;
  innerOpeningWidth: number;
  innerOpeningHeight: number;
  leafWidth: number;
  leafHeight: number;
  leafThickness: number;
  mmToWorldScale: number;
}

export function computeDoorMetricProportions(
  config: ReconstructedDoorConfig
): DoorMetricProportions {
  const outerWidth = Math.max(0.45, config.viewportWidthWorld);
  const outerHeight = Math.max(0.85, config.viewportHeightWorld);

  const safeRealW = Math.max(550, config.openingWidthMm || (config.design.isDoubleDoor ? 1800 : 950));
  const mmToWorld = outerWidth / safeRealW;

  // Preserve relative catalogue profile proportions (45 vs 50 vs 60 mm leaf, 28 vs 38 vs 60 mm frame)
  const rawFrameFace = config.profile.frameSizeMm * mmToWorld;
  const frameFaceWidth = THREE.MathUtils.clamp(
    rawFrameFace,
    outerWidth * 0.022,
    outerWidth * 0.088
  );

  // Frame depth corresponds to wall rabbet/profile section thickness (~1.75x face or real ratio)
  const frameDepthBase =
    config.profile.profileCode === '50-38' || config.profile.profileCode === '50-INVISIBLE'
      ? 92
      : config.profile.profileCode === '60-28'
      ? 105
      : 82;
  const frameDepth = THREE.MathUtils.clamp(frameDepthBase * mmToWorld, 0.055, 0.16);

  // Preserve real catalogue leaf thickness (45 mm vs 50 mm vs 60 mm) relative to unit
  const leafThickness = THREE.MathUtils.clamp(
    config.profile.doorLeafThicknessMm * mmToWorld * 1.15,
    0.028,
    frameDepth * 0.72
  );

  const transomHeight = config.design.hasOverheadTransom
    ? THREE.MathUtils.clamp(outerHeight * 0.16, 0.14, 0.34)
    : 0;
  const transomBarH = config.design.hasOverheadTransom ? frameFaceWidth * 0.9 : 0;

  const innerOpeningWidth = Math.max(0.28, outerWidth - frameFaceWidth * 2);
  const innerOpeningHeight = Math.max(
    0.45,
    outerHeight - frameFaceWidth - transomHeight - transomBarH
  );

  const gap = 0.004;
  const leafWidth = config.design.isDoubleDoor
    ? (innerOpeningWidth - gap * 3) / 2
    : innerOpeningWidth - gap * 2;
  const leafHeight = innerOpeningHeight - gap;

  return {
    outerWidth,
    outerHeight,
    frameFaceWidth,
    frameDepth,
    transomHeight,
    innerOpeningWidth,
    innerOpeningHeight,
    leafWidth,
    leafHeight,
    leafThickness,
    mmToWorldScale: mmToWorld,
  };
}

/**
 * Generates deterministic directional woodgrain, woven fabric, or solid matte Surface CanvasTexture
 * matching exact Page 7 swatch RGB tones without changing geometry across finishes.
 */
export function buildSurfaceCanvasTexture(swatch: TrillionsFinishSwatch): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = swatch.primaryHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (!swatch.isSolidMatte) {
      if (swatch.isWovenTextured) {
        // Woven textured linen skin (matches Double Door-3 & TR-3D6134)
        for (let x = 0; x < canvas.width; x += 3) {
          ctx.fillStyle = x % 6 === 0 ? swatch.grainDarkHex : swatch.grainLightHex;
          ctx.globalAlpha = 0.24;
          ctx.fillRect(x, 0, 1, canvas.height);
        }
        for (let y = 0; y < canvas.height; y += 3) {
          ctx.fillStyle = y % 6 === 0 ? swatch.grainLightHex : swatch.grainDarkHex;
          ctx.globalAlpha = 0.2;
          ctx.fillRect(0, y, canvas.width, 1);
        }
        ctx.globalAlpha = 1;
      } else {
        // Vertical architectural woodgrain streaks preserving tone spread
        for (let i = 0; i < 190; i++) {
          const x = (i * 1.37) % canvas.width;
          const w = 0.8 + ((i * 7) % 3) * 0.7;
          ctx.fillStyle = i % 2 === 0 ? swatch.grainDarkHex : swatch.grainLightHex;
          ctx.globalAlpha = 0.08 + ((i * 13) % 5) * 0.035;
          ctx.fillRect(x, 0, w, canvas.height);
        }
        // Subtle cathedral growth grain arcs
        ctx.strokeStyle = swatch.grainDarkHex;
        ctx.lineWidth = 1.1;
        for (let c = 0; c < 6; c++) {
          ctx.globalAlpha = 0.14;
          ctx.beginPath();
          const cx = 36 + c * 40;
          ctx.moveTo(cx, 0);
          ctx.bezierCurveTo(cx + 14, 150, cx - 16, 330, cx + 6, 512);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates vertical fluted/reeded glass CanvasTexture matching Single Door-4 (p.15 #4).
 */
/**
 * Generates an optical cylindrical-rib normal map for architectural fluted glass
 * so flutes catch authentic specular reflections without blocking room pixels.
 */
export function buildFlutedGlassNormalMap(ribs = 18): THREE.CanvasTexture {
  const width = 256;
  const height = 64;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const imgData = ctx.createImageData(width, height);
    const data = imgData.data;
    for (let x = 0; x < width; x++) {
      const phase = ((x / width) * ribs) % 1;
      const nx = Math.cos(phase * Math.PI) * 0.88;
      const nz = Math.sqrt(Math.max(0.04, 1 - nx * nx));
      const rByte = Math.round((nx * 0.5 + 0.5) * 255);
      const gByte = 128;
      const bByte = Math.round((nz * 0.5 + 0.5) * 255);
      for (let y = 0; y < height; y++) {
        const idx = (y * width + x) * 4;
        data[idx] = rByte;
        data[idx + 1] = gByte;
        data[idx + 2] = bByte;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function buildFlutedGlassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const ribs = 18;
    const ribW = canvas.width / ribs;
    for (let i = 0; i < ribs; i++) {
      const grad = ctx.createLinearGradient(i * ribW, 0, (i + 1) * ribW, 0);
      grad.addColorStop(0.0, 'rgba(65, 88, 108, 0.44)');
      grad.addColorStop(0.18, 'rgba(205, 228, 244, 0.14)');
      grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.64)');
      grad.addColorStop(0.65, 'rgba(218, 236, 248, 0.10)');
      grad.addColorStop(0.92, 'rgba(92, 118, 142, 0.36)');
      grad.addColorStop(1.0, 'rgba(55, 76, 96, 0.46)');
      ctx.fillStyle = grad;
      ctx.fillRect(i * ribW, 0, ribW + 0.5, canvas.height);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export interface CutoutWindowRect {
  centerX: number;
  centerY: number;
  width: number;
  height: number;
}

/**
 * Returns exact aperture rect relative to a single leaf center for true through-cut extrusion.
 */
export function computeLeafCutoutRect(
  apertureType: TrillionsApertureType,
  leafWidth: number,
  leafHeight: number,
  isDoubleLeftPassiveGlass: boolean,
  isPassiveLeaf: boolean,
  hingeSide: TrillionsHingeSide
): CutoutWindowRect | null {
  if (apertureType === 'none' || apertureType === 'top-transom' || apertureType === 'arched-moulding') {
    return null;
  }

  if (apertureType === 'top-horizontal') {
    // Singel Door-3 (p.15 #1): wide upper rectangular glass panel
    return {
      centerX: 0,
      centerY: leafHeight * 0.285,
      width: leafWidth * 0.62,
      height: leafHeight * 0.165,
    };
  }

  if (apertureType === 'vertical-slot') {
    if (isDoubleLeftPassiveGlass) {
      if (!isPassiveLeaf) return null;
      // Double Door-2 (p.16 #2): left passive leaf centered-right vertical glass slot
      return {
        centerX: leafWidth * 0.04,
        centerY: 0.015 * leafHeight,
        width: leafWidth * 0.22,
        height: leafHeight * 0.64,
      };
    }
    // Single Door-2 (p.15 #2): vertical clear vision slot on lock side
    const lockSign = hingeSide === 'left' ? 1 : -1;
    return {
      centerX: -lockSign * leafWidth * 0.14,
      centerY: 0.02 * leafHeight,
      width: leafWidth * 0.185,
      height: leafHeight * 0.61,
    };
  }

  if (apertureType === 'upper-tall-fluted') {
    // Single Door-4 (p.15 #4): tall upper fluted glass aperture
    return {
      centerX: 0,
      centerY: leafHeight * 0.145,
      width: leafWidth * 0.56,
      height: leafHeight * 0.445,
    };
  }

  return null;
}

/**
 * Builds true 3D extruded door leaf geometry centered around Z=0 with a clean rectangular
 * hole milled through the thickness wherever a vision glass aperture exists.
 */
export function buildExtrudedLeafGeometry(
  leafWidth: number,
  leafHeight: number,
  leafThickness: number,
  cutout: CutoutWindowRect | null
): THREE.ExtrudeGeometry {
  const hw = leafWidth / 2;
  const hh = leafHeight / 2;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  if (cutout) {
    const hole = new THREE.Path();
    const minX = cutout.centerX - cutout.width / 2;
    const maxX = cutout.centerX + cutout.width / 2;
    const minY = cutout.centerY - cutout.height / 2;
    const maxY = cutout.centerY + cutout.height / 2;
    hole.moveTo(minX, minY);
    hole.lineTo(maxX, minY);
    hole.lineTo(maxX, maxY);
    hole.lineTo(minX, maxY);
    hole.closePath();
    shape.holes.push(hole);
  }

  const bevelSize = Math.min(0.0022, leafThickness * 0.06);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.008, leafThickness - bevelSize * 2),
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 1,
    curveSegments: 4,
  });

  // Center depth cleanly around Z = 0
  geom.translate(0, 0, -(leafThickness - bevelSize * 2) / 2);

  // Normalize front/back woodgrain & matte UVs strictly into [0..1] across door face dimensions
  // so front and back leaf faces match cleanly without edge tiling seams
  const posAttr = geom.getAttribute('position');
  const uvAttr = geom.getAttribute('uv');
  if (posAttr && uvAttr) {
    const invW = 1 / Math.max(0.05, leafWidth);
    const invH = 1 / Math.max(0.05, leafHeight);
    for (let i = 0; i < posAttr.count; i += 1) {
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      const u = Math.max(0.002, Math.min(0.998, (px + hw) * invW));
      const v = Math.max(0.002, Math.min(0.998, (py + hh) * invH));
      uvAttr.setXY(i, u, v);
    }
    uvAttr.needsUpdate = true;
  }

  geom.computeVertexNormals();
  return geom;
}

export interface InlaySegment {
  x: number;
  y: number;
  width: number;
  height: number;
  rotationZ?: number;
}

/**
 * Generates exact inlay stripe coordinates on a leaf face preserving PDF pp. 14–16 designs.
 */
export function buildInlaySegments(
  pattern: TrillionsInlayPattern,
  leafWidth: number,
  leafHeight: number,
  isRightLeaf: boolean,
  hingeSide: TrillionsHingeSide
): InlaySegment[] {
  const lockSign = hingeSide === 'left' ? 1 : -1;
  const segments: InlaySegment[] = [];
  const lineThin = Math.max(0.0035, leafWidth * 0.009);

  if (pattern === 'vertical-stepped-inlay') {
    // Single Door-1 (p.14 #3) & Page 2: vertical stepped black bar on lock side
    const xOuter = lockSign * leafWidth * 0.31;
    const xInner = lockSign * leafWidth * 0.255;
    segments.push({ x: xOuter, y: leafHeight * 0.14, width: lineThin * 1.4, height: leafHeight * 0.72 });
    segments.push({ x: xInner, y: -leafHeight * 0.30, width: lineThin * 1.3, height: leafHeight * 0.40 });
    segments.push({
      x: (xOuter + xInner) / 2,
      y: -leafHeight * 0.095,
      width: Math.hypot(xOuter - xInner, leafHeight * 0.03),
      height: lineThin * 1.2,
      rotationZ: lockSign * 0.52,
    });
  } else if (pattern === 'horizontal-stepped-inlay') {
    // Page 14 #1: twin horizontal inlays near mid-low height
    const yBase = -leafHeight * 0.11;
    segments.push({ x: 0, y: yBase + lineThin * 2.1, width: leafWidth * 0.98, height: lineThin });
    segments.push({ x: 0, y: yBase - lineThin * 2.1, width: leafWidth * 0.98, height: lineThin });
  } else if (pattern === 'vertical-spiral-motif') {
    // Page 14 #2: twin vertical stripes + geometric motif box on lock side
    const x1 = lockSign * leafWidth * 0.28;
    const x2 = lockSign * leafWidth * 0.22;
    segments.push({ x: x1, y: 0, width: lineThin, height: leafHeight * 0.98 });
    segments.push({ x: x2, y: 0, width: lineThin, height: leafHeight * 0.98 });
    segments.push({ x: (x1 + x2) / 2, y: -leafHeight * 0.05, width: Math.abs(x1 - x2) + lineThin * 2, height: lineThin * 4 });
  } else if (pattern === 'vertical-crossbar-inlay') {
    // Page 14 #4: off-center vertical + horizontal crossbar
    const xV = -lockSign * leafWidth * 0.26;
    segments.push({ x: xV, y: 0, width: lineThin * 1.5, height: leafHeight * 0.98 });
    segments.push({ x: 0, y: -leafHeight * 0.12, width: leafWidth * 0.98, height: lineThin * 1.5 });
  } else if (pattern === 'triple-horizontal-inlay') {
    // Double Door.png (p.16 #1): 3 horizontal parallel grooves stepping upward toward outer edges
    const yInner = -leafHeight * 0.15;
    [-1.8, 0, 1.8].forEach((offset) => {
      segments.push({
        x: 0,
        y: yInner + offset * lineThin * 1.7,
        width: leafWidth * 0.98,
        height: lineThin * 0.9,
      });
    });
  } else if (pattern === 'l-wrap-inlay') {
    // Double Door-2.png (p.16 #2): left leaf horizontal triple bars; right leaf L-turn upward
    const yBase = -leafHeight * 0.14;
    if (!isRightLeaf) {
      [-1.7, 0, 1.7].forEach((offset) => {
        segments.push({
          x: 0,
          y: yBase + offset * lineThin * 1.7,
          width: leafWidth * 0.98,
          height: lineThin * 0.9,
        });
      });
    } else {
      [-1.7, 0, 1.7].forEach((offset, idx) => {
        const horizW = leafWidth * (0.72 + idx * 0.025);
        segments.push({
          x: -leafWidth * 0.5 + horizW / 2,
          y: yBase + offset * lineThin * 1.7,
          width: horizW,
          height: lineThin * 0.9,
        });
        const vertX = leafWidth * 0.22 + offset * lineThin * 1.7;
        const vertH = leafHeight * 0.64 - offset * lineThin * 1.7;
        segments.push({
          x: vertX,
          y: yBase + vertH / 2,
          width: lineThin * 0.9,
          height: vertH,
        });
      });
    }
  }

  return segments;
}
