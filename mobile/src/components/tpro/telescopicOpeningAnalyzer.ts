import { getSavedGeminiApiKey, getSavedGeminiModel } from './tproAnalyzer';
import {
  ALLOWED_ROOM_IMAGE_TYPES,
  MAX_ROOM_IMAGE_BYTES,
  type OpeningAnalysisResult,
  type OpeningSelection,
} from './telescopicTypes';

export interface ValidatedRoomImage {
  objectUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  mimeType: string;
  fileName: string;
}

export async function validateAndLoadRoomImage(
  file: File,
): Promise<{ ok: true; data: ValidatedRoomImage } | { ok: false; error: string }> {
  const mime = (file.type || '').toLowerCase();
  if (!ALLOWED_ROOM_IMAGE_TYPES.has(mime)) {
    return {
      ok: false,
      error: 'Unsupported file type. Please upload JPG, JPEG, PNG, or WEBP.',
    };
  }
  if (file.size === 0) {
    return { ok: false, error: 'Selected image file is empty.' };
  }
  if (file.size > MAX_ROOM_IMAGE_BYTES) {
    return {
      ok: false,
      error: `Image exceeds ${Math.round(MAX_ROOM_IMAGE_BYTES / (1024 * 1024))} MB limit. Please pick a smaller image.`,
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const dims = await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth < 120 || img.naturalHeight < 120) {
          reject(new Error('Image resolution is too small (minimum 120×120 px).'));
          return;
        }
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      };
      img.onerror = () => reject(new Error('Could not decode image file.'));
      img.src = objectUrl;
    });

    return {
      ok: true,
      data: {
        objectUrl,
        width: dims.width,
        height: dims.height,
        sizeBytes: file.size,
        mimeType: mime,
        fileName: file.name,
      },
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid image file.',
    };
  }
}

async function encodeImageForGemini(imageUrl: string): Promise<{ base64: string; mimeType: string }> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Unable to read room photograph for analysis.'));
    el.src = imageUrl;
  });
  const maxDim = 1024;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 800, img.naturalHeight || 600));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round((img.naturalWidth || 800) * scale));
  canvas.height = Math.max(1, Math.round((img.naturalHeight || 600) * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
  const comma = dataUrl.indexOf(',');
  return {
    base64: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl,
    mimeType: 'image/jpeg',
  };
}

function parseJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const s = cleaned.indexOf('{');
    const e = cleaned.lastIndexOf('}');
    if (s >= 0 && e > s) {
      try {
        return JSON.parse(cleaned.slice(s, e + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Analyzes room geometry and the user's confirmed normalized wall-opening region via Gemini Vision.
 * NEVER silently pretends Gemini succeeded when missing a key, rate-limited, offline, or failing JSON parse.
 */
export async function analyzeOpeningWithGemini(params: {
  imageUrl: string;
  selection: OpeningSelection;
  selectedConfigCode: string;
  signal?: AbortSignal;
}): Promise<OpeningAnalysisResult> {
  const { imageUrl, selection, selectedConfigCode, signal } = params;
  const apiKey = getSavedGeminiApiKey();
  const model = getSavedGeminiModel();

  if (!apiKey) {
    return {
      status: 'manual_only',
      errorCode: 'missing_key',
      errorMessage:
        'No Gemini API key configured. Enter opening width and height manually below, or add a key in T-Pro Settings for AI scene analysis.',
      dimensionConfidence: 'none',
      analyzedAt: Date.now(),
    };
  }

  let encoded: { base64: string; mimeType: string };
  try {
    encoded = await encodeImageForGemini(imageUrl);
  } catch (err) {
    return {
      status: 'gemini_error',
      modelUsed: model,
      errorCode: 'image_error',
      errorMessage: err instanceof Error ? err.message : 'Failed to prepare image for analysis.',
      dimensionConfidence: 'none',
      analyzedAt: Date.now(),
    };
  }

  const b = selection.bounds;
  const prompt = `You are a structural site-survey assistant analyzing a room photograph for a planned Aluminium Telescopic Sliding Door installation (${selectedConfigCode}).
The user marked the wall-opening region using normalized image coordinates (0..1, top-left origin):
minX=${b.minX.toFixed(3)}, minY=${b.minY.toFixed(3)}, maxX=${b.maxX.toFixed(3)}, maxY=${b.maxY.toFixed(3)}, widthFraction=${b.width.toFixed(3)}, heightFraction=${b.height.toFixed(3)}.

RULES:
- Do NOT invent product codes, hardware items, catalogue dimensions, or compatibility verdicts.
- Do NOT pretend image-based measurements are exact. If you cannot estimate width/height reliably, return null and set dimensionConfidence="low" or "none".

Return strict JSON ONLY matching this schema:
{
  "roomGeometry": "1-2 sentences describing room shape/walls",
  "wallFloorBoundaries": "1 sentence describing wall/floor boundary clarity near the selected opening",
  "existingOpening": "1 sentence describing whether an opening/door/empty wall is visible",
  "perspectiveNotes": "1 sentence on camera tilt/perspective angle",
  "lightingAndShadows": "1 sentence on lighting direction and intensity",
  "obstructions": ["visible switches, furniture, skirting, ceiling beams, or empty array"],
  "estimatedWidthMm": number or null,
  "estimatedHeightMm": number or null,
  "dimensionConfidence": "none" | "low" | "medium" | "high",
  "confidenceNote": "brief note explaining uncertainty"
}`;

  const controller = new AbortController();
  const timerId = window.setTimeout(() => controller.abort(), 25000);
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inlineData: { mimeType: encoded.mimeType, data: encoded.base64 } },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        return {
          status: 'gemini_error',
          modelUsed: model,
          errorCode: 'invalid_key',
          errorMessage: `Gemini API key rejected (HTTP ${res.status}). Check your key in T-Pro Settings.`,
          dimensionConfidence: 'none',
          analyzedAt: Date.now(),
        };
      }
      if (res.status === 429) {
        return {
          status: 'gemini_error',
          modelUsed: model,
          errorCode: 'quota_exceeded',
          errorMessage: 'Gemini API quota or rate limit exceeded (HTTP 429). Please retry later or enter dimensions manually.',
          dimensionConfidence: 'none',
          analyzedAt: Date.now(),
        };
      }
      return {
        status: 'gemini_error',
        modelUsed: model,
        errorCode: 'http_error',
        errorMessage: `Gemini API returned HTTP ${res.status}. Enter opening dimensions manually to continue.`,
        dimensionConfidence: 'none',
        analyzedAt: Date.now(),
      };
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const parsed = parseJsonObject(rawText);
    if (!parsed) {
      return {
        status: 'gemini_error',
        modelUsed: model,
        errorCode: 'invalid_json',
        errorMessage: 'Gemini returned an unreadable response format (invalid JSON). Please enter dimensions manually.',
        dimensionConfidence: 'none',
        analyzedAt: Date.now(),
      };
    }

    const estW = typeof parsed.estimatedWidthMm === 'number' && parsed.estimatedWidthMm > 0 ? Math.round(parsed.estimatedWidthMm) : null;
    const estH = typeof parsed.estimatedHeightMm === 'number' && parsed.estimatedHeightMm > 0 ? Math.round(parsed.estimatedHeightMm) : null;
    const conf =
      parsed.dimensionConfidence === 'high' ||
      parsed.dimensionConfidence === 'medium' ||
      parsed.dimensionConfidence === 'low' ||
      parsed.dimensionConfidence === 'none'
        ? parsed.dimensionConfidence
        : 'low';

    return {
      status: 'gemini_ok',
      modelUsed: model,
      roomGeometry: parsed.roomGeometry ? String(parsed.roomGeometry) : undefined,
      wallFloorBoundaries: parsed.wallFloorBoundaries ? String(parsed.wallFloorBoundaries) : undefined,
      existingOpening: parsed.existingOpening ? String(parsed.existingOpening) : undefined,
      perspectiveNotes: parsed.perspectiveNotes ? String(parsed.perspectiveNotes) : undefined,
      lightingAndShadows: parsed.lightingAndShadows ? String(parsed.lightingAndShadows) : undefined,
      obstructions: Array.isArray(parsed.obstructions) ? parsed.obstructions.map(String).slice(0, 8) : [],
      estimatedWidthMm: estW,
      estimatedHeightMm: estH,
      dimensionConfidence: conf,
      confidenceNote: parsed.confidenceNote ? String(parsed.confidenceNote) : undefined,
      analyzedAt: Date.now(),
    };
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    return {
      status: 'gemini_error',
      modelUsed: model,
      errorCode: isAbort ? 'timeout' : 'network_error',
      errorMessage: isAbort
        ? 'Gemini analysis timed out (25s). Please retry or enter dimensions manually.'
        : 'Network error contacting Gemini API. Check internet connection or enter dimensions manually.',
      dimensionConfidence: 'none',
      analyzedAt: Date.now(),
    };
  } finally {
    window.clearTimeout(timerId);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}
