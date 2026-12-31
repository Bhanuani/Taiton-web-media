import { registerPlugin } from '@capacitor/core';
import type { SupportedStorage } from '@supabase/supabase-js';
import { isNativeAndroid } from './capacitorBridge';

export interface CustomerUserProfile {
  id: string;
  fullName: string;
  email: string | null;
  mobileNumber: string | null;
  avatarUrl?: string | null;
}

export interface StoredCustomerSession {
  token: string;
  jti: string;
  expiresAtMs: number;
  user: CustomerUserProfile;
}

export interface AuthStorageState {
  session: StoredCustomerSession | null;
  hasAuthenticatedBefore: boolean;
  rememberMe: boolean;
  rememberedIdentifier: string;
  keystoreBacked: boolean;
}

interface TaitonAuthPluginInterface {
  getAuthState(): Promise<{
    hasToken: boolean;
    sessionJson: string;
    hasAuthenticatedBefore: boolean;
    rememberMe: boolean;
    rememberedIdentifier: string;
    keystoreBacked: boolean;
  }>;
  saveSession(options: {
    sessionJson: string;
    rememberMe: boolean;
    markAuthenticated?: boolean;
    identifierHint: string;
  }): Promise<{ saved: boolean; keystoreBacked: boolean }>;
  clearSession(options: { preserveReturningFlag: boolean }): Promise<{
    cleared: boolean;
    hasAuthenticatedBefore: boolean;
  }>;
  getGeminiConfig(): Promise<{
    hasKey: boolean;
    apiKey: string;
    model: string;
    keystoreBacked: boolean;
  }>;
  saveGeminiConfig(options: {
    apiKey?: string;
    model?: string;
  }): Promise<{
    saved: boolean;
    hasKey: boolean;
    model: string;
    keystoreBacked: boolean;
  }>;
  clearGeminiConfig(): Promise<{
    cleared: boolean;
    hasKey: boolean;
  }>;
}

const TaitonAuth = registerPlugin<TaitonAuthPluginInterface>('TaitonAuth');

const WEB_SESSION_KEY = 'taiton_customer_session_v1';
const WEB_RETURNING_KEY = 'taiton_customer_returning_v1';
const WEB_REMEMBER_KEY = 'taiton_customer_remember_v1';
const WEB_IDENTIFIER_HINT_KEY = 'taiton_customer_identifier_hint_v1';
const VAULT_ENVELOPE_TAG = 'taiton_sb_vault_v1';

interface AndroidVaultEnvelope {
  kind: typeof VAULT_ENVELOPE_TAG;
  kv: Record<string, string>;
}

const androidVaultMap = new Map<string, string>();
let androidHydratePromise: Promise<void> | null = null;
let androidHydrated = false;
let cachedAndroidMeta = {
  hasAuthenticatedBefore: false,
  rememberMe: true,
  rememberedIdentifier: '',
  keystoreBacked: false,
};

function parseSessionJson(raw: string | null | undefined): StoredCustomerSession | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredCustomerSession>;
    if (
      typeof parsed.token === 'string' &&
      parsed.token.length > 0 &&
      typeof parsed.jti === 'string' &&
      typeof parsed.expiresAtMs === 'number' &&
      parsed.user &&
      typeof parsed.user.id === 'string'
    ) {
      return parsed as StoredCustomerSession;
    }
    return null;
  } catch {
    return null;
  }
}

function deserializeAndroidVault(raw: string | null | undefined): void {
  androidVaultMap.clear();
  if (!raw || !raw.trim()) return;
  try {
    const parsed = JSON.parse(raw) as Partial<AndroidVaultEnvelope>;
    if (parsed && parsed.kind === VAULT_ENVELOPE_TAG && parsed.kv && typeof parsed.kv === 'object') {
      for (const [k, v] of Object.entries(parsed.kv)) {
        if (typeof v === 'string') {
          androidVaultMap.set(k, v);
        }
      }
    }
  } catch {
    // Ignore corrupted legacy non-Supabase payload
  }
}

async function persistAndroidVault(options?: {
  markAuthenticated?: boolean;
  rememberMe?: boolean;
  identifierHint?: string;
}): Promise<void> {
  if (!isNativeAndroid()) return;
  const entries = Object.fromEntries(androidVaultMap.entries());
  const keys = Object.keys(entries);
  if (keys.length === 0) {
    await TaitonAuth.clearSession({ preserveReturningFlag: true });
    return;
  }
  const hasRealToken = keys.some(
    (k) => k.endsWith('-auth-token') && !k.includes('code-verifier'),
  );
  const envelope: AndroidVaultEnvelope = {
    kind: VAULT_ENVELOPE_TAG,
    kv: entries,
  };
  const rememberPref = options?.rememberMe ?? cachedAndroidMeta.rememberMe;
  const hint = options?.identifierHint ?? cachedAndroidMeta.rememberedIdentifier;
  const markAuth = options?.markAuthenticated ?? hasRealToken;
  await TaitonAuth.saveSession({
    sessionJson: JSON.stringify(envelope),
    rememberMe: rememberPref,
    markAuthenticated: markAuth,
    identifierHint: rememberPref ? hint.trim() : '',
  });
  if (markAuth) {
    cachedAndroidMeta.hasAuthenticatedBefore = true;
  }
  cachedAndroidMeta.rememberMe = rememberPref;
  if (rememberPref && hint.trim()) {
    cachedAndroidMeta.rememberedIdentifier = hint.trim();
  }
}

export async function hydrateSecureAuthStorage(): Promise<void> {
  if (!isNativeAndroid()) return;
  if (androidHydrated) return;
  if (!androidHydratePromise) {
    androidHydratePromise = (async () => {
      try {
        const nativeState = await TaitonAuth.getAuthState();
        deserializeAndroidVault(nativeState.sessionJson);
        cachedAndroidMeta = {
          hasAuthenticatedBefore: Boolean(nativeState.hasAuthenticatedBefore),
          rememberMe: Boolean(nativeState.rememberMe),
          rememberedIdentifier: nativeState.rememberedIdentifier || '',
          keystoreBacked: Boolean(nativeState.keystoreBacked),
        };
      } catch {
        androidVaultMap.clear();
      } finally {
        androidHydrated = true;
      }
    })();
  }
  await androidHydratePromise;
}

export function createSupabaseAuthStorage(): SupportedStorage {
  return {
    async getItem(key: string): Promise<string | null> {
      if (isNativeAndroid()) {
        await hydrateSecureAuthStorage();
        return androidVaultMap.get(key) ?? null;
      }
      if (typeof window === 'undefined') return null;
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    async setItem(key: string, value: string): Promise<void> {
      if (isNativeAndroid()) {
        await hydrateSecureAuthStorage();
        androidVaultMap.set(key, value);
        const isVerifier = key.includes('code-verifier');
        await persistAndroidVault({ markAuthenticated: !isVerifier });
        return;
      }
      if (typeof window === 'undefined') return;
      try {
        window.localStorage.setItem(key, value);
        if (key.endsWith('-auth-token') && !key.includes('code-verifier')) {
          window.localStorage.setItem(WEB_RETURNING_KEY, 'true');
        }
      } catch {
        // Ignore storage errors
      }
    },
    async removeItem(key: string): Promise<void> {
      if (isNativeAndroid()) {
        await hydrateSecureAuthStorage();
        androidVaultMap.delete(key);
        await persistAndroidVault({ markAuthenticated: false });
        return;
      }
      if (typeof window === 'undefined') return;
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore storage errors
      }
    },
  };
}

export async function updateAuthRememberMetadata(options: {
  rememberMe: boolean;
  identifierHint: string;
  markAuthenticated?: boolean;
}): Promise<void> {
  if (isNativeAndroid()) {
    await hydrateSecureAuthStorage();
    cachedAndroidMeta.rememberMe = options.rememberMe;
    cachedAndroidMeta.rememberedIdentifier = options.rememberMe ? options.identifierHint.trim() : '';
    if (options.markAuthenticated) {
      cachedAndroidMeta.hasAuthenticatedBefore = true;
    }
    if (androidVaultMap.size > 0) {
      await persistAndroidVault({
        rememberMe: options.rememberMe,
        identifierHint: options.identifierHint,
        markAuthenticated: options.markAuthenticated ?? true,
      });
    }
    return;
  }

  if (typeof window !== 'undefined') {
    if (options.markAuthenticated ?? true) {
      window.localStorage?.setItem(WEB_RETURNING_KEY, 'true');
    }
    window.localStorage?.setItem(WEB_REMEMBER_KEY, options.rememberMe ? 'true' : 'false');
    if (options.rememberMe && options.identifierHint.trim()) {
      window.localStorage?.setItem(WEB_IDENTIFIER_HINT_KEY, options.identifierHint.trim());
    } else if (!options.rememberMe) {
      window.localStorage?.removeItem(WEB_IDENTIFIER_HINT_KEY);
    }
  }
}

export async function readSecureAuthState(): Promise<AuthStorageState> {
  if (isNativeAndroid()) {
    await hydrateSecureAuthStorage();
    return {
      session: null,
      hasAuthenticatedBefore: cachedAndroidMeta.hasAuthenticatedBefore,
      rememberMe: cachedAndroidMeta.rememberMe,
      rememberedIdentifier: cachedAndroidMeta.rememberedIdentifier,
      keystoreBacked: cachedAndroidMeta.keystoreBacked,
    };
  }

  const raw =
    (typeof window !== 'undefined' && window.localStorage?.getItem(WEB_SESSION_KEY)) ||
    (typeof window !== 'undefined' && window.sessionStorage?.getItem(WEB_SESSION_KEY)) ||
    null;
  const returning =
    typeof window !== 'undefined' && window.localStorage?.getItem(WEB_RETURNING_KEY) === 'true';
  const rememberPref =
    typeof window !== 'undefined' ? window.localStorage?.getItem(WEB_REMEMBER_KEY) !== 'false' : true;
  const hint =
    (typeof window !== 'undefined' && window.localStorage?.getItem(WEB_IDENTIFIER_HINT_KEY)) || '';

  return {
    session: parseSessionJson(raw),
    hasAuthenticatedBefore: returning,
    rememberMe: rememberPref,
    rememberedIdentifier: hint,
    keystoreBacked: false,
  };
}

export async function saveSecureAuthSession(
  session: StoredCustomerSession,
  options: { rememberMe: boolean; identifierHint: string },
): Promise<void> {
  await updateAuthRememberMetadata({
    rememberMe: options.rememberMe,
    identifierHint: options.identifierHint,
    markAuthenticated: Boolean(session.token),
  });
}

export async function clearSecureAuthSession(preserveReturningFlag = true): Promise<void> {
  androidVaultMap.clear();
  androidHydrated = true;

  if (isNativeAndroid()) {
    try {
      await TaitonAuth.clearSession({ preserveReturningFlag });
      cachedAndroidMeta.hasAuthenticatedBefore = preserveReturningFlag
        ? cachedAndroidMeta.hasAuthenticatedBefore
        : false;
      if (!preserveReturningFlag) {
        cachedAndroidMeta.rememberedIdentifier = '';
      }
    } catch {
      // ignore native clear errors
    }
    return;
  }

  if (typeof window !== 'undefined') {
    try {
      window.localStorage?.removeItem(WEB_SESSION_KEY);
      window.sessionStorage?.removeItem(WEB_SESSION_KEY);
      for (const k of Object.keys(window.localStorage || {})) {
        if (k.startsWith('sb-') && k.includes('-auth-token')) {
          window.localStorage.removeItem(k);
        }
      }
      if (!preserveReturningFlag) {
        window.localStorage?.removeItem(WEB_RETURNING_KEY);
        window.localStorage?.removeItem(WEB_IDENTIFIER_HINT_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }
}

export interface NativeGeminiConfig {
  hasKey: boolean;
  apiKey: string;
  model: string;
  keystoreBacked: boolean;
}

export async function nativeGetGeminiConfig(): Promise<NativeGeminiConfig> {
  if (!isNativeAndroid()) {
    return { hasKey: false, apiKey: '', model: '', keystoreBacked: false };
  }
  try {
    return await TaitonAuth.getGeminiConfig();
  } catch {
    return { hasKey: false, apiKey: '', model: '', keystoreBacked: false };
  }
}

export async function nativeSaveGeminiConfig(options: {
  apiKey?: string;
  model?: string;
}): Promise<{ saved: boolean; hasKey: boolean; keystoreBacked: boolean }> {
  if (!isNativeAndroid()) {
    return { saved: false, hasKey: false, keystoreBacked: false };
  }
  try {
    const res = await TaitonAuth.saveGeminiConfig(options);
    return {
      saved: Boolean(res.saved),
      hasKey: Boolean(res.hasKey),
      keystoreBacked: Boolean(res.keystoreBacked),
    };
  } catch {
    return { saved: false, hasKey: false, keystoreBacked: false };
  }
}

export async function nativeClearGeminiConfig(): Promise<boolean> {
  if (!isNativeAndroid()) return true;
  try {
    const res = await TaitonAuth.clearGeminiConfig();
    return Boolean(res.cleared);
  } catch {
    return false;
  }
}
