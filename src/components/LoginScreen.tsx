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
  'group relative flex h-[52px] w-full items-center rounded-[18px] border border-white/90 bg-white/[0.76] px-4 shadow-[0_12px_26px_-14px_rgba(32,62,130,0.22),inset_0_1.5px_2px_rgba(255,255,255,0.95)] backdrop-blur-xl transition-[border-color,background-color] duration-150 ease-out focus-within:border-[#6BA2FF] focus-within:bg-white/[0.92]';

function LoginInputField({ children }: { children: ReactNode }) {
  return (
    <div className={LOGIN_INPUT_SHELL_CLASS}>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[18px] border border-[#6BA2FF]/45 opacity-0 transition-opacity duration-150 ease-out group-focus-within:opacity-100"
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
        nightAccent
          ? 'bg-[linear-gradient(158deg,#DCE8FA_0%,#D2E2FA_44%,#E8F0FE_76%,#CADCF8_100%)]'
          : 'bg-[linear-gradient(158deg,#EDF4FF_0%,#E3EEFF_44%,#F6F9FF_74%,#DAE9FF_100%)]'
      }`}
    >
      {/* Decorative Liquid Glass Circular Shapes matching reference */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-[88px] -top-[62px] h-[235px] w-[235px] rounded-full border border-white/85 bg-[radial-gradient(circle_at_68%_70%,rgba(128,169,255,0.22)_0%,rgba(235,244,255,0.78)_60%,rgba(255,255,255,0.92)_100%)] shadow-[0_24px_48px_-18px_rgba(38,85,190,0.24),inset_0_0_0_2px_rgba(126,166,255,0.35)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-[38px] top-[25%] h-[116px] w-[116px] rounded-full bg-[radial-gradient(circle_at_28%_30%,#C9DBFF_0%,#A2BFFF_58%,#83A7FC_100%)] shadow-[0_18px_36px_-10px_rgba(74,116,232,0.38),inset_2px_2px_6px_rgba(255,255,255,0.65)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-[68px] -left-[58px] h-[182px] w-[182px] rounded-full border-2 border-[#8FB4FF]/45 bg-[radial-gradient(circle_at_70%_25%,rgba(255,255,255,0.88)_0%,rgba(218,233,255,0.58)_65%,rgba(162,194,255,0.35)_100%)] shadow-[0_-10px_30px_-10px_rgba(88,130,235,0.2)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-[82px] -right-[78px] h-[228px] w-[228px] rounded-full border border-white/85 bg-[radial-gradient(circle_at_25%_25%,rgba(238,245,255,0.92)_0%,rgba(202,221,255,0.55)_72%,rgba(146,181,255,0.32)_100%)] shadow-[-12px_-12px_36px_-14px_rgba(44,86,188,0.22),inset_2px_2px_8px_rgba(255,255,255,0.9)]"
      />

      {/* Top-Right Liquid Glass Moon / Theme Toggle Button */}
      <div className="fixed right-5 top-[max(1rem,calc(var(--cap-safe-top,24px)+0.55rem))] z-20 flex items-center gap-2">
        {onDismissPreview && (
          <motion.button
            type="button"
            whileTap={enableLoginAnim ? { scale: 0.94 } : undefined}
            transition={{ duration: 0.12, ease: LOGIN_EASE }}
            onClick={onDismissPreview}
            className="rounded-xl border border-white/85 bg-white/80 px-2.5 py-2 text-[11px] font-semibold text-[#102348] shadow-[0_8px_20px_-6px_rgba(24,56,128,0.2)] backdrop-blur-md active:scale-95"
          >
            Close Preview
          </motion.button>
        )}
        <motion.button
          type="button"
          whileTap={enableLoginAnim ? { scale: 0.92 } : undefined}
          transition={{ duration: 0.12, ease: LOGIN_EASE }}
          onClick={() => setNightAccent((prev) => !prev)}
          aria-label="Toggle login theme accent"
          className="flex h-10 w-10 items-center justify-center rounded-[14px] border border-white/90 bg-white/[0.82] text-[#102348] shadow-[0_10px_24px_-8px_rgba(22,52,122,0.24),inset_0_1px_1px_rgba(255,255,255,0.95)] backdrop-blur-xl transition-colors duration-150 active:scale-95"
        >
          {nightAccent ? (
            <Sun className="h-[17px] w-[17px] text-[#102348]" />
          ) : (
            <Moon className="h-[17px] w-[17px] fill-[#102348] text-[#102348]" />
          )}
        </motion.button>
      </div>

      {/* Main Centered Auth Card Stack */}
      <div className="relative z-10 flex w-full max-w-[336px] flex-1 flex-col items-center justify-center pb-6 pt-2">
        {/* Centered Squircle Logo Container with Glossy 3D Uploaded TAITON Triangle T Logo */}
        <motion.div
          data-testid="login-logo-card"
          initial={enableLoginAnim ? { opacity: 0.25, scale: 0.94, y: 10 } : false}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={enableLoginAnim ? { duration: 0.28, ease: LOGIN_EASE } : { duration: 0 }}
          className="relative flex h-[112px] w-[112px] items-center justify-center rounded-[28px] border border-white/95 bg-[linear-gradient(145deg,rgba(255,255,255,0.96)_0%,rgba(241,247,255,0.88)_100%)] shadow-[0_22px_44px_-14px_rgba(24,58,136,0.24),0_6px_16px_-6px_rgba(24,58,128,0.12),inset_0_2px_4px_rgba(255,255,255,1)] backdrop-blur-2xl"
          style={{ perspective: '500px' }}
        >
          {/* Ambient 3D blue gloss under-glow behind logo */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-4 rounded-2xl bg-[radial-gradient(circle_at_50%_45%,rgba(34,116,255,0.16)_0%,transparent_72%)]"
          />

          {/* Exact Original TAITON Triangle T Slice (x: 0..260 of 988x282) — unstretched, 3D glossy blue */}
          <span
            className="relative block aspect-[260/282] h-[68px] shrink-0 overflow-hidden"
            style={{
              filter:
                'brightness(1.12) contrast(1.1) saturate(1.32) drop-shadow(0 9px 13px rgba(13, 55, 148, 0.34)) drop-shadow(0 2px 3px rgba(32, 120, 255, 0.22))',
            }}
          >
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
          <h1 className="mt-6 text-center text-[25px] font-bold leading-tight tracking-[-0.015em] text-[#0C1933]">
            {headingText}
          </h1>
          <p className="mt-1.5 text-center text-[12.5px] font-normal tracking-[0.22em] text-[#52657F]">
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
            className="mt-4 flex w-full flex-col gap-1.5 rounded-2xl border border-red-300/75 bg-red-50/[0.88] px-3.5 py-2.5 text-xs leading-snug text-red-900 shadow-sm backdrop-blur-md"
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
                className="self-start pl-6 font-semibold text-[#1654EB] underline"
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
              <User className="mr-3 h-[18px] w-[18px] shrink-0 text-[#667A96]" strokeWidth={1.85} />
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
                className="h-full w-full bg-transparent text-[14px] font-medium text-[#112240] placeholder-[#6B7E98] outline-none"
              />
            </LoginInputField>

            {/* Password Pill with Show / Hide Control */}
            <LoginInputField>
              <Lock className="mr-3 h-[18px] w-[18px] shrink-0 text-[#667A96]" strokeWidth={1.85} />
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
                className="h-full w-full bg-transparent pr-2 text-[14px] font-medium text-[#112240] placeholder-[#6B7E98] outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#374B66] transition-colors duration-150 hover:bg-white/55 active:scale-95"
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
                className="flex items-center gap-2 font-medium text-[#2A3B56] select-none"
              >
                <span
                  className={`flex h-[18px] w-[18px] items-center justify-center rounded-[5px] border transition-colors duration-150 ${
                    rememberMe
                      ? 'border-[#1E60FF] bg-[linear-gradient(135deg,#1D7BFF_0%,#1B52EA_100%)] text-white shadow-[0_3px_8px_rgba(27,82,234,0.35)]'
                      : 'border-[#96AAC7] bg-white/80 text-transparent'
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
                className="font-semibold text-[#1654EB] transition-colors duration-150 hover:text-[#0E3FBE] active:scale-[0.98]"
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
                className="group relative flex h-[54px] w-full items-center justify-center rounded-full bg-[linear-gradient(95deg,#0C85FF_0%,#1857EC_52%,#424CFF_100%)] px-6 text-[16px] font-semibold text-white shadow-[0_18px_34px_-10px_rgba(24,87,236,0.58),inset_0_1.5px_2px_rgba(255,255,255,0.42)] transition-opacity duration-150 active:scale-[0.985] disabled:opacity-75"
              >
                <span>{submitting ? 'Signing in...' : 'Login'}</span>
                <span className="absolute right-2.5 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.14] shadow-[inset_0_1px_1px_rgba(255,255,255,0.28)]">
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                  ) : (
                    <ArrowRight className="h-4 w-4 text-white transition-transform duration-150 group-hover:translate-x-0.5" />
                  )}
                </span>
              </motion.button>
            </div>

            {/* OR CONTINUE WITH + Google OAuth Pill (matches Liquid Glass layout) */}
            <div className="pt-2">
              <div className="flex items-center gap-3 px-2 py-1">
                <span className="h-px flex-1 bg-[#B6C9E6]/65" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#52657F]">
                  Or continue with
                </span>
                <span className="h-px flex-1 bg-[#B6C9E6]/65" />
              </div>

              <motion.button
                type="button"
                data-testid="google-oauth-btn"
                disabled={submitting || googleSubmitting}
                whileTap={!submitting && !googleSubmitting ? tapButtonConfig : undefined}
                transition={{ duration: 0.12, ease: LOGIN_EASE }}
                onClick={() => void handleGoogleLogin()}
                className="mt-2.5 flex h-[50px] w-full items-center justify-center gap-2.5 rounded-[18px] border border-white/95 bg-white/[0.82] px-5 text-[14px] font-semibold text-[#102348] shadow-[0_12px_26px_-14px_rgba(32,62,130,0.24),inset_0_1.5px_2px_rgba(255,255,255,0.98)] backdrop-blur-xl transition-opacity duration-150 active:scale-[0.985] disabled:opacity-70"
              >
                {googleSubmitting ? (
                  <Loader2 className="h-[18px] w-[18px] animate-spin text-[#1654EB]" />
                ) : (
                  <GoogleMarkIcon />
                )}
                <span>{googleSubmitting ? 'Connecting to Google...' : 'Continue with Google'}</span>
              </motion.button>

              <div className="mt-3.5 text-center text-[13px] text-[#4C607B]">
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
                  className="font-semibold text-[#1654EB] transition-colors duration-150 hover:text-[#0E3FBE]"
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
              <User className="mr-3 h-[18px] w-[18px] shrink-0 text-[#667A96]" strokeWidth={1.85} />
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
                className="h-full w-full bg-transparent text-[14px] font-medium text-[#112240] placeholder-[#6B7E98] outline-none"
              />
            </LoginInputField>

            <LoginInputField>
              <User className="mr-3 h-[18px] w-[18px] shrink-0 text-[#667A96]" strokeWidth={1.85} />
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
                className="h-full w-full bg-transparent text-[14px] font-medium text-[#112240] placeholder-[#6B7E98] outline-none"
              />
            </LoginInputField>

            <LoginInputField>
              <Lock className="mr-3 h-[18px] w-[18px] shrink-0 text-[#667A96]" strokeWidth={1.85} />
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
                className="h-full w-full bg-transparent pr-2 text-[14px] font-medium text-[#112240] placeholder-[#6B7E98] outline-none"
              />
              <button
                type="button"
                onClick={() => setShowRegisterPassword((prev) => !prev)}
                aria-label={showRegisterPassword ? 'Hide password' : 'Show password'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#374B66]"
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
                className="relative flex h-[54px] w-full items-center justify-center rounded-full bg-[linear-gradient(95deg,#0C85FF_0%,#1857EC_52%,#424CFF_100%)] px-6 text-[15px] font-semibold text-white shadow-[0_18px_34px_-10px_rgba(24,87,236,0.58),inset_0_1.5px_2px_rgba(255,255,255,0.42)] transition-opacity duration-150 active:scale-[0.985] disabled:opacity-75"
              >
                <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
                <span className="absolute right-2.5 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.14]">
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                  ) : (
                    <ArrowRight className="h-4 w-4 text-white" />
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
              className="flex w-full items-center justify-center gap-1.5 pt-2 text-[13px] font-semibold text-[#1654EB]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Already have an account? Sign In</span>
            </button>
          </form>
        )}

        {/* VIEW 3: EMAIL VERIFICATION CONFIRMATION */}
        {view === 'verify-email' && (
          <div className="mt-6 w-full space-y-3.5">
            <div className="rounded-[22px] border border-white/90 bg-white/[0.78] p-4 text-center shadow-[0_12px_26px_-14px_rgba(32,62,130,0.22)] backdrop-blur-xl">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#EAF2FF] text-[#1654EB]">
                <MailCheck className="h-5 w-5" />
              </div>
              <p className="mt-2.5 text-[13px] font-semibold text-[#102348]">{pendingEmail}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-[#4C607B]">
                Tap the confirmation link in your email inbox to activate your account, then return to sign in.
              </p>
            </div>

            <motion.button
              type="button"
              disabled={submitting || !pendingEmail}
              whileTap={!submitting && Boolean(pendingEmail) ? tapButtonConfig : undefined}
              transition={{ duration: 0.12, ease: LOGIN_EASE }}
              onClick={() => void handleResendVerification(pendingEmail)}
              className="flex h-[50px] w-full items-center justify-center rounded-[18px] border border-white/95 bg-white/[0.82] px-5 text-[14px] font-semibold text-[#1654EB] shadow-[0_12px_26px_-14px_rgba(32,62,130,0.22)] backdrop-blur-xl transition-opacity duration-150 active:scale-[0.985] disabled:opacity-65"
            >
              {submitting ? 'Sending...' : 'Resend Verification Email'}
            </motion.button>

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setView('login');
              }}
              className="flex w-full items-center justify-center gap-1.5 pt-1 text-[13px] font-semibold text-[#1654EB]"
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
              <User className="mr-3 h-[18px] w-[18px] shrink-0 text-[#667A96]" strokeWidth={1.85} />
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
                className="h-full w-full bg-transparent text-[14px] font-medium text-[#112240] placeholder-[#6B7E98] outline-none"
              />
            </LoginInputField>

            <motion.button
              type="submit"
              disabled={submitting || googleSubmitting}
              whileTap={!submitting && !googleSubmitting ? tapButtonConfig : undefined}
              transition={{ duration: 0.12, ease: LOGIN_EASE }}
              className="relative flex h-[54px] w-full items-center justify-center rounded-full bg-[linear-gradient(95deg,#0C85FF_0%,#1857EC_52%,#424CFF_100%)] px-6 text-[15px] font-semibold text-white shadow-[0_18px_34px_-10px_rgba(24,87,236,0.58),inset_0_1.5px_2px_rgba(255,255,255,0.42)] transition-opacity duration-150 active:scale-[0.985] disabled:opacity-75"
            >
              <span>{submitting ? 'Sending Link...' : 'Send Reset Link'}</span>
              <span className="absolute right-2.5 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.14]">
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin text-white" />
                ) : (
                  <ArrowRight className="h-4 w-4 text-white" />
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
              className="flex w-full items-center justify-center gap-1.5 pt-2 text-[13px] font-semibold text-[#1654EB]"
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
              <Lock className="mr-3 h-[18px] w-[18px] shrink-0 text-[#667A96]" strokeWidth={1.85} />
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
                className="h-full w-full bg-transparent pr-2 text-[14px] font-medium text-[#112240] placeholder-[#6B7E98] outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#374B66]"
              >
                {showNewPassword ? (
                  <Eye className="h-[18px] w-[18px]" strokeWidth={1.85} />
                ) : (
                  <EyeOff className="h-[18px] w-[18px]" strokeWidth={1.85} />
                )}
              </button>
            </LoginInputField>

            <LoginInputField>
              <Lock className="mr-3 h-[18px] w-[18px] shrink-0 text-[#667A96]" strokeWidth={1.85} />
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
                className="h-full w-full bg-transparent pr-2 text-[14px] font-medium text-[#112240] placeholder-[#6B7E98] outline-none"
              />
            </LoginInputField>

            <motion.button
              type="submit"
              disabled={submitting}
              whileTap={!submitting ? tapButtonConfig : undefined}
              transition={{ duration: 0.12, ease: LOGIN_EASE }}
              className="relative flex h-[54px] w-full items-center justify-center rounded-full bg-[linear-gradient(95deg,#0C85FF_0%,#1857EC_52%,#424CFF_100%)] px-6 text-[15px] font-semibold text-white shadow-[0_18px_34px_-10px_rgba(24,87,236,0.58),inset_0_1.5px_2px_rgba(255,255,255,0.42)] transition-opacity duration-150 active:scale-[0.985] disabled:opacity-75"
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
              className="flex w-full items-center justify-center gap-1.5 pt-2 text-[13px] font-semibold text-[#1654EB]"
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
