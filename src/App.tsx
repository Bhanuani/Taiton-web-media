import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ExperienceCanvas } from './three/ExperienceCanvas';
import { HudOverlay } from './components/HudOverlay';
import { Preloader } from './components/Preloader';
import { SpecDrawer } from './components/SpecDrawer';
import { WebGLFallback } from './components/WebGLFallback';
import { CinematicFlashOverlay } from './components/CinematicFlashOverlay';
import { TaitonHomepage } from './components/TaitonHomepage';
import { SCENES } from './data/scenes';
import { soundEngine } from './audio/soundEngine';
import type { ApplicationSpec, DeviceTier, DrawerSection } from './types/scene';

gsap.registerPlugin(ScrollTrigger);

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

  return {
    isMobile,
    isTablet,
    dpr: isMobile ? [1, 1.35] : isTablet ? [1, 1.65] : [1, 2],
    particleCount: isMobile ? 280 : isTablet ? 520 : 860,
    enableTransmission: !isMobile,
    shadowMapSize: isMobile ? 512 : isTablet ? 1024 : 2048,
    envResolution: isMobile ? 128 : 256,
  };
}

export function App() {
  const [webglSupported, setWebglSupported] = useState<boolean>(() => detectWebGLSupport());
  const [deviceTier, setDeviceTier] = useState<DeviceTier>(() => getDeviceTier());
  const [loadProgress, setLoadProgress] = useState(0);
  const [preloaderVisible, setPreloaderVisible] = useState(true);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [drawerSection, setDrawerSection] = useState<DrawerSection>(null);
  const [selectedApp, setSelectedApp] = useState<ApplicationSpec | null>(null);
  const [viewMode, setViewMode] = useState<'showroom' | 'homepage'>('showroom');

  const scrollProgressRef = useRef(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const flashOverlayRef = useRef<HTMLDivElement>(null);
  const isTransitioningRef = useRef(false);
  const viewModeRef = useRef<'showroom' | 'homepage'>('showroom');
  viewModeRef.current = viewMode;

  useEffect(() => {
    const onResize = () => setDeviceTier(getDeviceTier());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    return () => {
      soundEngine.dispose();
    };
  }, []);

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
    const camState = { progress: scrollProgressRef.current };

    const tl = gsap.timeline({
      onComplete: () => {
        isTransitioningRef.current = false;
      },
    });

    // 1. Push camera smoothly through doorway & expand cinematic light flash across full screen
    tl.to(camState, {
      progress: 1.0,
      duration: 0.42,
      ease: 'power2.in',
      onUpdate: () => {
        scrollProgressRef.current = camState.progress;
      },
    })
      .to(
        flashEl,
        {
          opacity: 1,
          scale: 1.12,
          duration: 0.42,
          ease: 'power2.in',
        },
        0
      )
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
    if (isTransitioningRef.current) return;
    const flashEl = flashOverlayRef.current;
    isTransitioningRef.current = true;

    const finishReturn = () => {
      scrollProgressRef.current = targetProgress;
      setScrollProgress(targetProgress);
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

  // Synchronize scroll timeline with GSAP ScrollTrigger while in 3D showroom mode
  useEffect(() => {
    if (!webglSupported || viewMode !== 'showroom' || !scrollContainerRef.current) return;

    const tweenState = { progress: scrollProgressRef.current };
    const ctx = gsap.context(() => {
      gsap.to(tweenState, {
        progress: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: scrollContainerRef.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.65,
          onUpdate: (self) => {
            if (isTransitioningRef.current) return;
            scrollProgressRef.current = self.progress;
            setScrollProgress(self.progress);
            if (self.progress >= 0.978) {
              triggerDoorwayFlashTransition();
            }
          },
        },
      });
    });

    return () => ctx.revert();
  }, [webglSupported, viewMode, triggerDoorwayFlashTransition]);

  // Update spatial soundscape subtly as scene transitions occur
  useEffect(() => {
    if (soundEnabled) {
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
    const fallback = window.setTimeout(() => {
      setLoadProgress(100);
      setPreloaderVisible(false);
    }, 3200);
    return () => window.clearTimeout(fallback);
  }, []);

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

  if (!webglSupported) {
    return <WebGLFallback />;
  }

  const preFlashIntensity =
    viewMode === 'showroom'
      ? Math.max(0, Math.min(0.62, ((scrollProgress - 0.942) / (0.978 - 0.942)) * 0.62))
      : 0;

  return (
    <div className={viewMode === 'homepage' ? 'relative bg-[#030303] text-[#F4F1EB]' : 'relative bg-[#15191E] text-[#F4F1EB]'}>
      <Preloader progress={loadProgress} visible={preloaderVisible} />

      <ExperienceCanvas
        scrollProgressRef={scrollProgressRef}
        deviceTier={deviceTier}
        selectedApp={selectedApp}
        onSelectApp={(app) => {
          setDrawerSection(null);
          setSelectedApp(app);
        }}
        onLoadProgress={handleLoadProgress}
        onContextLost={() => setWebglSupported(false)}
        paused={viewMode === 'homepage'}
      />

      {viewMode === 'showroom' && (
        <>
          <HudOverlay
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

          <SpecDrawer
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

          {/* Continuous ScrollTrack driving GSAP ScrollTrigger */}
          <div
            ref={scrollContainerRef}
            aria-hidden="true"
            className="relative z-10 pointer-events-none"
            style={{ height: deviceTier.isMobile ? '620vh' : '780vh' }}
          />
        </>
      )}

      {viewMode === 'homepage' && (
        <TaitonHomepage onReturnToShowroom={handleReturnToShowroom} />
      )}

      <CinematicFlashOverlay ref={flashOverlayRef} preFlashIntensity={preFlashIntensity} />
    </div>
  );
}

export default App;
