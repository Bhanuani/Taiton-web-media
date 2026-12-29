import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import type {
  CategoryMediaRecord,
  CategoryRecord,
  ProductRecord,
} from '../../domain/catalogModels';

const SNAPSHOT_PATH = 'taiton_cache/catalog_snapshot.json';

export interface NativeCatalogSnapshot {
  version: number;
  syncedAt: number;
  categories: CategoryRecord[];
  products: ProductRecord[];
  media: CategoryMediaRecord[];
}

export async function persistCatalogSnapshotToNativeStorage(
  snapshot: NativeCatalogSnapshot,
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Filesystem.writeFile({
      path: SNAPSHOT_PATH,
      data: JSON.stringify(snapshot),
      directory: Directory.Data,
      encoding: Encoding.UTF8,
      recursive: true,
    });
  } catch {
    // Non-fatal: localStorage retains the cached copy
  }
}

export async function readCatalogSnapshotFromNativeStorage(): Promise<NativeCatalogSnapshot | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const res = await Filesystem.readFile({
      path: SNAPSHOT_PATH,
      directory: Directory.Data,
      encoding: Encoding.UTF8,
    });
    if (typeof res.data !== 'string' || !res.data.trim()) return null;
    const parsed = JSON.parse(res.data) as NativeCatalogSnapshot;
    if (!parsed || !Array.isArray(parsed.categories)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function saveRemoteAssetToInternalAppStorage(
  url: string,
  safeFileName: string,
): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const idx = result.indexOf(',');
        resolve(idx >= 0 ? result.slice(idx + 1) : result);
      };
      reader.onerror = () => reject(new Error('Failed to read downloaded asset'));
      reader.readAsDataURL(blob);
    });

    const targetPath = `taiton_downloads/${safeFileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const saved = await Filesystem.writeFile({
      path: targetPath,
      data: base64,
      directory: Directory.Data,
      recursive: true,
    });
    return saved.uri;
  } catch {
    return null;
  }
}
