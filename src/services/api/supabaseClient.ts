import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { isNativeAndroid } from '../../native/capacitorBridge';
import { createSupabaseAuthStorage } from '../../native/taitonAuthBridge';

const envRecord = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

function readSupabaseConfig(): { url: string; publishableKey: string } | null {
  const url = (envRecord.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const publishableKey = (
    envRecord.VITE_SUPABASE_ANON_KEY ??
    envRecord.VITE_SUPABASE_PUBLISHABLE_KEY ??
    ''
  ).trim();

  if (!url || !publishableKey) return null;
  if (
    publishableKey === 'PASTE_PUBLISHABLE_KEY_HERE' ||
    publishableKey.startsWith('sb_secret_')
  ) {
    return null;
  }
  return { url, publishableKey };
}

let cachedClient: SupabaseClient | null = null;

export function isSupabaseAuthConfigured(): boolean {
  return readSupabaseConfig() !== null;
}

export function getSupabaseClient(): SupabaseClient {
  if (cachedClient) return cachedClient;
  const cfg = readSupabaseConfig();
  if (!cfg) {
    throw new Error(
      'Supabase authentication is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
    );
  }
  cachedClient = createClient(cfg.url, cfg.publishableKey, {
    auth: {
      storage: createSupabaseAuthStorage(),
      flowType: 'pkce',
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: !isNativeAndroid(),
    },
  });
  return cachedClient;
}
