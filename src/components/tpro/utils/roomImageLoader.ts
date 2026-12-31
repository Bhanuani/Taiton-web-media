import type { TProRoomImageAsset } from '../tproTypes';

interface BridgedCapacitorRuntime {
  isNativePlatform?: () => boolean;
  isPluginAvailable?: (name: string) => boolean;
  convertFileSrc?: (uri: string) => string;
  Plugins?: Record<string, unknown>;
}

function getBridgedCapacitor(): BridgedCapacitorRuntime | null {
  return (globalThis as unknown as { Capacitor?: BridgedCapacitorRuntime }).Capacitor ?? null;
}

type CameraPermissionState = 'prompt' | 'prompt-with-rationale' | 'granted' | 'denied';

interface MediaResult {
  uri?: string;
  webPath?: string;
  thumbnail?: string;
  metadata?: { format?: string };
}

interface CameraPlugin {
  checkPermissions(): Promise<{ camera?: CameraPermissionState }>;
  requestPermissions(opts: { permissions: string[] }): Promise<{ camera?: CameraPermissionState }>;
  takePhoto(opts: Record<string, unknown>): Promise<MediaResult>;
}

const CameraErrorCode = {
  TakePhotoCancelled: 'OS-PLUG-CAMR-0001',
  EditPhotoCancelled: 'OS-PLUG-CAMR-0002',
  CameraPermissionDenied: 'OS-PLUG-CAMR-0003',
  NoCameraAvailable: 'OS-PLUG-CAMR-0004',
} as const;

const MAX_UPLOAD_DIMENSION = 1800;
const MAX_RAW_FILE_BYTES = 45 * 1024 * 1024;

export const SUPPORTED_IMAGE_FORMAT_MESSAGE =
  'Unsupported image file. Please select a JPEG, JPG, PNG, WebP, or HEIC/HEIF photo.';

interface TaitonRoomDecodePlugin {
  decodeRoomImage(options: {
    base64Data: string;
    mimeType?: string;
    fileName?: string;
    maxDimension?: number;
  }): Promise<{
    dataUrl: string;
    width: number;
    height: number;
    bytes: number;
    mimeType: string;
  }>;
}

function getRegisteredTaitonMediaPlugin(): TaitonRoomDecodePlugin | null {
  const plugins = getBridgedCapacitor()?.Plugins as Record<string, TaitonRoomDecodePlugin> | undefined;
  return plugins?.TaitonMedia ?? null;
}

function inferMimeFromExtension(fileName: string): string | null {
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.jpe')) {
    return 'image/jpeg';
  }
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.heic')) return 'image/heic';
  if (lower.endsWith('.heif')) return 'image/heif';
  if (lower.endsWith('.avif')) return 'image/avif';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.bmp')) return 'image/bmp';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  return null;
}

export function detectImageMimeFromBytes(bytes: Uint8Array): string | null {
  if (bytes.length < 4) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png';
  }
  // WEBP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  // GIF87a / GIF89a
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return 'image/gif';
  }
  // BMP
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'image/bmp';
  }
  // ISO BMFF containers: HEIC / HEIF / AVIF (ftyp box at offset 4)
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
    if (brand === 'heic' || brand === 'heix' || brand === 'hevc' || brand === 'hevx') {
      return 'image/heic';
    }
    if (brand === 'mif1' || brand === 'msf1' || brand === 'heif') {
      return 'image/heif';
    }
    if (brand === 'avif' || brand === 'avis') {
      return 'image/avif';
    }
  }

  // SVG text check
  const headText = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, Math.min(256, bytes.length)))
    .trimStart()
    .toLowerCase();
  if (headText.startsWith('<svg') || (headText.startsWith('<?xml') && headText.includes('<svg'))) {
    return 'image/svg+xml';
  }

  return null;
}

/**
 * Extracts EXIF Orientation tag (1..8) from JPEG APP1 header without external dependencies.
 */
export function extractJpegExifOrientation(bytes: Uint8Array): number {
  if (bytes.length < 12 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return 1;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;

  while (offset + 4 < view.byteLength) {
    if (view.getUint8(offset) !== 0xff) break;
    const marker = view.getUint16(offset, false);
    offset += 2;

    if (marker === 0xffe1) {
      if (offset + 10 >= view.byteLength) return 1;
      // Check "Exif\0\0"
      if (view.getUint32(offset + 2, false) !== 0x45786966) {
        return 1;
      }
      const tiffStart = offset + 8;
      if (tiffStart + 8 >= view.byteLength) return 1;
      const little = view.getUint16(tiffStart, false) === 0x4949;
      const ifdOffset = view.getUint32(tiffStart + 4, little);
      let dirStart = tiffStart + ifdOffset;
      if (dirStart + 2 >= view.byteLength) return 1;
      const entries = view.getUint16(dirStart, little);
      dirStart += 2;
      for (let i = 0; i < entries; i += 1) {
        const entryOffset = dirStart + i * 12;
        if (entryOffset + 12 > view.byteLength) break;
        if (view.getUint16(entryOffset, little) === 0x0112) {
          const val = view.getUint16(entryOffset + 8, little);
          return val >= 1 && val <= 8 ? val : 1;
        }
      }
      return 1;
    }

    if (marker === 0xffda || marker === 0xffd9) break;
    if (offset + 2 > view.byteLength) break;
    const segLen = view.getUint16(offset, false);
    if (segLen < 2) break;
    offset += segLen;
  }

  return 1;
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) return dataUrl.length;
  const payload = dataUrl.slice(commaIdx + 1);
  if (dataUrl.slice(0, commaIdx).includes(';base64')) {
    return Math.floor((payload.length * 3) / 4);
  }
  return payload.length;
}

function drawSourceOrientedToCanvas(
  source: CanvasImageSource,
  naturalW: number,
  naturalH: number,
  orientation: number,
  mimeHint: string
): { dataUrl: string; width: number; height: number; mimeType: string } {
  const swapAxes = orientation >= 5 && orientation <= 8;
  const orientedW = swapAxes ? naturalH : naturalW;
  const orientedH = swapAxes ? naturalW : naturalH;

  const scale = Math.min(1, MAX_UPLOAD_DIMENSION / Math.max(orientedW, orientedH));
  const outW = Math.max(1, Math.round(orientedW * scale));
  const outH = Math.max(1, Math.round(orientedH * scale));
  const drawW = swapAxes ? outH : outW;
  const drawH = swapAxes ? outW : outH;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize canvas while preparing the uploaded photo.');
  }

  ctx.save();
  switch (orientation) {
    case 2:
      ctx.transform(-1, 0, 0, 1, outW, 0);
      break;
    case 3:
      ctx.transform(-1, 0, 0, -1, outW, outH);
      break;
    case 4:
      ctx.transform(1, 0, 0, -1, 0, outH);
      break;
    case 5:
      ctx.transform(0, 1, 1, 0, 0, 0);
      break;
    case 6:
      ctx.transform(0, 1, -1, 0, outW, 0);
      break;
    case 7:
      ctx.transform(0, -1, -1, 0, outW, outH);
      break;
    case 8:
      ctx.transform(0, -1, 1, 0, 0, outH);
      break;
    default:
      break;
  }

  ctx.drawImage(source, 0, 0, drawW, drawH);
  ctx.restore();

  const outMime = mimeHint === 'image/png' ? 'image/png' : 'image/jpeg';
  const dataUrl =
    outMime === 'image/png'
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', 0.9);

  return {
    dataUrl,
    width: outW,
    height: outH,
    mimeType: outMime,
  };
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(bytes.length, i + chunkSize));
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.length > 0) {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image from device storage.'));
    reader.readAsDataURL(blob);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('The selected file could not be decoded as an image.'));
    img.src = src;
  });
}

async function decodeViaImageBitmap(
  blob: Blob,
  bytes: Uint8Array,
  detectedMime: string,
  exifOrientation: number
): Promise<{ dataUrl: string; width: number; height: number; mimeType: string }> {
  if (typeof createImageBitmap !== 'function') {
    throw new Error('createImageBitmap unavailable');
  }

  const probeDims = extractImageDimensionsFromBytes(bytes, detectedMime);
  const resizeOpts: { resizeWidth?: number; resizeHeight?: number; resizeQuality?: 'high' } = {};
  // EXIF orientations 5-8 swap width/height axes; avoid resizeWidth/resizeHeight mismatch after 'from-image' rotation.
  // Orientations 1-4 keep stored axes aligned, while orientations 5-8 are capped safely in drawSourceOrientedToCanvas.
  if (probeDims && exifOrientation <= 4 && Math.max(probeDims.width, probeDims.height) > MAX_UPLOAD_DIMENSION) {
    const ratio = MAX_UPLOAD_DIMENSION / Math.max(probeDims.width, probeDims.height);
    resizeOpts.resizeWidth = Math.max(1, Math.round(probeDims.width * ratio));
    resizeOpts.resizeHeight = Math.max(1, Math.round(probeDims.height * ratio));
    resizeOpts.resizeQuality = 'high';
  }

  let bitmap: ImageBitmap | null = null;
  let alreadyOriented = false;

  try {
    bitmap = await createImageBitmap(blob, {
      imageOrientation: 'from-image',
      ...resizeOpts,
    });
    alreadyOriented = true;
  } catch {
    try {
      bitmap = await createImageBitmap(blob, resizeOpts);
      alreadyOriented = false;
    } catch {
      bitmap = await createImageBitmap(blob);
      alreadyOriented = false;
    }
  }

  try {
    return drawSourceOrientedToCanvas(
      bitmap,
      Math.max(1, bitmap.width),
      Math.max(1, bitmap.height),
      alreadyOriented ? 1 : exifOrientation,
      detectedMime
    );
  } finally {
    bitmap.close();
  }
}

function extractImageDimensionsFromBytes(
  bytes: Uint8Array,
  mime: string
): { width: number; height: number } | null {
  try {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (mime === 'image/png' && bytes.length >= 24) {
      return {
        width: view.getUint32(16, false),
        height: view.getUint32(20, false),
      };
    }
    if (mime === 'image/jpeg') {
      let offset = 2;
      while (offset + 9 < view.byteLength) {
        if (view.getUint8(offset) !== 0xff) break;
        const marker = view.getUint16(offset, false);
        offset += 2;
        if ((marker >= 0xffc0 && marker <= 0xffc3) || (marker >= 0xffc5 && marker <= 0xffc7) || (marker >= 0xffc9 && marker <= 0xffcb)) {
          return {
            height: view.getUint16(offset + 3, false),
            width: view.getUint16(offset + 5, false),
          };
        }
        if (marker === 0xffda || marker === 0xffd9 || offset + 2 > view.byteLength) break;
        const len = view.getUint16(offset, false);
        if (len < 2) break;
        offset += len;
      }
    }
    if (mime === 'image/webp' && bytes.length >= 30) {
      const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
      if (chunk === 'VP8X' && bytes.length >= 30) {
        const w = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
        const h = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
        return { width: w, height: h };
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function decodeViaObjectUrl(
  blob: Blob,
  detectedMime: string
): Promise<{ dataUrl: string; width: number; height: number; mimeType: string }> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadHtmlImage(objectUrl);
    // Modern HTMLImageElement already resolves EXIF orientation automatically (image-orientation: from-image)
    return drawSourceOrientedToCanvas(
      img,
      Math.max(1, img.naturalWidth || img.width || 1200),
      Math.max(1, img.naturalHeight || img.height || 800),
      1,
      detectedMime
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Decodes local image files from Android Gallery content:// URIs, Camera captures, or Desktop drop
 * supporting JPEG/JPG/PNG/WebP/HEIC/HEIF with EXIF orientation & native Android ImageDecoder fallback.
 */
export async function loadRoomImageFile(
  file: File,
  source: 'gallery' | 'camera'
): Promise<TProRoomImageAsset> {
  if (!file || file.size === 0) {
    throw new Error('The selected photo could not be read from device storage. Please pick another image.');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Image exceeds the 45 MB upload limit. Please select a smaller room photo.');
  }

  let rawBuffer: ArrayBuffer;
  try {
    rawBuffer = await file.arrayBuffer();
  } catch {
    throw new Error(
      'Unable to read the selected Android gallery file. If the photo is stored in the cloud, download it locally or take a new photo.'
    );
  }

  const bytes = new Uint8Array(rawBuffer);
  const magicMime = detectImageMimeFromBytes(bytes);
  const extMime = file.name ? inferMimeFromExtension(file.name) : null;
  const declaredMime =
    file.type && file.type.startsWith('image/') ? file.type.toLowerCase() : null;

  const resolvedMime = magicMime || declaredMime || extMime;
  if (!resolvedMime) {
    throw new Error(SUPPORTED_IMAGE_FORMAT_MESSAGE);
  }

  const safeFileName =
    file.name || (source === 'camera' ? 'camera-room.jpg' : 'room-photo.jpg');

  // Keep SVG preset uploads intact
  if (resolvedMime === 'image/svg+xml') {
    const svgBlob = new Blob([rawBuffer], { type: 'image/svg+xml' });
    const dataUrl = await readBlobAsDataUrl(svgBlob);
    return normalizeRoomImageUrlAsset(dataUrl, safeFileName, 'image/svg+xml', source);
  }

  const exifOrientation =
    resolvedMime === 'image/jpeg' ? extractJpegExifOrientation(bytes) : 1;
  const normalizedBlob = new Blob([rawBuffer], { type: resolvedMime });

  // 1. Hardware-friendly Blob -> createImageBitmap (zero giant data: URL memory spikes)
  try {
    const decoded = await decodeViaImageBitmap(normalizedBlob, bytes, resolvedMime, exifOrientation);
    return {
      id: `room-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      dataUrl: decoded.dataUrl,
      fileName: safeFileName,
      mimeType: decoded.mimeType,
      source,
      width: decoded.width,
      height: decoded.height,
      bytes: estimateDataUrlBytes(decoded.dataUrl),
    };
  } catch {
    // Fallback to ObjectURL <img> decode
  }

  // 2. ObjectURL <img> decode (already EXIF-oriented by browser) with safe dimension cap
  try {
    const decoded = await decodeViaObjectUrl(normalizedBlob, resolvedMime);
    return {
      id: `room-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      dataUrl: decoded.dataUrl,
      fileName: safeFileName,
      mimeType: decoded.mimeType,
      source,
      width: decoded.width,
      height: decoded.height,
      bytes: estimateDataUrlBytes(decoded.dataUrl),
    };
  } catch {
    // Fallback to native Android ImageDecoder (required for HEIC / HEIF / 10-bit camera files)
  }

  // 3. Native Android ImageDecoder (handles HEIC/HEIF & exotic POCO/HyperOS Gallery formats + EXIF)
  const capRuntime = getBridgedCapacitor();
  if (capRuntime?.isNativePlatform?.() && capRuntime?.isPluginAvailable?.('TaitonMedia')) {
    try {
      const nativeMedia = getRegisteredTaitonMediaPlugin();
      const nativeResult = nativeMedia
        ? await nativeMedia.decodeRoomImage({
            base64Data: uint8ArrayToBase64(bytes),
            mimeType: resolvedMime,
            fileName: safeFileName,
            maxDimension: MAX_UPLOAD_DIMENSION,
          })
        : null;
      if (nativeResult?.dataUrl) {
        return {
          id: `room-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          dataUrl: nativeResult.dataUrl,
          fileName: safeFileName,
          mimeType: nativeResult.mimeType || 'image/jpeg',
          source,
          width: Math.max(1, nativeResult.width),
          height: Math.max(1, nativeResult.height),
          bytes: Math.max(1, nativeResult.bytes || estimateDataUrlBytes(nativeResult.dataUrl)),
        };
      }
    } catch {
      // Fall through to descriptive format message
    }
  }

  if (resolvedMime === 'image/heic' || resolvedMime === 'image/heif') {
    throw new Error(
      'This HEIC/HEIF photo could not be decoded in this browser. Supported formats: JPEG, JPG, PNG, WebP (and HEIC/HEIF inside the TAITON Android app).'
    );
  }

  throw new Error(
    'The selected image could not be decoded. Please use a standard JPEG, JPG, PNG, WebP, or HEIC/HEIF photo.'
  );
}

export async function normalizeRoomImageUrlAsset(
  rawUrl: string,
  fileName: string,
  mimeType: string,
  source: TProRoomImageAsset['source']
): Promise<TProRoomImageAsset> {
  const img = await loadHtmlImage(rawUrl);
  const naturalW = Math.max(1, img.naturalWidth || img.width || 1200);
  const naturalH = Math.max(1, img.naturalHeight || img.height || 800);

  let finalDataUrl = rawUrl;
  let finalMime = mimeType || 'image/jpeg';
  let finalW = naturalW;
  let finalH = naturalH;

  const isSvg =
    finalMime === 'image/svg+xml' || rawUrl.startsWith('data:image/svg+xml');
  const needsResize =
    Math.max(naturalW, naturalH) > MAX_UPLOAD_DIMENSION ||
    (!isSvg && estimateDataUrlBytes(rawUrl) > 3 * 1024 * 1024);

  if (!isSvg && needsResize) {
    const resized = drawSourceOrientedToCanvas(img, naturalW, naturalH, 1, finalMime);
    finalDataUrl = resized.dataUrl;
    finalMime = resized.mimeType;
    finalW = resized.width;
    finalH = resized.height;
  }

  return {
    id: `room-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    dataUrl: finalDataUrl,
    fileName: fileName,
    mimeType: finalMime,
    source,
    width: finalW,
    height: finalH,
    bytes: estimateDataUrlBytes(finalDataUrl),
  };
}

export type RoomCameraErrorCode =
  | 'cancelled'
  | 'permission-denied'
  | 'permission-permanently-denied'
  | 'no-camera'
  | 'error';

export class RoomCameraError extends Error {
  readonly code: RoomCameraErrorCode;

  constructor(code: RoomCameraErrorCode, message: string) {
    super(message);
    this.name = 'RoomCameraError';
    this.code = code;
  }
}

interface BridgedCapacitorGlobal {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    Plugins?: {
      Camera?: CameraPlugin;
    };
  };
}

function getBridgedCameraPlugin(): CameraPlugin | null {
  const bridged = (globalThis as unknown as BridgedCapacitorGlobal).Capacitor;
  if (bridged?.isNativePlatform?.() && bridged.Plugins?.Camera) {
    return bridged.Plugins.Camera;
  }
  return null;
}

export function hasNativeCameraBridge(): boolean {
  return getBridgedCameraPlugin() !== null;
}

function getErrorCode(err: unknown): string {
  if (!err || typeof err !== 'object') return '';
  const code = (err as { code?: unknown }).code;
  return typeof code === 'string' ? code : '';
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message?: unknown }).message ?? '');
  }
  return typeof err === 'string' ? err : '';
}

function classifyCameraError(err: unknown): RoomCameraError {
  if (err instanceof RoomCameraError) return err;

  const code = getErrorCode(err);
  const msg = getErrorMessage(err);
  const lower = msg.toLowerCase();

  if (
    code === CameraErrorCode.TakePhotoCancelled ||
    code === CameraErrorCode.EditPhotoCancelled ||
    lower.includes('cancel') ||
    lower.includes('no picture taken') ||
    lower.includes('no file selected') ||
    lower.includes('no files selected')
  ) {
    return new RoomCameraError('cancelled', 'Camera capture was cancelled.');
  }

  if (
    code === CameraErrorCode.CameraPermissionDenied ||
    lower.includes('permission') ||
    lower.includes('denied access to camera')
  ) {
    return new RoomCameraError(
      'permission-denied',
      'Camera access is needed to capture your room directly. Allow Camera permission or use Upload from Gallery below.'
    );
  }

  if (
    code === CameraErrorCode.NoCameraAvailable ||
    lower.includes('no camera') ||
    lower.includes("doesn't have a camera") ||
    lower.includes('unable to resolve camera')
  ) {
    return new RoomCameraError(
      'no-camera',
      'No usable camera was found on this device. Please use Upload from Gallery instead.'
    );
  }

  return new RoomCameraError(
    'error',
    msg || 'Unable to capture photo from the device camera. Please try again or use Upload from Gallery.'
  );
}

function base64PayloadToBlob(payload: string, fallbackMime = 'image/jpeg'): Blob {
  const commaIdx = payload.indexOf(',');
  let mimeType = fallbackMime;
  let b64 = payload;
  if (payload.startsWith('data:') && commaIdx > 0) {
    const header = payload.slice(5, commaIdx);
    const semiIdx = header.indexOf(';');
    mimeType = (semiIdx >= 0 ? header.slice(0, semiIdx) : header) || fallbackMime;
    b64 = payload.slice(commaIdx + 1);
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function inferCameraFormatMime(result: MediaResult): { mime: string; ext: string } {
  const fmt = result.metadata?.format?.toLowerCase() ?? 'jpeg';
  if (fmt === 'png') return { mime: 'image/png', ext: 'png' };
  if (fmt === 'webp') return { mime: 'image/webp', ext: 'webp' };
  if (fmt === 'heic' || fmt === 'heif') return { mime: `image/${fmt}`, ext: fmt };
  return { mime: 'image/jpeg', ext: 'jpg' };
}

async function mediaResultToFile(result: MediaResult): Promise<File> {
  const { mime, ext } = inferCameraFormatMime(result);
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `taiton-room-${timestamp}.${ext}`;

  const webCandidates: string[] = [];
  if (result.webPath) {
    webCandidates.push(result.webPath);
  }
  if (result.uri) {
    try {
      const converted = getBridgedCapacitor()?.convertFileSrc?.(result.uri);
      if (converted && !webCandidates.includes(converted)) {
        webCandidates.push(converted);
      }
    } catch {
      // Ignore conversion errors when running outside Capacitor file bridge
    }
  }

  for (const url of webCandidates) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        const blob = await response.blob();
        if (blob.size > 0) {
          return new File([blob], fileName, { type: blob.type || mime });
        }
      }
    } catch {
      // Try next source
    }
  }

  if (result.thumbnail) {
    const blob = base64PayloadToBlob(result.thumbnail, mime);
    if (blob.size > 0) {
      return new File([blob], fileName, { type: blob.type || mime });
    }
  }

  throw new RoomCameraError(
    'error',
    'Captured photo could not be read from temporary storage. Please try again or use Upload from Gallery.'
  );
}

/**
 * Captures a room photo via the native Capacitor Camera plugin (`takePhoto`),
 * handling runtime permissions cleanly and routing the resulting file through the
 * exact same `loadRoomImageFile` pipeline as gallery uploads.
 */
export async function captureRoomPhotoWithCamera(): Promise<TProRoomImageAsset> {
  const nativeCamera = getBridgedCameraPlugin();
  if (!nativeCamera) {
    throw new RoomCameraError(
      'no-camera',
      'Direct native camera bridge is unavailable in this browser. Use camera capture input or Upload from Gallery.'
    );
  }
  const camera = nativeCamera;

  {
    let priorState: CameraPermissionState = 'prompt';
    try {
      const status = await camera.checkPermissions();
      priorState = status?.camera ?? 'prompt';
    } catch {
      priorState = 'prompt';
    }

    if (priorState !== 'granted') {
      let requestedState: CameraPermissionState = priorState;
      try {
        const res = await camera.requestPermissions({ permissions: ['camera'] });
        requestedState = res?.camera ?? 'denied';
      } catch (permErr) {
        const classified = classifyCameraError(permErr);
        if (classified.code === 'cancelled') {
          throw classified;
        }
        requestedState = priorState === 'denied' ? 'denied' : 'prompt-with-rationale';
      }

      if (requestedState !== 'granted') {
        if (requestedState === 'denied') {
          throw new RoomCameraError(
            'permission-permanently-denied',
            'Camera access is disabled in Android App Settings. Open Settings -> Apps -> TAITON -> Permissions -> Camera to allow it, or use Upload from Gallery below.'
          );
        }
        throw new RoomCameraError(
          'permission-denied',
          'Camera permission is needed to photograph your room and wall opening. Tap Take Photo again to allow Camera access, or use Upload from Gallery below.'
        );
      }
    }
  }

  let mediaResult: MediaResult;
  try {
    mediaResult = await camera.takePhoto({
      quality: 94,
      targetWidth: 2048,
      targetHeight: 2048,
      correctOrientation: true,
      encodingType: 'jpeg',
      saveToGallery: false,
      includeMetadata: false,
      editable: 'no',
      webUseInput: true,
    });
  } catch (err) {
    throw classifyCameraError(err);
  }

  const capturedFile = await mediaResultToFile(mediaResult);
  return loadRoomImageFile(capturedFile, 'camera');
}
