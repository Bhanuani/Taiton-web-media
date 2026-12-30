import type {
  TProRoomImageAsset,
  TProSelectionRegion,
} from '../../tproTypes';
import type { TProDoorAlignment } from '../../aluminium-doors/utils/doorPerspectiveAligner';

export interface TelescopicOpeningGeometry {
  widthMm: number;
  heightMm: number;
}

export const TELESCOPIC_CAMERA_Z = 5.2;
export const TELESCOPIC_CAMERA_FOV_DEG = 46;
export const TELESCOPIC_DOOR_BASE_Z = 0.04;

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
  /** Pixel height disparity left vs right jamb (> 0 means left jamb closer / taller) */
  foreshorteningRatio: number;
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
  zPlane = TELESCOPIC_DOOR_BASE_Z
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
 * Solves perspective-calibrated 3D wall-plane placement for the TAVIC Telescopic Sliding System
 * so corners track the exact wall opening in the locked stationary room photograph.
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

  const toPx = (pt: { x: number; y: number }) => ({
    x: drawnRect.left + pt.x * drawnRect.width,
    y: drawnRect.top + pt.y * drawnRect.height,
  });

  const tlPx = toPx(corners.tl);
  const trPx = toPx(corners.tr);
  const brPx = toPx(corners.br);
  const blPx = toPx(corners.bl);

  const tlW = normalizedImageToWorldAtZ(corners.tl.x, corners.tl.y, drawnRect, viewportW, viewportH);
  const trW = normalizedImageToWorldAtZ(corners.tr.x, corners.tr.y, drawnRect, viewportW, viewportH);
  const brW = normalizedImageToWorldAtZ(corners.br.x, corners.br.y, drawnRect, viewportW, viewportH);
  const blW = normalizedImageToWorldAtZ(corners.bl.x, corners.bl.y, drawnRect, viewportW, viewportH);

  // Quad centroid in normalized & world space
  const worldX = (tlW.x + trW.x + brW.x + blW.x) * 0.25;
  const worldY = (tlW.y + trW.y + brW.y + blW.y) * 0.25;

  // Projected span lengths along left/right jambs and lintel/threshold
  const hLeft = Math.hypot(blW.x - tlW.x, blW.y - tlW.y);
  const hRight = Math.hypot(brW.x - trW.x, brW.y - trW.y);
  const wTop = Math.hypot(trW.x - tlW.x, trW.y - tlW.y);
  const wBot = Math.hypot(brW.x - blW.x, brW.y - blW.y);

  const avgHeight = Math.max(0.45, (hLeft + hRight) * 0.5);
  const avgSpanX = Math.max(0.35, (wTop + wBot) * 0.5);

  // Exact pinhole perspective yaw: hLeft / hRight = (D + halfW * sin(yaw)) / (D - halfW * sin(yaw))
  const foreshorteningRatio = (hLeft - hRight) / Math.max(0.05, avgHeight);
  const pinholeD = TELESCOPIC_CAMERA_Z - TELESCOPIC_DOOR_BASE_Z;
  const halfSpanW = Math.max(0.2, avgSpanX * 0.5);
  const hDiffFrac = (hLeft - hRight) / Math.max(0.1, hLeft + hRight);
  const trapezoidYawRad = clamp(
    Math.asin(clamp((hDiffFrac * pinholeD) / halfSpanW, -0.62, 0.62)),
    -0.52,
    0.52
  );

  // Only add manual perspectiveYawDeg if trapezoid has negligible convergence
  const alignYawDeg = alignment?.perspectiveYawDeg ?? 0;
  const yawRad = clamp(
    Math.abs(trapezoidYawRad) > 0.008
      ? trapezoidYawRad
      : (alignYawDeg * Math.PI) / 180,
    -0.55,
    0.55
  );

  // Camera elevation / top-to-bottom width convergence -> gentle pitch
  const widthConvergence = (wTop - wBot) / Math.max(0.05, avgSpanX);
  const alignTiltDeg = alignment?.perspectiveTiltDeg ?? 0;
  const pitchRad = clamp(
    Math.abs(alignTiltDeg) > 0.2
      ? (alignTiltDeg * Math.PI) / 180
      : clamp(widthConvergence * 0.28, -0.18, 0.18),
    -0.25,
    0.25
  );

  // Lintel + floor slope -> in-plane Z rotation (note screen +Y down => invert atan2 sign)
  const topAngle = Math.atan2(trPx.y - tlPx.y, Math.max(8, trPx.x - tlPx.x));
  const botAngle = Math.atan2(brPx.y - blPx.y, Math.max(8, brPx.x - blPx.x));
  const geomRollRad = -((topAngle + botAngle) * 0.5);
  const explicitRollRad = ((alignment?.rotateDeg ?? 0) * Math.PI) / 180;
  const rollRad = clamp(
    Math.abs(explicitRollRad) > 0.002 ? explicitRollRad : geomRollRad,
    -0.22,
    0.22
  );

  // Compensate horizontal span by cos(yawRad) so foreshortened wall fills exact left-to-right pixels
  const cosYaw = Math.max(0.55, Math.cos(yawRad));
  let doorWidth = avgSpanX / cosYaw;
  let doorHeight = avgHeight / Math.max(0.82, Math.cos(pitchRad));

  // Optional sanity blend with entered metric ratio if quad is extremely narrow/corrupted
  if (openingGeometry && openingGeometry.widthMm > 0 && openingGeometry.heightMm > 0) {
    const metricAspect = openingGeometry.widthMm / openingGeometry.heightMm;
    const screenAspect = doorWidth / doorHeight;
    if (screenAspect < 0.2 || screenAspect > 4.2) {
      doorWidth = clamp(doorHeight * metricAspect, 0.45, 5.5);
    }
  }

  return {
    drawnRect,
    worldX,
    worldY,
    worldZ: TELESCOPIC_DOOR_BASE_Z,
    doorWidth,
    doorHeight,
    yawRad,
    pitchRad,
    rollRad,
    pixelCorners: {
      tl: tlPx,
      tr: trPx,
      br: brPx,
      bl: blPx,
    },
    foreshorteningRatio,
  };
}
