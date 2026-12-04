import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Volume2, VolumeX, ArrowDown, Compass, Menu, X } from 'lucide-react';
import { SCENES } from '../data/scenes';
import type { DrawerSection, SceneMetadata } from '../types/scene';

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
  onJumpToScene: (progress: number) => void;
  isMobile: boolean;
}

export function HudOverlay({
  activeScene,
  scrollProgress,
  soundEnabled,
  onToggleSound,
  onOpenDrawer,
  onJumpToScene,
  isMobile,
}: HudOverlayProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isHero = activeScene.index === 1 && scrollProgress < 0.09;
  const isFinale = activeScene.index === 7;
  const isCompactHeadingCard =
    activeScene.index === 1 ||
    activeScene.index === 3 ||
    activeScene.index === 4 ||
    activeScene.index === 5;
  const isCompactGalleryCard = activeScene.index === 6;

  // Smooth fade-out for Scene 07 lower-left branding after brief overview visibility (0.88..0.908 -> fades 0.908..0.925)
  const finaleFadeT = Math.min(1, Math.max(0, (scrollProgress - 0.908) / 0.017));
  const finaleOpacity = 1 - finaleFadeT * finaleFadeT * (3 - 2 * finaleFadeT);
  const showFinaleBrand = isFinale && scrollProgress < 0.925 && finaleOpacity > 0.01;

  useEffect(() => {
    if (!isMobile) {
      setMobileMenuOpen(false);
    }
  }, [isMobile]);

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
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between px-4 py-4 sm:px-8 sm:py-6">
      {/* Subtle top/bottom atmospheric scrims */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-20 bg-gradient-to-b from-[#15191E]/65 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#15191E]/75 to-transparent"
      />

      {/* Top Architectural Navigation Bar */}
      <header className="pointer-events-auto relative z-10 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onJumpToScene(0);
          }}
          className="group flex shrink-0 items-center gap-3 rounded-sm border border-[#AEB8C2]/20 bg-[#222A32]/90 px-3 py-1.5 text-left shadow-[0_8px_22px_-8px_rgba(0,0,0,0.5)] backdrop-blur-md transition-all duration-[250ms] hover:border-[#347EAE] focus:outline-none"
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
              stroke="#C6A46A"
              strokeOpacity="0.9"
              strokeWidth="1.7"
            />
            <path d="M14 17H34M24 17V34" stroke="#F4F1EB" strokeWidth="2.0" />
          </svg>
          <div>
            <span className="block font-display text-xs font-semibold tracking-[0.34em] text-[#F4F1EB] sm:text-sm">
              TAITON
            </span>
            <span className="hidden font-mono text-[9px] tracking-[0.24em] text-[#AEB6BF] sm:block">
              ARCHITECTURAL HARDWARE
            </span>
          </div>
        </button>

        {/* Desktop navigation */}
        <nav
          className="hidden items-center gap-2 rounded-sm border border-[#AEB8C2]/20 bg-[#222A32]/90 px-3 py-1 shadow-[0_8px_22px_-8px_rgba(0,0,0,0.5)] backdrop-blur-md sm:flex"
          aria-label="Primary navigation"
        >
          {NAV_ITEMS.map(([label, key]) => (
            <button
              key={key}
              type="button"
              onClick={() => onOpenDrawer(key)}
              className="rounded-sm px-2.5 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[#F4F1EB] transition-all duration-[250ms] hover:-translate-y-0.5 hover:bg-[#15191E]/60 hover:text-[#C6A46A]"
            >
              {label}
            </button>
          ))}
        </nav>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-primary-nav"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="sky-btn-secondary flex items-center gap-1.5 rounded-sm px-3 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.2em] sm:hidden"
        >
          {mobileMenuOpen ? <X className="h-3.5 w-3.5 text-[#C6A46A]" /> : <Menu className="h-3.5 w-3.5 text-[#AEB8C2]" />}
          <span>Menu</span>
        </button>

        {/* Mobile dropdown navigation */}
        <AnimatePresence>
          {mobileMenuOpen && (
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
                  className="flex items-center justify-between rounded-sm px-3 py-2.5 text-left font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[#F4F1EB] transition-all duration-[250ms] hover:bg-[#15191E]/70 hover:text-[#C6A46A]"
                >
                  <span>{label}</span>
                  <span className="text-[9px] text-[#C6A46A]">↗</span>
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
              className="hud-text-shadow flex flex-col items-center rounded-sm bg-[radial-gradient(ellipse_at_center,rgba(21,25,30,0.72)_0%,rgba(21,25,30,0.34)_56%,transparent_84%)] px-6 py-5 text-center sm:px-12 sm:py-7"
            >
              <span className="mb-3 font-mono text-[10px] font-medium tracking-[0.38em] text-[#C6A46A] sm:text-xs">
                PRECISION ARCHITECTURAL SYSTEMS
              </span>
              <h1 className="font-display text-4xl font-semibold tracking-[0.32em] text-[#F4F1EB] sm:text-6xl md:text-7xl">
                TAITON
              </h1>
              <p className="mt-3 font-mono text-[11px] font-medium tracking-[0.38em] text-[#AEB6BF] sm:text-xs">
                ARCHITECTURAL HARDWARE
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Subtle Side Telemetry during Scenes 01–06 */}
        <AnimatePresence>
          {!isHero && !isFinale && (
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
                className={`flex items-center gap-2 font-mono font-medium text-[#C6A46A] ${
                  isCompactGalleryCard
                    ? 'mb-1 text-[8.5px] tracking-[0.2em] sm:text-[9px]'
                    : 'mb-1.5 text-[10px] tracking-[0.26em]'
                }`}
              >
                <span>SCENE {activeScene.code}</span>
                <span className="text-[#AEB8C2]/40">//</span>
                <span className="text-[#AEB6BF]">{activeScene.cameraAngleLabel}</span>
              </div>
              <h2
                className={`font-display font-semibold text-[#F4F1EB] ${
                  isCompactGalleryCard
                    ? 'text-sm leading-tight tracking-[0.12em] sm:text-base'
                    : 'text-lg tracking-[0.14em] sm:text-2xl'
                }`}
              >
                {activeScene.title}
              </h2>
              {activeScene.caption && (
                <p
                  className={`text-[#AEB6BF] ${
                    isCompactGalleryCard
                      ? 'mt-1 text-[10px] leading-snug sm:text-[11px]'
                      : 'mt-1.5 text-xs leading-relaxed sm:text-[13px]'
                  }`}
                >
                  {activeScene.caption}
                </p>
              )}
              {!isMobile && (activeScene.index === 1 || activeScene.index === 3 || activeScene.index === 4 || activeScene.index === 5) && (
                <div
                  className={`${
                    activeScene.caption ? 'mt-2.5' : 'mt-1.5'
                  } inline-flex items-center gap-1.5 font-mono text-[9px] tracking-[0.22em] text-[#AEB8C2]`}
                >
                  <Compass className="h-3 w-3 text-[#C6A46A]" />
                  <span>DRAG OBJECT TO INSPECT</span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scene 07 Lower-Left Branding Overlay (fades smoothly after initial scroll in Scene 07) */}
        <AnimatePresence>
          {showFinaleBrand && (
            <motion.div
              key="finale-brand-banner"
              initial={{ opacity: 0, x: -14 }}
              animate={{ opacity: finaleOpacity, x: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              className="sky-card pointer-events-none absolute bottom-3 left-0 z-10 w-fit max-w-[235px] rounded-sm px-3 py-2 backdrop-blur-md sm:bottom-8 sm:max-w-[280px] sm:px-3.5 sm:py-2.5"
            >
              <h2 className="font-display text-sm font-semibold leading-snug tracking-[0.14em] text-[#F4F1EB] sm:text-lg">
                TRILLIONS-ALUMINIUM DOORS
              </h2>
              <p className="mt-1 font-mono text-[10px] font-medium tracking-[0.22em] text-[#C6A46A] sm:text-[11px]">
                powered by TAITON
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Telemetry Bar: Section Indicator, Scroll Progress, Sound ON/OFF */}
      <footer className="pointer-events-auto relative z-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        {/* Left: Active Scene Indicator */}
        <div className="flex w-fit items-center gap-3 rounded-sm border border-[#AEB8C2]/20 bg-[#222A32]/90 px-3 py-1.5 font-mono text-[10px] font-medium tracking-[0.24em] shadow-[0_8px_22px_-8px_rgba(0,0,0,0.5)] backdrop-blur-md">
          <span className="text-[#C6A46A]">{activeScene.code}</span>
          <span className="text-[#AEB8C2]/40">/</span>
          <span className="text-[#AEB6BF]">07</span>
          <span className="hidden text-[#AEB8C2]/30 sm:inline">|</span>
          <span className="hidden text-[#F4F1EB] sm:inline">{activeScene.subtitle}</span>
        </div>

        {/* Center: Hero Scroll Cue OR Interactive 7-Node Progress Rail */}
        <div className="flex flex-col items-center gap-2 rounded-sm border border-[#AEB8C2]/20 bg-[#222A32]/90 px-4 py-1.5 shadow-[0_8px_22px_-8px_rgba(0,0,0,0.5)] backdrop-blur-md">
          {isHero && (
            <div className="flex animate-pulse items-center gap-2 font-mono text-[10px] font-medium tracking-[0.3em] text-[#C6A46A]">
              <ArrowDown className="h-3 w-3 text-[#C6A46A]" />
              <span>{isMobile ? 'SWIPE TO EXPLORE' : 'SCROLL TO EXPLORE'}</span>
            </div>
          )}

          <div className="flex items-center gap-2">
            {SCENES.map((scene) => {
              const active = activeScene.index === scene.index;
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => onJumpToScene((scene.range[0] + scene.range[1]) * 0.5)}
                  title={`${scene.code} ${scene.title}`}
                  aria-label={`Jump to Scene ${scene.code}: ${scene.title}`}
                  className="group py-1 focus:outline-none"
                >
                  <span
                    className={`block h-[2.5px] rounded-full transition-all duration-300 ${
                      active
                        ? 'w-7 bg-[#C6A46A]'
                        : 'w-3.5 bg-[#AEB8C2]/30 group-hover:w-5 group-hover:bg-[#347EAE]'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="h-[2px] w-48 overflow-hidden rounded-full bg-[#15191E] sm:w-64">
            <div
              className="h-full bg-gradient-to-r from-[#347EAE] to-[#C6A46A]"
              style={{ width: `${Math.round(scrollProgress * 100)}%` }}
            />
          </div>
        </div>

        {/* Right: User-Controlled Sound ON/OFF */}
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={soundEnabled}
            className="sky-btn-secondary flex items-center gap-2 rounded-sm px-3 py-1.5 font-mono text-[10px] font-medium tracking-[0.22em]"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="h-3.5 w-3.5 text-[#C6A46A]" />
                <span>SOUND ON</span>
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5 text-[#AEB6BF]" />
                <span>SOUND OFF</span>
              </>
            )}
          </button>
        </div>
      </footer>
    </div>
  );
}
