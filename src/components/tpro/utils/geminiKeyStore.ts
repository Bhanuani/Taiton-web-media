/**
 * Gemini API configuration persistence.
 *
 * Security model distinction:
 * - Native Android (`Capacitor.Plugins.TaitonAuth`): encrypted at rest via `AndroidKeyStore`.
 * - Website / browser: user-supplied API keys stored in `localStorage` and `IndexedDB`
 *   remain unencrypted and readable by same-origin JavaScript. Clear after use on shared devices.
 */
import { TPRO_GEMINI_MODEL_ID, type TProGeminiModel } from '../tproTypes';

interface BridgedTaitonAuthPlugin {
  getGeminiConfig?: () => Promise<{ hasKey: boolean; apiKey: string; model: string; keystoreBacked: boolean }>;
  saveGeminiConfig?: (options: { apiKey?: string; model?: string }) => Promise<{ saved: boolean; hasKey: boolean; keystoreBacked: boolean }>;
  clearGeminiConfig?: () => Promise<{ cleared: boolean }>;
}

function getBridgedTaitonAuth(): BridgedTaitonAuthPlugin | null {
  const cap = (globalThis as {
    Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string; Plugins?: { TaitonAuth?: BridgedTaitonAuthPlugin } };
  }).Capacitor;
  try {
    if (cap?.isNativePlatform?.() && cap?.getPlatform?.() === 'android' && cap.Plugins?.TaitonAuth) {
      return cap.Plugins.TaitonAuth;
    }
  } catch {
    // Ignore bridge detection errors in browser runtime
  }
  return null;
}

async function nativeGetGeminiConfig() {
  const auth = getBridgedTaitonAuth();
  if (!auth?.getGeminiConfig) return { hasKey: false, apiKey: '', model: '', keystoreBacked: false };
  try {
    return await auth.getGeminiConfig();
  } catch {
    return { hasKey: false, apiKey: '', model: '', keystoreBacked: false };
  }
}

async function nativeSaveGeminiConfig(options: { apiKey?: string; model?: string }) {
  const auth = getBridgedTaitonAuth();
  if (!auth?.saveGeminiConfig) return { saved: false, hasKey: false, keystoreBacked: false };
  try {
    const res = await auth.saveGeminiConfig(options);
    return { saved: Boolean(res.saved), hasKey: Boolean(res.hasKey), keystoreBacked: Boolean(res.keystoreBacked) };
  } catch {
    return { saved: false, hasKey: false, keystoreBacked: false };
  }
}

async function nativeClearGeminiConfig(): Promise<boolean> {
  const auth = getBridgedTaitonAuth();
  if (!auth?.clearGeminiConfig) return true;
  try {
    const res = await auth.clearGeminiConfig();
    return Boolean(res.cleared);
  } catch {
    return false;
  }
}

const GEMINI_KEY_STORAGE = 'taiton_tpro_gemini_api_key';
const GEMINI_MODEL_STORAGE = 'taiton_tpro_gemini_model';
const IDB_NAME = 'taiton_tpro_persistent_config';
const IDB_STORE = 'settings';
const IDB_KEY_RECORD = 'gemini_api_key';
const IDB_MODEL_RECORD = 'gemini_model';

let memoryApiKey = '';
let memoryModel: TProGeminiModel = TPRO_GEMINI_MODEL_ID;
let hydratePromise: Promise<HydratedGeminiSettings> | null = null;
let keyMutationEpoch = 0;

export interface HydratedGeminiSettings {
  hasKey: boolean;
  model: TProGeminiModel;
  keystoreBacked: boolean;
}

function readLocalStorageItem(key: string): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage?.getItem(key)?.trim() ?? '';
  } catch {
    return '';
  }
}

function writeLocalStorageItem(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (value) {
      window.localStorage?.setItem(key, value);
    } else {
      window.localStorage?.removeItem(key);
    }
  } catch {
    // Ignore storage quota errors
  }
}

async function openSettingsDb(): Promise<{ db: IDBDatabase | null; unavailable: boolean }> {
  if (typeof indexedDB === 'undefined') return { db: null, unavailable: true };
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve({ db: req.result, unavailable: false });
      req.onerror = () => resolve({ db: null, unavailable: false });
    } catch {
      resolve({ db: null, unavailable: false });
    }
  });
}

async function readIdbSetting(recordKey: string): Promise<string> {
  const { db } = await openSettingsDb();
  if (!db) return '';
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(recordKey);
      req.onsuccess = () => {
        db.close();
        resolve(typeof req.result === 'string' ? req.result.trim() : '');
      };
      req.onerror = () => {
        db.close();
        resolve('');
      };
    } catch {
      db.close();
      resolve('');
    }
  });
}

async function writeIdbSetting(recordKey: string, value: string): Promise<boolean> {
  const { db, unavailable } = await openSettingsDb();
  if (!db) return unavailable;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      if (value) {
        store.put(value, recordKey);
      } else {
        store.delete(recordKey);
      }
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export function getSavedGeminiApiKeySync(): string {
  if (memoryApiKey) return memoryApiKey;
  const fromLs = readLocalStorageItem(GEMINI_KEY_STORAGE);
  if (fromLs) {
    memoryApiKey = fromLs;
    return fromLs;
  }
  return '';
}

export function getSavedGeminiModelSync(): TProGeminiModel {
  const raw = readLocalStorageItem(GEMINI_MODEL_STORAGE);
  if (raw === TPRO_GEMINI_MODEL_ID) {
    memoryModel = raw;
  }
  return memoryModel;
}

export function saveGeminiModelSync(model: TProGeminiModel): void {
  const target: TProGeminiModel =
    model === TPRO_GEMINI_MODEL_ID ? TPRO_GEMINI_MODEL_ID : TPRO_GEMINI_MODEL_ID;
  memoryModel = target;
  writeLocalStorageItem(GEMINI_MODEL_STORAGE, target);
  void writeIdbSetting(IDB_MODEL_RECORD, target);
  void nativeSaveGeminiConfig({ model: target });
}

export function saveGeminiApiKeySync(key: string): void {
  const trimmed = key.trim();
  if (!trimmed) return;
  keyMutationEpoch += 1;
  memoryApiKey = trimmed;
  writeLocalStorageItem(GEMINI_KEY_STORAGE, trimmed);
  void writeIdbSetting(IDB_KEY_RECORD, trimmed);
  void nativeSaveGeminiConfig({ apiKey: trimmed, model: memoryModel });
}

export async function saveGeminiSettingsPersistent(params: {
  apiKey?: string;
  model?: TProGeminiModel;
}): Promise<HydratedGeminiSettings> {
  const trimmed = params.apiKey?.trim() ?? '';
  const targetModel: TProGeminiModel =
    params.model === TPRO_GEMINI_MODEL_ID ? TPRO_GEMINI_MODEL_ID : getSavedGeminiModelSync();

  if (trimmed) {
    keyMutationEpoch += 1;
    memoryApiKey = trimmed;
    writeLocalStorageItem(GEMINI_KEY_STORAGE, trimmed);
  }
  memoryModel = targetModel;
  writeLocalStorageItem(GEMINI_MODEL_STORAGE, targetModel);

  const [, , nativeRes] = await Promise.all([
    trimmed ? writeIdbSetting(IDB_KEY_RECORD, trimmed) : Promise.resolve(),
    writeIdbSetting(IDB_MODEL_RECORD, targetModel),
    nativeSaveGeminiConfig({
      ...(trimmed ? { apiKey: trimmed } : {}),
      model: targetModel,
    }),
  ]);

  return {
    hasKey: Boolean(getSavedGeminiApiKeySync()),
    model: targetModel,
    keystoreBacked: nativeRes.keystoreBacked,
  };
}

export function clearGeminiApiKeySync(): void {
  keyMutationEpoch += 1;
  memoryApiKey = '';
  writeLocalStorageItem(GEMINI_KEY_STORAGE, '');
  void writeIdbSetting(IDB_KEY_RECORD, '');
  void nativeClearGeminiConfig();
}

export async function clearGeminiSettingsPersistent(): Promise<void> {
  keyMutationEpoch += 1;
  memoryApiKey = '';
  writeLocalStorageItem(GEMINI_KEY_STORAGE, '');
  const [idbCleared, nativeCleared] = await Promise.all([
    writeIdbSetting(IDB_KEY_RECORD, ''),
    nativeClearGeminiConfig(),
  ]);
  if (!idbCleared || !nativeCleared) {
    throw new Error(
      'Unable to delete the persisted Gemini API key from device storage. Please close other tabs or retry Clear Key.'
    );
  }
}

/**
 * Hydrates Gemini API settings from AndroidKeyStore (via TaitonAuth) -> IndexedDB -> localStorage.
 * Migrates any pre-existing localStorage-only key into AndroidKeyStore & IndexedDB automatically.
 */
export async function hydrateGeminiSettings(): Promise<HydratedGeminiSettings> {
  if (hydratePromise) return hydratePromise;
  const startEpoch = keyMutationEpoch;

  hydratePromise = (async () => {
    try {
      const [nativeCfg, idbKey, idbModel] = await Promise.all([
        nativeGetGeminiConfig(),
        readIdbSetting(IDB_KEY_RECORD),
        readIdbSetting(IDB_MODEL_RECORD),
      ]);

      const resolvedModel: TProGeminiModel =
        nativeCfg.model === TPRO_GEMINI_MODEL_ID ||
        idbModel === TPRO_GEMINI_MODEL_ID ||
        memoryModel === TPRO_GEMINI_MODEL_ID
          ? TPRO_GEMINI_MODEL_ID
          : TPRO_GEMINI_MODEL_ID;

      memoryModel = resolvedModel;
      writeLocalStorageItem(GEMINI_MODEL_STORAGE, resolvedModel);

      // Do not resurrect a cleared key if save/clear occurred while IDB/KeyStore read was in flight
      if (startEpoch !== keyMutationEpoch) {
        return {
          hasKey: Boolean(memoryApiKey),
          model: resolvedModel,
          keystoreBacked: nativeCfg.keystoreBacked,
        };
      }

      const lsKey = readLocalStorageItem(GEMINI_KEY_STORAGE);
      const resolvedKey =
        (nativeCfg.hasKey && nativeCfg.apiKey.trim()) ||
        idbKey ||
        lsKey ||
        memoryApiKey ||
        '';

      if (resolvedKey) {
        memoryApiKey = resolvedKey;
        if (lsKey !== resolvedKey) {
          writeLocalStorageItem(GEMINI_KEY_STORAGE, resolvedKey);
        }
        if (idbKey !== resolvedKey) {
          void writeIdbSetting(IDB_KEY_RECORD, resolvedKey);
        }
        // Automatically migrate pre-existing localStorage/IDB key into hardware AndroidKeyStore
        if (!nativeCfg.hasKey) {
          void nativeSaveGeminiConfig({ apiKey: resolvedKey, model: resolvedModel });
        }
      }

      return {
        hasKey: Boolean(resolvedKey),
        model: resolvedModel,
        keystoreBacked: nativeCfg.keystoreBacked,
      };
    } finally {
      hydratePromise = null;
    }
  })();

  return hydratePromise;
}
