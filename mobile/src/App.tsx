import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SplashToHomeTransition, StartupSplash } from './components/StartupSplash';
import { ScreenErrorBoundary } from './components/perf/ScreenErrorBoundary';
const LazyTaitonHomepage = lazy(() =>
  import('./components/TaitonHomepage').then((m) => ({ default: m.TaitonHomepage })),
);
const LazyTProChatbotButton = lazy(() =>
  import('./components/tpro/TProChatbotButton').then((m) => ({
    default: m.TProChatbotButton,
  })),
);
import { App as CapApp } from '@capacitor/app';
import {
  clearPendingOAuthReveal,
  consumePendingOAuthReveal,
  handleAndroidOAuthCallbackUrl,
  isAuthGateEnabled,
  loadInitialAuthState,
  logoutCustomer,
  subscribeToAuthStateChanges,
  validateStoredCustomerSession,
} from './services/api/customerAuthClient';
import type { StoredCustomerSession } from './native/taitonAuthBridge';

/**
 * Temporary feature flag / activation gate for the 3D Architectural Showroom.
 * Set to `true` to reactivate 3D Showroom loading, WebGL Canvas mounting,
 * preloading, and ScrollTrigger choreography without structural changes.
 */
export const SHOWROOM_ENABLED = false;

const LazyExperienceCanvas = lazy(() =>
  import('./three/ExperienceCanvas').then((m) => ({ default: m.ExperienceCanvas })),
);
const LazyPreloader = lazy(() =>
  import('./components/Preloader').then((m) => ({ default: m.Preloader })),
);
const LazyHudOverlay = lazy(() =>
  import('./components/HudOverlay').then((m) => ({ default: m.HudOverlay })),
);
const LazySpecDrawer = lazy(() =>
  import('./components/SpecDrawer').then((m) => ({ default: m.SpecDrawer })),
);
const LazyWebGLFallback = lazy(() =>
  import('./components/WebGLFallback').then((m) => ({ default: m.WebGLFallback })),
);
const LazyCinematicFlashOverlay = lazy(() =>
  import('./components/CinematicFlashOverlay').then((m) => ({ default: m.CinematicFlashOverlay })),
);
const LazyLoginScreen = lazy(() =>
  import('./components/LoginScreen').then((m) => ({ default: m.LoginScreen })),
);
const LazyTaitonValmoraReveal = lazy(() =>
  import('./components/TaitonValmoraReveal').then((m) => ({ default: m.TaitonValmoraReveal })),
);
const LazyVerticalScrollPrototype = lazy(() =>
  import('./components/VerticalScrollPrototype').then((m) => ({
    default: m.VerticalScrollPrototype,
  })),
);
const LazyBucketSliderTestHarness = import.meta.env.DEV
  ? lazy(() =>
      import('./components/BucketSliderTestHarness').then((m) => ({
        default: m.BucketSliderTestHarness,
      })),
    )
  : null;
import { SCENES } from './data/scenes';
import { soundEngine } from './audio/soundEngine';
import { isNativeAndroid } from './native/capacitorBridge';
import { attachGlobalVerticalMomentum } from './utils/smoothScrollMotion';
import type { ApplicationSpec, DeviceTier, DrawerSection } from './types/scene';

function detectWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

let forcedAdaptiveLowTier = false;

function getDeviceTier(): DeviceTier {
  const width = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const isMobile = width < 768;
  const isTablet = width >= 768 && width < 1024;
  const queryTier =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('tier')
      : null;
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : null;
  const memoryGb = typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : undefined;
  const cores = typeof nav?.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined;
  const prefersReduced =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const isLowEndMobile =
    queryTier === 'low' ||
    forcedAdaptiveLowTier ||
    (isMobile &&
      queryTier !== 'mid' &&
      queryTier !== 'high' &&
      (prefersReduced || (memoryGb !== undefined && memoryGb <= 4) || (cores !== undefined && cores <= 4)));
  const isMidMobile =
    queryTier === 'mid' ||
    (isMobile &&
      queryTier !== 'low' &&
      queryTier !== 'high' &&
      !isLowEndMobile &&
      ((memoryGb !== undefined && memoryGb <= 6) || (cores !== undefined && cores <= 6)));
  const tier: DeviceTier['tier'] =
    queryTier === 'low' || isLowEndMobile
      ? 'low'
      : queryTier === 'mid' || isMidMobile
        ? 'mid'
        : 'high';

  if (typeof document !== 'undefined') {
    document.documentElement.dataset.taitonTier = tier;
  }

  return {
    tier,
    isMobile,
    isTablet,
    isLowEnd: tier === 'low',
    enableAntialias: tier !== 'low',
    dpr: tier === 'low' ? [1, 1.15] : tier === 'mid' ? [1, 1.35] : isMobile ? [1, 1.5] : isTablet ? [1, 1.75] : [1, 2],
    particleCount: tier === 'low' ? 140 : tier === 'mid' ? 210 : isMobile ? 280 : isTablet ? 520 : 860,
    enableTransmission: tier === 'high' || !isMobile,
    shadowMapSize: tier === 'low' ? 512 : tier === 'high' && isMobile ? 1536 : isMobile ? 1024 : isTablet ? 1024 : 2048,
    envResolution: tier === 'low' ? 128 : 256,
  };
}

export function App() {
  const [webglSupported, setWebglSupported] = useState<boolean>(() =>
    SHOWROOM_ENABLED ? detectWebGLSupport() : false,
  );
  const [deviceTier, setDeviceTier] = useState<DeviceTier>(() => getDeviceTier());
  const [loadProgress, setLoadProgress] = useState(0);
  const [preloaderVisible, setPreloaderVisible] = useState(() => SHOWROOM_ENABLED);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [drawerSection, setDrawerSection] = useState<DrawerSection>(null);
  const [selectedApp, setSelectedApp] = useState<ApplicationSpec | null>(null);
  const [viewMode, setViewMode] = useState<'showroom' | 'homepage'>('homepage');
  const [showroomReturnKey, setShowroomReturnKey] = useState(0);
  const authGateEnabled = useMemo(() => isAuthGateEnabled(), []);
  const [authChecking, setAuthChecking] = useState<boolean>(() => isAuthGateEnabled());
  const [authSession, setAuthSession] = useState<StoredCustomerSession | null>(null);
  const [isReturningUser, setIsReturningUser] = useState(false);
  const [initialRememberMe, setInitialRememberMe] = useState(true);
  const [initialIdentifier, setInitialIdentifier] = useState('');
  const [authStatusBanner, setAuthStatusBanner] = useState<string | null>(null);
  const [loginPreviewMode, setLoginPreviewMode] = useState<'first-time' | 'returning' | null>(null);
  const [showBrandReveal, setShowBrandReveal] = useState(false);
  const [brandRevealTransitioning, setBrandRevealTransitioning] = useState(false);
  const [loggedOutToLogin, setLoggedOutToLogin] = useState(false);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);
  const passwordRecoveryRef = useRef(false);
  passwordRecoveryRef.current = passwordRecoveryMode;
  const freshLoginEligibleRef = useRef(false);
  const [coldSplashDone, setColdSplashDone] = useState<boolean>(() => !isNativeAndroid());
  const [splashLogoLanded, setSplashLogoLanded] = useState(false);
  const [protoRoute, setProtoRoute] = useState<boolean>(
    () => typeof window !== 'undefined' && window.location.hash === '#__vscroll_proto',
  );
  const [sliderTestRoute, setSliderTestRoute] = useState<boolean>(
    () =>
      import.meta.env.DEV &&
      typeof window !== 'undefined' &&
      window.location.hash === '#__bucket_slider_test',
  );
  const [isAppVisible, setIsAppVisible] = useState<boolean>(
    () => typeof document === 'undefined' || document.visibilityState !== 'hidden',
  );

  useEffect(() => {
    const syncHash = () => {
      setProtoRoute(window.location.hash === '#__vscroll_proto');
      if (import.meta.env.DEV) {
        setSliderTestRoute(window.location.hash === '#__bucket_slider_test');
      }
    };
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  const scrollProgressRef = useRef(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const flashOverlayRef = useRef<HTMLDivElement>(null);
  const isTransitioningRef = useRef(false);
  const viewModeRef = useRef<'showroom' | 'homepage'>('homepage');
  viewModeRef.current = viewMode;

  useEffect(() => {
    const onResize = () => setDeviceTier(getDeviceTier());
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.taitonTier = deviceTier.tier;
  }, [deviceTier.tier]);

  // Passive long-task observer: automatically softens blur/preload tier if a mobile device sustains severe stalls
  useEffect(() => {
    if (
      !deviceTier.isMobile ||
      deviceTier.tier === 'low' ||
      typeof PerformanceObserver === 'undefined'
    ) {
      return;
    }
    let severeStalls = 0;
    try {
      const obs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.duration >= 250) {
            severeStalls += 1;
            if (severeStalls >= 6) {
              forcedAdaptiveLowTier = true;
              setDeviceTier(getDeviceTier());
              obs.disconnect();
              break;
            }
          }
        }
      });
      obs.observe({ entryTypes: ['longtask'] });
      return () => obs.disconnect();
    } catch {
      return undefined;
    }
  }, [deviceTier.isMobile, deviceTier.tier]);

  useEffect(() => {
    const onVisibility = () => {
      setIsAppVisible(document.visibilityState !== 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    return () => {
      soundEngine.dispose();
    };
  }, []);

  // Preload reveal bundle while LoginScreen is shown so fresh sign-in starts reveal immediately,
  // then warm TaitonHomepage on idle once Valmora has claimed priority.
  useEffect(() => {
    if (authGateEnabled && (!authSession || loggedOutToLogin || Boolean(loginPreviewMode))) {
      void import('./components/TaitonValmoraReveal');
      const id = window.setTimeout(() => {
        void import('./components/TaitonHomepage');
      }, 1800);
      return () => window.clearTimeout(id);
    }
    void import('./components/TaitonHomepage');
  }, [authGateEnabled, authSession, loggedOutToLogin, loginPreviewMode]);

  useEffect(() => {
    let active = true;
    let urlHandle: { remove: () => Promise<void> } | null = null;

    const triggerFreshBrandReveal = () => {
      clearPendingOAuthReveal();
      freshLoginEligibleRef.current = false;
      setBrandRevealTransitioning(false);
      setShowBrandReveal(true);
      setViewMode('homepage');
    };

    const applyCallbackOutcome = (outcome: Awaited<ReturnType<typeof handleAndroidOAuthCallbackUrl>>) => {
      if (!active || !outcome.handled) return;
      if (outcome.errorMessage) {
        clearPendingOAuthReveal();
        setAuthStatusBanner(outcome.errorMessage);
        return;
      }
      if (outcome.session) {
        setAuthStatusBanner(null);
        setAuthSession(outcome.session);
        setIsReturningUser(true);
        setLoggedOutToLogin(false);
        if (outcome.isPasswordRecovery) {
          clearPendingOAuthReveal();
          passwordRecoveryRef.current = true;
          setPasswordRecoveryMode(true);
        } else {
          passwordRecoveryRef.current = false;
          setPasswordRecoveryMode(false);
          triggerFreshBrandReveal();
        }
      }
    };

    const unsubscribeAuth = subscribeToAuthStateChanges({
      onSession: (session, event) => {
        if (!active) return;
        setAuthSession(session);
        setIsReturningUser(true);
        if (!passwordRecoveryRef.current) {
          setAuthStatusBanner(null);
          setLoggedOutToLogin(false);
          if (event === 'SIGNED_IN' && (consumePendingOAuthReveal() || freshLoginEligibleRef.current)) {
            triggerFreshBrandReveal();
          } else {
            setViewMode('homepage');
          }
        }
      },
      onPasswordRecovery: () => {
        if (!active) return;
        passwordRecoveryRef.current = true;
        setPasswordRecoveryMode(true);
        setAuthStatusBanner(null);
      },
      onSignedOut: () => {
        if (!active) return;
        passwordRecoveryRef.current = false;
        freshLoginEligibleRef.current = true;
        setPasswordRecoveryMode(false);
        setAuthSession(null);
      },
    });

    if (isNativeAndroid()) {
      void CapApp.addListener('appUrlOpen', async ({ url }) => {
        if (!url) return;
        const outcome = await handleAndroidOAuthCallbackUrl(url);
        applyCallbackOutcome(outcome);
      }).then((listener) => {
        urlHandle = listener;
      });
    }

    (async () => {
      const [stored, launch] = await Promise.all([
        loadInitialAuthState(),
        isNativeAndroid() && authGateEnabled
          ? CapApp.getLaunchUrl().catch(() => null)
          : Promise.resolve(null),
      ]);
      if (!active) return;
      setIsReturningUser(stored.hasAuthenticatedBefore);
      setInitialRememberMe(stored.rememberMe);
      setInitialIdentifier(stored.rememberedIdentifier);

      if (authGateEnabled) {
        if (launch?.url) {
          try {
            const cbOutcome = await handleAndroidOAuthCallbackUrl(launch.url);
            applyCallbackOutcome(cbOutcome);
          } catch {
            // ignore launch url check errors
          }
        }
        const result = await validateStoredCustomerSession(stored, {
          deferRemoteUserCheck: isNativeAndroid(),
          onBackgroundSessionInvalidated: (errorMessage) => {
            if (!active) return;
            freshLoginEligibleRef.current = true;
            setAuthSession(null);
            setAuthStatusBanner(errorMessage);
          },
        });
        if (!active) return;
        if (!result.authenticated) {
          freshLoginEligibleRef.current = true;
        } else if (consumePendingOAuthReveal()) {
          triggerFreshBrandReveal();
        }
        setAuthSession(result.authenticated ? result.session : null);
        setIsReturningUser(result.hasAuthenticatedBefore);
        if (result.isPasswordRecovery) {
          passwordRecoveryRef.current = true;
          setPasswordRecoveryMode(true);
        }
        if (result.errorMessage) {
          setAuthStatusBanner(result.errorMessage);
        }
      }
      setAuthChecking(false);
    })();
    return () => {
      active = false;
      unsubscribeAuth();
      void urlHandle?.remove();
    };
  }, [authGateEnabled]);

  const handleExplicitLogout = useCallback(async () => {
    const beforeState = await loadInitialAuthState();
    const wasPreviouslyAuthenticated = Boolean(authSession || beforeState.hasAuthenticatedBefore);
    await logoutCustomer();
    const afterState = await loadInitialAuthState();
    passwordRecoveryRef.current = false;
    freshLoginEligibleRef.current = true;
    setPasswordRecoveryMode(false);
    setAuthSession(null);
    setShowBrandReveal(false);
    setLoginPreviewMode(null);
    setAuthStatusBanner(null);
    setInitialRememberMe(afterState.rememberMe);
    setInitialIdentifier(afterState.rememberedIdentifier);
    setIsReturningUser(wasPreviouslyAuthenticated || afterState.hasAuthenticatedBefore);
    setLoggedOutToLogin(true);
  }, [authSession]);

  useEffect(() => {
    const win = window as unknown as {
      __TAITON_AUTH__?: {
        previewLogin: (mode?: 'first-time' | 'returning' | null) => void;
        previewReveal: (open?: boolean) => void;
        logout: () => Promise<void>;
      };
    };
    win.__TAITON_AUTH__ = {
      previewLogin: (mode = 'first-time') => setLoginPreviewMode(mode),
      previewReveal: (open = true) => setShowBrandReveal(open),
      logout: handleExplicitLogout,
    };
    return () => {
      delete win.__TAITON_AUTH__;
    };
  }, [handleExplicitLogout]);

  const triggerDoorwayFlashTransition = useCallback(() => {
    if (!SHOWROOM_ENABLED || isTransitioningRef.current || viewModeRef.current === 'homepage') return;
    const flashEl = flashOverlayRef.current;
    isTransitioningRef.current = true;
    setDrawerSection(null);
    setSelectedApp(null);

    if (!flashEl) {
      setViewMode('homepage');
      window.scrollTo(0, 0);
      isTransitioningRef.current = false;
      return;
    }

    void import('gsap').then(({ default: gsap }) => {
      gsap.killTweensOf(flashEl);
      gsap.set(flashEl, { opacity: 0, scale: 0.45 });

      const tl = gsap.timeline({
        onComplete: () => {
          isTransitioningRef.current = false;
        },
      });

      // 1. Camera is already past the doorway on the other side: expand cinematic flash across entire screen
      tl.to(flashEl, {
        opacity: 1,
        scale: 1.15,
        duration: 0.46,
        ease: 'power2.in',
      })
        // 2. At peak pure-white flash, swap environment to TAITON Homepage & reset scroll underneath
        .add(() => {
          setViewMode('homepage');
          window.scrollTo(0, 0);
        })
        // 3. Dissolve flash cleanly to reveal the new TAITON Homepage interface
        .to(flashEl, {
          opacity: 0,
          scale: 1,
          duration: 0.78,
          ease: 'power3.out',
        });
    });
  }, []);

  const handleReturnToShowroom = useCallback((targetProgress = 0) => {
    if (!SHOWROOM_ENABLED || isTransitioningRef.current) return;
    const flashEl = flashOverlayRef.current;
    isTransitioningRef.current = true;

    const finishReturn = () => {
      scrollProgressRef.current = targetProgress;
      setScrollProgress(targetProgress);
      setLoadProgress(0);
      setPreloaderVisible(true);
      setShowroomReturnKey((k) => k + 1);
      setViewMode('showroom');
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
          window.scrollTo({
            top: Math.max(0, maxScroll * targetProgress),
            behavior: 'auto',
          });
        });
      });
    };

    if (!flashEl) {
      finishReturn();
      isTransitioningRef.current = false;
      return;
    }

    void import('gsap').then(({ default: gsap }) => {
      gsap.killTweensOf(flashEl);
      gsap
        .timeline({
          onComplete: () => {
            isTransitioningRef.current = false;
          },
        })
        .to(flashEl, {
          opacity: 1,
          duration: 0.3,
          ease: 'power2.in',
        })
        .add(finishReturn)
        .to(flashEl, {
          opacity: 0,
          duration: 0.55,
          delay: 0.08,
          ease: 'power2.out',
        });
    });
  }, []);

  const activeScene = useMemo(() => {
    return (
      SCENES.find((s) => scrollProgress >= s.range[0] && scrollProgress <= s.range[1]) ??
      SCENES[SCENES.length - 1]
    );
  }, [scrollProgress]);

  const scrollTriggerRegisteredRef = useRef(!isNativeAndroid());

  // Synchronize scroll timeline with GSAP ScrollTrigger while in 3D showroom mode
  useEffect(() => {
    if (!SHOWROOM_ENABLED || !webglSupported || viewMode !== 'showroom' || !scrollContainerRef.current) return;

    let cancelled = false;
    let refreshRaf = 0;
    let ctx: { revert: () => void } | null = null;
    let scrollTriggerApi: { disable: (revert?: boolean, allowAnimation?: boolean) => void } | null = null;

    void Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(
      ([{ default: gsap }, { ScrollTrigger }]) => {
        if (cancelled || !scrollContainerRef.current) return;
        scrollTriggerApi = ScrollTrigger;
        if (isNativeAndroid()) {
          if (!scrollTriggerRegisteredRef.current) {
            gsap.registerPlugin(ScrollTrigger);
            scrollTriggerRegisteredRef.current = true;
          } else {
            ScrollTrigger.enable();
          }
        } else if (!scrollTriggerRegisteredRef.current) {
          gsap.registerPlugin(ScrollTrigger);
          scrollTriggerRegisteredRef.current = true;
        }

        const tweenState = { progress: scrollProgressRef.current };
        ctx = gsap.context(() => {
          gsap.to(tweenState, {
            progress: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: scrollContainerRef.current,
              start: 'top top',
              end: 'bottom bottom',
              scrub: 0.45,
              invalidateOnRefresh: true,
              onUpdate: (self) => {
                if (isTransitioningRef.current) return;
                scrollProgressRef.current = self.progress;
                const quantized = Math.round(self.progress * 200) / 200;
                setScrollProgress((prev) => (prev === quantized ? prev : quantized));
              },
            },
          });
        });

        refreshRaf = window.requestAnimationFrame(() => {
          ScrollTrigger.refresh();
        });
      },
    );

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(refreshRaf);
      ctx?.revert();
      if (isNativeAndroid() && scrollTriggerRegisteredRef.current) {
        scrollTriggerApi?.disable(false, true);
      }
    };
  }, [webglSupported, viewMode, showroomReturnKey]);

  // Update spatial soundscape subtly as scene transitions occur
  const verticalMomentumEnabled =
    viewMode === 'homepage' &&
    !showBrandReveal &&
    !loggedOutToLogin &&
    !(authGateEnabled && (authChecking || !authSession));

  useEffect(() => {
    if (!verticalMomentumEnabled) return;
    return attachGlobalVerticalMomentum(() => viewModeRef.current === 'homepage');
  }, [verticalMomentumEnabled]);

  useEffect(() => {
    if (SHOWROOM_ENABLED && soundEnabled) {
      soundEngine.updateScrollMood(scrollProgress, activeScene.index);
    }
  }, [soundEnabled, scrollProgress, activeScene.index]);

  const handleLoadProgress = useCallback((progress: number, ready: boolean) => {
    setLoadProgress((prev) => Math.max(prev, progress));
    if (ready) {
      const timer = window.setTimeout(() => setPreloaderVisible(false), 380);
      return () => window.clearTimeout(timer);
    }
  }, []);

  // Safety timeout in case Suspense finishes before useProgress reports 100
  useEffect(() => {
    if (!SHOWROOM_ENABLED || viewMode !== 'showroom') return;
    const fallback = window.setTimeout(() => {
      setLoadProgress(100);
      setPreloaderVisible(false);
    }, 3200);
    return () => window.clearTimeout(fallback);
  }, [viewMode, showroomReturnKey]);

  const handleToggleSound = useCallback(() => {
    const enabled = soundEngine.toggle();
    setSoundEnabled(enabled);
  }, []);

  const handleJumpToScene = useCallback((targetProgress: number) => {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({
      top: Math.max(0, maxScroll * targetProgress),
      behavior: 'smooth',
    });
  }, []);

  useEffect(() => {
    if (
      !coldSplashDone &&
      !authChecking &&
      (loggedOutToLogin ||
        passwordRecoveryMode ||
        showBrandReveal ||
        viewMode !== 'homepage')
    ) {
      setColdSplashDone(true);
    }
  }, [
    coldSplashDone,
    authChecking,
    loggedOutToLogin,
    passwordRecoveryMode,
    showBrandReveal,
    viewMode,
  ]);

  const handleLogoLanded = useCallback(() => {
    setSplashLogoLanded(true);
  }, []);

  const handleColdSplashComplete = useCallback(() => {
    setSplashLogoLanded(true);
    setColdSplashDone(true);
  }, []);

  const coldSplashOverlayActive =
    isNativeAndroid() &&
    !coldSplashDone &&
    !loggedOutToLogin &&
    !passwordRecoveryMode &&
    !showBrandReveal &&
    !loginPreviewMode &&
    !protoRoute &&
    !(import.meta.env.DEV && sliderTestRoute) &&
    viewMode === 'homepage';

  const coldSplashOverlayElement = coldSplashOverlayActive ? (
    <SplashToHomeTransition
      onLogoLanded={handleLogoLanded}
      onComplete={handleColdSplashComplete}
    />
  ) : null;

  if (SHOWROOM_ENABLED && !webglSupported && viewMode === 'showroom') {
    return (
      <Suspense fallback={<StartupSplash />}>
        <LazyWebGLFallback />
      </Suspense>
    );
  }

  if (loginPreviewMode) {
    return (
      <Suspense fallback={<StartupSplash />}>
        <LazyLoginScreen
          key={loginPreviewMode}
          isReturningUser={loginPreviewMode === 'returning'}
          initialRememberMe={initialRememberMe}
          initialIdentifier={initialIdentifier}
          onAuthenticated={(session) => {
            setAuthSession(session);
            setIsReturningUser(true);
            setLoginPreviewMode(null);
            setBrandRevealTransitioning(false);
            setShowBrandReveal(true);
          }}
          onDismissPreview={() => setLoginPreviewMode(null)}
        />
      </Suspense>
    );
  }

  if (protoRoute) {
    return (
      <Suspense fallback={<StartupSplash />}>
        <LazyVerticalScrollPrototype
          onExit={() => {
            window.location.hash = '';
          }}
        />
      </Suspense>
    );
  }

  if (import.meta.env.DEV && LazyBucketSliderTestHarness && sliderTestRoute) {
    return (
      <Suspense fallback={<StartupSplash />}>
        <LazyBucketSliderTestHarness
          onExit={() => {
            window.location.hash = '';
          }}
        />
      </Suspense>
    );
  }

  if (authGateEnabled && authChecking) {
    return (
      <>
        {coldSplashOverlayElement ? null : <StartupSplash />}
        {coldSplashOverlayElement}
      </>
    );
  }

  if ((authGateEnabled && !authSession) || loggedOutToLogin || passwordRecoveryMode) {
    return (
      <>
        <ScreenErrorBoundary fallbackTitle="Sign-in view interrupted">
          <Suspense fallback={coldSplashOverlayElement ? null : <StartupSplash />}>
            <LazyLoginScreen
              isReturningUser={isReturningUser}
              initialRememberMe={initialRememberMe}
              initialIdentifier={initialIdentifier}
              initialView={passwordRecoveryMode ? 'reset' : 'login'}
              statusBanner={authStatusBanner}
              onCancelPasswordRecovery={async () => {
                await logoutCustomer();
                passwordRecoveryRef.current = false;
                setPasswordRecoveryMode(false);
                setAuthSession(null);
              }}
              onAuthenticated={(session) => {
                clearPendingOAuthReveal();
                freshLoginEligibleRef.current = false;
                setAuthStatusBanner(null);
                passwordRecoveryRef.current = false;
                setPasswordRecoveryMode(false);
                setAuthSession(session);
                setIsReturningUser(true);
                setLoggedOutToLogin(false);
                setBrandRevealTransitioning(false);
                setShowBrandReveal(true);
                setViewMode('homepage');
              }}
            />
          </Suspense>
        </ScreenErrorBoundary>
        {coldSplashOverlayElement}
      </>
    );
  }

  const showroomActive = SHOWROOM_ENABLED && viewMode === 'showroom' && !showBrandReveal;
  const coldSplashTransitionActive = coldSplashOverlayActive && Boolean(!authGateEnabled || authSession);

  const renderBrandRevealStage = showBrandReveal && !brandRevealTransitioning;

  return (
    <>
    <div className={`relative ${renderBrandRevealStage ? 'min-h-[100dvh] bg-[#FFFFFF] text-[#1D1D1F]' : 'bg-[#FFFFFF] text-[#1D1D1F]'}`}>
      {SHOWROOM_ENABLED && (
        <Suspense fallback={null}>
          <LazyPreloader progress={loadProgress} visible={showroomActive && preloaderVisible} />
        </Suspense>
      )}

      {showroomActive && (
        <Suspense fallback={null}>
          <LazyExperienceCanvas
            scrollProgressRef={scrollProgressRef}
            deviceTier={deviceTier}
            selectedApp={selectedApp}
            onSelectApp={(app) => {
              setDrawerSection(null);
              setSelectedApp(app);
            }}
            onLoadProgress={handleLoadProgress}
            onContextLost={() => setWebglSupported(false)}
            paused={!isAppVisible}
            showroomReturnKey={showroomReturnKey}
            onCrossedDoorway={triggerDoorwayFlashTransition}
          />
        </Suspense>
      )}

      {showroomActive && (
        <Suspense fallback={null}>
          <LazyHudOverlay
            activeScene={activeScene}
            scrollProgress={scrollProgress}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            onOpenDrawer={(section) => {
              setSelectedApp(null);
              setDrawerSection(section);
            }}
            onExitShowroom={triggerDoorwayFlashTransition}
            onJumpToScene={handleJumpToScene}
            isMobile={deviceTier.isMobile}
          />

          <LazySpecDrawer
            drawerSection={drawerSection}
            selectedApp={selectedApp}
            onClose={() => {
              setDrawerSection(null);
              setSelectedApp(null);
            }}
            onSelectApp={(app) => {
              setDrawerSection(null);
              setSelectedApp(app);
            }}
            onJumpToScene={handleJumpToScene}
          />
        </Suspense>
      )}

      {showroomActive && (
        /* Keep ScrollTrack outside Suspense so GSAP ScrollTrigger binds synchronously on first entry */
        <div
          ref={scrollContainerRef}
          aria-hidden="true"
          className="relative z-10 pointer-events-none"
          style={{ height: deviceTier.isMobile ? '1100vh' : '1350vh' }}
        />
      )}

      {viewMode === 'homepage' && !showBrandReveal && (
        <ScreenErrorBoundary fallbackTitle="Home view interrupted">
          <Suspense fallback={coldSplashOverlayElement ? null : <StartupSplash />}>
            <LazyTaitonHomepage
              onReturnToShowroom={handleReturnToShowroom}
              customerUser={authSession?.user ?? null}
              onLogout={handleExplicitLogout}
              onOpenLogin={
                !isNativeAndroid()
                  ? () => setLoginPreviewMode(isReturningUser ? 'returning' : 'first-time')
                  : undefined
              }
              introOverlayPaused={false}
              splashRevealing={coldSplashTransitionActive}
              splashHeaderLogoVisible={!coldSplashTransitionActive || splashLogoLanded}
            />
          </Suspense>
        </ScreenErrorBoundary>
      )}

      {viewMode === 'homepage' && !showBrandReveal && (
        <Suspense fallback={null}>
          <LazyTProChatbotButton />
        </Suspense>
      )}

      {showBrandReveal && (
        <ScreenErrorBoundary fallbackTitle="Brand reveal interrupted">
          <Suspense fallback={<div className="fixed inset-0 z-[120] bg-[#FFFFFF]" />}>
            <LazyTaitonValmoraReveal
              onTransitionStart={() => setBrandRevealTransitioning(true)}
              onRevealComplete={() => {
                setBrandRevealTransitioning(false);
                setShowBrandReveal(false);
                setViewMode('homepage');
              }}
            />
          </Suspense>
        </ScreenErrorBoundary>
      )}

      {showroomActive && (
        <Suspense fallback={null}>
          <LazyCinematicFlashOverlay ref={flashOverlayRef} />
        </Suspense>
      )}
    </div>
    {coldSplashOverlayElement}
    </>
  );
}

export default App;
