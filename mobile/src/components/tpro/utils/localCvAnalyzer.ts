import type {
  TProDetectedOpeningGeometry,
  TProNormalizedBox,
  TProPoint,
  TProRoomImageAsset,
} from '../tproTypes';

export interface LocalCvOpeningResult {
  suggestedInstallBox: TProNormalizedBox;
  openingGeometry: TProDetectedOpeningGeometry;
  horizontalTiltDeg: number;
  verticalTiltDeg: number;
  perspectiveSummary: string;
  cameraElevation: string;
  wallBoundaries: string[];
  floorBoundary: string;
  ceilingBoundary: string;
  availableInstallArea: string;
  confidence: number;
  lowConfidenceWarning?: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function fitLine(samples: Array<{ t: number; v: number }>, fallbackV: number): {
  slope: number;
  intercept: number;
} {
  if (samples.length < 2) {
    return { slope: 0, intercept: fallbackV };
  }
  let tSum = 0;
  let vSum = 0;
  for (const s of samples) {
    tSum += s.t;
    vSum += s.v;
  }
  const tMean = tSum / samples.length;
  const vMean = vSum / samples.length;
  let num = 0;
  let den = 0;
  for (const s of samples) {
    const dt = s.t - tMean;
    num += dt * (s.v - vMean);
    den += dt * dt;
  }
  const slope = den > 1e-6 ? clamp(num / den, -0.18, 0.18) : 0;
  return { slope, intercept: vMean - slope * tMean };
}

function intersectLines(
  vert: { slope: number; intercept: number }, // x = slope * y + intercept
  horiz: { slope: number; intercept: number }, // y = slope * x + intercept
  fallback: TProPoint
): TProPoint {
  const denom = 1 - vert.slope * horiz.slope;
  if (Math.abs(denom) < 0.05) return fallback;
  const x = (vert.slope * horiz.intercept + vert.intercept) / denom;
  const y = horiz.slope * x + horiz.intercept;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return fallback;
  return { x: clamp(x, 0.03, 0.97), y: clamp(y, 0.03, 0.97) };
}

/**
 * Browser-side classical Computer Vision doorway/wall-opening detector using
 * Sobel vertical/horizontal edge projections + segmented line fitting.
 * Produces structured geometry identically shaped to Gemini Room Intelligence
 * so placement never stalls when offline or when Gemini API errors occur.
 */
export async function detectOpeningWithLocalCv(
  imageAsset: TProRoomImageAsset
): Promise<LocalCvOpeningResult> {
  const defaultBox: TProNormalizedBox = { x: 0.24, y: 0.18, width: 0.48, height: 0.68 };
  const defaultRes: LocalCvOpeningResult = {
    suggestedInstallBox: defaultBox,
    openingGeometry: {
      corners: {
        tl: { x: 0.24, y: 0.18 },
        tr: { x: 0.72, y: 0.18 },
        br: { x: 0.72, y: 0.86 },
        bl: { x: 0.24, y: 0.86 },
      },
      boundaries: { leftX: 0.24, rightX: 0.72, topY: 0.18, bottomY: 0.86 },
      wallPlane: 'Front-facing room wall estimated via local CV edge analysis',
      floorIntersection: 'Lower doorway threshold band near floor surface',
      cameraViewpoint: 'Eye-level perspective inferred from local edge geometry',
      perspectiveDirection: 'straight-on',
      verticalAlignmentNote: 'Low edge contrast — default centered doorway guide provided',
      installationDepthEstimate: 'Site verification required for exact reveal depth',
      cameraFacingSide: 'front-face',
      detectionConfidence: 0.28,
      uncertainGeometry: ['Opening boundary contrast is faint — verify and adjust corners.'],
    },
    horizontalTiltDeg: 0,
    verticalTiltDeg: 0,
    perspectiveSummary: 'Local CV fallback estimate (verify wall corners if photo is dark or angled).',
    cameraElevation: 'eye-level',
    wallBoundaries: ['Surrounding wall plane preserved from uploaded photograph.'],
    floorBoundary: 'Estimated lower floor threshold band preserved untouched.',
    ceilingBoundary: 'Upper ceiling/lintel plane preserved untouched.',
    availableInstallArea: 'Central wall opening candidate detected for user adjustment & confirmation.',
    confidence: 0.28,
    lowConfidenceWarning:
      'Local CV edge contrast around the doorway was faint; please review and drag corner handles if needed.',
  };

  if (typeof document === 'undefined' || !imageAsset.dataUrl) {
    return defaultRes;
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = imageAsset.dataUrl;
    });

    const maxSide = 320;
    const natW = Math.max(1, img.naturalWidth || imageAsset.width || 320);
    const natH = Math.max(1, img.naturalHeight || imageAsset.height || 240);
    const scale = Math.min(1, maxSide / Math.max(natW, natH));
    const w = Math.max(64, Math.round(natW * scale));
    const h = Math.max(64, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return defaultRes;

    ctx.drawImage(img, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);

    const luma = new Float32Array(w * h);
    for (let i = 0; i < w * h; i += 1) {
      const o = i * 4;
      luma[i] = 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
    }

    const gx = new Float32Array(w * h);
    const gy = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const idx = y * w + x;
        gx[idx] = Math.abs(
          -luma[idx - w - 1] +
            luma[idx - w + 1] -
            2 * luma[idx - 1] +
            2 * luma[idx + 1] -
            luma[idx + w - 1] +
            luma[idx + w + 1]
        );
        gy[idx] = Math.abs(
          -luma[idx - w - 1] -
            2 * luma[idx - w] -
            luma[idx - w + 1] +
            luma[idx + w - 1] +
            2 * luma[idx + w] +
            luma[idx + w + 1]
        );
      }
    }

    // 1. Locate left & right vertical doorway jamb candidates across mid-wall band
    const yScan0 = Math.floor(h * 0.22);
    const yScan1 = Math.ceil(h * 0.78);
    const colEnergy = new Float32Array(w);
    let colMean = 0;
    for (let x = 2; x < w - 2; x += 1) {
      let s = 0;
      for (let y = yScan0; y < yScan1; y += 1) {
        s += gx[y * w + x];
      }
      colEnergy[x] = s / Math.max(1, yScan1 - yScan0);
      colMean += colEnergy[x];
    }
    colMean /= Math.max(1, w - 4);

    let leftBestX = Math.round(w * 0.24);
    let leftPeak = -1;
    const xLMin = Math.floor(w * 0.08);
    const xLMax = Math.floor(w * 0.46);
    for (let x = xLMin; x <= xLMax; x += 1) {
      const val = colEnergy[x] * 0.7 + (colEnergy[x - 1] + colEnergy[x + 1]) * 0.15;
      if (val > leftPeak) {
        leftPeak = val;
        leftBestX = x;
      }
    }

    let rightBestX = Math.round(w * 0.72);
    let rightPeak = -1;
    const xRMin = Math.max(leftBestX + Math.round(w * 0.18), Math.floor(w * 0.34));
    const xRMax = Math.floor(w * 0.92);
    for (let x = xRMin; x <= xRMax; x += 1) {
      const val = colEnergy[x] * 0.7 + (colEnergy[x - 1] + colEnergy[x + 1]) * 0.15;
      if (val > rightPeak) {
        rightPeak = val;
        rightBestX = x;
      }
    }

    // 2. Locate lintel header (topY) and floor threshold (bottomY) inside detected span
    const rowEnergy = new Float32Array(h);
    let rowMean = 0;
    for (let y = 2; y < h - 2; y += 1) {
      let s = 0;
      for (let x = leftBestX; x <= rightBestX; x += 1) {
        s += gy[y * w + x];
      }
      rowEnergy[y] = s / Math.max(1, rightBestX - leftBestX + 1);
      rowMean += rowEnergy[y];
    }
    rowMean /= Math.max(1, h - 4);

    let topBestY = Math.round(h * 0.18);
    let topPeak = -1;
    for (let y = Math.floor(h * 0.07); y <= Math.floor(h * 0.42); y += 1) {
      const val = rowEnergy[y] * 0.7 + (rowEnergy[y - 1] + rowEnergy[y + 1]) * 0.15;
      if (val > topPeak) {
        topPeak = val;
        topBestY = y;
      }
    }

    let botBestY = Math.round(h * 0.84);
    let botPeak = -1;
    const yBMin = Math.max(topBestY + Math.round(h * 0.28), Math.floor(h * 0.56));
    const yBMax = Math.floor(h * 0.94);
    for (let y = yBMin; y <= yBMax; y += 1) {
      const val = rowEnergy[y] * 0.7 + (rowEnergy[y - 1] + rowEnergy[y + 1]) * 0.15;
      if (val > botPeak) {
        botPeak = val;
        botBestY = y;
      }
    }

    const prominence =
      ((leftPeak + rightPeak) / Math.max(1, 2 * colMean) +
        (topPeak + botPeak) / Math.max(1, 2 * rowMean)) *
      0.5;
    const confidence = Number(clamp((prominence - 1.05) * 0.38, 0.25, 0.86).toFixed(2));

    if (confidence < 0.34 || rightBestX - leftBestX < w * 0.16 || botBestY - topBestY < h * 0.24) {
      return defaultRes;
    }

    // 3. Multi-strip perspective edge line fitting around detected peaks
    const searchX = Math.max(4, Math.round(w * 0.04));
    const leftSamples: Array<{ t: number; v: number }> = [];
    const rightSamples: Array<{ t: number; v: number }> = [];
    for (let sIdx = 0; sIdx < 7; sIdx += 1) {
      const sy0 = Math.round(topBestY + ((botBestY - topBestY) * (sIdx + 0.5)) / 7);
      let lBest = leftBestX;
      let lBestVal = -1;
      for (let x = Math.max(2, leftBestX - searchX); x <= Math.min(w - 3, leftBestX + searchX); x += 1) {
        if (gx[sy0 * w + x] > lBestVal) {
          lBestVal = gx[sy0 * w + x];
          lBest = x;
        }
      }
      leftSamples.push({ t: sy0 / h, v: lBest / w });

      let rBest = rightBestX;
      let rBestVal = -1;
      for (let x = Math.max(2, rightBestX - searchX); x <= Math.min(w - 3, rightBestX + searchX); x += 1) {
        if (gx[sy0 * w + x] > rBestVal) {
          rBestVal = gx[sy0 * w + x];
          rBest = x;
        }
      }
      rightSamples.push({ t: sy0 / h, v: rBest / w });
    }

    const searchY = Math.max(4, Math.round(h * 0.04));
    const topSamples: Array<{ t: number; v: number }> = [];
    const botSamples: Array<{ t: number; v: number }> = [];
    for (let sIdx = 0; sIdx < 7; sIdx += 1) {
      const sx0 = Math.round(leftBestX + ((rightBestX - leftBestX) * (sIdx + 0.5)) / 7);
      let tBest = topBestY;
      let tBestVal = -1;
      for (let y = Math.max(2, topBestY - searchY); y <= Math.min(h - 3, topBestY + searchY); y += 1) {
        if (gy[y * w + sx0] > tBestVal) {
          tBestVal = gy[y * w + sx0];
          tBest = y;
        }
      }
      topSamples.push({ t: sx0 / w, v: tBest / h });

      let bBest = botBestY;
      let bBestVal = -1;
      for (let y = Math.max(2, botBestY - searchY); y <= Math.min(h - 3, botBestY + searchY); y += 1) {
        if (gy[y * w + sx0] > bBestVal) {
          bBestVal = gy[y * w + sx0];
          bBest = y;
        }
      }
      botSamples.push({ t: sx0 / w, v: bBest / h });
    }

    const lLine = fitLine(leftSamples, leftBestX / w);
    const rLine = fitLine(rightSamples, rightBestX / w);
    const tLine = fitLine(topSamples, topBestY / h);
    const bLine = fitLine(botSamples, botBestY / h);

    const tl = intersectLines(lLine, tLine, { x: leftBestX / w, y: topBestY / h });
    const tr = intersectLines(rLine, tLine, { x: rightBestX / w, y: topBestY / h });
    const br = intersectLines(rLine, bLine, { x: rightBestX / w, y: botBestY / h });
    const bl = intersectLines(lLine, bLine, { x: leftBestX / w, y: botBestY / h });

    const leftH = Math.hypot(bl.x - tl.x, bl.y - tl.y);
    const rightH = Math.hypot(br.x - tr.x, br.y - tr.y);
    const topW = Math.hypot(tr.x - tl.x, tr.y - tl.y);
    const botW = Math.hypot(br.x - bl.x, br.y - bl.y);
    const horizontalTiltDeg = Number(
      clamp(((leftH - rightH) / Math.max(0.05, leftH + rightH)) * 90, -18, 18).toFixed(1)
    );
    const verticalTiltDeg = Number(
      clamp(((topW - botW) / Math.max(0.05, topW + botW)) * 75, -14, 14).toFixed(1)
    );

    const perspectiveDirection: TProDetectedOpeningGeometry['perspectiveDirection'] =
      horizontalTiltDeg > 2.2
        ? 'angled-left'
        : horizontalTiltDeg < -2.2
        ? 'angled-right'
        : verticalTiltDeg > 2.2
        ? 'low-angle'
        : verticalTiltDeg < -2.2
        ? 'high-angle'
        : 'straight-on';

    const minX = Math.min(tl.x, bl.x);
    const maxX = Math.max(tr.x, br.x);
    const minY = Math.min(tl.y, tr.y);
    const maxY = Math.max(bl.y, br.y);

    const isLow = confidence < 0.45;

    return {
      suggestedInstallBox: {
        x: Number(minX.toFixed(3)),
        y: Number(minY.toFixed(3)),
        width: Number(Math.max(0.12, maxX - minX).toFixed(3)),
        height: Number(Math.max(0.2, maxY - minY).toFixed(3)),
      },
      openingGeometry: {
        corners: { tl, tr, br, bl },
        boundaries: {
          leftX: Number(minX.toFixed(3)),
          rightX: Number(maxX.toFixed(3)),
          topY: Number(minY.toFixed(3)),
          bottomY: Number(maxY.toFixed(3)),
        },
        wallPlane: `Wall plane aligned at ${horizontalTiltDeg}° lateral perspective (${perspectiveDirection})`,
        floorIntersection: `Threshold baseline detected around y=${(maxY * 100).toFixed(0)}% of frame`,
        cameraViewpoint:
          Math.abs(horizontalTiltDeg) > 2.5
            ? `Angled viewpoint (~${horizontalTiltDeg}° yaw)`
            : 'Nearly frontal eye-level camera alignment',
        perspectiveDirection,
        verticalAlignmentNote: `Jamb lines fitted via Sobel gradient fallback (confidence ${Math.round(confidence * 100)}%).`,
        installationDepthEstimate: 'Physical reveal depth must be confirmed on site.',
        cameraFacingSide: Math.abs(horizontalTiltDeg) > 3 ? 'angled-front' : 'front-face',
        detectionConfidence: confidence,
        uncertainGeometry: isLow
          ? ['CV fallback confidence is moderate — verify corners in Adjust Mode before confirming.']
          : undefined,
      },
      horizontalTiltDeg,
      verticalTiltDeg,
      perspectiveSummary: `Local CV fallback estimated ${perspectiveDirection} wall alignment (${horizontalTiltDeg}° yaw, confidence ${Math.round(confidence * 100)}%).`,
      cameraElevation:
        verticalTiltDeg > 2 ? 'slightly low' : verticalTiltDeg < -2 ? 'slightly high' : 'eye-level',
      wallBoundaries: [
        `Left wall edge near ${(minX * 100).toFixed(0)}%, right edge near ${(maxX * 100).toFixed(0)}% (local CV).`,
      ],
      floorBoundary: `Detected floor intersection near ${(maxY * 100).toFixed(0)}% height; kept untouched outside selection.`,
      ceilingBoundary: `Upper lintel edge near ${(minY * 100).toFixed(0)}% height; ceiling preserved untouched.`,
      availableInstallArea: `Suggested opening spans ${(minX * 100).toFixed(0)}%–${(maxX * 100).toFixed(0)}% horizontally by ${(minY * 100).toFixed(0)}%–${(maxY * 100).toFixed(0)}% vertically.`,
      confidence,
      lowConfidenceWarning: isLow
        ? 'Low-confidence local CV opening estimate — review corners in Adjust Mode.'
        : undefined,
    };
  } catch {
    return defaultRes;
  }
}
