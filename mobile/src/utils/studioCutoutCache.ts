import { useEffect, useState } from 'react';

export interface StudioCutoutResult {
  src: string;
  hasAlpha: boolean;
}

const MAX_CACHE_ENTRIES = 260;
const MAX_PROCESSING_DIM = 420;
const BATCH_PER_FRAME = 3;

const resultCache = new Map<string, StudioCutoutResult>();
const inFlight = new Map<string, Promise<StudioCutoutResult>>();

type QueuedJob = {
  src: string;
  imgEl?: HTMLImageElement;
  resolve: (res: StudioCutoutResult) => void;
};

const urgentQueue: QueuedJob[] = [];
const idleQueue: QueuedJob[] = [];
let pumpScheduled = false;

export function getCachedStudioCutout(src: string): StudioCutoutResult | null {
  if (!src) return null;
  return resultCache.get(src) ?? null;
}

function setCachedResult(src: string, res: StudioCutoutResult): void {
  if (resultCache.has(src)) return;
  if (resultCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = resultCache.keys().next().value;
    if (oldestKey !== undefined) {
      resultCache.delete(oldestKey);
    }
  }
  resultCache.set(src, res);
}

function isNearWhitePixel(r: number, g: number, b: number, a: number): boolean {
  if (a < 235) return false;
  const min = r < g ? (r < b ? r : b) : g < b ? g : b;
  const max = r > g ? (r > b ? r : b) : g > b ? g : b;
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luma >= 236 && max - min <= 22;
}

function extractWhiteStudioCutoutSync(img: HTMLImageElement, origSrc: string): Promise<StudioCutoutResult> {
  return new Promise((resolve) => {
    const natW = img.naturalWidth;
    const natH = img.naturalHeight;
    if (!natW || !natH) {
      resolve({ src: origSrc, hasAlpha: false });
      return;
    }

    const scale = Math.min(1, MAX_PROCESSING_DIM / Math.max(natW, natH));
    const w = Math.max(8, Math.round(natW * scale));
    const h = Math.max(8, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      resolve({ src: origSrc, hasAlpha: false });
      return;
    }

    try {
      ctx.drawImage(img, 0, 0, w, h);
    } catch {
      resolve({ src: origSrc, hasAlpha: false });
      return;
    }

    let imgData: ImageData;
    try {
      imgData = ctx.getImageData(0, 0, w, h);
    } catch {
      // Cross-origin image without CORS headers: preserve original safely
      resolve({ src: origSrc, hasAlpha: false });
      return;
    }

    const data = imgData.data;
    const inset = Math.min(6, Math.floor(Math.min(w, h) * 0.04));
    const sampleCoords: Array<[number, number]> = [
      [0, 0],
      [w - 1, 0],
      [0, h - 1],
      [w - 1, h - 1],
      [inset, inset],
      [w - 1 - inset, inset],
      [inset, h - 1 - inset],
      [w - 1 - inset, h - 1 - inset],
    ];

    let transparentInnerCorners = 0;
    let whiteCorners = 0;
    for (let s = 0; s < sampleCoords.length; s++) {
      const [sx, sy] = sampleCoords[s];
      const off = (sy * w + sx) * 4;
      const a = data[off + 3];
      if (a < 210) {
        if (s >= 4) transparentInnerCorners += 1;
      } else if (isNearWhitePixel(data[off], data[off + 1], data[off + 2], a)) {
        whiteCorners += 1;
      }
    }

    // Genuine transparent PNGs stay transparent through inset ring too -> skip extraction
    if (transparentInnerCorners >= 3 && whiteCorners < 2) {
      resolve({ src: origSrc, hasAlpha: true });
      return;
    }

    // Dark studio scene / textured photo -> preserve original framing
    if (whiteCorners < 3) {
      resolve({ src: origSrc, hasAlpha: false });
      return;
    }

    const total = w * h;
    const visited = new Uint8Array(total);
    const bgMask = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const trySeed = (idx: number) => {
      if (visited[idx]) return;
      visited[idx] = 1;
      const p = idx * 4;
      // Traverse outer transparent border AND contiguous near-white studio backdrop
      if (data[p + 3] < 210 || isNearWhitePixel(data[p], data[p + 1], data[p + 2], data[p + 3])) {
        bgMask[idx] = 1;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < w; x++) {
      trySeed(x);
      trySeed((h - 1) * w + x);
    }
    for (let y = 1; y < h - 1; y++) {
      trySeed(y * w);
      trySeed(y * w + (w - 1));
    }
    for (const [sx, sy] of sampleCoords.slice(4)) {
      trySeed(sy * w + sx);
    }

    // Edge-connected BFS ensures internal silver/chrome/glass highlights are never punched out
    while (head < tail) {
      const idx = queue[head++];
      const x = idx % w;
      const y = (idx - x) / w;

      if (x > 0) trySeed(idx - 1);
      if (x < w - 1) trySeed(idx + 1);
      if (y > 0) trySeed(idx - w);
      if (y < h - 1) trySeed(idx + w);
    }

    // If border flood removed almost nothing (< 4%), keep original safely
    if (tail < total * 0.04) {
      resolve({ src: origSrc, hasAlpha: false });
      return;
    }

    // Apply transparent background + 1px anti-aliased fringe decontamination along edge boundary
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      if (bgMask[i]) {
        data[p + 3] = 0;
        continue;
      }

      const x = i % w;
      const y = (i - x) / w;
      const touchesBg =
        (x > 0 && bgMask[i - 1]) ||
        (x < w - 1 && bgMask[i + 1]) ||
        (y > 0 && bgMask[i - w]) ||
        (y < h - 1 && bgMask[i + w]);

      if (!touchesBg) continue;

      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const max = r > g ? (r > b ? r : b) : g > b ? g : b;
      const min = r < g ? (r < b ? r : b) : g < b ? g : b;
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;

      if (luma >= 204 && max - min <= 32) {
        const edgeAlpha = Math.max(0, Math.min(1, (244 - luma) / 40));
        data[p + 3] = Math.round(data[p + 3] * edgeAlpha);
        // Decontaminate white fringe so metallic contours stay dark/crisp on bronze glass
        if (edgeAlpha > 0.08 && edgeAlpha < 0.96) {
          const bgBlend = 1 - edgeAlpha;
          data[p] = Math.max(0, Math.min(255, Math.round((r - 255 * bgBlend) / edgeAlpha)));
          data[p + 1] = Math.max(0, Math.min(255, Math.round((g - 255 * bgBlend) / edgeAlpha)));
          data[p + 2] = Math.max(0, Math.min(255, Math.round((b - 255 * bgBlend) / edgeAlpha)));
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          resolve({ src: origSrc, hasAlpha: false });
          return;
        }
        const blobUrl = URL.createObjectURL(blob);
        // Pre-decode offscreen so React src swap is instantaneous with zero blank frame
        const pre = new Image();
        pre.src = blobUrl;
        if (typeof pre.decode === 'function') {
          pre
            .decode()
            .then(() => resolve({ src: blobUrl, hasAlpha: true }))
            .catch(() => resolve({ src: blobUrl, hasAlpha: true }));
        } else {
          resolve({ src: blobUrl, hasAlpha: true });
        }
      },
      'image/png',
    );
  });
}

function processSingleSrc(src: string, existingImg?: HTMLImageElement): Promise<StudioCutoutResult> {
  if (!src || src.startsWith('blob:') || src.startsWith('data:image/svg+xml')) {
    const res: StudioCutoutResult = { src, hasAlpha: src.startsWith('blob:') };
    return Promise.resolve(res);
  }
  const existing = resultCache.get(src);
  if (existing) return Promise.resolve(existing);

  const pending = inFlight.get(src);
  if (pending) return pending;

  if (existingImg && existingImg.complete && existingImg.naturalWidth > 0) {
    const directTask = extractWhiteStudioCutoutSync(existingImg, src).then((res) => {
      setCachedResult(src, res);
      inFlight.delete(src);
      return res;
    });
    inFlight.set(src, directTask);
    return directTask;
  }

  const task = new Promise<StudioCutoutResult>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    if (/^https?:\/\//i.test(src) && typeof window !== 'undefined' && !src.startsWith(window.location.origin)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      void extractWhiteStudioCutoutSync(img, src).then((res) => {
        setCachedResult(src, res);
        inFlight.delete(src);
        resolve(res);
      });
    };
    img.onerror = () => {
      const fallback: StudioCutoutResult = { src, hasAlpha: false };
      setCachedResult(src, fallback);
      inFlight.delete(src);
      resolve(fallback);
    };
    img.src = src;
  });

  inFlight.set(src, task);
  return task;
}

function schedulePump(): void {
  if (pumpScheduled || typeof window === 'undefined') return;
  pumpScheduled = true;
  window.requestAnimationFrame(() => {
    pumpScheduled = false;
    let dispatched = 0;
    while (dispatched < BATCH_PER_FRAME) {
      const next = urgentQueue.shift() ?? idleQueue.shift();
      if (!next) break;
      dispatched += 1;
      void processSingleSrc(next.src, next.imgEl).then((res) => {
        next.resolve(res);
      });
    }
    if (urgentQueue.length > 0 || idleQueue.length > 0) {
      schedulePump();
    }
  });
}

export function requestStudioCutout(
  src: string,
  priority: 'eager' | 'idle' = 'idle',
  existingImg?: HTMLImageElement,
): Promise<StudioCutoutResult> {
  const cached = getCachedStudioCutout(src);
  if (cached) return Promise.resolve(cached);
  if (!src || typeof window === 'undefined') {
    return Promise.resolve({ src, hasAlpha: false });
  }
  const pending = inFlight.get(src);
  if (pending) return pending;

  if (priority === 'eager') {
    return processSingleSrc(src, existingImg);
  }

  return new Promise<StudioCutoutResult>((resolve) => {
    idleQueue.push({ src, imgEl: existingImg, resolve });
    schedulePump();
  });
}

export interface StudioCutoutHookResult extends StudioCutoutResult {
  onImgLoad: (imgEl: HTMLImageElement) => void;
}

/**
 * Resolves an edge-extracted transparent studio cutout URL cleanly from a loaded
 * DOM `<img>` element (`onImgLoad`) or eager prewarm without duplicate HTTP fetches.
 */
export function useStudioCutout(src: string, eager = false): StudioCutoutHookResult {
  const cached = getCachedStudioCutout(src);
  const [resolved, setResolved] = useState<StudioCutoutResult>(
    () => cached ?? { src, hasAlpha: false },
  );

  useEffect(() => {
    const hit = getCachedStudioCutout(src);
    if (hit) {
      setResolved(hit);
      return;
    }
    setResolved({ src, hasAlpha: false });
    if (!eager || !src) return;

    let cancelled = false;
    void requestStudioCutout(src, 'eager').then((nextRes) => {
      if (!cancelled) {
        setResolved(nextRes);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [src, eager]);

  const onImgLoad = (imgEl: HTMLImageElement) => {
    if (!src || src.startsWith('blob:') || getCachedStudioCutout(src)) return;
    void requestStudioCutout(src, eager ? 'eager' : 'idle', imgEl).then((nextRes) => {
      if (nextRes.hasAlpha || nextRes.src !== src) {
        setResolved((prev) =>
          prev.src === nextRes.src && prev.hasAlpha === nextRes.hasAlpha ? prev : nextRes,
        );
      }
    });
  };

  return { ...resolved, onImgLoad };
}
