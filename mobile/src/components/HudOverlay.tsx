import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Volume2, VolumeX, ArrowDown, Compass, Menu, X, RotateCw } from 'lucide-react';
import { SCENES } from '../data/scenes';
import type { DrawerSection, SceneMetadata } from '../types/scene';
import { ScaleYHeading } from './ScaleYHeading';
import { isNativeAndroid, syncNativeStatusBarStyle } from '../native/capacitorBridge';

const NAV_ITEMS = [
  ['About', 'about'],
  ['Products', 'products'],
  ['Applications', 'applications'],
  ['Contact', 'contact'],
] as const;

interface HudOverlayProps {
  activeScene: SceneMetadata;
  scrollProgress: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenDrawer: (section: DrawerSection) => void;
  onExitShowroom?: () => void;
  onJumpToScene: (progress: number) => void;
  isMobile: boolean;
}

export function HudOverlay({
  activeScene,
  scrollProgress,
  soundEnabled,
  onToggleSound,
  onOpenDrawer,
  onExitShowroom,
  onJumpToScene,
  isMobile,
}: HudOverlayProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isAndroidShell = useMemo(() => isNativeAndroid(), []);
  const isHero = activeScene.index === 1 && scrollProgress < 0.03;
  const isTrillionsDoors = activeScene.index === 12;
  const isCompactHeadingCard = !isHero;
  const isCompactGalleryCard = false;

  useEffect(() => {
    if (!isMobile) {
      setMobileMenuOpen(false);
    }
  }, [isMobile]);

  useEffect(() => {
    void syncNativeStatusBarStyle(true);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <div className="taiton-safe-hud pointer-events-none fixed inset-0 z-20 flex flex-col justify-between px-4 py-4 sm:px-8 sm:py-6">
      {/* Subtle top/bottom atmospheric scrims */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-20 bg-gradient-to-b from-[#FFFFFF]/70 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#F5F5F7]/85 to-transparent"
      />

      {/* Top Architectural Navigation Bar */}
      <header className="pointer-events-auto relative z-10 flex items-center justify-between gap-3">
        {!isAndroidShell && (
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onJumpToScene(0);
            }}
            className="group flex shrink-0 items-center gap-3 rounded-sm border border-[#D6D6D6] bg-[#FFFFFF]/95 px-3 py-1.5 text-left shadow-sm backdrop-blur-md transition-all duration-[250ms] hover:border-[#0066CC] focus:outline-none"
            aria-label="TAITON Home"
          >
            <svg
              width="26"
              height="26"
              viewBox="0 0 48 48"
              fill="none"
              className="transition-transform duration-500 group-hover:rotate-45"
            >
              <polygon
                points="15,4 33,4 44,15 44,33 33,44 15,44 4,33 4,15"
                stroke="#0066CC"
                strokeOpacity="0.95"
                strokeWidth="1.8"
              />
              <path d="M14 17H34M24 17V34" stroke="#1D1D1F" strokeWidth="2.0" />
            </svg>
            <div>
              <span className="block font-display text-xs font-semibold tracking-[0.34em] text-[#1D1D1F] sm:text-sm">
                TAITON
              </span>
              <span className="hidden font-mono text-[9px] tracking-[0.24em] text-[#707070] sm:block">
                ARCHITECTURAL HARDWARE
              </span>
            </div>
          </button>
        )}

        {/* Desktop navigation */}
        <nav
          className="hidden items-center gap-2 rounded-sm border border-[#D6D6D6] bg-[#FFFFFF]/95 px-3 py-1 shadow-sm backdrop-blur-md sm:flex"
          aria-label="Primary navigation"
        >
          {NAV_ITEMS.map(([label, key]) => (
            <button
              key={key}
              type="button"
              onClick={() => onOpenDrawer(key)}
              className="rounded-sm px-2.5 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[#1D1D1F] transition-all duration-[250ms] hover:-translate-y-0.5 hover:bg-[#F5F5F7] hover:text-[#0066CC]"
            >
              {label}
            </button>
          ))}
        </nav>

        {/* Mobile right trigger: compact EXIT button on Android app, MENU dropdown on mobile web */}
        {isAndroidShell ? (
          <button
            type="button"
            onClick={() => onExitShowroom?.()}
            aria-label="Exit 3D Showroom to Home"
            className="sky-btn-secondary ml-auto flex items-center gap-1 rounded-sm px-2.5 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-[#1D1D1F]"
          >
            <X className="h-3 w-3 text-[#0066CC]" />
            <span>EXIT</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-primary-nav"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="sky-btn-secondary flex items-center gap-1.5 rounded-sm px-3 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.2em] sm:hidden"
          >
            {mobileMenuOpen ? <X className="h-3.5 w-3.5 text-[#0066CC]" /> : <Menu className="h-3.5 w-3.5 text-[#0066CC]" />}
            <span>Menu</span>
          </button>
        )}

        {/* Mobile dropdown navigation (web only) */}
        <AnimatePresence>
          {!isAndroidShell && mobileMenuOpen && (
            <motion.nav
              id="mobile-primary-nav"
              aria-label="Mobile navigation"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="sky-card absolute right-0 top-12 z-30 flex w-52 flex-col rounded-sm p-1.5 backdrop-blur-xl sm:hidden"
            >
              {NAV_ITEMS.map(([label, key]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenDrawer(key);
                  }}
                  className="flex items-center justify-between rounded-sm px-3 py-2.5 text-left font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[#1D1D1F] transition-all duration-[250ms] hover:bg-[#F5F5F7] hover:text-[#0066CC]"
                >
                  <span>{label}</span>
                  <span className="text-[9px] text-[#0066CC]">↗</span>
                </button>
              ))}
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      {/* Center / Edge Editorial Scene Typography */}
      <main className="relative z-10 flex flex-1 items-center justify-center">
        {/* Hero Center Overlay (Scene 01) */}
        <AnimatePresence>
          {isHero && (
            <motion.div
              key="hero-overlay"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="hud-text-shadow flex flex-col items-center rounded-sm bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.92)_0%,rgba(245,245,247,0.72)_56%,transparent_84%)] px-6 py-5 text-center sm:px-12 sm:py-7"
            >
              <span className="mb-3 font-mono text-[10px] font-medium tracking-[0.38em] text-[#0066CC] sm:text-xs">
                PRECISION ARCHITECTURAL SYSTEMS
              </span>
              <ScaleYHeading
                tag="h1"
                className="justify-center font-display text-4xl font-semibold tracking-[0.32em] text-[#1D1D1F] sm:text-6xl md:text-7xl"
              >
                TAITON
              </ScaleYHeading>
              <p className="mt-3 font-mono text-[11px] font-medium tracking-[0.38em] text-[#707070] sm:text-xs">
                ARCHITECTURAL HARDWARE
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Android 3D Showroom: Compact Year + Product Name Shown After Scrolling/Swiping Past Initial Screen */}
        {isAndroidShell && !isHero && (
          <div className="pointer-events-none absolute inset-x-0 top-1.5 z-10 flex justify-center px-3">
            <motion.div
              key={activeScene.id}
              initial={{ opacity: 0.35, y: -3 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="w-fit max-w-[min(86vw,340px)] rounded-2xl border border-[#D6D6D6] bg-[#FFFFFF]/95 px-4 py-1.5 text-center shadow-sm backdrop-blur-md"
            >
              <div className="font-mono text-[9px] font-semibold leading-none tracking-[0.26em] text-[#0066CC]">
                {activeScene.year}
              </div>
              <h2 className="mt-1 font-display text-[11.5px] font-semibold leading-[1.2] tracking-[0.05em] text-[#1D1D1F]">
                {activeScene.title}
              </h2>
            </motion.div>
          </div>
        )}

        {/* Desktop / Mobile Web Scene Info Card */}
        <AnimatePresence>
          {!isAndroidShell && !isHero && (
            <motion.div
              key={activeScene.id}
              initial={{ opacity: 0, x: -14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              className={`sky-card absolute left-0 z-10 rounded-sm backdrop-blur-md ${
                isCompactGalleryCard
                  ? 'bottom-2 max-w-[225px] px-2.5 py-1.5 sm:bottom-4 sm:max-w-[252px] sm:px-3 sm:py-2'
                  : isCompactHeadingCard
                    ? 'bottom-3 w-fit max-w-[270px] px-3 py-2 sm:bottom-8 sm:max-w-[330px] sm:px-3.5 sm:py-2.5'
                    : 'bottom-3 max-w-xs px-3.5 py-2.5 sm:bottom-8 sm:max-w-sm sm:px-4 sm:py-3'
              }`}
            >
              <div
                className={`flex items-center gap-2 font-mono font-medium text-[#0066CC] ${
                  isCompactGalleryCard
                    ? 'mb-1 text-[8.5px] tracking-[0.2em] sm:text-[9px]'
                    : 'mb-1.5 text-[10px] tracking-[0.26em]'
                }`}
              >
                <span>{activeScene.code} · {activeScene.year}</span>
                <span className="text-[#D6D6D6]">//</span>
                <span className="text-[#707070]">{activeScene.cameraAngleLabel}</span>
              </div>
              <ScaleYHeading
                key={activeScene.id}
                tag="h2"
                className={`font-display font-semibold text-[#1D1D1F] ${
                  isCompactGalleryCard
                    ? 'text-sm leading-tight tracking-[0.12em] sm:text-base'
                    : 'text-lg tracking-[0.14em] sm:text-2xl'
                }`}
              >
                {activeScene.title}
              </ScaleYHeading>
              {isTrillionsDoors && (
                <p className="mt-1 font-mono text-[9.5px] font-medium tracking-[0.2em] text-[#0066CC]">
                  TRILLIONS-ALUMINIUM DOORS · powered by TAITON
                </p>
              )}
              {activeScene.caption && (
                <p
                  className={`text-[#707070] ${
                    isCompactGalleryCard
                      ? 'mt-1 text-[10px] leading-snug sm:text-[11px]'
                      : 'mt-1.5 text-xs leading-relaxed sm:text-[13px]'
                  }`}
                >
                  {activeScene.caption}
                </p>
              )}
              <div
                className={`${
                  activeScene.caption ? 'mt-2.5' : 'mt-1.5'
                } flex flex-wrap items-center gap-2.5 font-mono text-[9px] tracking-[0.2em] text-[#707070]`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Compass className="h-3 w-3 text-[#0066CC]" />
                  <span>{isMobile ? 'DRAG 360° · TAP DOOR' : 'DRAG 360° · CLICK DOORS TO OPERATE'}</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent('taiton:rotate360', {
                        detail: { sceneIndex: activeScene.index, action: 'spin' },
                      })
                    )
                  }
                  className="pointer-events-auto inline-flex items-center gap-1 rounded-sm border border-[#D6D6D6] bg-[#FFFFFF]/95 px-2 py-0.5 text-[9px] font-medium tracking-[0.18em] text-[#0066CC] transition-colors hover:border-[#0066CC] hover:bg-[#F5F5F7]"
                >
                  <RotateCw className="h-2.5 w-2.5" />
                  <span>360° SPIN</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Telemetry Bar: Section Indicator, Scroll Progress, Sound ON/OFF */}
      <footer
        className={`pointer-events-auto relative z-10 flex flex-col sm:flex-row sm:items-end sm:justify-between ${
          isAndroidShell ? 'gap-1.5' : 'gap-3'
        }`}
      >
        {/* Left: Active Scene Indicator */}
        <div
          className={`flex w-fit items-center rounded-sm border border-[#D6D6D6] bg-[#FFFFFF]/95 font-mono font-medium shadow-sm backdrop-blur-md ${
            isAndroidShell
              ? 'gap-2 px-2.5 py-1 text-[9px] tracking-[0.18em]'
              : 'gap-3 px-3 py-1.5 text-[10px] tracking-[0.24em]'
          }`}
        >
          <span className="text-[#0066CC]">{activeScene.code}</span>
          <span className="text-[#D6D6D6]">/</span>
          <span className="text-[#707070]">{String(SCENES.length).padStart(2, '0')}</span>
          <span className="hidden text-[#D6D6D6] sm:inline">|</span>
          <span className="hidden text-[#1D1D1F] sm:inline">{activeScene.subtitle}</span>
        </div>

        {/* Center: Hero Scroll Cue OR Interactive 13-Node Journey Timeline */}
        <div
          className={`flex flex-col items-center rounded-sm border border-[#D6D6D6] bg-[#FFFFFF]/95 shadow-sm backdrop-blur-md sm:px-4 ${
            isAndroidShell ? 'gap-1 px-2.5 py-1' : 'gap-2 px-3 py-1.5'
          }`}
        >
          {isHero && (
            <div
              className={`flex animate-pulse items-center font-mono font-medium text-[#0066CC] ${
                isAndroidShell
                  ? 'gap-1.5 text-[8.5px] tracking-[0.22em]'
                  : 'gap-2 text-[10px] tracking-[0.3em]'
              }`}
            >
              <ArrowDown className={isAndroidShell ? 'h-2.5 w-2.5 text-[#0066CC]' : 'h-3 w-3 text-[#0066CC]'} />
              <span>{isMobile ? 'SWIPE TO EXPLORE' : 'SCROLL TO EXPLORE'}</span>
            </div>
          )}

          <div className={`flex items-center ${isAndroidShell ? 'gap-1.5' : 'gap-1.5 sm:gap-2'}`}>
            {SCENES.map((scene) => {
              const active = activeScene.index === scene.index;
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => onJumpToScene(scene.range[0] + (scene.range[1] - scene.range[0]) * 0.9)}
                  title={`${scene.code} · ${scene.year} — ${scene.title}`}
                  aria-label={`Jump to Scene ${scene.code} (${scene.year}): ${scene.title}`}
                  className={`group focus:outline-none ${isAndroidShell ? 'py-0.5' : 'py-1'}`}
                >
                  <span
                    className={`block h-[2.5px] rounded-full transition-all duration-300 ${
                      active
                        ? 'w-5 bg-[#0066CC] sm:w-7'
                        : 'w-2 bg-[#D6D6D6] group-hover:w-3.5 group-hover:bg-[#86868B] sm:w-3 sm:group-hover:w-4'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div
            className={`overflow-hidden rounded-full bg-[#E6E6E8] ${
              isAndroidShell ? 'h-[1.5px] w-40' : 'h-[2px] w-48 sm:w-64'
            }`}
          >
            <div
              className="h-full bg-[#0066CC]"
              style={{ width: `${Math.round(scrollProgress * 100)}%` }}
            />
          </div>
        </div>

        {/* Right: User-Controlled Sound ON/OFF (hidden on Android UI; audio engine intact) */}
        {!isAndroidShell && (
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={onToggleSound}
              aria-pressed={soundEnabled}
              className="sky-btn-secondary flex items-center gap-2 rounded-sm px-3 py-1.5 font-mono text-[10px] font-medium tracking-[0.22em]"
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-[#0066CC]" />
                  <span>SOUND ON</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-[#707070]" />
                  <span>SOUND OFF</span>
                </>
              )}
            </button>
          </div>
        )}
      </footer>
    </div>
  );
}
