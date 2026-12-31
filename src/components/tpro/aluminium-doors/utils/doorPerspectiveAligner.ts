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
  /** Incremental manual yaw / tilt calibration offsets added by user adjustment buttons */
  userYawOffsetDeg?: number;
  userTiltOffsetDeg?: number;
  autoConfidence: number;
  detectionNote: string;
  confirmed: boolean;
  needsUserCorrection?: boolean;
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
  const hasQuad = selectionRegion.polygon.length >= 4;
  const corners = hasQuad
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
    userYawOffsetDeg: 0,
    userTiltOffsetDeg: 0,
    autoConfidence: selectionRegion.manuallyAdjusted ? 0.9 : 0.45,
    detectionNote: selectionRegion.manuallyAdjusted
      ? 'Aligned to your manually adjusted boundary corners.'
      : 'Aligned to initial marked wall opening perimeter.',
    confirmed: false,
  };
}

/**
 * Iteratively Reweighted Least Squares (IRLS) line fitter with Huber outlier rejection
 * for nearly-vertical x = m*y + b or nearly-horizontal y = m*x + b.
 * Rejects localized occlusions (shoes, handle latches, light switches, cables) cleanly.
 */
function fitLinearEdgeIRLS(
  samples: Array<{ t: number; v: number; weight: number }>,
  fallbackValue: number,
  maxSlopeAbs = 0.24
): { slope: number; intercept: number } {
  if (samples.length < 2) {
    return { slope: 0, intercept: fallbackValue };
  }

  let weights = samples.map((s) => Math.max(0.05, s.weight));
  let slope = 0;
  let intercept = fallbackValue;

  for (let iter = 0; iter < 3; iter += 1) {
    let wSum = 0;
    let tMean = 0;
    let vMean = 0;
    for (let i = 0; i < samples.length; i += 1) {
      const w = weights[i];
      wSum += w;
      tMean += samples[i].t * w;
      vMean += samples[i].v * w;
    }
    if (wSum <= 1e-6) break;
    tMean /= wSum;
    vMean /= wSum;

    let cov = 0;
    let varT = 0;
    for (let i = 0; i < samples.length; i += 1) {
      const dt = samples[i].t - tMean;
      cov += weights[i] * dt * (samples[i].v - vMean);
      varT += weights[i] * dt * dt;
    }
    slope = varT > 1e-6 ? clamp(cov / varT, -maxSlopeAbs, maxSlopeAbs) : 0;
    intercept = vMean - slope * tMean;

    // Huber / biweight residual update for next IRLS iteration
    const residuals = samples.map((s) => Math.abs(s.v - (slope * s.t + intercept)));
    const sortedRes = [...residuals].sort((a, b) => a - b);
    const scale = Math.max(0.008, sortedRes[Math.floor(sortedRes.length * 0.5)] * 1.8);
    weights = samples.map((s, i) => {
      const r = residuals[i];
      const huber = r <= scale ? 1 : scale / Math.max(1e-4, r * (r / scale));
      return Math.max(0.02, s.weight * huber);
    });
  }

  return { slope, intercept };
}

function intersectVerticalAndHorizontalLines(
  vert: { slope: number; intercept: number }, // x = vert.slope * y + vert.intercept
  horiz: { slope: number; intercept: number }, // y = horiz.slope * x + horiz.intercept
  fallback: TProPoint
): TProPoint {
  const denom = 1 - vert.slope * horiz.slope;
  if (Math.abs(denom) < 0.05) return fallback;
  const x = (vert.slope * horiz.intercept + vert.intercept) / denom;
  const y = horiz.slope * x + horiz.intercept;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return fallback;
  return { x: clampUnit(x), y: clampUnit(y) };
}

/**
 * Performs browser-side directional Sobel line fitting across 4 opening margins
 * to detect jamb/header/floor perspective lines, correct rough user strokes,
 * and intersect 4 doorway corners (TL, TR, BR, BL) calibrated to wall perspective.
 */
export async function estimateAutoDoorAlignment(
  imageAsset: TProRoomImageAsset,
  selectionRegion: TProSelectionRegion,
  roomAnalysis: TProDetailedRoomAnalysis | null
): Promise<TProDoorAlignment> {
  const baseAlignment = createDefaultAlignment(selectionRegion);

  // Only bypass vision correction if the user explicitly dragged vertices/edges manually in Adjust or Studio
  const isUserLockedPolygon =
    Boolean(selectionRegion.manuallyAdjusted) && selectionRegion.polygon.length >= 4;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode unavailable'));
      el.src = imageAsset.dataUrl;
    });

    const maxSide = 420;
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
    const searchPadX = Math.max(0.04, Math.min(0.11, b.width * 0.22));
    const searchPadY = Math.max(0.03, Math.min(0.08, b.height * 0.13));

    const scanVerticalEdge = (
      xTopNorm: number,
      xBotNorm: number,
      yStartNorm: number,
      yEndNorm: number,
      inwardSign: 1 | -1,
      padOverrideX?: number
    ) => {
      const stripCount = 11;
      const ySpan = Math.max(0.08, yEndNorm - yStartNorm);
      const samples: Array<{ t: number; v: number; weight: number }> = [];
      let confSum = 0;
      const activePadX = padOverrideX ?? searchPadX;

      for (let sIdx = 0; sIdx < stripCount; sIdx += 1) {
        const y0 = yStartNorm + (ySpan * sIdx) / stripCount;
        const y1 = yStartNorm + (ySpan * (sIdx + 1)) / stripCount;
        const yMid = (y0 + y1) / 2;
        const frac = (yMid - yStartNorm) / ySpan;
        const targetNormX = xTopNorm + (xBotNorm - xTopNorm) * frac;

        const xMin = Math.max(3, Math.floor((targetNormX - activePadX) * w));
        const xMax = Math.min(w - 4, Math.ceil((targetNormX + activePadX) * w));
        const yMin = Math.max(2, Math.floor(y0 * h));
        const yMax = Math.min(h - 3, Math.ceil(y1 * h));

        let bestX = Math.round(targetNormX * w);
        let bestScore = -1;
        let totalScore = 0;

        for (let x = xMin; x <= xMax; x += 1) {
          let colSum = 0;
          let stepDiff = 0;
          let yCount = 0;
          for (let y = yMin; y <= yMax; y += 2) {
            colSum += gxAt(x, y);
            const inX = Math.max(1, Math.min(w - 2, x + inwardSign * 5));
            const outX = Math.max(1, Math.min(w - 2, x - inwardSign * 5));
            stepDiff += Math.abs(luma[y * w + outX] - luma[y * w + inX]);
            yCount += 1;
          }
          const combined = colSum + (stepDiff * 0.45) / Math.max(1, yCount) * yCount;
          const distPen = Math.abs(x - targetNormX * w) / Math.max(4, (xMax - xMin) / 2);
          const weighted = combined * (1 - distPen * 0.14);
          totalScore += combined;
          if (weighted > bestScore) {
            bestScore = weighted;
            bestX = x;
          }
        }
        const avg = totalScore / Math.max(1, xMax - xMin + 1);
        const stripConf = clamp((bestScore / Math.max(1, avg) - 1) * 0.52, 0, 1);
        confSum += stripConf;
        if (stripConf > 0.10) {
          samples.push({ t: yMid, v: bestX / w, weight: 0.25 + stripConf });
        }
      }

      const avgX = (xTopNorm + xBotNorm) / 2;
      const line = fitLinearEdgeIRLS(samples, avgX, 0.22);
      return { line, confidence: confSum / stripCount, hitCount: samples.length };
    };

    const scanHorizontalEdge = (
      yLeftNorm: number,
      yRightNorm: number,
      xStartNorm: number,
      xEndNorm: number,
      inwardSign: 1 | -1,
      padOverrideY?: number
    ) => {
      const stripCount = 11;
      const xSpan = Math.max(0.08, xEndNorm - xStartNorm);
      const samples: Array<{ t: number; v: number; weight: number }> = [];
      let confSum = 0;
      const activePadY = padOverrideY ?? searchPadY;

      for (let sIdx = 0; sIdx < stripCount; sIdx += 1) {
        const x0 = xStartNorm + (xSpan * sIdx) / stripCount;
        const x1 = xStartNorm + (xSpan * (sIdx + 1)) / stripCount;
        const xMid = (x0 + x1) / 2;
        const frac = (xMid - xStartNorm) / xSpan;
        const targetNormY = yLeftNorm + (yRightNorm - yLeftNorm) * frac;

        const yMin = Math.max(3, Math.floor((targetNormY - activePadY) * h));
        const yMax = Math.min(h - 4, Math.ceil((targetNormY + activePadY) * h));
        const xMin = Math.max(2, Math.floor(x0 * w));
        const xMax = Math.min(w - 3, Math.ceil(x1 * w));

        let bestY = Math.round(targetNormY * h);
        let bestScore = -1;
        let totalScore = 0;

        for (let y = yMin; y <= yMax; y += 1) {
          let rowSum = 0;
          let stepDiff = 0;
          for (let x = xMin; x <= xMax; x += 2) {
            rowSum += gyAt(x, y);
            const inY = Math.max(1, Math.min(h - 2, y + inwardSign * 5));
            const outY = Math.max(1, Math.min(h - 2, y - inwardSign * 5));
            stepDiff += Math.abs(luma[outY * w + x] - luma[inY * w + x]);
          }
          const combined = rowSum + stepDiff * 0.42;
          const distPen = Math.abs(y - targetNormY * h) / Math.max(4, (yMax - yMin) / 2);
          const weighted = combined * (1 - distPen * 0.14);
          totalScore += combined;
          if (weighted > bestScore) {
            bestScore = weighted;
            bestY = y;
          }
        }
        const avg = totalScore / Math.max(1, yMax - yMin + 1);
        const stripConf = clamp((bestScore / Math.max(1, avg) - 1) * 0.52, 0, 1);
        confSum += stripConf;
        if (stripConf > 0.10) {
          samples.push({ t: xMid, v: bestY / h, weight: 0.25 + stripConf });
        }
      }

      const avgY = (yLeftNorm + yRightNorm) / 2;
      const line = fitLinearEdgeIRLS(samples, avgY, 0.22);
      return { line, confidence: confSum / stripCount, hitCount: samples.length };
    };

    if (isUserLockedPolygon) {
      return {
        ...baseAlignment,
        detectionNote:
          'Aligned cleanly to your adjusted corners. Drag 4-corner handles anytime to fine-tune wall perspective.',
        needsUserCorrection: false,
      };
    }

    // Seed scan from Gemini Helium openingGeometry if high-confidence & overlaps user stroke, otherwise user rough quad
    const gemCorners = roomAnalysis?.openingGeometry?.corners;
    const gemConf = roomAnalysis?.openingGeometry?.detectionConfidence ?? 0;
    const q = baseAlignment.corners;
    let gemIoU = 0;
    if (gemCorners) {
      const gx1 = Math.min(gemCorners.tl.x, gemCorners.bl.x);
      const gy1 = Math.min(gemCorners.tl.y, gemCorners.tr.y);
      const gx2 = Math.max(gemCorners.tr.x, gemCorners.br.x);
      const gy2 = Math.max(gemCorners.bl.y, gemCorners.br.y);
      const ux1 = b.x;
      const uy1 = b.y;
      const ux2 = b.x + b.width;
      const uy2 = b.y + b.height;
      const interW = Math.max(0, Math.min(gx2, ux2) - Math.max(gx1, ux1));
      const interH = Math.max(0, Math.min(gy2, uy2) - Math.max(gy1, uy1));
      const interArea = interW * interH;
      const unionArea = Math.max(1e-5, (gx2 - gx1) * (gy2 - gy1) + b.width * b.height - interArea);
      gemIoU = interArea / unionArea;
    }

    const useStrongGeminiSeed = Boolean(gemCorners && gemConf >= 0.78 && gemIoU >= 0.45);
    const wGem = useStrongGeminiSeed ? 0.74 : gemCorners && gemConf >= 0.72 && gemIoU >= 0.3 ? 0.42 : 0;
    const wUser = 1 - wGem;
    const seed =
      gemCorners && wGem > 0
        ? {
            tl: { x: q.tl.x * wUser + gemCorners.tl.x * wGem, y: q.tl.y * wUser + gemCorners.tl.y * wGem },
            tr: { x: q.tr.x * wUser + gemCorners.tr.x * wGem, y: q.tr.y * wUser + gemCorners.tr.y * wGem },
            br: { x: q.br.x * wUser + gemCorners.br.x * wGem, y: q.br.y * wUser + gemCorners.br.y * wGem },
            bl: { x: q.bl.x * wUser + gemCorners.bl.x * wGem, y: q.bl.y * wUser + gemCorners.bl.y * wGem },
          }
        : q;

    const effPadX = useStrongGeminiSeed
      ? Math.max(0.018, Math.min(0.036, b.width * 0.08))
      : searchPadX;
    const effPadY = useStrongGeminiSeed
      ? Math.max(0.016, Math.min(0.032, b.height * 0.055))
      : searchPadY;

    const leftFit = scanVerticalEdge(seed.tl.x, seed.bl.x, Math.min(seed.tl.y, seed.tr.y) + 0.04, Math.max(seed.bl.y, seed.br.y) - 0.04, 1, effPadX);
    const rightFit = scanVerticalEdge(seed.tr.x, seed.br.x, Math.min(seed.tl.y, seed.tr.y) + 0.04, Math.max(seed.bl.y, seed.br.y) - 0.04, -1, effPadX);
    const topFit = scanHorizontalEdge(seed.tl.y, seed.tr.y, Math.min(seed.tl.x, seed.bl.x) + 0.04, Math.max(seed.tr.x, seed.br.x) - 0.04, 1, effPadY);
    const botFit = scanHorizontalEdge(seed.bl.y, seed.br.y, Math.min(seed.tl.x, seed.bl.x) + 0.04, Math.max(seed.tr.x, seed.br.x) - 0.04, -1, effPadY);

    const avgConf = (leftFit.confidence + rightFit.confidence + topFit.confidence + botFit.confidence) / 4;

    let refinedCorners: TProDoorCornerQuad = seed;
    if (avgConf >= 0.18 && leftFit.hitCount >= 4 && rightFit.hitCount >= 4 && topFit.hitCount >= 4 && botFit.hitCount >= 4) {
      const candidateTL = intersectVerticalAndHorizontalLines(leftFit.line, topFit.line, seed.tl);
      const candidateTR = intersectVerticalAndHorizontalLines(rightFit.line, topFit.line, seed.tr);
      const candidateBR = intersectVerticalAndHorizontalLines(rightFit.line, botFit.line, seed.br);
      const candidateBL = intersectVerticalAndHorizontalLines(leftFit.line, botFit.line, seed.bl);
      const candW = Math.min(candidateTR.x - candidateTL.x, candidateBR.x - candidateBL.x);
      const candH = Math.min(candidateBL.y - candidateTL.y, candidateBR.y - candidateTR.y);
      if (candW >= b.width * 0.52 && candH >= b.height * 0.55) {
        refinedCorners = {
          tl: candidateTL,
          tr: candidateTR,
          br: candidateBR,
          bl: candidateBL,
        };
      }
    }

    const metrics = computeQuadMetrics(refinedCorners);
    let yawDeg = metrics.perspectiveYawDeg;
    let tiltDeg = metrics.perspectiveTiltDeg;

    if (avgConf < 0.38 && roomAnalysis?.perspectiveAndAngle) {
      const gemYaw = clamp(roomAnalysis.perspectiveAndAngle.horizontalTiltDeg || 0, -20, 20);
      const gemTilt = clamp(roomAnalysis.perspectiveAndAngle.verticalTiltDeg || 0, -14, 14);
      if (Math.abs(yawDeg) < 1.5 && Math.abs(gemYaw) > 0.5) {
        yawDeg = Number((gemYaw * 0.78).toFixed(1));
      }
      if (Math.abs(tiltDeg) < 1.5 && Math.abs(gemTilt) > 0.5) {
        tiltDeg = Number((gemTilt * 0.78).toFixed(1));
      }
    }

    const needsUserCorrection = avgConf < 0.22 && gemConf < 0.45;
    const note =
      !needsUserCorrection
        ? `Fitted architectural jamb, lintel & threshold lines (${yawDeg}° yaw, ${metrics.rotateDeg}° slope). Tap Align Corners anytime to fine-tune.`
        : 'Wall edge contrast around the opening is faint — initial alignment applied. Use Align Corners to refine if needed.';

    return {
      corners: refinedCorners,
      offsetX: 0,
      offsetY: 0,
      scaleW: 1,
      scaleH: 1,
      perspectiveYawDeg: yawDeg,
      perspectiveTiltDeg: tiltDeg,
      rotateDeg: metrics.rotateDeg,
      userYawOffsetDeg: 0,
      userTiltOffsetDeg: 0,
      autoConfidence: Number(clamp(Math.max(avgConf, gemConf * 0.8), 0, 1).toFixed(2)),
      detectionNote: note,
      confirmed: false,
      needsUserCorrection,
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
    userYawOffsetDeg: current.userYawOffsetDeg ?? 0,
    userTiltOffsetDeg: current.userTiltOffsetDeg ?? 0,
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
