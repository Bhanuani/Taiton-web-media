import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import taitonLogo3d from '../../assets/taiton-logo-3d.png';
import { TProCinematicLaunchOverlay } from './components/TProCinematicLaunchOverlay';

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
    setLaunchActive(true);
    if (preloadTimerRef.current !== null) {
      window.clearTimeout(preloadTimerRef.current);
    }
    // Let initial WELCOME tracking animation render its first ~500ms at uninterrupted 60 FPS before parsing Three.js chunk
    preloadTimerRef.current = window.setTimeout(() => {
      preloadTimerRef.current = null;
      setHasOpenedOnce(true);
      void loadTProStudioModule().then(() => {
        setStudioReady(true);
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

      {hasOpenedOnce && (
        <Suspense fallback={null}>
          <LazyTProStudioModal
            open={open}
            onClose={() => {
              setOpen(false);
              setLaunchActive(false);
            }}
          />
        </Suspense>
      )}
    </>
  );
}

export default TProChatbotButton;
