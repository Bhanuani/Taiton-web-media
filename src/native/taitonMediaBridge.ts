import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { StoredCategoryVideo } from '../data/videoStore';
import { isNativeAndroid } from './capacitorBridge';

const CANONICAL_PUBLIC_BASE = 'https://bhanuani.github.io/Taiton-web-media/';

export type NativeSpeechEventPayload =
  | { type: 'ready' }
  | { type: 'speech_start' }
  | { type: 'rms'; level: number }
  | { type: 'processing' }
  | { type: 'partial'; text: string }
  | { type: 'result'; text: string; alternatives?: string[] }
  | {
      type: 'error';
      code: 'permission_denied' | 'no_match' | 'network' | 'language_unavailable' | 'unavailable';
      nativeError?: number;
    }
  | { type: 'cancelled' };

export interface DisplayCutoutMetrics {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
  width?: number;
  height?: number;
  statusBarTop: number;
  clearanceTop: number;
  imeBottom: number;
  viewportWidth?: number;
  viewportHeight?: number;
  density?: number;
  hasTopCutout: boolean;
  isCenteredCutout: boolean;
  centerX: string;
}

export interface VideoDownloadProgressPayload {
  downloadId: string;
  percent: number;
  bytesReceived: number;
  totalBytes: number;
}

interface TaitonMediaPluginInterface {
  downloadVideo(options: {
    downloadId: string;
    videoTitle?: string;
    videoUrl: string;
    fileName: string;
    mimeType: string;
    folderName?: string;
    offlinePath?: string;
  }): Promise<{
    saved: boolean;
    alreadyExists: boolean;
    verified?: boolean;
    downloadManagerId?: number;
    notificationPermissionGranted?: boolean;
    uri: string;
    displayPath: string;
    bytesWritten: number;
  }>;
  requestNotificationPermission(): Promise<{
    granted: boolean;
    state: string;
  }>;
  cancelDownload(options: { downloadId: string }): Promise<{ cancelled: boolean }>;
  saveToDownloads(options: {
    sourceFileUri: string;
    fileName: string;
    mimeType: string;
    folderName?: string;
  }): Promise<{
    saved: boolean;
    alreadyExists: boolean;
    uri: string;
    displayPath: string;
    bytesWritten: number;
  }>;
  checkDownloadExists(options: {
    fileName: string;
    folderName?: string;
  }): Promise<{
    exists: boolean;
    uri: string | null;
    sizeBytes: number;
    displayPath: string;
  }>;
  checkSpeechAvailability(): Promise<{
    available: boolean;
    permission: string;
  }>;
  requestMicrophonePermission(): Promise<{
    granted: boolean;
    state: string;
  }>;
  startSpeechRecognition(options: {
    language?: string;
    partialResults?: boolean;
  }): Promise<{ started: boolean }>;
  stopSpeechRecognition(): Promise<{ stopped: boolean }>;
  cancelSpeechRecognition(): Promise<{ cancelled: boolean }>;
  getDisplayCutout(): Promise<DisplayCutoutMetrics>;
  addListener(
    eventName: 'voiceSearchEvent',
    listenerFunc: (event: NativeSpeechEventPayload) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'videoDownloadEvent',
    listenerFunc: (event: VideoDownloadProgressPayload) => void,
  ): Promise<PluginListenerHandle>;
}

const TaitonMedia = registerPlugin<TaitonMediaPluginInterface>('TaitonMedia');

export interface NativeDownloadResult {
  alreadyExists: boolean;
  displayPath: string;
  localDataPath: string;
  fileName: string;
  bytesWritten: number;
}

function getExtensionFromNameOrSrc(filename?: string, src?: string): string {
  const candidate = filename || src || '';
  const clean = candidate.split('?')[0].split('#')[0];
  const match = clean.match(/\.([a-zA-Z0-9]{2,5})$/);
  return match ? match[1].toLowerCase() : 'mp4';
}

function inferMimeType(ext: string, headerType?: string | null): string {
  if (headerType && headerType.startsWith('video/')) {
    return headerType.split(';')[0].trim();
  }
  switch (ext) {
    case 'webm':
      return 'video/webm';
    case 'mov':
      return 'video/quicktime';
    case 'm4v':
      return 'video/x-m4v';
    case 'mkv':
      return 'video/x-matroska';
    default:
      return 'video/mp4';
  }
}

export function buildDownloadFileName(video: StoredCategoryVideo): string {
  const ext = getExtensionFromNameOrSrc(video.filename, video.videoSrc);
  const slug = (video.title || video.id)
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 56);
  const baseName = slug || video.id || 'TAITON_Video';
  return `${baseName}.${ext}`;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const CHUNK_SIZE = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    const slice = bytes.subarray(i, Math.min(i + CHUNK_SIZE, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function fetchVideoBytesWithProgress(
  src: string,
  onProgress?: (percent: number) => void
): Promise<{ bytes: Uint8Array; contentType: string | null }> {
  let response: Response;
  try {
    response = await fetch(src);
  } catch {
    throw new Error('Network error while fetching video');
  }

  if (!response.ok) {
    throw new Error(`Unable to fetch video (HTTP ${response.status})`);
  }

  const contentType = response.headers.get('content-type');
  const totalHeader = Number(response.headers.get('content-length') || 0);
  const reader = response.body?.getReader();

  if (!reader) {
    const buf = await response.arrayBuffer();
    onProgress?.(85);
    return { bytes: new Uint8Array(buf), contentType };
  }

  const chunks: Uint8Array[] = [];
  let received = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      received += value.byteLength;
      if (totalHeader > 0) {
        onProgress?.(Math.min(82, Math.max(5, Math.round((received / totalHeader) * 82))));
      }
    }
  }

  const combined = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  onProgress?.(85);
  return { bytes: combined, contentType };
}

export async function checkNativeDownloadExists(video: StoredCategoryVideo): Promise<{
  exists: boolean;
  displayPath: string;
}> {
  const fileName = buildDownloadFileName(video);
  if (!isNativeAndroid()) {
    return { exists: false, displayPath: fileName };
  }
  try {
    const res = await TaitonMedia.checkDownloadExists({ fileName, folderName: 'TAITON' });
    return { exists: res.exists, displayPath: res.displayPath };
  } catch {
    return { exists: false, displayPath: `Downloads/TAITON/${fileName}` };
  }
}

export async function downloadVideoToAndroidDownloads(
  video: StoredCategoryVideo,
  onProgress?: (percent: number) => void
): Promise<NativeDownloadResult> {
  const fileName = buildDownloadFileName(video);
  const ext = getExtensionFromNameOrSrc(video.filename, video.videoSrc);
  const offlineRelPath = `taiton-offline/${fileName}`;

  onProgress?.(2);

  // Stream natively on Android (MediaStore.Downloads + offline copy) without loading video bytes into JS memory
  if (isNativeAndroid()) {
    const resolvedUrl =
      typeof window !== 'undefined' && video.videoSrc
        ? new URL(video.videoSrc, window.location.href).href
        : video.videoSrc;

    if (!resolvedUrl.startsWith('blob:') && !resolvedUrl.startsWith('data:')) {
      const downloadId = `${video.id}-${Date.now()}`;
      const mimeType = inferMimeType(ext, null);
      let listenerHandle: PluginListenerHandle | null = null;
      try {
        listenerHandle = await TaitonMedia.addListener('videoDownloadEvent', (evt) => {
          if (evt.downloadId === downloadId && typeof evt.percent === 'number') {
            onProgress?.(evt.percent);
          }
        });
      } catch {
        listenerHandle = null;
      }

      try {
        const res = await TaitonMedia.downloadVideo({
          downloadId,
          videoTitle: video.title,
          videoUrl: resolvedUrl,
          fileName,
          mimeType,
          folderName: 'TAITON',
          offlinePath: offlineRelPath,
        });
        if (!res.saved || res.verified === false || res.bytesWritten <= 0) {
          throw new Error('Saved video verification failed');
        }
        if (res.notificationPermissionGranted === false) {
          console.warn('[TAITON] Android notification permission denied; video saved without system notification.');
        }
        onProgress?.(100);
        return {
          alreadyExists: res.alreadyExists,
          displayPath: res.displayPath,
          localDataPath: offlineRelPath,
          fileName,
          bytesWritten: res.bytesWritten,
        };
      } finally {
        await listenerHandle?.remove().catch(() => undefined);
      }
    }
  }

  // Fallback for web browsers or in-memory blob/data URLs
  const { bytes, contentType } = await fetchVideoBytesWithProgress(video.videoSrc, onProgress);
  if (bytes.byteLength === 0) {
    throw new Error('Downloaded video is empty');
  }

  const mimeType = inferMimeType(ext, contentType);
  const base64 = uint8ArrayToBase64(bytes);
  onProgress?.(90);

  if (isNativeAndroid()) {
    const cacheTmpPath = `taiton-dl-tmp/${Date.now()}_${fileName}`;

    // Write offline playable copy into persistent Capacitor Directory.Data
    await Filesystem.writeFile({
      directory: Directory.Data,
      path: offlineRelPath,
      data: base64,
      recursive: true,
    });

    // Stage temp cache file & move into public internal shared storage Downloads/TAITON/
    await Filesystem.writeFile({
      directory: Directory.Cache,
      path: cacheTmpPath,
      data: base64,
      recursive: true,
    });

    onProgress?.(95);
    const cacheUriRes = await Filesystem.getUri({
      directory: Directory.Cache,
      path: cacheTmpPath,
    });

    try {
      const saved = await TaitonMedia.saveToDownloads({
        sourceFileUri: cacheUriRes.uri,
        fileName,
        mimeType,
        folderName: 'TAITON',
      });
      onProgress?.(100);
      return {
        alreadyExists: saved.alreadyExists,
        displayPath: saved.displayPath,
        localDataPath: offlineRelPath,
        fileName,
        bytesWritten: saved.bytesWritten,
      };
    } finally {
      await Filesystem.deleteFile({
        directory: Directory.Cache,
        path: cacheTmpPath,
      }).catch(() => undefined);
    }
  }

  // Standard web browser download fallback
  const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
    type: mimeType,
  });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
  onProgress?.(100);

  return {
    alreadyExists: false,
    displayPath: fileName,
    localDataPath: '',
    fileName,
    bytesWritten: bytes.byteLength,
  };
}

export async function resolveOfflinePlaybackSrc(localDataPath?: string): Promise<string | null> {
  if (!localDataPath || !isNativeAndroid()) return null;
  try {
    const uriRes = await Filesystem.getUri({
      directory: Directory.Data,
      path: localDataPath,
    });
    return Capacitor.convertFileSrc(uriRes.uri);
  } catch {
    return null;
  }
}

export function getPublicShareUrl(video: StoredCategoryVideo): string | null {
  const src = (video.videoSrc || '').trim();
  if (!src || src.startsWith('blob:') || src.startsWith('data:') || src.startsWith('file:')) {
    return null;
  }

  if (src.startsWith('http://') || src.startsWith('https://')) {
    try {
      const parsed = new URL(src);
      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        const cleanPath = parsed.pathname.replace(/^\/+(?:Taiton-web-media\/)?/, '');
        return `${CANONICAL_PUBLIC_BASE}${cleanPath}`;
      }
      return src;
    } catch {
      return src;
    }
  }

  const cleanRel = src
    .replace(/^\.\//, '')
    .replace(/^\/+(?:Taiton-web-media\/)?/, '');
  if (typeof window !== 'undefined' && !isNativeAndroid()) {
    try {
      return new URL(src, window.location.href).href;
    } catch {
      // Fall through to canonical base
    }
  }
  return `${CANONICAL_PUBLIC_BASE}${cleanRel}`;
}

export async function shareVideoWithNativeChooser(
  video: StoredCategoryVideo,
  categoryName: string,
  localDataPath?: string
): Promise<'shared' | 'copied' | 'canceled' | 'unavailable'> {
  const publicUrl = getPublicShareUrl(video);
  const title = `${video.title} — TAITON`;
  const text = `${video.title} (${categoryName})`;

  if (isNativeAndroid()) {
    // If local-only file (blob/data upload) has no public link, share the cached local file if possible
    if (!publicUrl) {
      let shareFileUri: string | null = null;
      if (localDataPath) {
        try {
          const res = await Filesystem.getUri({ directory: Directory.Data, path: localDataPath });
          shareFileUri = res.uri;
        } catch {
          shareFileUri = null;
        }
      }
      if (!shareFileUri) {
        try {
          const { bytes } = await fetchVideoBytesWithProgress(video.videoSrc);
          const tempPath = `taiton-share/${buildDownloadFileName(video)}`;
          await Filesystem.writeFile({
            directory: Directory.Cache,
            path: tempPath,
            data: uint8ArrayToBase64(bytes),
            recursive: true,
          });
          const res = await Filesystem.getUri({ directory: Directory.Cache, path: tempPath });
          shareFileUri = res.uri;
        } catch {
          shareFileUri = null;
        }
      }

      if (shareFileUri) {
        try {
          await Share.share({
            title,
            text,
            files: [shareFileUri],
            dialogTitle: `Share ${video.title}`,
          });
          return 'shared';
        } catch (err) {
          if (err instanceof Error && err.message.toLowerCase().includes('cancel')) {
            return 'canceled';
          }
        }
      }
    }

    const fallbackLink = publicUrl ?? CANONICAL_PUBLIC_BASE;
    try {
      await Share.share({
        title,
        text,
        url: fallbackLink,
        dialogTitle: `Share ${video.title}`,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.message.toLowerCase().includes('cancel')) {
        return 'canceled';
      }
    }
  }

  const shareUrl = publicUrl ?? (typeof window !== 'undefined' ? window.location.href : CANONICAL_PUBLIC_BASE);
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title,
        text,
        url: shareUrl,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'canceled';
      }
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(shareUrl);
      return 'copied';
    } catch {
      // Ignore clipboard failure
    }
  }

  return 'unavailable';
}

export async function copyMediaUrlToClipboard(video: StoredCategoryVideo): Promise<string | null> {
  const url =
    getPublicShareUrl(video) ??
    (typeof window !== 'undefined' ? window.location.href : CANONICAL_PUBLIC_BASE);
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url);
      return url;
    } catch {
      return null;
    }
  }
  return null;
}

export async function checkNativeSpeechAvailability(): Promise<{
  available: boolean;
  permission: string;
}> {
  if (!isNativeAndroid() || !Capacitor.isPluginAvailable('TaitonMedia')) {
    return { available: false, permission: 'unavailable' };
  }
  try {
    return await TaitonMedia.checkSpeechAvailability();
  } catch {
    return { available: false, permission: 'unavailable' };
  }
}

export async function requestNativeMicrophonePermission(): Promise<{
  granted: boolean;
  state: string;
}> {
  if (!isNativeAndroid() || !Capacitor.isPluginAvailable('TaitonMedia')) {
    return { granted: false, state: 'unavailable' };
  }
  try {
    return await TaitonMedia.requestMicrophonePermission();
  } catch {
    return { granted: false, state: 'denied' };
  }
}

export async function startNativeSpeechRecognition(options: {
  language?: 'en-IN' | 'te-IN' | 'en-US';
  partialResults?: boolean;
}): Promise<{ started: boolean }> {
  return TaitonMedia.startSpeechRecognition({
    language: options.language ?? 'en-IN',
    partialResults: options.partialResults ?? true,
  });
}

export async function stopNativeSpeechRecognition(): Promise<void> {
  if (!isNativeAndroid() || !Capacitor.isPluginAvailable('TaitonMedia')) return;
  try {
    await TaitonMedia.stopSpeechRecognition();
  } catch {
    // Ignore stop failures
  }
}

export async function cancelNativeSpeechRecognition(): Promise<void> {
  if (!isNativeAndroid() || !Capacitor.isPluginAvailable('TaitonMedia')) return;
  try {
    await TaitonMedia.cancelSpeechRecognition();
  } catch {
    // Ignore cancel failures
  }
}

export async function addNativeVoiceListener(
  listener: (event: NativeSpeechEventPayload) => void,
): Promise<PluginListenerHandle | null> {
  if (!isNativeAndroid() || !Capacitor.isPluginAvailable('TaitonMedia')) return null;
  return TaitonMedia.addListener('voiceSearchEvent', listener);
}

export async function getNativeDisplayCutout(): Promise<DisplayCutoutMetrics | null> {
  if (!isNativeAndroid() || !Capacitor.isPluginAvailable('TaitonMedia')) return null;
  try {
    return await TaitonMedia.getDisplayCutout();
  } catch {
    return null;
  }
}

export function applyCutoutCssVariables(metrics: DisplayCutoutMetrics): void {
  if (typeof document === 'undefined') return;
  const s = document.documentElement.style;
  if (typeof metrics.top === 'number') s.setProperty('--cap-cutout-top', `${metrics.top.toFixed(2)}px`);
  if (typeof metrics.bottom === 'number') s.setProperty('--cap-cutout-bottom', `${metrics.bottom.toFixed(2)}px`);
  if (typeof metrics.left === 'number') s.setProperty('--cap-cutout-left', `${metrics.left.toFixed(2)}px`);
  if (typeof metrics.right === 'number') s.setProperty('--cap-cutout-right', `${metrics.right.toFixed(2)}px`);
  if (typeof metrics.width === 'number') s.setProperty('--cap-cutout-width', `${metrics.width.toFixed(2)}px`);
  if (typeof metrics.height === 'number') s.setProperty('--cap-cutout-height', `${metrics.height.toFixed(2)}px`);
  s.setProperty('--cap-status-top', `${metrics.statusBarTop.toFixed(2)}px`);
  s.setProperty('--cap-cutout-clearance', `${metrics.clearanceTop.toFixed(2)}px`);
  s.setProperty('--cap-cutout-center-x', metrics.centerX || '50%');
  s.setProperty('--cap-cutout-centered', metrics.isCenteredCutout ? '1' : '0');
  s.setProperty('--cap-ime-bottom', `${metrics.imeBottom.toFixed(2)}px`);
}
