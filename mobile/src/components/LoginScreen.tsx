import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Browser } from '@capacitor/browser';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  MailCheck,
  Moon,
  Sun,
  User,
} from 'lucide-react';
import taitonLogoImg from '../assets/taiton-logo.png';
import { isNativeAndroid } from '../native/capacitorBridge';
import type { StoredCustomerSession } from '../native/taitonAuthBridge';
import {
  loginCustomer,
  registerCustomerWithEmail,
  requestCustomerPasswordReset,
  resendCustomerVerificationEmail,
  signInWithGoogleOAuth,
  updateCustomerPassword,
  validateEmailAddress,
} from '../services/api/customerAuthClient';

export interface LoginScreenProps {
  isReturningUser: boolean;
  initialRememberMe?: boolean;
  initialIdentifier?: string;
  initialView?: 'login' | 'reset';
  statusBanner?: string | null;
  onAuthenticated: (session: StoredCustomerSession) => void;
  onCancelPasswordRecovery?: () => void;
  onDismissPreview?: () => void;
}

type ScreenView = 'login' | 'register' | 'verify-email' | 'forgot' | 'reset';

const LOGIN_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const LOGIN_INPUT_SHELL_CLASS =
  'group relative flex h-[52px] w-full items-center rounded-[14px] border border-[#D6D6D6] bg-[#FAFAFC] px-4 transition-[border-color,background-color] duration-150 ease-out focus-within:border-[#0066CC] focus-within:bg-[#FFFFFF]';

function LoginInputField({ children }: { children: ReactNode }) {
  return (
    <div className={LOGIN_INPUT_SHELL_CLASS}>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[14px] border border-[#0066CC]/35 opacity-0 transition-opacity duration-150 ease-out group-focus-within:opacity-100"
      />
      {children}
    </div>
  );
}

function GoogleMarkIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.01h3.89c2.28-2.1 3.53-5.19 3.53-8.88Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.89-3.01c-1.08.72-2.46 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.3 14.29A7.2 7.2 0 0 1 4.92 12c0-.8.14-1.57.38-2.29V6.61H1.28A12 12 0 0 0 0 12c0 1.93.46 3.76 1.28 5.39l4.02-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4.02 3.1c.94-2.84 3.58-4.95 6.7-4.95Z"
      />
    </svg>
  );
}

export function LoginScreen({
  isReturningUser,
  initialRememberMe = true,
  initialIdentifier = '',
  initialView = 'login',
  statusBanner = null,
  onAuthenticated,
  onCancelPasswordRecovery,
  onDismissPreview,
}: LoginScreenProps) {
  const shouldReduceMotion = useReducedMotion();
  const isAndroid = isNativeAndroid();
  const enableLoginAnim = isAndroid && !shouldReduceMotion;
  const tapButtonConfig = enableLoginAnim ? { scale: 0.97 } : undefined;
  const [view, setView] = useState<ScreenView>(initialView);
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(initialRememberMe);
  const [nightAccent, setNightAccent] = useState(false);

  const [registerName, setRegisterName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');

  const [resetIdentifier, setResetIdentifier] = useState(initialIdentifier);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [resendNeedsAction, setResendNeedsAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(statusBanner);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Pre-warm Valmora 3D reveal shaders & textures incrementally while user interacts with Login
  useEffect(() => {
    let cancelWarm: (() => void) | undefined;
    let cancelled = false;
    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      void import('./valmora/valmoraPrewarm').then((m) => {
        if (!cancelled) {
          cancelWarm = m.scheduleValmoraIdlePrewarm();
        }
      });
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      cancelWarm?.();
    };
  }, []);

  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  useEffect(() => {
    if (statusBanner) {
      setErrorMsg(statusBanner);
      setGoogleSubmitting(false);
    }
  }, [statusBanner]);

  useEffect(() => {
    if (!isNativeAndroid()) return;
    let handle: { remove: () => Promise<void> } | null = null;
    void Browser.addListener('browserFinished', () => {
      setGoogleSubmitting(false);
    }).then((listener) => {
      handle = listener;
    });
    return () => {
      void handle?.remove();
    };
  }, []);

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || googleSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setResendNeedsAction(null);

    const check = validateEmailAddress(identifier);
    if (!check.valid || !check.normalized) {
      setErrorMsg(check.error || 'Enter a valid email address.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const session = await loginCustomer({
        identifier: check.normalized,
        password,
        rememberMe,
      });
      setPassword('');
      onAuthenticated(session);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? (err as { code?: string }).code
          : undefined;
      if (code === 'EMAIL_NOT_CONFIRMED') {
        setResendNeedsAction(check.normalized);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Sign in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (submitting || googleSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setResendNeedsAction(null);
    setGoogleSubmitting(true);
    try {
      const { redirectedExternal } = await signInWithGoogleOAuth();
      if (!redirectedExternal && !isNativeAndroid()) {
        // Web OAuth navigates browser directly; keep loading indicator active until page leaves
        return;
      }
    } catch (err) {
      setGoogleSubmitting(false);
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in could not be started.');
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || googleSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const check = validateEmailAddress(registerEmail);
    if (!check.valid || !check.normalized) {
      setErrorMsg(check.error || 'Enter a valid email address.');
      return;
    }
    if (registerPassword.length < 8) {
      setErrorMsg('Password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await registerCustomerWithEmail({
        fullName: registerName,
        email: check.normalized,
        password: registerPassword,
        rememberMe,
      });
      setRegisterPassword('');
      if (result.session) {
        onAuthenticated(result.session);
        return;
      }
      setPendingEmail(result.email);
      setIdentifier(result.email);
      setSuccessMsg(result.message);
      setView('verify-email');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async (targetEmail: string) => {
    if (submitting || googleSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const msg = await resendCustomerVerificationEmail(targetEmail);
      setResendNeedsAction(null);
      setSuccessMsg(msg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to resend verification email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || googleSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const check = validateEmailAddress(resetIdentifier);
    if (!check.valid || !check.normalized) {
      setErrorMsg(check.error || 'Enter a valid registered email address.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await requestCustomerPasswordReset(check.normalized);
      setSuccessMsg(result.message);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to send password reset email.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetConfirm = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || googleSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (newPassword.length < 8) {
      setErrorMsg('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const session = await updateCustomerPassword(newPassword);
      setNewPassword('');
      setConfirmNewPassword('');
      onAuthenticated(session);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  const primaryHeading = isReturningUser ? 'Welcome Back' : 'CONNECT WITH TAITON';

  const headingText =
    view === 'login'
      ? primaryHeading
      : view === 'register'
        ? 'Create Account'
        : view === 'verify-email'
          ? 'Verify Your Email'
          : view === 'forgot'
            ? 'Reset Password'
            : 'Set New Password';

  const subtitleText =
    view === 'login'
      ? 'Sign in to continue'
      : view === 'register'
        ? 'Register with email'
        : view === 'verify-email'
          ? 'Confirm your inbox link'
          : view === 'forgot'
            ? 'Enter registered email'
            : 'Create a strong password';

  return (
    <div
      data-testid="taiton-login-screen"
      data-login-mode={isReturningUser ? 'returning' : 'first-time'}
      className={`relative flex h-[100dvh] max-h-[100dvh] w-full flex-col items-center justify-between overflow-hidden overscroll-none px-6 pb-[max(1.5rem,var(--cap-safe-bottom,20px))] pt-[max(3.5rem,calc(var(--cap-safe-top,28px)+2rem))] transition-colors duration-300 ${
        nightAccent ? 'bg-[#F5F5F7]' : 'bg-[#FFFFFF]'
      }`}
    >
      {/* Top-Right Surface Contrast Toggle & Preview Dismiss */}
      <div className="fixed right-5 top-[max(1rem,calc(var(--cap-safe-top,24px)+0.55rem))] z-20 flex items-center gap-2">
        {onDismissPreview && (
          <motion.button
            type="button"
            whileTap={enableLoginAnim ? { scale: 0.94 } : undefined}
            transition={{ duration: 0.12, ease: LOGIN_EASE }}
            onClick={onDismissPreview}
            className="rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-3 py-2 text-[11px] font-semibold text-[#1D1D1F] active:scale-95"
          >
            Close Preview
          </motion.button>
        )}
        <motion.button
          type="button"
          whileTap={enableLoginAnim ? { scale: 0.92 } : undefined}
          transition={{ duration: 0.12, ease: LOGIN_EASE }}
          onClick={() => setNightAccent((prev) => !prev)}
          aria-label="Toggle login background surface"
          className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-[#D6D6D6] bg-[#F5F5F7] text-[#1D1D1F] transition-colors duration-150 active:scale-95"
        >
          {nightAccent ? (
            <Sun className="h-[17px] w-[17px] text-[#0066CC]" />
          ) : (
            <Moon className="h-[17px] w-[17px] text-[#707070]" />
          )}
        </motion.button>
      </div>

      {/* Main Centered Auth Card Stack */}
      <div className="relative z-10 flex w-full max-w-[336px] flex-1 flex-col items-center justify-center pb-6 pt-2">
        {/* Centered Squircle Logo Container */}
        <motion.div
          data-testid="login-logo-card"
          initial={enableLoginAnim ? { opacity: 0.25, scale: 0.94, y: 10 } : false}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={enableLoginAnim ? { duration: 0.28, ease: LOGIN_EASE } : { duration: 0 }}
          className="relative flex h-[96px] w-[96px] items-center justify-center rounded-[24px] border border-[#D6D6D6] bg-[#FFFFFF] shadow-[0_4px_16px_rgba(29,29,31,0.06)]"
        >
          {/* Exact Original TAITON Triangle T Slice */}
          <span className="relative block aspect-[260/282] h-[58px] shrink-0 overflow-hidden">
            <img
              src={taitonLogoImg}
              alt="TAITON Logo"
              className="h-full w-auto max-w-none select-none object-left object-contain"
            />
          </span>
        </motion.div>

        {/* Heading & Subtitle */}
        <motion.div
          initial={enableLoginAnim ? { opacity: 0.15, y: 12 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={
            enableLoginAnim
              ? { duration: 0.28, delay: 0.03, ease: LOGIN_EASE }
              : { duration: 0 }
          }
          className="w-full"
        >
          <h1 className="mt-6 text-center font-display text-[28px] font-semibold leading-tight tracking-[-0.02em] text-[#1D1D1F]">
            {headingText}
          </h1>
          <p className="mt-1.5 text-center text-[13px] font-normal tracking-[0.04em] text-[#707070]">
            {subtitleText}
          </p>
        </motion.div>

        {/* Feedback Banner */}
        {errorMsg && (
          <motion.div
            role="alert"
            initial={enableLoginAnim ? { opacity: 0, y: 6 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: enableLoginAnim ? 0.16 : 0, ease: LOGIN_EASE }}
            className="mt-4 flex w-full flex-col gap-1.5 rounded-2xl border border-red-300/75 bg-red-50/95 px-3.5 py-2.5 text-xs leading-snug text-red-900 shadow-sm backdrop-blur-md"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{errorMsg}</span>
            </div>
            {resendNeedsAction && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleResendVerification(resendNeedsAction)}
                className="self-start pl-6 font-semibold text-[#0B0B0C] underline"
              >
                Resend verification link
              </button>
            )}
          </motion.div>
        )}
        {successMsg && (
          <motion.div
            role="status"
            initial={enableLoginAnim ? { opacity: 0, y: 6 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: enableLoginAnim ? 0.16 : 0, ease: LOGIN_EASE }}
            className="mt-4 flex w-full items-start gap-2 rounded-2xl border border-emerald-300/75 bg-emerald-50/90 px-3.5 py-2.5 text-xs leading-snug text-emerald-950 shadow-sm backdrop-blur-md"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </motion.div>
        )}

        <motion.div
          key={view}
          data-testid="login-form-card"
          initial={enableLoginAnim ? { opacity: 0.12, y: 14, scale: 0.985 } : false}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={
            enableLoginAnim
              ? { duration: 0.28, delay: 0.04, ease: LOGIN_EASE }
              : { duration: 0 }
          }
          className="w-full"
        >
        {/* VIEW 1: LOGIN FORM */}
        {view === 'login' && (
          <form onSubmit={handleLoginSubmit} noValidate className="mt-6 w-full space-y-3.5">
            {/* Email Pill */}
            <LoginInputField>
              <User className="mr-3 h-[18px] w-[18px] shrink-0 text-[#86868B]" strokeWidth={1.85} />
              <input
                type="email"
                inputMode="email"
                autoComplete="username"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                  if (resendNeedsAction) setResendNeedsAction(null);
                }}
                placeholder="Email Address"
                aria-label="Email Address"
                className="h-full w-full bg-transparent text-[15px] font-normal text-[#1D1D1F] placeholder-[#86868B] outline-none"
              />
            </LoginInputField>

            {/* Password Pill with Show / Hide Control */}
            <LoginInputField>
              <Lock className="mr-3 h-[18px] w-[18px] shrink-0 text-[#86868B]" strokeWidth={1.85} />
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Password"
                aria-label="Password"
                className="h-full w-full bg-transparent pr-2 text-[15px] font-normal text-[#1D1D1F] placeholder-[#86868B] outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#707070] transition-colors duration-150 hover:bg-[#E6E6E8] active:scale-95"
              >
                {showPassword ? (
                  <Eye className="h-[18px] w-[18px]" strokeWidth={1.85} />
                ) : (
                  <EyeOff className="h-[18px] w-[18px]" strokeWidth={1.85} />
                )}
              </button>
            </LoginInputField>

            {/* Remember Me & Forgot Password Row */}
            <div className="flex items-center justify-between px-1 pt-0.5 text-[13px]">
              <button
                type="button"
                role="checkbox"
                aria-checked={rememberMe}
                onClick={() => setRememberMe((prev) => !prev)}
                className="flex items-center gap-2 font-medium text-[#1D1D1F] select-none"
              >
                <span
                  className={`flex h-[18px] w-[18px] items-center justify-center rounded-[5px] border transition-colors duration-150 ${
                    rememberMe
                      ? 'border-[#0066CC] bg-[#0066CC] text-[#FFFFFF]'
                      : 'border-[#D6D6D6] bg-[#FFFFFF] text-transparent'
                  }`}
                >
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
                <span>Remember Me</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  setResendNeedsAction(null);
                  setResetIdentifier(identifier);
                  setView('forgot');
                }}
                className="font-medium text-[#0066CC] transition-colors duration-150 hover:text-[#0071E3] active:scale-[0.98]"
              >
                Forgot Password?
              </button>
            </div>

            {/* Primary Login Button */}
            <div className="pt-2">
              <motion.button
                type="submit"
                data-testid="login-submit-btn"
                disabled={submitting || googleSubmitting}
                whileTap={!submitting && !googleSubmitting ? tapButtonConfig : undefined}
                transition={{ duration: 0.12, ease: LOGIN_EASE }}
                className="group relative flex h-[52px] w-full items-center justify-center rounded-full bg-[#0066CC] px-6 text-[16px] font-semibold text-[#FFFFFF] transition-colors duration-150 hover:bg-[#0071E3] active:scale-[0.985] disabled:opacity-75"
              >
                <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
                <span className="absolute right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFFFF]/15">
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                  ) : (
                    <ArrowRight className="h-4 w-4 text-[#FFFFFF] transition-transform duration-150 group-hover:translate-x-0.5" />
                  )}
                </span>
              </motion.button>
            </div>

            {/* OR CONTINUE WITH + Google OAuth Pill */}
            <div className="pt-2">
              <div className="flex items-center gap-3 px-2 py-1">
                <span className="h-px flex-1 bg-[#D6D6D6]" />
                <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#86868B]">
                  Or continue with
                </span>
                <span className="h-px flex-1 bg-[#D6D6D6]" />
              </div>

              <motion.button
                type="button"
                data-testid="google-oauth-btn"
                disabled={submitting || googleSubmitting}
                whileTap={!submitting && !googleSubmitting ? tapButtonConfig : undefined}
                transition={{ duration: 0.12, ease: LOGIN_EASE }}
                onClick={() => void handleGoogleLogin()}
                className="mt-2.5 flex h-[50px] w-full items-center justify-center gap-2.5 rounded-full border border-[#D6D6D6] bg-[#FFFFFF] px-5 text-[14px] font-medium text-[#1D1D1F] transition-colors duration-150 hover:bg-[#F5F5F7] active:scale-[0.985] disabled:opacity-70"
              >
                {googleSubmitting ? (
                  <Loader2 className="h-[18px] w-[18px] animate-spin text-[#0066CC]" />
                ) : (
                  <GoogleMarkIcon />
                )}
                <span>{googleSubmitting ? 'Connecting to Google...' : 'Continue with Google'}</span>
              </motion.button>

              <div className="mt-3.5 text-center text-[13px] text-[#707070]">
                <span>New to TAITON? </span>
                <button
                  type="button"
                  data-testid="switch-to-register-btn"
                  onClick={() => {
                    setErrorMsg(null);
                    setSuccessMsg(null);
                    setResendNeedsAction(null);
                    setRegisterEmail(identifier);
                    setView('register');
                  }}
                  className="font-semibold text-[#0066CC] transition-colors duration-150 hover:text-[#0071E3]"
                >
                  Create Account
                </button>
              </div>
            </div>
          </form>
        )}

        {/* VIEW 2: REGISTER WITH EMAIL & PASSWORD */}
        {view === 'register' && (
          <form onSubmit={handleRegisterSubmit} noValidate className="mt-6 w-full space-y-3.5">
            <LoginInputField>
              <User className="mr-3 h-[18px] w-[18px] shrink-0 text-[#86868B]" strokeWidth={1.85} />
              <input
                type="text"
                autoComplete="name"
                value={registerName}
                onChange={(e) => {
                  setRegisterName(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Full Name / Studio"
                aria-label="Full Name"
                className="h-full w-full bg-transparent text-[15px] font-normal text-[#1D1D1F] placeholder-[#86868B] outline-none"
              />
            </LoginInputField>

            <LoginInputField>
              <User className="mr-3 h-[18px] w-[18px] shrink-0 text-[#86868B]" strokeWidth={1.85} />
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                value={registerEmail}
                onChange={(e) => {
                  setRegisterEmail(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Email Address"
                aria-label="Registration Email Address"
                className="h-full w-full bg-transparent text-[15px] font-normal text-[#1D1D1F] placeholder-[#86868B] outline-none"
              />
            </LoginInputField>

            <LoginInputField>
              <Lock className="mr-3 h-[18px] w-[18px] shrink-0 text-[#86868B]" strokeWidth={1.85} />
              <input
                type={showRegisterPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={registerPassword}
                onChange={(e) => {
                  setRegisterPassword(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Password (min 8 chars)"
                aria-label="Registration Password"
                className="h-full w-full bg-transparent pr-2 text-[15px] font-normal text-[#1D1D1F] placeholder-[#86868B] outline-none"
              />
              <button
                type="button"
                onClick={() => setShowRegisterPassword((prev) => !prev)}
                aria-label={showRegisterPassword ? 'Hide password' : 'Show password'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#707070]"
              >
                {showRegisterPassword ? (
                  <Eye className="h-[18px] w-[18px]" strokeWidth={1.85} />
                ) : (
                  <EyeOff className="h-[18px] w-[18px]" strokeWidth={1.85} />
                )}
              </button>
            </LoginInputField>

            <div className="pt-1">
              <motion.button
                type="submit"
                disabled={submitting || googleSubmitting}
                whileTap={!submitting && !googleSubmitting ? tapButtonConfig : undefined}
                transition={{ duration: 0.12, ease: LOGIN_EASE }}
                className="relative flex h-[52px] w-full items-center justify-center rounded-full bg-[#0066CC] px-6 text-[15px] font-semibold text-[#FFFFFF] transition-colors duration-150 hover:bg-[#0071E3] active:scale-[0.985] disabled:opacity-75"
              >
                <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
                <span className="absolute right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFFFF]/15">
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                  ) : (
                    <ArrowRight className="h-4 w-4 text-[#FFFFFF]" />
                  )}
                </span>
              </motion.button>
            </div>

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setSuccessMsg(null);
                setView('login');
              }}
              className="flex w-full items-center justify-center gap-1.5 pt-2 text-[13px] font-medium text-[#0066CC]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Already have an account? Sign In</span>
            </button>
          </form>
        )}

        {/* VIEW 3: EMAIL VERIFICATION CONFIRMATION */}
        {view === 'verify-email' && (
          <div className="mt-6 w-full space-y-3.5">
            <div className="rounded-[20px] border border-[#D6D6D6] bg-[#FAFAFC] p-4 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#0066CC]/10 text-[#0066CC]">
                <MailCheck className="h-5 w-5" />
              </div>
              <p className="mt-2.5 text-[14px] font-semibold text-[#1D1D1F]">{pendingEmail}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-[#707070]">
                Tap the confirmation link in your email inbox to activate your account, then return to sign in.
              </p>
            </div>

            <motion.button
              type="button"
              disabled={submitting || !pendingEmail}
              whileTap={!submitting && Boolean(pendingEmail) ? tapButtonConfig : undefined}
              transition={{ duration: 0.12, ease: LOGIN_EASE }}
              onClick={() => void handleResendVerification(pendingEmail)}
              className="flex h-[50px] w-full items-center justify-center rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-5 text-[14px] font-medium text-[#1D1D1F] transition-colors duration-150 active:scale-[0.985] disabled:opacity-65"
            >
              {submitting ? 'Sending...' : 'Resend Verification Email'}
            </motion.button>

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setView('login');
              }}
              className="flex w-full items-center justify-center gap-1.5 pt-1 text-[13px] font-medium text-[#0066CC]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Sign In</span>
            </button>
          </div>
        )}

        {/* VIEW 4: FORGOT PASSWORD (SEND RECOVERY LINK) */}
        {view === 'forgot' && (
          <form onSubmit={handleForgotSubmit} noValidate className="mt-6 w-full space-y-3.5">
            <LoginInputField>
              <User className="mr-3 h-[18px] w-[18px] shrink-0 text-[#86868B]" strokeWidth={1.85} />
              <input
                type="email"
                inputMode="email"
                value={resetIdentifier}
                onChange={(e) => {
                  setResetIdentifier(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Registered Email Address"
                aria-label="Registered Email Address"
                className="h-full w-full bg-transparent text-[15px] font-normal text-[#1D1D1F] placeholder-[#86868B] outline-none"
              />
            </LoginInputField>

            <motion.button
              type="submit"
              disabled={submitting || googleSubmitting}
              whileTap={!submitting && !googleSubmitting ? tapButtonConfig : undefined}
              transition={{ duration: 0.12, ease: LOGIN_EASE }}
              className="relative flex h-[52px] w-full items-center justify-center rounded-full bg-[#0066CC] px-6 text-[15px] font-semibold text-[#FFFFFF] transition-colors duration-150 hover:bg-[#0071E3] active:scale-[0.985] disabled:opacity-75"
            >
              <span>{submitting ? 'Sending Link...' : 'Send Reset Link'}</span>
              <span className="absolute right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFFFF]/15">
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin text-white" />
                ) : (
                  <ArrowRight className="h-4 w-4 text-[#FFFFFF]" />
                )}
              </span>
            </motion.button>

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setSuccessMsg(null);
                setView('login');
              }}
              className="flex w-full items-center justify-center gap-1.5 pt-2 text-[13px] font-medium text-[#0066CC]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Sign In</span>
            </button>
          </form>
        )}

        {/* VIEW 5: SET NEW PASSWORD AFTER RECOVERY CALLBACK */}
        {view === 'reset' && (
          <form onSubmit={handleResetConfirm} noValidate className="mt-6 w-full space-y-3.5">
            <LoginInputField>
              <Lock className="mr-3 h-[18px] w-[18px] shrink-0 text-[#86868B]" strokeWidth={1.85} />
              <input
                type={showNewPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="New Password (8+ chars)"
                aria-label="New Password"
                className="h-full w-full bg-transparent pr-2 text-[15px] font-normal text-[#1D1D1F] placeholder-[#86868B] outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#707070]"
              >
                {showNewPassword ? (
                  <Eye className="h-[18px] w-[18px]" strokeWidth={1.85} />
                ) : (
                  <EyeOff className="h-[18px] w-[18px]" strokeWidth={1.85} />
                )}
              </button>
            </LoginInputField>

            <LoginInputField>
              <Lock className="mr-3 h-[18px] w-[18px] shrink-0 text-[#86868B]" strokeWidth={1.85} />
              <input
                type={showNewPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmNewPassword}
                onChange={(e) => {
                  setConfirmNewPassword(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Confirm New Password"
                aria-label="Confirm New Password"
                className="h-full w-full bg-transparent pr-2 text-[15px] font-normal text-[#1D1D1F] placeholder-[#86868B] outline-none"
              />
            </LoginInputField>

            <motion.button
              type="submit"
              disabled={submitting}
              whileTap={!submitting ? tapButtonConfig : undefined}
              transition={{ duration: 0.12, ease: LOGIN_EASE }}
              className="relative flex h-[52px] w-full items-center justify-center rounded-full bg-[#0066CC] px-6 text-[15px] font-semibold text-[#FFFFFF] transition-colors duration-150 hover:bg-[#0071E3] active:scale-[0.985] disabled:opacity-75"
            >
              <span>{submitting ? 'Updating Password...' : 'Update Password'}</span>
            </motion.button>

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                onCancelPasswordRecovery?.();
                setView('login');
              }}
              className="flex w-full items-center justify-center gap-1.5 pt-2 text-[13px] font-medium text-[#0066CC]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Sign In</span>
            </button>
          </form>
        )}
        </motion.div>
      </div>

      {/* Fixed Bottom Spacer Preserving Form Position Without Footer Text */}
      <div aria-hidden="true" className="pointer-events-none h-12 w-full max-w-[336px] shrink-0" />
    </div>
  );
}
