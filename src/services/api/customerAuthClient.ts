import { Browser } from '@capacitor/browser';
import type { Session, User } from '@supabase/supabase-js';
import { isNativeAndroid } from '../../native/capacitorBridge';
import {
  clearSecureAuthSession,
  hydrateSecureAuthStorage,
  readSecureAuthState,
  updateAuthRememberMetadata,
  type AuthStorageState,
  type StoredCustomerSession,
} from '../../native/taitonAuthBridge';
import { getSupabaseClient, isSupabaseAuthConfigured } from './supabaseClient';

export const ANDROID_OAUTH_CALLBACK_URL = 'com.taiton.hardware://auth/callback';

export type AuthFailureCode =
  | 'BACKEND_UNCONFIGURED'
  | 'INVALID_INPUT'
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_NOT_CONFIRMED'
  | 'SESSION_EXPIRED'
  | 'SESSION_REVOKED'
  | 'RECOVERY_UNCONFIGURED'
  | 'OAUTH_CANCELLED'
  | 'NETWORK_ERROR';

export interface SessionValidationResult {
  authenticated: boolean;
  session: StoredCustomerSession | null;
  hasAuthenticatedBefore: boolean;
  isPasswordRecovery?: boolean;
  errorMessage?: string;
  reason?: AuthFailureCode;
}

export interface EmailRegistrationResult {
  email: string;
  session: StoredCustomerSession | null;
  requiresEmailVerification: boolean;
  message: string;
}

export interface OAuthCallbackOutcome {
  handled: boolean;
  session: StoredCustomerSession | null;
  isPasswordRecovery: boolean;
  errorMessage?: string;
}

const handledCallbackUrls = new Set<string>();

export function isCapacitorAndroidAuthLocked(): boolean {
  return import.meta.env.MODE === 'capacitor' || isNativeAndroid();
}

export function isAuthGateEnabled(): boolean {
  // Capacitor / Android builds must enforce mandatory authentication
  // regardless of Website-targeted VITE_AUTH_REQUIRED configuration.
  if (isCapacitorAndroidAuthLocked()) {
    return true;
  }
  const flag = import.meta.env.VITE_AUTH_REQUIRED;
  if (flag !== undefined && flag !== '') {
    return String(flag).trim().toLowerCase() === 'true';
  }
  return isSupabaseAuthConfigured();
}

export function isBackendAuthConfigured(): boolean {
  return isSupabaseAuthConfigured();
}

export function getOAuthRedirectUrl(): string {
  if (isNativeAndroid()) {
    return ANDROID_OAUTH_CALLBACK_URL;
  }
  if (typeof window === 'undefined') {
    return 'https://bhanuani.github.io/Taiton-web-media/';
  }
  const basePath = (
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.BASE_URL || '/'
  ).trim();
  const normalizedBase = basePath.startsWith('/') ? basePath : `/${basePath}`;
  const cleanBase = normalizedBase.endsWith('/') ? normalizedBase : `${normalizedBase}/`;
  return `${window.location.origin}${cleanBase}`;
}

export function validateEmailAddress(raw: string): {
  valid: boolean;
  normalized?: string;
  error?: string;
} {
  const value = raw.trim();
  if (!value) {
    return { valid: false, error: 'Enter your email address.' };
  }
  if (!value.includes('@') && /^\+?[\d\s()-]{8,}$/.test(value)) {
    return {
      valid: false,
      error: 'Mobile OTP sign-in is on hold. Please continue with Email or Google.',
    };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return { valid: false, error: 'Enter a valid email address.' };
  }
  return { valid: true, normalized: value.toLowerCase() };
}

/** Kept extensible (inactive) for future SMS OTP integration when mobile login is enabled. */
export const validateIdentifier = validateEmailAddress;

function mapSupabaseUser(user: User) {
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const fullName =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    (user.email ? user.email.split('@')[0] : 'TAITON Customer');
  const rawAvatar =
    (typeof meta.avatar_url === 'string' && meta.avatar_url.trim()) ||
    (typeof meta.picture === 'string' && meta.picture.trim()) ||
    null;
  return {
    id: user.id,
    fullName,
    email: user.email ?? null,
    mobileNumber: user.phone || null,
    avatarUrl: rawAvatar,
  };
}

export function mapSupabaseSession(session: Session): StoredCustomerSession {
  const expiresAtMs = session.expires_at
    ? session.expires_at * 1000
    : Date.now() + (session.expires_in ?? 3600) * 1000;
  return {
    token: session.access_token,
    jti: session.user.id,
    expiresAtMs,
    user: mapSupabaseUser(session.user),
  };
}

function mapSupabaseAuthError(err: unknown, fallback: string): Error & { code?: AuthFailureCode } {
  const rawMsg =
    err && typeof err === 'object' && 'message' in err && typeof (err as { message?: unknown }).message === 'string'
      ? (err as { message: string }).message
      : fallback;
  const lower = rawMsg.toLowerCase();

  if (
    lower.includes('failed to fetch') ||
    lower.includes('network') ||
    lower.includes('fetch') ||
    lower.includes('timeout')
  ) {
    return Object.assign(
      new Error('Unable to reach authentication server. Check your internet connection.'),
      { code: 'NETWORK_ERROR' as AuthFailureCode },
    );
  }
  if (lower.includes('email not confirmed')) {
    return Object.assign(
      new Error('Please verify your email address from the confirmation link before signing in.'),
      { code: 'EMAIL_NOT_CONFIRMED' as AuthFailureCode },
    );
  }
  if (lower.includes('invalid login credentials') || lower.includes('invalid credentials')) {
    return Object.assign(new Error('Incorrect email or password.'), {
      code: 'INVALID_CREDENTIALS' as AuthFailureCode,
    });
  }
  return new Error(rawMsg || fallback);
}

export async function loadInitialAuthState(): Promise<AuthStorageState> {
  await hydrateSecureAuthStorage();
  return readSecureAuthState();
}

export function consumeWebUrlAuthParams(): {
  isPasswordRecovery: boolean;
  errorMessage: string | null;
} {
  if (typeof window === 'undefined' || isNativeAndroid()) {
    return { isPasswordRecovery: false, errorMessage: null };
  }
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const hashStr = window.location.hash.startsWith('#')
      ? window.location.hash.slice(1)
      : window.location.hash;
    const hashParams = new URLSearchParams(hashStr);
    const errDesc =
      searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      searchParams.get('error') ||
      hashParams.get('error');
    const type = searchParams.get('type') || hashParams.get('type');
    const isPasswordRecovery = type === 'recovery';

    if (errDesc) {
      const cleanUrl = `${window.location.pathname}${isPasswordRecovery ? '' : ''}`;
      window.history.replaceState(null, '', cleanUrl);
    }
    return {
      isPasswordRecovery,
      errorMessage: errDesc ? decodeURIComponent(errDesc.replace(/\+/g, ' ')) : null,
    };
  } catch {
    return { isPasswordRecovery: false, errorMessage: null };
  }
}

export async function validateStoredCustomerSession(
  preloadedState?: AuthStorageState,
  options?: {
    deferRemoteUserCheck?: boolean;
    onBackgroundSessionInvalidated?: (errorMessage: string) => void;
  },
): Promise<SessionValidationResult> {
  if (!preloadedState) {
    await hydrateSecureAuthStorage();
  }
  const state = preloadedState ?? (await readSecureAuthState());

  if (!isSupabaseAuthConfigured()) {
    return {
      authenticated: false,
      session: null,
      hasAuthenticatedBefore: state.hasAuthenticatedBefore,
      reason: 'BACKEND_UNCONFIGURED',
      errorMessage: 'Supabase configuration missing.',
    };
  }

  const supabase = getSupabaseClient();
  const urlNotice = consumeWebUrlAuthParams();

  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      return {
        authenticated: false,
        session: null,
        hasAuthenticatedBefore: state.hasAuthenticatedBefore,
        reason: 'SESSION_EXPIRED',
        errorMessage: urlNotice.errorMessage || mapSupabaseAuthError(error, 'Session expired.').message,
      };
    }

    let activeSession = data.session;
    if (!activeSession) {
      return {
        authenticated: false,
        session: null,
        hasAuthenticatedBefore: state.hasAuthenticatedBefore,
        errorMessage: urlNotice.errorMessage || undefined,
      };
    }

    const expiresAtMs = (activeSession.expires_at ?? 0) * 1000;
    const needsRefresh = expiresAtMs > 0 && expiresAtMs - Date.now() < 60_000;
    if (needsRefresh) {
      const { data: refreshed, error: refreshErr } = await supabase.auth.refreshSession();
      if (!refreshErr && refreshed.session) {
        activeSession = refreshed.session;
      } else if (refreshErr && refreshErr.status && refreshErr.status >= 400 && refreshErr.status < 500) {
        await supabase.auth.signOut({ scope: 'local' });
        await clearSecureAuthSession(true);
        return {
          authenticated: false,
          session: null,
          hasAuthenticatedBefore: true,
          reason: 'SESSION_EXPIRED',
          errorMessage: 'Your session expired. Please sign in again.',
        };
      }
    }

    // Verify user against server when online, without failing offline startup if JWT is still valid.
    // On cold native launch, run the remote revocation check asynchronously right after local/refresh
    // validation so splash does not stall ~1.4s on HTTPS latency before starting the reveal.
    const verifiedLocalSession = activeSession;
    const verifyRemoteUser = async (): Promise<SessionValidationResult | null> => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return null;
      }
      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr && userErr.status && (userErr.status === 401 || userErr.status === 403)) {
        await supabase.auth.signOut({ scope: 'local' });
        await clearSecureAuthSession(true);
        const revokedMsg = 'Your session expired or was signed out. Please sign in again.';
        options?.onBackgroundSessionInvalidated?.(revokedMsg);
        return {
          authenticated: false,
          session: null,
          hasAuthenticatedBefore: true,
          reason: 'SESSION_REVOKED',
          errorMessage: revokedMsg,
        };
      }
      if (userData?.user) {
        activeSession = { ...verifiedLocalSession, user: userData.user };
      }
      return null;
    };

    if (options?.deferRemoteUserCheck) {
      void verifyRemoteUser().catch(() => undefined);
    } else {
      const revokedResult = await verifyRemoteUser();
      if (revokedResult) {
        return revokedResult;
      }
    }

    const mapped = mapSupabaseSession(activeSession);
    await updateAuthRememberMetadata({
      rememberMe: state.rememberMe,
      identifierHint: mapped.user.email || state.rememberedIdentifier,
      markAuthenticated: true,
    });

    return {
      authenticated: true,
      session: mapped,
      hasAuthenticatedBefore: true,
      isPasswordRecovery: urlNotice.isPasswordRecovery,
    };
  } catch (err) {
    return {
      authenticated: false,
      session: null,
      hasAuthenticatedBefore: state.hasAuthenticatedBefore,
      reason: 'NETWORK_ERROR',
      errorMessage: urlNotice.errorMessage || mapSupabaseAuthError(err, 'Unable to verify session.').message,
    };
  }
}

export async function loginCustomer(params: {
  identifier: string;
  password: string;
  rememberMe: boolean;
}): Promise<StoredCustomerSession> {
  const emailCheck = validateEmailAddress(params.identifier);
  if (!emailCheck.valid || !emailCheck.normalized) {
    throw Object.assign(new Error(emailCheck.error || 'Enter a valid email address.'), {
      code: 'INVALID_INPUT' as AuthFailureCode,
    });
  }
  if (!params.password) {
    throw Object.assign(new Error('Please enter your password.'), {
      code: 'INVALID_INPUT' as AuthFailureCode,
    });
  }

  const supabase = getSupabaseClient();
  await updateAuthRememberMetadata({
    rememberMe: params.rememberMe,
    identifierHint: emailCheck.normalized,
    markAuthenticated: false,
  });

  const { data, error } = await supabase.auth.signInWithPassword({
    email: emailCheck.normalized,
    password: params.password,
  });

  if (error || !data.session) {
    throw mapSupabaseAuthError(error, 'Incorrect email or password.');
  }

  await updateAuthRememberMetadata({
    rememberMe: params.rememberMe,
    identifierHint: emailCheck.normalized,
    markAuthenticated: true,
  });

  return mapSupabaseSession(data.session);
}

export async function registerCustomerWithEmail(params: {
  fullName: string;
  email: string;
  password: string;
  rememberMe?: boolean;
}): Promise<EmailRegistrationResult> {
  const emailCheck = validateEmailAddress(params.email);
  if (!emailCheck.valid || !emailCheck.normalized) {
    throw Object.assign(new Error(emailCheck.error || 'Enter a valid email address.'), {
      code: 'INVALID_INPUT' as AuthFailureCode,
    });
  }
  if (params.password.length < 8) {
    throw Object.assign(new Error('Password must be at least 8 characters.'), {
      code: 'INVALID_INPUT' as AuthFailureCode,
    });
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.signUp({
    email: emailCheck.normalized,
    password: params.password,
    options: {
      emailRedirectTo: getOAuthRedirectUrl(),
      data: params.fullName.trim() ? { full_name: params.fullName.trim() } : undefined,
    },
  });

  if (error) {
    throw mapSupabaseAuthError(error, 'Unable to create account.');
  }

  if (data.session) {
    await updateAuthRememberMetadata({
      rememberMe: params.rememberMe ?? true,
      identifierHint: emailCheck.normalized,
      markAuthenticated: true,
    });
    return {
      email: emailCheck.normalized,
      session: mapSupabaseSession(data.session),
      requiresEmailVerification: false,
      message: 'Account created and signed in.',
    };
  }

  return {
    email: emailCheck.normalized,
    session: null,
    requiresEmailVerification: true,
    message: `Verification email sent to ${emailCheck.normalized}. Open the link in your inbox to verify your account, then sign in.`,
  };
}

export async function resendCustomerVerificationEmail(email: string): Promise<string> {
  const emailCheck = validateEmailAddress(email);
  if (!emailCheck.valid || !emailCheck.normalized) {
    throw new Error(emailCheck.error || 'Enter a valid email address.');
  }
  const supabase = getSupabaseClient();
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: emailCheck.normalized,
    options: {
      emailRedirectTo: getOAuthRedirectUrl(),
    },
  });
  if (error) {
    throw mapSupabaseAuthError(error, 'Unable to resend verification email.');
  }
  return `Verification email re-sent to ${emailCheck.normalized}.`;
}

const PENDING_OAUTH_REVEAL_KEY = 'taiton_pending_oauth_reveal_v1';

export function markPendingOAuthReveal(): void {
  try {
    window.sessionStorage.setItem(PENDING_OAUTH_REVEAL_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

export function clearPendingOAuthReveal(): void {
  try {
    window.sessionStorage.removeItem(PENDING_OAUTH_REVEAL_KEY);
  } catch {
    // ignore storage errors
  }
}

export function consumePendingOAuthReveal(): boolean {
  try {
    const hasPending = window.sessionStorage.getItem(PENDING_OAUTH_REVEAL_KEY) === '1';
    if (hasPending) {
      window.sessionStorage.removeItem(PENDING_OAUTH_REVEAL_KEY);
    }
    return hasPending;
  } catch {
    return false;
  }
}

export async function signInWithGoogleOAuth(): Promise<{ redirectedExternal: boolean }> {
  const supabase = getSupabaseClient();
  const redirectTo = getOAuthRedirectUrl();
  markPendingOAuthReveal();

  if (isNativeAndroid()) {
    await hydrateSecureAuthStorage();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });
    if (error || !data?.url) {
      clearPendingOAuthReveal();
      throw mapSupabaseAuthError(error, 'Unable to start Google sign-in.');
    }
    try {
      await Browser.open({ url: data.url });
    } catch (openErr) {
      clearPendingOAuthReveal();
      throw openErr;
    }
    return { redirectedExternal: true };
  }

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: {
        prompt: 'select_account',
      },
    },
  });
  if (error) {
    clearPendingOAuthReveal();
    throw mapSupabaseAuthError(error, 'Unable to start Google sign-in.');
  }
  return { redirectedExternal: false };
}

export async function handleAndroidOAuthCallbackUrl(url: string): Promise<OAuthCallbackOutcome> {
  if (!url || !url.startsWith(ANDROID_OAUTH_CALLBACK_URL)) {
    return { handled: false, session: null, isPasswordRecovery: false };
  }
  if (handledCallbackUrls.has(url)) {
    return { handled: true, session: null, isPasswordRecovery: false };
  }
  handledCallbackUrls.add(url);

  try {
    await Browser.close();
  } catch {
    // Browser tab may already be closed
  }

  await hydrateSecureAuthStorage();
  const supabase = getSupabaseClient();

  try {
    const parsed = new URL(url);
    const query = parsed.searchParams;
    const hashStr = parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.hash;
    const hash = new URLSearchParams(hashStr);

    const errDesc =
      query.get('error_description') ||
      hash.get('error_description') ||
      query.get('error') ||
      hash.get('error');
    if (errDesc) {
      return {
        handled: true,
        session: null,
        isPasswordRecovery: false,
        errorMessage: decodeURIComponent(errDesc.replace(/\+/g, ' ')),
      };
    }

    const type = query.get('type') || hash.get('type');
    const isPasswordRecovery = type === 'recovery';
    const code = query.get('code');
    const accessToken = hash.get('access_token');
    const refreshToken = hash.get('refresh_token');

    if (code) {
      const { error: exErr } = await supabase.auth.exchangeCodeForSession(code);
      if (exErr) {
        return {
          handled: true,
          session: null,
          isPasswordRecovery: false,
          errorMessage: mapSupabaseAuthError(exErr, 'Google OAuth code exchange failed.').message,
        };
      }
    } else if (accessToken && refreshToken) {
      const { error: setErr } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (setErr) {
        return {
          handled: true,
          session: null,
          isPasswordRecovery: false,
          errorMessage: mapSupabaseAuthError(setErr, 'Unable to establish session from callback.').message,
        };
      }
    } else {
      return {
        handled: true,
        session: null,
        isPasswordRecovery: false,
        errorMessage: 'Authentication callback did not contain a session code.',
      };
    }

    // Explicitly verify session was persisted & established (never assume redirect = session)
    const { data: verifyData, error: verifyErr } = await supabase.auth.getSession();
    if (verifyErr || !verifyData.session?.user) {
      return {
        handled: true,
        session: null,
        isPasswordRecovery: false,
        errorMessage: 'Session verification failed after OAuth callback. Please try again.',
      };
    }

    const mapped = mapSupabaseSession(verifyData.session);
    const metaState = await readSecureAuthState();
    await updateAuthRememberMetadata({
      rememberMe: metaState.rememberMe,
      identifierHint: mapped.user.email || metaState.rememberedIdentifier,
      markAuthenticated: !isPasswordRecovery,
    });

    return {
      handled: true,
      session: mapped,
      isPasswordRecovery,
    };
  } catch (err) {
    return {
      handled: true,
      session: null,
      isPasswordRecovery: false,
      errorMessage: mapSupabaseAuthError(err, 'Failed to process authentication callback.').message,
    };
  }
}

export async function requestCustomerPasswordReset(identifier: string): Promise<{
  channel: 'email';
  message: string;
}> {
  const emailCheck = validateEmailAddress(identifier);
  if (!emailCheck.valid || !emailCheck.normalized) {
    throw Object.assign(new Error(emailCheck.error || 'Enter your registered email address.'), {
      code: 'INVALID_INPUT' as AuthFailureCode,
    });
  }

  const supabase = getSupabaseClient();
  const { error } = await supabase.auth.resetPasswordForEmail(emailCheck.normalized, {
    redirectTo: getOAuthRedirectUrl(),
  });
  if (error) {
    throw mapSupabaseAuthError(error, 'Unable to send password reset email.');
  }
  return {
    channel: 'email',
    message: `Password reset link sent to ${emailCheck.normalized}. Open the link in your email to set a new password.`,
  };
}

export async function updateCustomerPassword(newPassword: string): Promise<StoredCustomerSession> {
  if (newPassword.length < 8) {
    throw new Error('New password must be at least 8 characters.');
  }
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.updateUser({
    password: newPassword,
  });
  if (error || !data.user) {
    throw mapSupabaseAuthError(error, 'Unable to update password.');
  }
  const { data: sessionData, error: sErr } = await supabase.auth.getSession();
  if (sErr || !sessionData.session) {
    throw new Error('Password updated. Please sign in with your new password.');
  }
  const mapped = mapSupabaseSession(sessionData.session);
  await updateAuthRememberMetadata({
    rememberMe: true,
    identifierHint: mapped.user.email || '',
    markAuthenticated: true,
  });
  return mapped;
}

export async function logoutCustomer(): Promise<{
  localCleared: true;
  serverRevoked: boolean;
}> {
  let serverRevoked = false;
  if (isSupabaseAuthConfigured()) {
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.auth.signOut();
      serverRevoked = !error;
    } catch {
      serverRevoked = false;
    }
  }
  clearPendingOAuthReveal();
  await clearSecureAuthSession(true);
  return { localCleared: true, serverRevoked };
}

export function subscribeToAuthStateChanges(handlers: {
  onSession: (
    session: StoredCustomerSession,
    event: 'SIGNED_IN' | 'TOKEN_REFRESHED' | 'USER_UPDATED',
  ) => void;
  onPasswordRecovery: () => void;
  onSignedOut: () => void;
}): () => void {
  if (!isSupabaseAuthConfigured()) return () => {};
  const supabase = getSupabaseClient();
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
      handlers.onPasswordRecovery();
      return;
    }
    if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') && session) {
      handlers.onSession(mapSupabaseSession(session), event);
      return;
    }
    if (event === 'SIGNED_OUT') {
      handlers.onSignedOut();
    }
  });
  return () => {
    data.subscription.unsubscribe();
  };
}
