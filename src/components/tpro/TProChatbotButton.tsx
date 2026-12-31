import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, RotateCcw, Sparkles, X } from 'lucide-react';
import taitonLogo3d from '../../assets/taiton-logo-3d.png';
import { TProCinematicLaunchOverlay } from './components/TProCinematicLaunchOverlay';

class StudioModalErrorBoundary extends Component<
  { children: ReactNode; onError: (message: string) => void },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    this.props.onError(
      error?.message || 'Unable to load T-Pro 3D Room Studio right now. Please try again.',
    );
  }

  render(): ReactNode {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function isNativeAndroidRuntime(): boolean {
  const cap = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } }).Capacitor;
  try {
    return Boolean(cap?.isNativePlatform?.() && cap?.getPlatform?.() === 'android');
  } catch {
    return false;
  }
}

const loadTProStudioModule = () => import('./TProStudioModal');

const LazyTProStudioModal = lazy(() =>
  loadTProStudioModule().then((m) => ({ default: m.TProStudioModal })),
);

/**
 * Floating T-Pro AI Room Studio chatbot launcher button.
 * Sits cleanly at the bottom-right of the app (above MobileBottomNav on Android/mobile,
 * and above ProductDetailScreen's sticky bottom CTA bar when a product detail view is open).
 * Lazy-loads the 3D studio and Three.js room visualizer only when opened so existing
 * initial bundle size and homepage performance stay untouched.
 */
export function TProChatbotButton() {
  const [open, setOpen] = useState(false);
  const [hasOpenedOnce, setHasOpenedOnce] = useState(false);
  const [launchActive, setLaunchActive] = useState(false);
  const [studioReady, setStudioReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [boundaryKey, setBoundaryKey] = useState(0);
  const launchAttemptRef = useRef(0);
  const preloadTimerRef = useRef<number | null>(null);
  const [detailOpen, setDetailOpen] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.dataset.taitonDetailOpen === 'true',
  );
  const nativeMobile = isNativeAndroidRuntime();

  useEffect(() => {
    const onDetailToggle = (event: Event) => {
      const next = Boolean((event as CustomEvent<boolean>).detail);
      setDetailOpen(next);
    };
    window.addEventListener('taiton:detail-open-change', onDetailToggle);
    return () => window.removeEventListener('taiton:detail-open-change', onDetailToggle);
  }, []);

  useEffect(() => () => {
    if (preloadTimerRef.current !== null) {
      window.clearTimeout(preloadTimerRef.current);
      preloadTimerRef.current = null;
    }
  }, []);

  const handleOpen = () => {
    (window as unknown as { __taitonPendingTproOpen?: boolean }).__taitonPendingTproOpen = false;
    launchAttemptRef.current += 1;
    const attemptId = launchAttemptRef.current;
    setLoadError(null);
    setLaunchActive(true);
    if (preloadTimerRef.current !== null) {
      window.clearTimeout(preloadTimerRef.current);
    }
    // Let initial WELCOME tracking animation render its first ~500ms at uninterrupted 60 FPS before parsing Three.js chunk
    preloadTimerRef.current = window.setTimeout(() => {
      preloadTimerRef.current = null;
      void loadTProStudioModule()
        .then(() => {
          if (launchAttemptRef.current !== attemptId) return;
          setBoundaryKey((k) => k + 1);
          setHasOpenedOnce(true);
          setStudioReady(true);
        })
        .catch(() => {
          if (launchAttemptRef.current !== attemptId) return;
          setLaunchActive(false);
          setStudioReady(false);
          setOpen(false);
          setLoadError('Unable to load T-Pro 3D Room Studio. Check your connection and retry.');
        });
    }, 500);
  };

  const handleOpenRef = useRef(handleOpen);
  handleOpenRef.current = handleOpen;

  useEffect(() => {
    const win = window as unknown as { __taitonPendingTproOpen?: boolean };
    if (win.__taitonPendingTproOpen) {
      win.__taitonPendingTproOpen = false;
      handleOpenRef.current();
    }
    const onOpenRequested = () => handleOpenRef.current();
    window.addEventListener('taiton:open-tpro-studio', onOpenRequested);
    return () => window.removeEventListener('taiton:open-tpro-studio', onOpenRequested);
  }, []);

  const handleRevealStudio = () => {
    setOpen(true);
  };

  const handleFinishLaunch = () => {
    setLaunchActive(false);
  };

  const handleCancelLaunch = () => {
    launchAttemptRef.current += 1;
    if (preloadTimerRef.current !== null) {
      window.clearTimeout(preloadTimerRef.current);
      preloadTimerRef.current = null;
    }
    setLaunchActive(false);
    setOpen(false);
  };

  const bottomOffset = detailOpen
    ? nativeMobile
      ? 'calc(132px + max(0.5rem, var(--cap-safe-bottom, 0px)))'
      : 'calc(84px + max(0.5rem, var(--cap-safe-bottom, 0px)))'
    : nativeMobile
      ? 'calc(76px + max(0.35rem, var(--cap-safe-bottom, 0px)))'
      : 'max(1.25rem, var(--cap-safe-bottom, 0px))';

  return (
    <>
      <motion.button
        type="button"
        data-testid="tpro-chatbot-button"
        aria-label="Open T-Pro AI 3D Room Studio"
        onClick={handleOpen}
        initial={false}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        whileHover={{ scale: 1.06, y: -2 }}
        whileTap={{ scale: 0.94 }}
        style={{ bottom: bottomOffset }}
        className="group fixed right-4 z-[82] flex items-center gap-2 rounded-full border border-white/75 bg-gradient-to-r from-[#0055B3] via-[#0066CC] to-[#0E8AF5] py-2 pl-2.5 pr-4 text-white shadow-[0_14px_34px_-8px_rgba(0,102,204,0.65),0_0_0_1px_rgba(255,255,255,0.22)_inset] backdrop-blur-xl transition-[bottom] duration-200 sm:right-6"
      >
        {/* Subtle pulsing halo ring */}
        <motion.span
          aria-hidden="true"
          animate={{ scale: [1, 1.18, 1], opacity: [0.45, 0, 0.45] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute inset-0 rounded-full border border-sky-300/80"
        />

        {/* Exact TAITON triangular 3D emblem */}
        <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white p-1 shadow-sm ring-1 ring-white/50">
          <motion.img
            src={taitonLogo3d}
            alt="TAITON 3D"
            className="h-full w-full aspect-square object-contain"
            animate={{ scale: [1, 1.04, 1] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          />
          <Sparkles className="absolute -right-0.5 -top-0.5 h-3 w-3 text-cyan-200" />
        </span>

        <span className="flex flex-col items-start leading-tight">
          <span className="flex items-center gap-1.5 text-sm font-bold tracking-tight">
            <span>T-Pro</span>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_6px_rgba(110,231,183,0.95)]" />
          </span>
          <span className="text-[9.5px] font-medium text-sky-100/95">
            3D Room AI
          </span>
        </span>
      </motion.button>

      <TProCinematicLaunchOverlay
        active={launchActive}
        studioReady={studioReady}
        onRevealStudio={handleRevealStudio}
        onFinishLaunch={handleFinishLaunch}
        onCancelLaunch={handleCancelLaunch}
      />

      {loadError && (
        <div
          role="alert"
          data-testid="tpro-load-error-toast"
          style={{ bottom: `calc(${bottomOffset} + 62px)` }}
          className="fixed right-4 z-[83] flex max-w-xs items-start gap-2 rounded-2xl border border-red-200 bg-white/95 p-3 text-xs text-[#172B3A] shadow-lg backdrop-blur-md sm:right-6"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="leading-snug text-[#172B3A]">{loadError}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleOpen}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0066CC] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0055B3]"
              >
                <RotateCcw className="h-3 w-3" />
                Retry
              </button>
              <button
                type="button"
                onClick={() => setLoadError(null)}
                className="rounded-lg px-2 py-1 text-[11px] font-medium text-[#476277] hover:bg-slate-100"
              >
                Dismiss
              </button>
            </div>
          </div>
          <button
            type="button"
            aria-label="Dismiss T-Pro error"
            onClick={() => setLoadError(null)}
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {hasOpenedOnce && (
        <StudioModalErrorBoundary
          key={boundaryKey}
          onError={(msg) => {
            setHasOpenedOnce(false);
            setStudioReady(false);
            setLaunchActive(false);
            setOpen(false);
            setLoadError(msg);
          }}
        >
          <Suspense fallback={null}>
            <LazyTProStudioModal
              open={open}
              onClose={() => {
                setOpen(false);
                setLaunchActive(false);
              }}
            />
          </Suspense>
        </StudioModalErrorBoundary>
      )}
    </>
  );
}

export default TProChatbotButton;
