import {
  clearGeminiApiKeySync,
  clearGeminiSettingsPersistent,
  getSavedGeminiApiKeySync,
  getSavedGeminiModelSync,
  hydrateGeminiSettings,
  saveGeminiApiKeySync,
  saveGeminiModelSync,
  saveGeminiSettingsPersistent,
} from './utils/geminiKeyStore';
import { detectOpeningWithLocalCv } from './utils/localCvAnalyzer';
import {
  TPRO_GEMINI_MODEL_ID,
  type TProAluminiumDoorProductSpec,
  type TProChatMessage,
  type TProDetectedOpeningGeometry,
  type TProDetailedRoomAnalysis,
  type TProDoorPlacementResult,
  type TProGeminiModel,
  type TProLightingAnalysis,
  type TProNormalizedBox,
  type TProPoint,
  type TProRoomImageAsset,
  type TProRoomMetrics,
  type TProSelectedDoorOptions,
  type TProSelectionRegion,
} from './tproTypes';

const GEMINI_TIMEOUT_MS = 10000;
const ROOM_ANALYSIS_SESSION_CACHE = new Map<string, TProDetailedRoomAnalysis>();
const IN_FLIGHT_ROOM_ANALYSIS = new Map<string, Promise<TProDetailedRoomAnalysis>>();
const PLACEMENT_PLAN_SESSION_CACHE = new Map<string, TProDoorPlacementResult>();
const IN_FLIGHT_PLACEMENT_PLAN = new Map<string, Promise<TProDoorPlacementResult>>();
let cacheGeneration = 0;

export {
  clearGeminiSettingsPersistent,
  hydrateGeminiSettings,
  saveGeminiSettingsPersistent,
};

export function getSavedGeminiApiKey(): string {
  const stored = getSavedGeminiApiKeySync();
  if (stored) return stored;
  const envKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim();
  return envKey || '';
}

export function saveGeminiApiKey(key: string): void {
  saveGeminiApiKeySync(key);
}

export function clearGeminiAnalysisCaches(): void {
  cacheGeneration += 1;
  ROOM_ANALYSIS_SESSION_CACHE.clear();
  IN_FLIGHT_ROOM_ANALYSIS.clear();
  PLACEMENT_PLAN_SESSION_CACHE.clear();
  IN_FLIGHT_PLACEMENT_PLAN.clear();
}

export function clearGeminiApiKey(): void {
  clearGeminiApiKeySync();
  clearGeminiAnalysisCaches();
}

export function getSavedGeminiModel(): TProGeminiModel {
  return getSavedGeminiModelSync();
}

export function saveGeminiModel(model: TProGeminiModel): void {
  saveGeminiModelSync(model);
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export async function extractImageMetrics(imageUrl: string): Promise<TProRoomMetrics> {
  try {
    const img = await loadImageElement(imageUrl);
    const canvas = document.createElement('canvas');
    const size = 96;
    const natW = img.naturalWidth || 800;
    const natH = img.naturalHeight || 520;
    canvas.width = size;
    canvas.height = Math.max(48, Math.round((size * natH) / natW));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no 2d ctx');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);

    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let wallR = 0;
    let wallG = 0;
    let wallB = 0;
    let wallCount = 0;
    let floorR = 0;
    let floorG = 0;
    let floorB = 0;
    let floorCount = 0;
    let coolCount = 0;
    let edgeAccum = 0;
    const total = width * height;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        rSum += r;
        gSum += g;
        bSum += b;
        if (b > r + 10) coolCount += 1;
        if (y < height * 0.58) {
          wallR += r;
          wallG += g;
          wallB += b;
          wallCount += 1;
        } else {
          floorR += r;
          floorG += g;
          floorB += b;
          floorCount += 1;
        }
        if (x < width - 1) {
          const j = i + 4;
          const lum1 = (r + g + b) / 3;
          const lum2 = (data[j] + data[j + 1] + data[j + 2]) / 3;
          if (Math.abs(lum1 - lum2) > 22) edgeAccum += 1;
        }
      }
    }

    const rAvg = rSum / total;
    const gAvg = gSum / total;
    const bAvg = bSum / total;
    const brightness = (0.299 * rAvg + 0.587 * gAvg + 0.114 * bAvg) / 255;
    const warmth = (rAvg - bAvg) / 255;
    const coolToneRatio = coolCount / total;
    const edgeDensity = edgeAccum / total;

    return {
      brightness,
      warmth,
      coolToneRatio,
      edgeDensity,
      dominantHex: rgbToHex(rAvg, gAvg, bAvg),
      wallHex: rgbToHex(
        (wallR / Math.max(1, wallCount)) * 0.8 + 46,
        (wallG / Math.max(1, wallCount)) * 0.8 + 46,
        (wallB / Math.max(1, wallCount)) * 0.8 + 48,
      ),
      floorHex: rgbToHex(
        (floorR / Math.max(1, floorCount)) * 0.85,
        (floorG / Math.max(1, floorCount)) * 0.85,
        (floorB / Math.max(1, floorCount)) * 0.85,
      ),
      accentHex: warmth > 0.08 ? '#D9A744' : '#0066CC',
      aspectRatio: natW / natH,
    };
  } catch {
    return {
      brightness: 0.72,
      warmth: 0.02,
      coolToneRatio: 0.25,
      edgeDensity: 0.18,
      dominantHex: '#dce2e8',
      wallHex: '#edf0f4',
      floorHex: '#b8bec7',
      accentHex: '#0066CC',
      aspectRatio: 1.5,
    };
  }
}

async function compressImageToBase64Jpeg(
  imageUrl: string,
  maxDim = 1024,
): Promise<{ base64: string; mimeType: string }> {
  const img = await loadImageElement(imageUrl);
  const w = img.naturalWidth || 800;
  const h = img.naturalHeight || 520;
  const scale = Math.min(1, maxDim / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to read image canvas');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
  const comma = dataUrl.indexOf(',');
  return {
    base64: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl,
    mimeType: 'image/jpeg',
  };
}

function safeJsonParse(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

interface GeminiCallSuccess {
  ok: true;
  text: string;
}

interface GeminiCallFailure {
  ok: false;
  httpStatus?: number;
  message: string;
}

export function isGeminiQuotaExhaustedError(status: number | undefined, rawDetail: string): boolean {
  if (status !== 429) return false;
  return /quota|resource_exhausted|billing|exceeded your current quota|limit:\s*0/i.test(rawDetail);
}

export function formatGeminiErrorMessage(status: number | undefined, rawDetail: string): string {
  const detail = rawDetail.trim();
  if (status === 400) {
    return detail.toLowerCase().includes('api key')
      ? 'Invalid Gemini API key. Check your key in Settings and try again.'
      : `Gemini rejected the request (${detail || 'Bad Request 400'}).`;
  }
  if (status === 401 || status === 403) {
    return 'Gemini API authentication failed (401/403). Verify API key permissions in Google AI Studio.';
  }
  if (status === 404) {
    return `Gemini model "${TPRO_GEMINI_MODEL_ID}" was not found or is unavailable on this API account (HTTP 404). Verify Gemini Helium access in Google AI Studio.`;
  }
  if (status === 429) {
    if (isGeminiQuotaExhaustedError(status, detail)) {
      return 'Gemini API quota or billing limit exceeded (HTTP 429). Check your Google AI Studio quota; continuing with local fallback.';
    }
    return 'Gemini temporary rate limit reached (HTTP 429). Wait briefly and retry.';
  }
  if (status && status >= 500) {
    return `Gemini service temporarily unavailable (HTTP ${status}). Retry shortly.`;
  }
  return detail || 'Unable to reach Gemini API. Check network connection or API key.';
}

async function callGeminiGenerateContent(params: {
  apiKey: string;
  model: TProGeminiModel;
  body: Record<string, unknown>;
  signal?: AbortSignal;
}): Promise<GeminiCallSuccess | GeminiCallFailure> {
  const { apiKey, model, body, signal } = params;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const maxAttempts = 2;
  const callStartedAt = Date.now();

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (signal?.aborted) {
      return { ok: false, message: 'Request cancelled.' };
    }

    const remainingMs = Math.max(2500, GEMINI_TIMEOUT_MS - (Date.now() - callStartedAt));
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), remainingMs);
    const onExternalAbort = () => controller.abort();
    signal?.addEventListener('abort', onExternalAbort, { once: true });

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!res.ok) {
        let errDetail = '';
        try {
          const errJson = (await res.json()) as { error?: { message?: string } };
          errDetail = errJson?.error?.message ?? '';
        } catch {
          errDetail = '';
        }
        const elapsedMs = Date.now() - callStartedAt;
        const quotaExhausted = isGeminiQuotaExhaustedError(res.status, errDetail);
        const retryable =
          !quotaExhausted && (res.status === 429 || res.status === 503) && elapsedMs < 4500;
        if (retryable && attempt < maxAttempts) {
          await new Promise((r) => window.setTimeout(r, 650));
          continue;
        }
        return {
          ok: false,
          httpStatus: res.status,
          message: formatGeminiErrorMessage(res.status, errDetail),
        };
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
      if (!text) {
        return {
          ok: false,
          message: 'Gemini returned an empty response. Retry or check image visibility.',
        };
      }
      return { ok: true, text };
    } catch (err) {
      if (signal?.aborted) {
        return { ok: false, message: 'Request cancelled.' };
      }
      const isTimeout = err instanceof DOMException && err.name === 'AbortError';
      const elapsedMs = Date.now() - callStartedAt;
      if (!isTimeout && elapsedMs < 4000 && attempt < maxAttempts) {
        await new Promise((r) => window.setTimeout(r, 500));
        continue;
      }
      return {
        ok: false,
        message: isTimeout
          ? 'Gemini request timed out after 10s; continuing with local CV fallback.'
          : 'Network error while contacting Gemini API. Check internet access and retry.',
      };
    } finally {
      window.clearTimeout(timer);
      signal?.removeEventListener('abort', onExternalAbort);
    }
  }

  return { ok: false, message: 'Gemini request did not complete.' };
}

function clampNormalizedBox(raw: unknown): TProNormalizedBox | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const x = Number(obj.x);
  const y = Number(obj.y);
  const width = Number(obj.width);
  const height = Number(obj.height);
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0.04 ||
    height <= 0.04
  ) {
    return undefined;
  }
  const cx = Math.max(0.02, Math.min(0.92, x));
  const cy = Math.max(0.02, Math.min(0.92, y));
  return {
    x: cx,
    y: cy,
    width: Math.max(0.06, Math.min(0.98 - cx, width)),
    height: Math.max(0.06, Math.min(0.98 - cy, height)),
  };
}

function toStringArray(val: unknown, fallback: string[]): string[] {
  if (!Array.isArray(val)) return fallback;
  const cleaned = val.map((item) => String(item).trim()).filter(Boolean);
  return cleaned.length > 0 ? cleaned.slice(0, 6) : fallback;
}

const DEFAULT_MEASUREMENT_DISCLAIMER =
  'Dimensions estimated from a single 2D photograph cannot replace site measurement. Measure exact structural opening width, height, and floor level before fabrication.';

async function buildFallbackRoomAnalysis(params: {
  imageAsset?: TProRoomImageAsset;
  metrics: TProRoomMetrics;
  apiStatus: 'fallback-no-key' | 'api-error';
  apiErrorMessage?: string;
  apiHttpStatus?: number;
}): Promise<TProDetailedRoomAnalysis> {
  const { imageAsset, metrics, apiStatus, apiErrorMessage, apiHttpStatus } = params;
  const cv = imageAsset ? await detectOpeningWithLocalCv(imageAsset) : null;

  const lighting: TProLightingAnalysis = {
    summary: `Image luminance ~${Math.round(metrics.brightness * 100)}% with neutral front ambient light.`,
    ambientBrightness: metrics.brightness,
    lightDirection: 'top',
    shadowDirection: 'Soft downward shadow projection toward floor baseline.',
    colorTemperatureHex: metrics.warmth > 0.08 ? '#FFF3DC' : '#F4F8FC',
  };

  const baseWarnings = [
    'Do not rely on visual estimates for cutting glass or extrusions; verify clear opening width/height on site.',
  ];
  if (cv?.lowConfidenceWarning) {
    baseWarnings.unshift(cv.lowConfidenceWarning);
  }

  return {
    id: `room-fallback-${Date.now()}`,
    source: 'local-fallback',
    analysisMethod: 'local-cv-fallback',
    apiStatus,
    apiErrorMessage,
    apiHttpStatus,
    fallbackReason:
      apiErrorMessage ||
      'No custom Gemini API key configured; local Computer Vision opening analysis active.',
    lowConfidenceWarning: cv?.lowConfidenceWarning,
    roomSummary: cv
      ? `Local CV fallback detected a doorway opening zone (${Math.round(cv.confidence * 100)}% edge confidence) while keeping surrounding room walls and floor untouched.`
      : 'Local visual metrics extracted from the uploaded room image. Draw around the exact target doorway using the Pen tool to place the product.',
    wallBoundaries: cv?.wallBoundaries ?? [
      'Vertical wall boundaries preserved directly from your uploaded image.',
    ],
    floorBoundary:
      cv?.floorBoundary ?? 'Lower horizontal floor plane kept untouched outside the selected doorway.',
    ceilingBoundary: cv?.ceilingBoundary ?? 'Upper ceiling plane kept untouched.',
    existingDoorsAndWindows: [
      'Detected locally via CV edge projection — existing features outside your marked area will remain unchanged.',
    ],
    availableInstallArea:
      cv?.availableInstallArea ??
      'Please mark the exact door opening area using the Pen, Freehand, or Polygon selector on the next step.',
    suggestedInstallBox: cv?.suggestedInstallBox,
    openingGeometry: cv?.openingGeometry,
    perspectiveAndAngle: {
      summary: cv?.perspectiveSummary ?? 'Eye-level neutral alignment estimated for manual area marking.',
      cameraElevation: cv?.cameraElevation ?? 'Eye level',
      horizontalTiltDeg: cv?.horizontalTiltDeg ?? 0,
      verticalTiltDeg: cv?.verticalTiltDeg ?? 0,
    },
    lightingAndShadows: lighting,
    existingObjects: ['Furniture and surrounding room objects preserved unchanged.'],
    architecturalElements: ['Architectural structure preserved strictly outside the selection mask.'],
    estimatedDimensions: 'Approximate only — physical site measurement required.',
    measurementDisclaimer: DEFAULT_MEASUREMENT_DISCLAIMER,
    warnings: baseWarnings,
    recommendations: [
      'Review the auto-detected boundary in Pen / Adjust Mode and adjust corners before confirming.',
    ],
    metrics,
    analyzedAt: Date.now(),
  };
}

function parseNormalizedPoint(raw: unknown): TProPoint | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const x = Number(obj.x);
  const y = Number(obj.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return {
    x: Math.max(0.01, Math.min(0.99, x)),
    y: Math.max(0.01, Math.min(0.99, y)),
  };
}

function parseOpeningGeometry(raw: unknown): TProDetectedOpeningGeometry | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const rawCorners = (obj.corners as Record<string, unknown> | undefined) ?? undefined;
  const tl = rawCorners ? parseNormalizedPoint(rawCorners.tl) : null;
  const tr = rawCorners ? parseNormalizedPoint(rawCorners.tr) : null;
  const br = rawCorners ? parseNormalizedPoint(rawCorners.br) : null;
  const bl = rawCorners ? parseNormalizedPoint(rawCorners.bl) : null;
  const hasQuad =
    tl !== null &&
    tr !== null &&
    br !== null &&
    bl !== null &&
    tr.x - tl.x > 0.04 &&
    br.x - bl.x > 0.04 &&
    bl.y - tl.y > 0.05 &&
    br.y - tr.y > 0.05;

  const rawBounds = (obj.boundaries as Record<string, unknown> | undefined) ?? undefined;
  const leftX = rawBounds ? Number(rawBounds.leftX) : NaN;
  const rightX = rawBounds ? Number(rawBounds.rightX) : NaN;
  const topY = rawBounds ? Number(rawBounds.topY) : NaN;
  const bottomY = rawBounds ? Number(rawBounds.bottomY) : NaN;
  const hasBounds =
    Number.isFinite(leftX) &&
    Number.isFinite(rightX) &&
    Number.isFinite(topY) &&
    Number.isFinite(bottomY) &&
    rightX > leftX + 0.04 &&
    bottomY > topY + 0.05;

  const perspDirRaw = String(obj.perspectiveDirection || '').toLowerCase();
  const perspectiveDirection: TProDetectedOpeningGeometry['perspectiveDirection'] =
    perspDirRaw === 'angled-left' ||
    perspDirRaw === 'angled-right' ||
    perspDirRaw === 'low-angle' ||
    perspDirRaw === 'high-angle' ||
    perspDirRaw === 'straight-on'
      ? perspDirRaw
      : undefined;

  const facingRaw = String(obj.cameraFacingSide || '').toLowerCase();
  const cameraFacingSide: TProDetectedOpeningGeometry['cameraFacingSide'] =
    facingRaw === 'angled-front' ? 'angled-front' : 'front-face';

  const confNum = Number(obj.detectionConfidence);

  return {
    corners: hasQuad && tl && tr && br && bl ? { tl, tr, br, bl } : undefined,
    boundaries: hasBounds
      ? {
          leftX: Math.max(0.01, Math.min(0.95, leftX)),
          rightX: Math.max(0.05, Math.min(0.99, rightX)),
          topY: Math.max(0.01, Math.min(0.95, topY)),
          bottomY: Math.max(0.05, Math.min(0.99, bottomY)),
        }
      : undefined,
    wallPlane: typeof obj.wallPlane === 'string' ? obj.wallPlane.trim() : undefined,
    floorIntersection:
      typeof obj.floorIntersection === 'string' ? obj.floorIntersection.trim() : undefined,
    cameraViewpoint:
      typeof obj.cameraViewpoint === 'string' ? obj.cameraViewpoint.trim() : undefined,
    perspectiveDirection,
    verticalAlignmentNote:
      typeof obj.verticalAlignmentNote === 'string'
        ? obj.verticalAlignmentNote.trim()
        : undefined,
    installationDepthEstimate:
      typeof obj.installationDepthEstimate === 'string'
        ? obj.installationDepthEstimate.trim()
        : undefined,
    cameraFacingSide,
    detectionConfidence: Number.isFinite(confNum)
      ? Math.max(0, Math.min(1, confNum))
      : undefined,
    uncertainGeometry: Array.isArray(obj.uncertainGeometry)
      ? obj.uncertainGeometry.map((s) => String(s).trim()).filter(Boolean).slice(0, 5)
      : undefined,
  };
}

export async function analyzeRoomImageForDoor(params: {
  imageAsset: TProRoomImageAsset;
  signal?: AbortSignal;
  onStageChange?: (stage: number) => void;
}): Promise<TProDetailedRoomAnalysis> {
  const { imageAsset, signal, onStageChange } = params;
  onStageChange?.(1);
  if (!getSavedGeminiApiKey()) {
    await hydrateGeminiSettings();
  }
  const apiKey = getSavedGeminiApiKey();
  const model = getSavedGeminiModel();
  const b64 = imageAsset.dataUrl || '';
  const b64Head = b64.slice(0, 64);
  const b64Mid = b64.slice(Math.floor(b64.length * 0.5), Math.floor(b64.length * 0.5) + 64);
  const b64Tail = b64.slice(Math.max(0, b64.length - 64));
  const contentFingerprint = `${imageAsset.width}x${imageAsset.height}:${b64.length}:${b64Head}:${b64Mid}:${b64Tail}`;
  const cacheKey = `${contentFingerprint}:${model}:${apiKey ? 'auth' : 'nokey'}`;
  const cached = ROOM_ANALYSIS_SESSION_CACHE.get(cacheKey);
  if (cached && cached.apiStatus === 'success') {
    onStageChange?.(11);
    return cached;
  }

  const pending = IN_FLIGHT_ROOM_ANALYSIS.get(cacheKey);
  if (pending && !signal?.aborted) {
    const sharedResult = await pending;
    onStageChange?.(11);
    return sharedResult;
  }

  const promise = executeRoomImageAnalysis({
    imageAsset,
    apiKey,
    model,
    cacheKey,
    requestCacheGen: cacheGeneration,
    signal,
    onStageChange,
  }).finally(() => {
    if (IN_FLIGHT_ROOM_ANALYSIS.get(cacheKey) === promise) {
      IN_FLIGHT_ROOM_ANALYSIS.delete(cacheKey);
    }
  });

  if (!signal?.aborted) {
    IN_FLIGHT_ROOM_ANALYSIS.set(cacheKey, promise);
  }
  return promise;
}

async function executeRoomImageAnalysis(params: {
  imageAsset: TProRoomImageAsset;
  apiKey: string;
  model: TProGeminiModel;
  cacheKey: string;
  requestCacheGen: number;
  signal?: AbortSignal;
  onStageChange?: (stage: number) => void;
}): Promise<TProDetailedRoomAnalysis> {
  const { imageAsset, apiKey, model, cacheKey, requestCacheGen, signal, onStageChange } = params;

  onStageChange?.(2);
  const metrics = await extractImageMetrics(imageAsset.dataUrl);
  onStageChange?.(3);

  if (!apiKey) {
    onStageChange?.(4);
    const fallbackRes = await buildFallbackRoomAnalysis({
      imageAsset,
      metrics,
      apiStatus: 'fallback-no-key',
      apiErrorMessage:
        'No Gemini API key configured. Local Computer Vision fallback active — add a Google AI Studio key in Settings for Gemini Helium room intelligence.',
    });
    onStageChange?.(9);
    onStageChange?.(11);
    return fallbackRes;
  }

  let base64 = '';
  let mimeType = 'image/jpeg';
  try {
    const compressed = await compressImageToBase64Jpeg(imageAsset.dataUrl);
    base64 = compressed.base64;
    mimeType = compressed.mimeType;
  } catch {
    onStageChange?.(4);
    const fallbackErr = await buildFallbackRoomAnalysis({
      imageAsset,
      metrics,
      apiStatus: 'api-error',
      apiErrorMessage: 'Failed to decode uploaded image for Gemini vision analysis; using local CV fallback.',
    });
    onStageChange?.(9);
    onStageChange?.(11);
    return fallbackErr;
  }

  onStageChange?.(4);

  const prompt = `You are TAITON T-Pro's architectural Room Intelligence Engine.
Analyze ONLY what is genuinely visible in this uploaded room photograph for doorway product installation.

STRICT RULES:
1. The original uploaded photograph is IMMUTABLE. Never propose regenerating, blurring, repainting, or modifying surrounding walls, floors, ceilings, shelves, wiring, or objects.
2. Do NOT fabricate exact physical measurements in mm or feet from a single 2D photo.
3. Return normalized [0..1] top-left image coordinates for the primary architectural doorway/installation opening corners and boundaries.

Return STRICT valid JSON matching this schema:
{
  "roomSummary": "Concise 2-sentence description of the visible room and door installation zone.",
  "wallBoundaries": ["Visible wall boundary observations"],
  "floorBoundary": "Visible floor plane description and threshold line notes",
  "ceilingBoundary": "Visible ceiling/lintel boundary notes",
  "existingDoorsAndWindows": ["Existing visible doors, windows, or empty openings"],
  "availableInstallArea": "Description of the suitable installation opening span",
  "suggestedInstallBox": { "x": 0.25, "y": 0.2, "width": 0.35, "height": 0.6 },
  "openingGeometry": {
    "corners": {
      "tl": { "x": 0.25, "y": 0.2 },
      "tr": { "x": 0.60, "y": 0.2 },
      "br": { "x": 0.60, "y": 0.8 },
      "bl": { "x": 0.25, "y": 0.8 }
    },
    "boundaries": { "leftX": 0.25, "rightX": 0.60, "topY": 0.2, "bottomY": 0.8 },
    "wallPlane": "Description of wall plane orientation relative to camera",
    "floorIntersection": "Where wall opening threshold meets floor tiles/skirting",
    "cameraViewpoint": "Camera height and lateral offset relative to opening",
    "perspectiveDirection": "straight-on" | "angled-left" | "angled-right" | "low-angle" | "high-angle",
    "verticalAlignmentNote": "Vertical plumb vs lens tilt observation",
    "installationDepthEstimate": "Approximate jamb/lintel reveal depth cue (qualitative, never exact mm)",
    "cameraFacingSide": "front-face" | "angled-front",
    "detectionConfidence": number (0.0 to 1.0),
    "uncertainGeometry": ["Any occluded/ambiguous boundary notes if applicable"]
  },
  "perspectiveAndAngle": {
    "summary": "Brief description of camera angle and wall perspective",
    "cameraElevation": "eye-level | slightly low | slightly high",
    "horizontalTiltDeg": number (-15 to 15),
    "verticalTiltDeg": number (-10 to 10)
  },
  "lightingAndShadows": {
    "summary": "Brief description of light sources and shadow direction",
    "ambientBrightness": number (0.2 to 1.0),
    "lightDirection": "left" | "right" | "top" | "front",
    "shadowDirection": "Brief shadow orientation description",
    "colorTemperatureHex": "#FFFFFF"
  },
  "existingObjects": ["Visible furniture or fixtures near installation path"],
  "architecturalElements": ["Beams, columns, skirting, niches, or framing elements"],
  "estimatedDimensions": "Approximate visual proportion estimate only (never exact)",
  "measurementDisclaimer": "Explicit warning that physical site measurements are required before ordering.",
  "warnings": ["Installation or swing/clearance cautions visible in the space"],
  "recommendations": ["Practical placement suggestions preserving the room"]
}`;

  const response = await callGeminiGenerateContent({
    apiKey,
    model,
    signal,
    body: {
      contents: [
        {
          parts: [{ text: prompt }, { inlineData: { mimeType, data: base64 } }],
        },
      ],
      generationConfig: {
        temperature: 0.25,
        responseMimeType: 'application/json',
      },
    },
  });

  if (!response.ok) {
    const errRes = await buildFallbackRoomAnalysis({
      imageAsset,
      metrics,
      apiStatus: 'api-error',
      apiErrorMessage: response.message,
      apiHttpStatus: response.httpStatus,
    });
    onStageChange?.(9);
    onStageChange?.(11);
    return errRes;
  }

  onStageChange?.(9);
  const parsed = safeJsonParse(response.text);
  if (!parsed || typeof parsed.roomSummary !== 'string') {
    const malformedRes = await buildFallbackRoomAnalysis({
      imageAsset,
      metrics,
      apiStatus: 'api-error',
      apiErrorMessage: 'Gemini returned malformed analysis JSON; using local CV fallback instead.',
    });
    onStageChange?.(11);
    return malformedRes;
  }

  const rawPersp = (parsed.perspectiveAndAngle as Record<string, unknown> | undefined) ?? {};
  const rawLight = (parsed.lightingAndShadows as Record<string, unknown> | undefined) ?? {};
  const lightDirRaw = String(rawLight.lightDirection || 'top').toLowerCase();
  const lightDirection: TProLightingAnalysis['lightDirection'] =
    lightDirRaw === 'left' ||
    lightDirRaw === 'right' ||
    lightDirRaw === 'top' ||
    lightDirRaw === 'front'
      ? lightDirRaw
      : 'top';

  const parsedOpeningGeometry = parseOpeningGeometry(parsed.openingGeometry);
  const derivedBoxFromQuad = parsedOpeningGeometry?.corners
    ? (() => {
        const c = parsedOpeningGeometry.corners;
        const minX = Math.min(c.tl.x, c.bl.x);
        const maxX = Math.max(c.tr.x, c.br.x);
        const minY = Math.min(c.tl.y, c.tr.y);
        const maxY = Math.max(c.bl.y, c.br.y);
        return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
      })()
    : undefined;

  const analysisResult: TProDetailedRoomAnalysis = {
    id: `room-gemini-${Date.now()}`,
    source: 'gemini-vision',
    analysisMethod: 'gemini-vision',
    apiStatus: 'success',
    modelUsed: model,
    roomSummary: parsed.roomSummary.trim(),
    wallBoundaries: toStringArray(parsed.wallBoundaries, ['Visible wall boundary detected.']),
    floorBoundary: String(parsed.floorBoundary || 'Floor threshold boundary detected.').trim(),
    ceilingBoundary: String(parsed.ceilingBoundary || 'Ceiling/upper boundary detected.').trim(),
    existingDoorsAndWindows: toStringArray(parsed.existingDoorsAndWindows, ['None specifically noted.']),
    availableInstallArea: String(
      parsed.availableInstallArea || 'Usable opening zone detected for product placement.',
    ).trim(),
    suggestedInstallBox:
      clampNormalizedBox(parsed.suggestedInstallBox) ?? clampNormalizedBox(derivedBoxFromQuad),
    openingGeometry: parsedOpeningGeometry,
    perspectiveAndAngle: {
      summary: String(rawPersp.summary || 'Neutral architectural perspective.').trim(),
      cameraElevation: String(rawPersp.cameraElevation || 'eye-level').trim(),
      horizontalTiltDeg: Math.max(-18, Math.min(18, Number(rawPersp.horizontalTiltDeg) || 0)),
      verticalTiltDeg: Math.max(-12, Math.min(12, Number(rawPersp.verticalTiltDeg) || 0)),
    },
    lightingAndShadows: {
      summary: String(rawLight.summary || 'Balanced indoor illumination.').trim(),
      ambientBrightness: Math.max(
        0.2,
        Math.min(1, Number(rawLight.ambientBrightness) || metrics.brightness),
      ),
      lightDirection,
      shadowDirection: String(rawLight.shadowDirection || 'Downward floor contact shadows.').trim(),
      colorTemperatureHex:
        typeof rawLight.colorTemperatureHex === 'string' &&
        /^#[0-9a-fA-F]{6}$/.test(rawLight.colorTemperatureHex.trim())
          ? rawLight.colorTemperatureHex.trim()
          : metrics.warmth > 0.08
            ? '#FFF3DC'
            : '#F5F9FF',
    },
    existingObjects: toStringArray(parsed.existingObjects, ['No obstructing objects listed.']),
    architecturalElements: toStringArray(parsed.architecturalElements, ['Wall & floor structure preserved.']),
    estimatedDimensions: String(
      parsed.estimatedDimensions || 'Approximate proportions only — verify exact mm dimensions on site.',
    ).trim(),
    measurementDisclaimer: String(
      parsed.measurementDisclaimer || DEFAULT_MEASUREMENT_DISCLAIMER,
    ).trim(),
    warnings: toStringArray(parsed.warnings, []),
    recommendations: toStringArray(parsed.recommendations, []),
    metrics,
    analyzedAt: Date.now(),
  };

  onStageChange?.(10);
  if (requestCacheGen === cacheGeneration) {
    if (ROOM_ANALYSIS_SESSION_CACHE.size >= 8) {
      const firstKey = ROOM_ANALYSIS_SESSION_CACHE.keys().next().value;
      if (firstKey) ROOM_ANALYSIS_SESSION_CACHE.delete(firstKey);
    }
    ROOM_ANALYSIS_SESSION_CACHE.set(cacheKey, analysisResult);
  }
  onStageChange?.(11);
  return analysisResult;
}

export async function generateDoorPlacementPlan(params: {
  imageAsset: TProRoomImageAsset;
  roomAnalysis: TProDetailedRoomAnalysis;
  selectionRegion: TProSelectionRegion;
  doorProduct: TProAluminiumDoorProductSpec;
  selectedOptions: TProSelectedDoorOptions;
  signal?: AbortSignal;
}): Promise<TProDoorPlacementResult> {
  const { imageAsset, roomAnalysis, selectionRegion, doorProduct, selectedOptions, signal } = params;
  const alignedBounds: TProNormalizedBox = { ...selectionRegion.bounds };
  if (!getSavedGeminiApiKey()) {
    await hydrateGeminiSettings();
  }
  const apiKey = getSavedGeminiApiKey();
  const model = getSavedGeminiModel();

  if (!apiKey) {
    return {
      selectionRegion,
      alignedBounds,
      placementGuidance:
        'Door positioned strictly inside your selected installation area while preserving the original room walls, floor, ceiling, and lighting.',
      fitWarnings: roomAnalysis.warnings,
      apiStatus: 'fallback-no-key',
      placedAt: Date.now(),
    };
  }

  if (
    roomAnalysis.apiStatus === 'api-error' &&
    (roomAnalysis.apiHttpStatus === 404 ||
      roomAnalysis.apiHttpStatus === 401 ||
      roomAnalysis.apiHttpStatus === 403)
  ) {
    return {
      selectionRegion,
      alignedBounds,
      placementGuidance:
        'Product placed using local Computer Vision opening alignment while preserving the original room photograph.',
      fitWarnings: roomAnalysis.warnings,
      apiStatus: 'api-error',
      apiErrorMessage: roomAnalysis.apiErrorMessage,
      apiHttpStatus: roomAnalysis.apiHttpStatus,
      placedAt: Date.now(),
    };
  }

  const chosenKey = (Object.entries(selectedOptions) as Array<[string, string | undefined]>)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}:${v ?? ''}`)
    .join('|');
  const boundsKey = `${alignedBounds.x.toFixed(3)},${alignedBounds.y.toFixed(3)},${alignedBounds.width.toFixed(3)},${alignedBounds.height.toFixed(3)}`;
  const placementKey = `${roomAnalysis.id}:${doorProduct.id}:${boundsKey}:${chosenKey}:${model}`;
  const cachedPlan = PLACEMENT_PLAN_SESSION_CACHE.get(placementKey);
  if (cachedPlan && cachedPlan.apiStatus === 'success') {
    return cachedPlan;
  }
  const pendingPlan = IN_FLIGHT_PLACEMENT_PLAN.get(placementKey);
  if (pendingPlan && !signal?.aborted) {
    return pendingPlan;
  }

  const requestCacheGen = cacheGeneration;
  const runPromise = (async (): Promise<TProDoorPlacementResult> => {
    let base64 = '';
    let mimeType = 'image/jpeg';
    try {
      const compressed = await compressImageToBase64Jpeg(imageAsset.dataUrl, 900);
      base64 = compressed.base64;
      mimeType = compressed.mimeType;
    } catch {
      return {
        selectionRegion,
        alignedBounds,
        placementGuidance:
          'Door anchored to your selected installation area (image re-encode skipped for placement guidance).',
        fitWarnings: roomAnalysis.warnings,
        apiStatus: 'api-error',
        apiErrorMessage: 'Unable to prepare image for AI placement verification.',
        placedAt: Date.now(),
      };
    }

    const chosenSummary = doorProduct.customizationGroups
      .map((g) => {
        const opt = g.options.find((o) => o.id === selectedOptions[g.key]);
        return opt ? `${g.label}: ${opt.label}` : null;
      })
      .filter(Boolean)
      .join('; ');

    const prompt = `You are TAITON T-Pro Aluminium Door Placement Advisor.
The user marked an installation bounding region on this photo (normalized 0..1 coordinates from top-left):
x=${alignedBounds.x.toFixed(3)}, y=${alignedBounds.y.toFixed(3)}, width=${alignedBounds.width.toFixed(3)}, height=${alignedBounds.height.toFixed(3)}.

Room summary: ${roomAnalysis.roomSummary}
Door being placed: ${doorProduct.name}${chosenSummary ? ` (${chosenSummary})` : ''}.

Provide concise JSON placement guidance without modifying or inventing product codes, prices, or room changes:
{
  "placementGuidance": "2 concise sentences on threshold floor alignment, swing/slide clearance, and wall fit strictly for the marked zone.",
  "fitWarnings": ["0 to 3 practical site checks, e.g. floor levelness or clearance near nearby furniture"]
}`;

    const response = await callGeminiGenerateContent({
      apiKey,
      model,
      signal,
      body: {
        contents: [
          { parts: [{ text: prompt }, { inlineData: { mimeType, data: base64 } }] },
        ],
        generationConfig: {
          temperature: 0.25,
          responseMimeType: 'application/json',
        },
      },
    });

    if (!response.ok) {
      return {
        selectionRegion,
        alignedBounds,
        placementGuidance:
          'Aluminium Door placed into your marked installation area. Gemini placement guidance failed — see error details.',
        fitWarnings: roomAnalysis.warnings,
        apiStatus: 'api-error',
        apiErrorMessage: response.message,
        apiHttpStatus: response.httpStatus,
        placedAt: Date.now(),
      };
    }

    const parsed = safeJsonParse(response.text);
    const result: TProDoorPlacementResult = {
      selectionRegion,
      alignedBounds,
      placementGuidance:
        parsed && typeof parsed.placementGuidance === 'string' && parsed.placementGuidance.trim()
          ? parsed.placementGuidance.trim()
          : 'Aluminium Door aligned inside the confirmed installation boundary.',
      fitWarnings: parsed ? toStringArray(parsed.fitWarnings, roomAnalysis.warnings) : roomAnalysis.warnings,
      apiStatus: 'success',
      placedAt: Date.now(),
    };
    if (requestCacheGen === cacheGeneration) {
      if (PLACEMENT_PLAN_SESSION_CACHE.size >= 16) {
        const firstKey = PLACEMENT_PLAN_SESSION_CACHE.keys().next().value;
        if (firstKey) PLACEMENT_PLAN_SESSION_CACHE.delete(firstKey);
      }
      PLACEMENT_PLAN_SESSION_CACHE.set(placementKey, result);
    }
    return result;
  })().finally(() => {
    if (IN_FLIGHT_PLACEMENT_PLAN.get(placementKey) === runPromise) {
      IN_FLIGHT_PLACEMENT_PLAN.delete(placementKey);
    }
  });

  if (!signal?.aborted) {
    IN_FLIGHT_PLACEMENT_PLAN.set(placementKey, runPromise);
  }
  return runPromise;
}

export async function askTProAssistant(params: {
  question: string;
  roomAnalysis: TProDetailedRoomAnalysis;
  placementResult: TProDoorPlacementResult | null;
  doorProduct: TProAluminiumDoorProductSpec;
  selectedOptions: TProSelectedDoorOptions;
  history: TProChatMessage[];
  signal?: AbortSignal;
}): Promise<{ text: string; source: 'gemini' | 'local'; apiError?: string }> {
  const { question, roomAnalysis, placementResult, doorProduct, selectedOptions, history, signal } = params;
  if (!getSavedGeminiApiKey()) {
    await hydrateGeminiSettings();
  }
  const apiKey = getSavedGeminiApiKey();
  const model = getSavedGeminiModel();

  const optionLines = doorProduct.customizationGroups
    .map((g) => {
      const opt = g.options.find((o) => o.id === selectedOptions[g.key]);
      return opt ? `${g.label}: ${opt.label}` : null;
    })
    .filter(Boolean)
    .join(', ');

  if (apiKey) {
    const systemText = [
      'You are T-Pro, TAITON Architectural Hardware Aluminium Door placement specialist.',
      `Room summary: ${roomAnalysis.roomSummary}`,
      `Available install area: ${roomAnalysis.availableInstallArea}`,
      `Estimated dimensions (not exact): ${roomAnalysis.estimatedDimensions}`,
      `Floor/Ceiling: ${roomAnalysis.floorBoundary} | ${roomAnalysis.ceilingBoundary}`,
      `Active Door Configuration: ${doorProduct.name}${optionLines ? ` (${optionLines})` : ''}`,
      placementResult ? `Placement notes: ${placementResult.placementGuidance}` : '',
      'RULES: Reply in 2-4 clear sentences. Never invent product codes, prices, exact dimensions, finishes, or specifications not present above.',
    ]
      .filter(Boolean)
      .join('\n');

    // Enforce strictly alternating user -> model turns without repeating the current user prompt
    const cleanTurns: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
    for (const msg of history.slice(-6)) {
      const role = msg.role === 'user' ? 'user' : 'model';
      if (cleanTurns.length === 0 && role === 'model') continue;
      const prev = cleanTurns[cleanTurns.length - 1];
      if (prev && prev.role === role) {
        prev.parts[0].text += `\n${msg.text}`;
      } else {
        cleanTurns.push({ role, parts: [{ text: msg.text }] });
      }
    }
    const last = cleanTurns[cleanTurns.length - 1];
    if (last && last.role === 'user') {
      last.parts[0].text = question;
    } else {
      cleanTurns.push({ role: 'user', parts: [{ text: question }] });
    }

    const res = await callGeminiGenerateContent({
      apiKey,
      model,
      signal,
      body: {
        systemInstruction: { parts: [{ text: systemText }] },
        contents: cleanTurns,
      },
    });

    if (res.ok) {
      return { text: res.text, source: 'gemini' };
    }

    return {
      text: buildLocalChatFallback(question, roomAnalysis, placementResult, doorProduct, optionLines),
      source: 'local',
      apiError: res.message,
    };
  }

  return {
    text: buildLocalChatFallback(question, roomAnalysis, placementResult, doorProduct, optionLines),
    source: 'local',
  };
}

function buildLocalChatFallback(
  question: string,
  roomAnalysis: TProDetailedRoomAnalysis,
  placementResult: TProDoorPlacementResult | null,
  doorProduct: TProAluminiumDoorProductSpec,
  optionLines: string,
): string {
  const q = question.toLowerCase();

  if (/size|dimension|width|height|measure/.test(q)) {
    return `${roomAnalysis.estimatedDimensions} ${roomAnalysis.measurementDisclaimer}`;
  }

  if (/light|shadow|angle|perspective|wall|floor/.test(q)) {
    return `Lighting note: ${roomAnalysis.lightingAndShadows.summary} Perspective: ${roomAnalysis.perspectiveAndAngle.summary}`;
  }

  if (/warn|clear|avoid|swing|slide|clip|fit/.test(q)) {
    const warns = (placementResult?.fitWarnings?.length ? placementResult.fitWarnings : roomAnalysis.warnings);
    return warns.length > 0
      ? warns.join(' ')
      : 'Ensure clear door opening path inside your selected zone and confirm plumb wall jambs and level floor threshold before installation.';
  }

  if (/custom|option|finish|glass|product|code|price/.test(q)) {
    return doorProduct.isDevelopmentPlaceholder
      ? `Currently previewing "${doorProduct.name}" (${optionLines || 'placeholder setup'}). Official TAITON Aluminium Door product codes, finishes, and prices will appear once supplied.`
      : `Configured ${doorProduct.name}${optionLines ? ` (${optionLines})` : ''}.`;
  }

  return `${placementResult?.placementGuidance ?? roomAnalysis.availableInstallArea} Tap the Aluminium Door inside the 3D view to test open/close motion, or drag horizontally to inspect 360° while keeping the room fixed.`;
}
