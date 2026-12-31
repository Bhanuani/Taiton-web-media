import * as THREE from 'three';
import type {
  TProRoomImageAsset,
  TProSelectionRegion,
  TProWallInstallationConfig,
  TProWallPlacementMode,
} from '../../tproTypes';
import type {
  TProDoorAlignment,
} from '../../aluminium-doors/utils/doorPerspectiveAligner';
import { solveWallPlacementDepth } from '../../utils/wallPlacementMath';

export interface TelescopicOpeningGeometry {
  widthMm: number;
  heightMm: number;
  wallPlacement?: TProWallInstallationConfig;
}

export const TELESCOPIC_CAMERA_Z = 5.2;
export const TELESCOPIC_CAMERA_FOV_DEG = 46;
export const TELESCOPIC_DOOR_BASE_Z = 0.032;

export interface ContainedImageRect {
  /** Left offset in CSS pixels within viewport container */
  left: number;
  /** Top offset in CSS pixels within viewport container */
  top: number;
  /** Drawn width in CSS pixels */
  width: number;
  /** Drawn height in CSS pixels */
  height: number;
}

export interface WallPlanePlacement {
  drawnRect: ContainedImageRect;
  /** World width and height of the unmodified Z=0 room photo plane at TELESCOPIC_CAMERA_Z */
  roomWorldW: number;
  roomWorldH: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  doorWidth: number;
  doorHeight: number;
  yawRad: number;
  pitchRad: number;
  rollRad: number;
  /** Normalized corners mapped into viewport CSS pixel space */
  pixelCorners: {
    tl: { x: number; y: number };
    tr: { x: number; y: number };
    br: { x: number; y: number };
    bl: { x: number; y: number };
  };
  /** Adjusted normalized corners & bounds for clean Z=0 reveal cutout without white jambs */
  alignedCorners: {
    tl: { x: number; y: number };
    tr: { x: number; y: number };
    br: { x: number; y: number };
    bl: { x: number; y: number };
  };
  alignedBounds: { x: number; y: number; width: number; height: number };
  /** Pixel height disparity left vs right jamb (> 0 means left jamb closer / taller) */
  foreshorteningRatio: number;
  wallPlacementMode: TProWallPlacementMode;
  needsOpeningCutout: boolean;
  wallThicknessWorld: number;
  wallRevealDepthWorld: number;
  wallThicknessIsAssumed: boolean;
  wallValidationWarning: string | null;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Computes exact `object-contain` pixel rectangle of the uploaded room photo inside the 3D stage.
 */
export function computeContainedImageRect(
  viewportW: number,
  viewportH: number,
  imageWidth: number,
  imageHeight: number
): ContainedImageRect {
  const safeW = Math.max(1, viewportW);
  const safeH = Math.max(1, viewportH);
  const imgAspect = Math.max(1, imageWidth) / Math.max(1, imageHeight);
  const viewAspect = safeW / safeH;

  if (imgAspect > viewAspect) {
    const width = safeW;
    const height = width / imgAspect;
    return { left: 0, top: (safeH - height) / 2, width, height };
  }
  const height = safeH;
  const width = height * imgAspect;
  return { left: (safeW - width) / 2, top: 0, width, height };
}

/**
 * Projects a normalized image coordinate [0..1] onto 3D world space at `zPlane`.
 */
export function normalizedImageToWorldAtZ(
  nx: number,
  ny: number,
  drawnRect: ContainedImageRect,
  viewportW: number,
  viewportH: number,
  zPlane = 0
): { x: number; y: number } {
  const safeW = Math.max(1, viewportW);
  const safeH = Math.max(1, viewportH);
  const viewAspect = safeW / safeH;
  const halfFovRad = ((TELESCOPIC_CAMERA_FOV_DEG * Math.PI) / 180) * 0.5;
  const halfH = (TELESCOPIC_CAMERA_Z - zPlane) * Math.tan(halfFovRad);
  const halfW = halfH * viewAspect;

  const px = drawnRect.left + nx * drawnRect.width;
  const py = drawnRect.top + ny * drawnRect.height;
  const sx = px / safeW;
  const sy = py / safeH;

  return {
    x: (sx - 0.5) * 2 * halfW,
    y: (0.5 - sy) * 2 * halfH,
  };
}

/**
 * Solves exact 3D-to-2D pinhole corner projection pose `(cx, cy, W, H, pitch, yaw, roll)`
 * using coordinate-descent optimization so the rigid 3D TAVIC assembly tracks crooked
 * or perspective-converging doorway corners straight in the photograph's architectural plane.
 */
function refinePinholePoseToQuad(
  initial: {
    cx: number;
    cy: number;
    W: number;
    H: number;
    yaw: number;
    pitch: number;
    roll: number;
  },
  targetsZ0: readonly [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }],
  baseZ: number
) {
  let { cx, cy, W, H, yaw, pitch, roll } = initial;
  const euler = new THREE.Euler(0, 0, 0, 'XYZ');
  const vec = new THREE.Vector3();

  const minSafeBaseZ = (
    _pW: number,
    _pH: number,
    _pyaw: number,
    _ppitch: number
  ): number => baseZ;

  const evalError = (
    pcx: number,
    pcy: number,
    pW: number,
    pH: number,
    pyaw: number,
    ppitch: number,
    proll: number
  ): number => {
    euler.set(ppitch, pyaw, proll, 'XYZ');
    const hw = pW * 0.5;
    const hh = pH * 0.5;
    const effZ = minSafeBaseZ(pW, pH, pyaw, ppitch);
    const locals: [number, number][] = [
      [-hw, hh], // TL
      [hw, hh], // TR
      [hw, -hh], // BR
      [-hw, -hh], // BL
    ];
    let err = 0;
    for (let i = 0; i < 4; i += 1) {
      vec.set(locals[i][0], locals[i][1], 0).applyEuler(euler);
      const wx = pcx + vec.x;
      const wy = pcy + vec.y;
      const wz = effZ + vec.z;
      const scale = TELESCOPIC_CAMERA_Z / Math.max(0.6, TELESCOPIC_CAMERA_Z - wz);
      const sx = wx * scale;
      const sy = wy * scale;
      const dx = sx - targetsZ0[i].x;
      const dy = sy - targetsZ0[i].y;
      err += dx * dx + dy * dy;
    }
    return err;
  };

  let bestErr = evalError(cx, cy, W, H, yaw, pitch, roll);

  // Iterative coordinate-descent across coarse -> sub-pixel steps (< 0.08ms on mobile CPU)
  const stepSizes = [0.06, 0.02, 0.006, 0.0018];
  for (const s of stepSizes) {
    for (let pass = 0; pass < 3; pass += 1) {
      // Position X/Y
      for (const dir of [-1, 1]) {
        const errX = evalError(cx + dir * s, cy, W, H, yaw, pitch, roll);
        if (errX < bestErr) { bestErr = errX; cx += dir * s; }
        const errY = evalError(cx, cy + dir * s, W, H, yaw, pitch, roll);
        if (errY < bestErr) { bestErr = errY; cy += dir * s; }
      }
      // Width/Height
      for (const dir of [-1, 1]) {
        const nW = Math.max(0.28, W + dir * s);
        const errW = evalError(cx, cy, nW, H, yaw, pitch, roll);
        if (errW < bestErr) { bestErr = errW; W = nW; }
        const nH = Math.max(0.38, H + dir * s);
        const errH = evalError(cx, cy, W, nH, yaw, pitch, roll);
        if (errH < bestErr) { bestErr = errH; H = nH; }
      }
      // Roll, Yaw, Pitch (angles scaled proportionally to radian steps)
      const angStep = s * 0.72;
      for (const dir of [-1, 1]) {
        const nRoll = clamp(roll + dir * angStep, -0.24, 0.24);
        const errR = evalError(cx, cy, W, H, yaw, pitch, nRoll);
        if (errR < bestErr) { bestErr = errR; roll = nRoll; }

        const nYaw = clamp(yaw + dir * angStep * 1.4, -0.52, 0.52);
        const errYaw = evalError(cx, cy, W, H, nYaw, pitch, roll);
        if (errYaw < bestErr) { bestErr = errYaw; yaw = nYaw; }

        const nPitch = clamp(pitch + dir * angStep * 0.9, -0.28, 0.28);
        const errP = evalError(cx, cy, W, H, yaw, nPitch, roll);
        if (errP < bestErr) { bestErr = errP; pitch = nPitch; }
      }
    }
  }

  return { cx, cy, cz: baseZ, W, H, yaw, pitch, roll };
}

/**
 * Solves perspective-calibrated 3D wall-plane placement for the TAVIC Telescopic Sliding System
 * so 3D corners map directly onto `(tl, tr, br, bl)` in the uploaded room photograph.
 */
export function solveWallPlanePlacement(
  viewportW: number,
  viewportH: number,
  imageAsset: TProRoomImageAsset,
  alignment: TProDoorAlignment | null,
  selectionRegion: TProSelectionRegion | null,
  openingGeometry?: TelescopicOpeningGeometry
): WallPlanePlacement {
  const drawnRect = computeContainedImageRect(
    viewportW,
    viewportH,
    imageAsset.width,
    imageAsset.height
  );

  // Exact world extents of the Z=0 front photograph plane
  const safeW = Math.max(1, viewportW);
  const safeH = Math.max(1, viewportH);
  const halfFovRad = ((TELESCOPIC_CAMERA_FOV_DEG * Math.PI) / 180) * 0.5;
  const fullViewWorldH = 2 * TELESCOPIC_CAMERA_Z * Math.tan(halfFovRad);
  const fullViewWorldW = fullViewWorldH * (safeW / safeH);
  const roomWorldW = fullViewWorldW * (drawnRect.width / safeW);
  const roomWorldH = fullViewWorldH * (drawnRect.height / safeH);

  const fallbackBox = selectionRegion?.bounds ?? { x: 0.24, y: 0.18, width: 0.52, height: 0.68 };
  const rawCorners = alignment?.corners ?? {
    tl: { x: fallbackBox.x, y: fallbackBox.y },
    tr: { x: fallbackBox.x + fallbackBox.width, y: fallbackBox.y },
    br: { x: fallbackBox.x + fallbackBox.width, y: fallbackBox.y + fallbackBox.height },
    bl: { x: fallbackBox.x, y: fallbackBox.y + fallbackBox.height },
  };
  const cxNorm = (rawCorners.tl.x + rawCorners.tr.x + rawCorners.br.x + rawCorners.bl.x) * 0.25;
  const cyNorm = (rawCorners.tl.y + rawCorners.tr.y + rawCorners.br.y + rawCorners.bl.y) * 0.25;
  const offX = alignment?.offsetX ?? 0;
  const offY = alignment?.offsetY ?? 0;
  const scW = alignment?.scaleW ?? 1;
  const scH = alignment?.scaleH ?? 1;
  const adjustPt = (p: { x: number; y: number }) => ({
    x: cxNorm + (p.x - cxNorm) * scW + offX,
    y: cyNorm + (p.y - cyNorm) * scH + offY,
  });
  const corners = {
    tl: adjustPt(rawCorners.tl),
    tr: adjustPt(rawCorners.tr),
    br: adjustPt(rawCorners.br),
    bl: adjustPt(rawCorners.bl),
  };
  const minX = Math.max(0.01, Math.min(corners.tl.x, corners.bl.x));
  const maxX = Math.min(0.99, Math.max(corners.tr.x, corners.br.x));
  const minY = Math.max(0.01, Math.min(corners.tl.y, corners.tr.y));
  const maxY = Math.min(0.99, Math.max(corners.bl.y, corners.br.y));
  const alignedBounds = {
    x: minX,
    y: minY,
    width: Math.max(0.05, maxX - minX),
    height: Math.max(0.08, maxY - minY),
  };

  const toPx = (pt: { x: number; y: number }) => ({
    x: drawnRect.left + pt.x * drawnRect.width,
    y: drawnRect.top + pt.y * drawnRect.height,
  });

  const tlPx = toPx(corners.tl);
  const trPx = toPx(corners.tr);
  const brPx = toPx(corners.br);
  const blPx = toPx(corners.bl);

  // Express exact target corners on Z=0 photo plane (identical rays to camera)
  const tl0 = normalizedImageToWorldAtZ(corners.tl.x, corners.tl.y, drawnRect, viewportW, viewportH, 0);
  const tr0 = normalizedImageToWorldAtZ(corners.tr.x, corners.tr.y, drawnRect, viewportW, viewportH, 0);
  const br0 = normalizedImageToWorldAtZ(corners.br.x, corners.br.y, drawnRect, viewportW, viewportH, 0);
  const bl0 = normalizedImageToWorldAtZ(corners.bl.x, corners.bl.y, drawnRect, viewportW, viewportH, 0);

  const depthFactor = (TELESCOPIC_CAMERA_Z - TELESCOPIC_DOOR_BASE_Z) / TELESCOPIC_CAMERA_Z;
  const hLeft = Math.hypot(bl0.x - tl0.x, bl0.y - tl0.y);
  const hRight = Math.hypot(br0.x - tr0.x, br0.y - tr0.y);
  const wTop = Math.hypot(tr0.x - tl0.x, tr0.y - tl0.y);
  const wBot = Math.hypot(br0.x - bl0.x, br0.y - bl0.y);
  const avgHeight = Math.max(0.42, (hLeft + hRight) * 0.5) * depthFactor;
  const avgSpanX = Math.max(0.32, (wTop + wBot) * 0.5) * depthFactor;

  const foreshorteningRatio = (hLeft - hRight) / Math.max(0.05, (hLeft + hRight) * 0.5);
  const pinholeD = TELESCOPIC_CAMERA_Z - TELESCOPIC_DOOR_BASE_Z;
  const hDiffFrac = (hLeft - hRight) / Math.max(0.1, hLeft + hRight);
  const yaw0 = clamp(
    Math.asin(clamp((hDiffFrac * pinholeD) / Math.max(0.2, avgSpanX * 0.5), -0.58, 0.58)),
    -0.48,
    0.48
  );
  const pitch0 = clamp(((wTop - wBot) / Math.max(0.08, wTop + wBot)) * 0.55, -0.22, 0.22);

  // Average in-plane rotation from horizontal lintel/threshold and vertical jamb centerlines
  const topAngle = Math.atan2(trPx.y - tlPx.y, Math.max(8, trPx.x - tlPx.x));
  const botAngle = Math.atan2(brPx.y - blPx.y, Math.max(8, brPx.x - blPx.x));
  const leftLean = Math.atan2(tlPx.x - blPx.x, Math.max(8, blPx.y - tlPx.y));
  const rightLean = Math.atan2(trPx.x - brPx.x, Math.max(8, brPx.y - trPx.y));
  const roll0 = clamp(-((topAngle + botAngle) * 0.3 + (leftLean + rightLean) * 0.2), -0.22, 0.22);

  const solved = refinePinholePoseToQuad(
    {
      cx: ((tl0.x + tr0.x + br0.x + bl0.x) * 0.25) * depthFactor,
      cy: ((tl0.y + tr0.y + br0.y + bl0.y) * 0.25) * depthFactor,
      W: avgSpanX / Math.max(0.6, Math.cos(yaw0)),
      H: avgHeight / Math.max(0.8, Math.cos(pitch0)),
      yaw: yaw0,
      pitch: pitch0,
      roll: roll0,
    },
    [tl0, tr0, br0, bl0],
    TELESCOPIC_DOOR_BASE_Z
  );

  // Apply explicit manual alignment tweaks & user rotation/tilt deltas reliably on top of solved pose
  const baseYaw = alignment?.perspectiveYawDeg ?? 0;
  const baseTilt = alignment?.perspectiveTiltDeg ?? 0;
  const userYaw = ((alignment?.userYawOffsetDeg ?? 0) * Math.PI) / 180;
  const userTilt = ((alignment?.userTiltOffsetDeg ?? 0) * Math.PI) / 180;
  const userRoll = ((alignment?.rotateDeg ?? 0) * Math.PI) / 180;

  let doorWidth = solved.W;
  let doorHeight = solved.H;

  if (openingGeometry && openingGeometry.widthMm > 0 && openingGeometry.heightMm > 0) {
    const metricAspect = openingGeometry.widthMm / openingGeometry.heightMm;
    const screenAspect = doorWidth / doorHeight;
    if (screenAspect < 0.2 || screenAspect > 4.2) {
      doorWidth = clamp(doorHeight * metricAspect, 0.45, 5.5);
    }
  }

  const wallDepth = solveWallPlacementDepth({
    wallPlacement: openingGeometry?.wallPlacement ?? selectionRegion?.wallPlacement,
    openingHeightWorld: doorHeight,
    openingHeightMm: openingGeometry?.heightMm ?? 2400,
    productDepthWorld: 0.068,
    productDepthMm: 76,
  });

  const finalYawRad = clamp(
    (Math.abs(solved.yaw) >= 0.008 ? solved.yaw : (baseYaw * Math.PI) / 180) + userYaw,
    -0.78,
    0.78
  );
  const finalPitchRad = clamp(
    (Math.abs(solved.pitch) >= 0.008 ? solved.pitch : (baseTilt * Math.PI) / 180) + userTilt,
    -0.45,
    0.45
  );
  const finalRollRad = clamp(
    Math.abs(solved.roll) >= 0.006 ? solved.roll : userRoll,
    -0.32,
    0.32
  );

  // Position directly at solved physical wall plane (no floating forward offset stacking)
  const effZ = wallDepth.productCenterZOffset;
  const pinholeScaleComp =
    (TELESCOPIC_CAMERA_Z - effZ) / Math.max(0.8, TELESCOPIC_CAMERA_Z - solved.cz);
  doorWidth *= pinholeScaleComp * wallDepth.openingFitScale;
  doorHeight *= pinholeScaleComp * wallDepth.openingFitScale;
  const compX = solved.cx * pinholeScaleComp;
  const compY = solved.cy * pinholeScaleComp;

  // Open photo cutout if recessed (middle/outside) or tilted rear edge extends behind Z=0
  const maxRearReachFromYaw =
    0.5 * doorWidth * Math.abs(Math.sin(finalYawRad)) +
    0.5 * doorHeight * Math.abs(Math.sin(finalPitchRad));
  const needsOpeningCutout =
    wallDepth.needsOpeningCutout || effZ - 0.034 - maxRearReachFromYaw < -0.003;

  return {
    drawnRect,
    roomWorldW,
    roomWorldH,
    worldX: compX,
    worldY: compY,
    worldZ: effZ,
    doorWidth,
    doorHeight,
    yawRad: finalYawRad,
    pitchRad: finalPitchRad,
    rollRad: finalRollRad,
    pixelCorners: {
      tl: tlPx,
      tr: trPx,
      br: brPx,
      bl: blPx,
    },
    alignedCorners: corners,
    alignedBounds,
    foreshorteningRatio,
    wallPlacementMode: wallDepth.mode,
    needsOpeningCutout,
    wallThicknessWorld: wallDepth.wallThicknessWorld,
    wallRevealDepthWorld: wallDepth.interiorRevealDepthWorld,
    wallThicknessIsAssumed: wallDepth.wallThicknessIsAssumed,
    wallValidationWarning: wallDepth.wallValidationWarning,
  };
}
