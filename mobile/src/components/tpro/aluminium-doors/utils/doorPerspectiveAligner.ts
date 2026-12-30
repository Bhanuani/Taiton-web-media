import type {
  TProDetailedRoomAnalysis,
  TProNormalizedBox,
  TProPoint,
  TProRoomImageAsset,
  TProSelectionRegion,
} from '../../tproTypes';

export type DoorCornerKey = 'tl' | 'tr' | 'br' | 'bl';

export interface TProDoorCornerQuad {
  tl: TProPoint;
  tr: TProPoint;
  br: TProPoint;
  bl: TProPoint;
}

export interface TProDoorAlignment {
  corners: TProDoorCornerQuad;
  offsetX: number;
  offsetY: number;
  scaleW: number;
  scaleH: number;
  perspectiveYawDeg: number;
  perspectiveTiltDeg: number;
  rotateDeg: number;
  autoConfidence: number;
  detectionNote: string;
  confirmed: boolean;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function clampUnit(val: number): number {
  return clamp(val, 0.01, 0.99);
}

function distPt(a: TProPoint, b: TProPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function quadFromBox(box: TProNormalizedBox): TProDoorCornerQuad {
  const x1 = clampUnit(box.x);
  const y1 = clampUnit(box.y);
  const x2 = clampUnit(box.x + box.width);
  const y2 = clampUnit(box.y + box.height);
  return {
    tl: { x: x1, y: y1 },
    tr: { x: x2, y: y1 },
    br: { x: x2, y: y2 },
    bl: { x: x1, y: y2 },
  };
}

export function sortPolygonToQuad(
  points: TProPoint[],
  fallbackBounds: TProNormalizedBox
): TProDoorCornerQuad {
  if (!points || points.length < 4) {
    return quadFromBox(fallbackBounds);
  }
  let tl = points[0];
  let tr = points[0];
  let br = points[0];
  let bl = points[0];
  let minSum = Infinity;
  let maxSum = -Infinity;
  let maxDiff = -Infinity;
  let minDiff = Infinity;

  for (const pt of points) {
    const sum = pt.x + pt.y;
    const diff = pt.x - pt.y;
    if (sum < minSum) {
      minSum = sum;
      tl = pt;
    }
    if (sum > maxSum) {
      maxSum = sum;
      br = pt;
    }
    if (diff > maxDiff) {
      maxDiff = diff;
      tr = pt;
    }
    if (diff < minDiff) {
      minDiff = diff;
      bl = pt;
    }
  }

  const topSpan = tr.x - tl.x;
  const botSpan = br.x - bl.x;
  const leftSpan = bl.y - tl.y;
  const rightSpan = br.y - tr.y;
  if (Math.min(topSpan, botSpan, leftSpan, rightSpan) < 0.04) {
    return quadFromBox(fallbackBounds);
  }

  return {
    tl: { x: clampUnit(tl.x), y: clampUnit(tl.y) },
    tr: { x: clampUnit(tr.x), y: clampUnit(tr.y) },
    br: { x: clampUnit(br.x), y: clampUnit(br.y) },
    bl: { x: clampUnit(bl.x), y: clampUnit(bl.y) },
  };
}

export function computeQuadMetrics(quad: TProDoorCornerQuad): {
  centerX: number;
  centerY: number;
  width: number;
  height: number;
  perspectiveYawDeg: number;
  perspectiveTiltDeg: number;
  rotateDeg: number;
  bounds: TProNormalizedBox;
} {
  const minX = Math.min(quad.tl.x, quad.bl.x);
  const maxX = Math.max(quad.tr.x, quad.br.x);
  const minY = Math.min(quad.tl.y, quad.tr.y);
  const maxY = Math.max(quad.bl.y, quad.br.y);

  const centerX = (quad.tl.x + quad.tr.x + quad.br.x + quad.bl.x) / 4;
  const centerY = (quad.tl.y + quad.tr.y + quad.br.y + quad.bl.y) / 4;

  const topW = distPt(quad.tl, quad.tr);
  const botW = distPt(quad.bl, quad.br);
  const leftH = distPt(quad.tl, quad.bl);
  const rightH = distPt(quad.tr, quad.br);

  const avgW = Math.max(0.05, (topW + botW) / 2);
  const avgH = Math.max(0.08, (leftH + rightH) / 2);

  // Perspective foreshortening: left taller than right -> left side closer (+yaw in Three.js)
  const heightAsym = (leftH - rightH) / Math.max(0.05, leftH + rightH);
  const rawYawDeg = clamp(heightAsym * 95, -28, 28);

  // Top wider than bottom -> high ceiling / upward camera angle (+pitch in Three.js)
  const widthAsym = (topW - botW) / Math.max(0.05, topW + botW);
  const rawTiltDeg = clamp(widthAsym * 80, -18, 18);

  // Clockwise image jamb tilt -> negative Three.js rotation.z
  const topMidX = (quad.tl.x + quad.tr.x) / 2;
  const topMidY = (quad.tl.y + quad.tr.y) / 2;
  const botMidX = (quad.bl.x + quad.br.x) / 2;
  const botMidY = (quad.bl.y + quad.br.y) / 2;
  const tiltRad = Math.atan2(topMidX - botMidX, Math.max(0.05, botMidY - topMidY));
  const rawRotateDeg = clamp(-(tiltRad * 180) / Math.PI, -15, 15);

  return {
    centerX,
    centerY,
    width: avgW,
    height: avgH,
    perspectiveYawDeg: Number(rawYawDeg.toFixed(1)),
    perspectiveTiltDeg: Number(rawTiltDeg.toFixed(1)),
    rotateDeg: Number(rawRotateDeg.toFixed(1)),
    bounds: {
      x: minX,
      y: minY,
      width: Math.max(0.05, maxX - minX),
      height: Math.max(0.08, maxY - minY),
    },
  };
}

export function createDefaultAlignment(
  selectionRegion: TProSelectionRegion
): TProDoorAlignment {
  const isPolygon =
    (selectionRegion.mode === 'polygon' || Boolean(selectionRegion.manuallyAdjusted)) &&
    selectionRegion.polygon.length >= 4;
  const corners = isPolygon
    ? sortPolygonToQuad(selectionRegion.polygon, selectionRegion.bounds)
    : quadFromBox(selectionRegion.bounds);
  const metrics = computeQuadMetrics(corners);

  return {
    corners,
    offsetX: 0,
    offsetY: 0,
    scaleW: 1,
    scaleH: 1,
    perspectiveYawDeg: metrics.perspectiveYawDeg,
    perspectiveTiltDeg: metrics.perspectiveTiltDeg,
    rotateDeg: metrics.rotateDeg,
    autoConfidence: isPolygon ? 0.85 : 0.4,
    detectionNote: isPolygon
      ? 'Aligned to your 4 selected Polygon corners.'
      : 'Aligned to marked opening bounding area.',
    confirmed: false,
  };
}

/**
 * Performs browser-side Sobel edge scanning inside the marked doorway margins
 * to detect jamb/header/floor perspective lines & refine 4 doorway corners.
 */
export async function estimateAutoDoorAlignment(
  imageAsset: TProRoomImageAsset,
  selectionRegion: TProSelectionRegion,
  roomAnalysis: TProDetailedRoomAnalysis | null
): Promise<TProDoorAlignment> {
  const baseAlignment = createDefaultAlignment(selectionRegion);

  // If the user explicitly tapped 4+ Polygon points or manually adjusted corners/edges, preserve their perspective quad
  const isExplicitPolygon =
    (selectionRegion.mode === 'polygon' || Boolean(selectionRegion.manuallyAdjusted)) &&
    selectionRegion.polygon.length >= 4;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode unavailable'));
      el.src = imageAsset.dataUrl;
    });

    const maxSide = 360;
    const scale = Math.min(1, maxSide / Math.max(1, img.naturalWidth || imageAsset.width));
    const w = Math.max(48, Math.round((img.naturalWidth || imageAsset.width) * scale));
    const h = Math.max(48, Math.round((img.naturalHeight || imageAsset.height) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return baseAlignment;

    ctx.drawImage(img, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);

    // Grayscale luminance buffer
    const luma = new Float32Array(w * h);
    for (let i = 0; i < w * h; i += 1) {
      const o = i * 4;
      luma[i] = 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
    }

    const gxAt = (x: number, y: number): number => {
      if (x <= 1 || x >= w - 2 || y <= 1 || y >= h - 2) return 0;
      const idx = y * w + x;
      return Math.abs(
        -luma[idx - w - 1] +
          luma[idx - w + 1] -
          2 * luma[idx - 1] +
          2 * luma[idx + 1] -
          luma[idx + w - 1] +
          luma[idx + w + 1]
      );
    };

    const gyAt = (x: number, y: number): number => {
      if (x <= 1 || x >= w - 2 || y <= 1 || y >= h - 2) return 0;
      const idx = y * w + x;
      return Math.abs(
        -luma[idx - w - 1] -
          2 * luma[idx - w] -
          luma[idx - w + 1] +
          luma[idx + w - 1] +
          2 * luma[idx + w] +
          luma[idx + w + 1]
      );
    };

    const b = selectionRegion.bounds;
    const searchPadX = Math.max(0.025, Math.min(0.06, b.width * 0.14));
    const searchPadY = Math.max(0.02, Math.min(0.05, b.height * 0.08));

    const findBestX = (targetNormX: number, yStartNorm: number, yEndNorm: number) => {
      const xMin = Math.max(2, Math.floor((targetNormX - searchPadX) * w));
      const xMax = Math.min(w - 3, Math.ceil((targetNormX + searchPadX) * w));
      const yMin = Math.max(2, Math.floor(yStartNorm * h));
      const yMax = Math.min(h - 3, Math.ceil(yEndNorm * h));
      let bestX = Math.round(targetNormX * w);
      let bestScore = -1;
      let totalSample = 0;

      for (let x = xMin; x <= xMax; x += 1) {
        let colSum = 0;
        for (let y = yMin; y <= yMax; y += 2) {
          colSum += gxAt(x, y);
        }
        // Gentle proximity prior so distant room edges don't pull jamb away
        const distPenalty = Math.abs(x - targetNormX * w) / Math.max(4, (xMax - xMin) / 2);
        const weighted = colSum * (1 - distPenalty * 0.18);
        totalSample += colSum;
        if (weighted > bestScore) {
          bestScore = weighted;
          bestX = x;
        }
      }
      const avgScore = totalSample / Math.max(1, xMax - xMin + 1);
      const confidence = clamp((bestScore / Math.max(1, avgScore) - 1) * 0.55, 0, 1);
      return { normX: clampUnit(bestX / w), confidence };
    };

    const findBestY = (targetNormY: number, xStartNorm: number, xEndNorm: number) => {
      const yMin = Math.max(2, Math.floor((targetNormY - searchPadY) * h));
      const yMax = Math.min(h - 3, Math.ceil((targetNormY + searchPadY) * h));
      const xMin = Math.max(2, Math.floor(xStartNorm * w));
      const xMax = Math.min(w - 3, Math.ceil(xEndNorm * w));
      let bestY = Math.round(targetNormY * h);
      let bestScore = -1;
      let totalSample = 0;

      for (let y = yMin; y <= yMax; y += 1) {
        let rowSum = 0;
        for (let x = xMin; x <= xMax; x += 2) {
          rowSum += gyAt(x, y);
        }
        const distPenalty = Math.abs(y - targetNormY * h) / Math.max(4, (yMax - yMin) / 2);
        const weighted = rowSum * (1 - distPenalty * 0.18);
        totalSample += rowSum;
        if (weighted > bestScore) {
          bestScore = weighted;
          bestY = y;
        }
      }
      const avgScore = totalSample / Math.max(1, yMax - yMin + 1);
      const confidence = clamp((bestScore / Math.max(1, avgScore) - 1) * 0.55, 0, 1);
      return { normY: clampUnit(bestY / h), confidence };
    };

    if (isExplicitPolygon) {
      return {
        ...baseAlignment,
        detectionNote:
          'Aligned to your Polygon corners. Tap Adjust Corners anytime to fine-tune any handle.',
      };
    }

    const q = baseAlignment.corners;
    const topBandEnd = b.y + b.height * 0.42;
    const botBandStart = b.y + b.height * 0.58;
    const leftBandEnd = b.x + b.width * 0.45;
    const rightBandStart = b.x + b.width * 0.55;

    const tlX = findBestX(q.tl.x, b.y + 0.03, topBandEnd);
    const blX = findBestX(q.bl.x, botBandStart, b.y + b.height - 0.03);
    const trX = findBestX(q.tr.x, b.y + 0.03, topBandEnd);
    const brX = findBestX(q.br.x, botBandStart, b.y + b.height - 0.03);

    const tlY = findBestY(q.tl.y, b.x + 0.03, leftBandEnd);
    const trY = findBestY(q.tr.y, rightBandStart, b.x + b.width - 0.03);
    const blY = findBestY(q.bl.y, b.x + 0.03, leftBandEnd);
    const brY = findBestY(q.br.y, rightBandStart, b.x + b.width - 0.03);

    const avgConf =
      (tlX.confidence +
        blX.confidence +
        trX.confidence +
        brX.confidence +
        tlY.confidence +
        trY.confidence +
        blY.confidence +
        brY.confidence) /
      8;

    const refinedCorners: TProDoorCornerQuad =
      avgConf >= 0.28
        ? {
            tl: { x: tlX.normX, y: tlY.normY },
            tr: { x: trX.normX, y: trY.normY },
            br: { x: brX.normX, y: brY.normY },
            bl: { x: blX.normX, y: blY.normY },
          }
        : q;

    const metrics = computeQuadMetrics(refinedCorners);
    let yawDeg = metrics.perspectiveYawDeg;
    let tiltDeg = metrics.perspectiveTiltDeg;

    // Incorporate Gemini room perspective analysis softly only if CV edge confidence is modest
    if (avgConf < 0.42 && roomAnalysis?.perspectiveAndAngle) {
      const gemYaw = clamp(roomAnalysis.perspectiveAndAngle.horizontalTiltDeg || 0, -20, 20);
      const gemTilt = clamp(roomAnalysis.perspectiveAndAngle.verticalTiltDeg || 0, -14, 14);
      if (Math.abs(yawDeg) < 1.5 && Math.abs(gemYaw) > 0.5) {
        yawDeg = Number((gemYaw * 0.75).toFixed(1));
      }
      if (Math.abs(tiltDeg) < 1.5 && Math.abs(gemTilt) > 0.5) {
        tiltDeg = Number((gemTilt * 0.75).toFixed(1));
      }
    }

    const note =
      avgConf >= 0.42
        ? `Auto-detected opening frame & perspective (${yawDeg}° yaw, ${metrics.rotateDeg}° roll). Drag 4 corners or nudge controls below to refine.`
        : 'Wall contrast around opening is subtle — initial alignment applied. Use 4-corner handles or nudge sliders if needed.';

    return {
      corners: refinedCorners,
      offsetX: 0,
      offsetY: 0,
      scaleW: 1,
      scaleH: 1,
      perspectiveYawDeg: yawDeg,
      perspectiveTiltDeg: tiltDeg,
      rotateDeg: metrics.rotateDeg,
      autoConfidence: Number(clamp(avgConf, 0, 1).toFixed(2)),
      detectionNote: note,
      confirmed: false,
    };
  } catch {
    return baseAlignment;
  }
}

export function updateAlignmentCorner(
  current: TProDoorAlignment,
  key: DoorCornerKey,
  point: TProPoint
): TProDoorAlignment {
  const nextCorners: TProDoorCornerQuad = {
    ...current.corners,
    [key]: { x: clampUnit(point.x), y: clampUnit(point.y) },
  };
  const metrics = computeQuadMetrics(nextCorners);
  return {
    ...current,
    corners: nextCorners,
    offsetX: 0,
    offsetY: 0,
    scaleW: 1,
    scaleH: 1,
    perspectiveYawDeg: metrics.perspectiveYawDeg,
    perspectiveTiltDeg: metrics.perspectiveTiltDeg,
    rotateDeg: metrics.rotateDeg,
    confirmed: false,
  };
}

export function getEffectiveAlignedBounds(alignment: TProDoorAlignment): {
  centerX: number;
  centerY: number;
  width: number;
  height: number;
  bounds: TProNormalizedBox;
} {
  const metrics = computeQuadMetrics(alignment.corners);
  const w = clamp(metrics.width * alignment.scaleW, 0.08, 0.94);
  const h = clamp(metrics.height * alignment.scaleH, 0.14, 0.96);
  const cx = clamp(metrics.centerX + alignment.offsetX, 0.06, 0.94);
  const cy = clamp(metrics.centerY + alignment.offsetY, 0.06, 0.94);
  return {
    centerX: cx,
    centerY: cy,
    width: w,
    height: h,
    bounds: {
      x: clamp(cx - w / 2, 0.01, 0.95),
      y: clamp(cy - h / 2, 0.01, 0.95),
      width: w,
      height: h,
    },
  };
}
