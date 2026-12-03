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
  const isFinale = activeScene.index === 7 && scrollProgress > 0.89;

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
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between px-4 py-4 sm:px-8 sm:py-7">
      {/* Subtle top/bottom white-to-sky gradient scrims for crisp legibility */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-28 bg-gradient-to-b from-[#FFFFFF]/90 via-[#EAF6FF]/55 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#FFFFFF]/92 via-[#EAF6FF]/60 to-transparent"
      />

      {/* Top Minimal Navigation Bar */}
      <header className="pointer-events-auto relative z-10 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onJumpToScene(0);
          }}
          className="group flex shrink-0 items-center gap-3 text-left focus:outline-none"
          aria-label="TAITON Home"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 48 48"
            fill="none"
            className="transition-transform duration-500 group-hover:rotate-45"
          >
            <polygon
              points="15,4 33,4 44,15 44,33 33,44 15,44 4,33 4,15"
              stroke="#55A9E8"
              strokeOpacity="0.95"
              strokeWidth="1.6"
            />
            <path d="M14 17H34M24 17V34" stroke="#123B63" strokeWidth="1.9" />
          </svg>
          <div>
            <span className="hud-text-shadow block font-display text-xs font-semibold tracking-[0.34em] text-[#123B63] sm:text-sm">
              TAITON
            </span>
            <span className="hidden font-mono text-[9px] tracking-[0.24em] text-[#60758A] sm:block">
              ARCHITECTURAL HARDWARE
            </span>
          </div>
        </button>

        {/* Desktop navigation */}
        <nav className="hidden items-center gap-7 sm:flex" aria-label="Primary navigation">
          {NAV_ITEMS.map(([label, key]) => (
            <button
              key={key}
              type="button"
              onClick={() => onOpenDrawer(key)}
              className="hud-text-shadow rounded-sm px-2 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[#1769AA] transition-all duration-[250ms] hover:-translate-y-0.5 hover:bg-[#EAF6FF] hover:text-[#123B63]"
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
          {mobileMenuOpen ? <X className="h-3.5 w-3.5 text-[#1769AA]" /> : <Menu className="h-3.5 w-3.5 text-[#55A9E8]" />}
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
                  className="flex items-center justify-between rounded-sm px-3 py-2.5 text-left font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[#18324B] transition-all duration-[250ms] hover:bg-[#EAF6FF] hover:text-[#1769AA]"
                >
                  <span>{label}</span>
                  <span className="text-[9px] text-[#55A9E8]">↗</span>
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
              className="hud-text-shadow flex flex-col items-center rounded-sm bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.88)_0%,rgba(234,246,255,0.58)_58%,transparent_84%)] px-6 py-5 text-center sm:px-12 sm:py-7"
            >
              <span className="mb-3 font-mono text-[10px] font-medium tracking-[0.38em] text-[#1769AA] sm:text-xs">
                PRECISION ARCHITECTURAL SYSTEMS
              </span>
              <h1 className="font-display text-4xl font-semibold tracking-[0.32em] text-[#123B63] sm:text-6xl md:text-7xl">
                TAITON
              </h1>
              <p className="mt-3 font-mono text-[11px] tracking-[0.38em] text-[#60758A] sm:text-xs">
                ARCHITECTURAL HARDWARE
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Subtle Side Telemetry during Scenes 02–06 */}
        <AnimatePresence mode="wait">
          {!isHero && !isFinale && (
            <motion.div
              key={activeScene.id}
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="sky-card absolute bottom-3 left-0 max-w-xs rounded-sm px-3.5 py-2.5 backdrop-blur-md sm:bottom-8 sm:max-w-sm sm:px-4 sm:py-3"
            >
              <div className="mb-1.5 flex items-center gap-2 font-mono text-[10px] font-medium tracking-[0.26em] text-[#1769AA]">
                <span>SCENE {activeScene.code}</span>
                <span className="text-[#55A9E8]">//</span>
                <span className="text-[#60758A]">{activeScene.cameraAngleLabel}</span>
              </div>
              <h2 className="font-display text-lg font-semibold tracking-[0.14em] text-[#123B63] sm:text-2xl">
                {activeScene.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#18324B] sm:text-[13px]">
                {activeScene.caption}
              </p>
              {!isMobile && (activeScene.index === 1 || activeScene.index === 3 || activeScene.index === 4 || activeScene.index === 5) && (
                <div className="mt-2.5 inline-flex items-center gap-1.5 font-mono text-[9px] tracking-[0.22em] text-[#60758A]">
                  <Compass className="h-3 w-3 text-[#55A9E8]" />
                  <span>DRAG OBJECT TO INSPECT</span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scene 07 Finale Brand Overlay */}
        <AnimatePresence>
          {isFinale && (
            <motion.div
              key="finale-overlay"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.7 }}
              className="sky-card pointer-events-auto absolute bottom-4 flex flex-col items-center rounded-sm px-5 py-4 text-center backdrop-blur-md sm:bottom-10 sm:px-8 sm:py-5"
            >
              <span className="font-mono text-[10px] font-medium tracking-[0.34em] text-[#1769AA]">
                TAITON ARCHITECTURAL HARDWARE
              </span>
              <h2 className="mt-2 font-display text-2xl font-semibold tracking-[0.28em] text-[#123B63] sm:text-4xl">
                ENGINEERED FOR FORM
              </h2>
              <p className="mt-2 max-w-md text-xs text-[#60758A] sm:text-sm">
                Custom anodized aluminium extrusions, frameless wet-zone hardware, and kinetic glazing systems.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenDrawer('contact')}
                  className="sky-btn-primary rounded-sm px-5 py-2.5 font-mono text-[11px] font-medium tracking-[0.22em]"
                >
                  REQUEST SPECIFICATION
                </button>
                <button
                  type="button"
                  onClick={() => onJumpToScene(0)}
                  className="sky-btn-secondary rounded-sm px-5 py-2.5 font-mono text-[11px] font-medium tracking-[0.22em]"
                >
                  RETURN TO ATRIUM
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Telemetry Bar: Section Indicator, Scroll Progress, Sound ON/OFF */}
      <footer className="pointer-events-auto relative z-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        {/* Left: Active Scene Indicator */}
        <div className="hud-text-shadow flex items-center gap-3 font-mono text-[10px] font-medium tracking-[0.24em]">
          <span className="text-[#1769AA]">{activeScene.code}</span>
          <span className="text-[#D8EAF8]">/</span>
          <span className="text-[#60758A]">07</span>
          <span className="hidden text-[#D8EAF8] sm:inline">|</span>
          <span className="hidden text-[#18324B] sm:inline">{activeScene.subtitle}</span>
        </div>

        {/* Center: Hero Scroll Cue OR Interactive 7-Node Progress Rail */}
        <div className="flex flex-col items-center gap-2">
          {isHero && (
            <div className="hud-text-shadow flex animate-pulse items-center gap-2 font-mono text-[10px] font-medium tracking-[0.3em] text-[#1769AA]">
              <ArrowDown className="h-3 w-3 text-[#55A9E8]" />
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
                  className="group py-1.5 focus:outline-none"
                >
                  <span
                    className={`block h-[2.5px] rounded-full transition-all duration-300 ${
                      active
                        ? 'w-7 bg-[#1769AA]'
                        : 'w-3.5 bg-[#D8EAF8] group-hover:w-5 group-hover:bg-[#55A9E8]'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="h-[2px] w-48 overflow-hidden rounded-full bg-[#D8EAF8] sm:w-64">
            <div
              className="h-full bg-gradient-to-r from-[#55A9E8] to-[#1769AA]"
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
                <Volume2 className="h-3.5 w-3.5 text-[#55A9E8]" />
                <span>SOUND ON</span>
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5 text-[#60758A]" />
                <span>SOUND OFF</span>
              </>
            )}
          </button>
        </div>
      </footer>
    </div>
  );
}
