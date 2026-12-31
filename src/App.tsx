import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplashToHomeTransition, StartupSplash } from './components/StartupSplash';
import { TaitonHomepage } from './components/TaitonHomepage';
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
const LazyTProChatbotButton = lazy(() =>
  import('./components/tpro/TProChatbotButton').then((m) => ({ default: m.TProChatbotButton })),
);
const LazyVerticalScrollPrototype = import.meta.env.DEV
  ? lazy(() =>
      import('./components/VerticalScrollPrototype').then((m) => ({
        default: m.VerticalScrollPrototype,
      })),
    )
  : null;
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

if (!isNativeAndroid() && SHOWROOM_ENABLED) {
  gsap.registerPlugin(ScrollTrigger);
}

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

function getDeviceTier(): DeviceTier {
  const width = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const isMobile = width < 768;
  const isTablet = width >= 768 && width < 1024;
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : null;
  const memoryGb = typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : undefined;
  const cores = typeof nav?.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined;
  const prefersReduced =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const isLowEndMobile =
    isMobile &&
    (prefersReduced || (memoryGb !== undefined && memoryGb <= 4) || (cores !== undefined && cores <= 4));
  const isMidMobile =
    isMobile &&
    !isLowEndMobile &&
    ((memoryGb !== undefined && memoryGb <= 6) || (cores !== undefined && cores <= 6));
  const tier = isLowEndMobile ? 'low' : isMidMobile ? 'mid' : 'high';

  return {
    isMobile,
    isTablet,
    dpr: isLowEndMobile ? [1, 1.15] : isMidMobile ? [1, 1.35] : isMobile ? [1, 1.5] : isTablet ? [1, 1.75] : [1, 2],
    particleCount: isLowEndMobile ? 140 : isMidMobile ? 210 : isMobile ? 280 : isTablet ? 520 : 860,
    enableTransmission: tier === 'high' || !isMobile,
    shadowMapSize: isLowEndMobile ? 512 : tier === 'high' && isMobile ? 1536 : isMobile ? 1024 : isTablet ? 1024 : 2048,
    envResolution: isLowEndMobile ? 128 : 256,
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
    () =>
      import.meta.env.DEV &&
      typeof window !== 'undefined' &&
      window.location.hash === '#__vscroll_proto',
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
      if (import.meta.env.DEV) {
        setProtoRoute(window.location.hash === '#__vscroll_proto');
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
    const tierLabel = deviceTier.dpr[1] <= 1.2 ? 'low' : deviceTier.dpr[1] <= 1.4 ? 'mid' : 'high';
    document.documentElement.dataset.taitonTier = tierLabel;
  }, [deviceTier.dpr]);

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

  // Preload reveal bundle while LoginScreen is shown so fresh sign-in starts reveal immediately
  useEffect(() => {
    if (authGateEnabled && (!authSession || loggedOutToLogin || Boolean(loginPreviewMode))) {
      void import('./components/TaitonValmoraReveal');
    }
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
    if (isTransitioningRef.current || viewModeRef.current === 'homepage') return;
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

    if (isNativeAndroid()) {
      if (!scrollTriggerRegisteredRef.current) {
        gsap.registerPlugin(ScrollTrigger);
        scrollTriggerRegisteredRef.current = true;
      } else {
        ScrollTrigger.enable();
      }
    }

    const tweenState = { progress: scrollProgressRef.current };
    const ctx = gsap.context(() => {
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

    const refreshRaf = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      window.cancelAnimationFrame(refreshRaf);
      ctx.revert();
      if (isNativeAndroid() && scrollTriggerRegisteredRef.current) {
        ScrollTrigger.disable(false, true);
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
      ((authGateEnabled && !authSession) ||
        loggedOutToLogin ||
        passwordRecoveryMode ||
        showBrandReveal ||
        viewMode !== 'homepage')
    ) {
      setColdSplashDone(true);
    }
  }, [
    coldSplashDone,
    authChecking,
    authGateEnabled,
    authSession,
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

  if (import.meta.env.DEV && LazyVerticalScrollPrototype && protoRoute) {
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
    return <StartupSplash />;
  }

  if ((authGateEnabled && !authSession) || loggedOutToLogin || passwordRecoveryMode) {
    return (
      <Suspense fallback={<StartupSplash />}>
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
    );
  }

  const showroomActive = SHOWROOM_ENABLED && viewMode === 'showroom' && !showBrandReveal;
  const coldSplashTransitionActive =
    isNativeAndroid() &&
    !coldSplashDone &&
    !authChecking &&
    (!authGateEnabled || Boolean(authSession)) &&
    !loggedOutToLogin &&
    !passwordRecoveryMode &&
    !showBrandReveal &&
    viewMode === 'homepage';

  const renderBrandRevealStage = showBrandReveal && !brandRevealTransitioning;

  return (
    <div className={`relative ${renderBrandRevealStage ? 'min-h-[100dvh] bg-[#050608] text-[#FFFFFF]' : 'bg-[#FFFFFF] text-[#172B3A]'}`}>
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
        <TaitonHomepage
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
      )}

      {viewMode === 'homepage' && !showBrandReveal && (
        <Suspense fallback={null}>
          <LazyTProChatbotButton />
        </Suspense>
      )}

      {coldSplashTransitionActive && (
        <SplashToHomeTransition
          onLogoLanded={handleLogoLanded}
          onComplete={handleColdSplashComplete}
        />
      )}

      {showBrandReveal && (
        <Suspense fallback={<div className="fixed inset-0 z-[120] bg-[#050608]" />}>
          <LazyTaitonValmoraReveal
            onTransitionStart={() => setBrandRevealTransitioning(true)}
            onRevealComplete={() => {
              setBrandRevealTransitioning(false);
              setShowBrandReveal(false);
              setViewMode('homepage');
            }}
          />
        </Suspense>
      )}

      {showroomActive && (
        <Suspense fallback={null}>
          <LazyCinematicFlashOverlay ref={flashOverlayRef} />
        </Suspense>
      )}
    </div>
  );
}

export default App;
