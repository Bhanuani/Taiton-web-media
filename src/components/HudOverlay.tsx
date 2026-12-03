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
      {/* Subtle top/bottom gradient scrims to preserve HUD legibility over bright 3D reflections */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-28 bg-gradient-to-b from-[#050608]/80 via-[#050608]/35 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#050608]/85 via-[#050608]/40 to-transparent"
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
              stroke="#c8a97e"
              strokeOpacity="0.8"
              strokeWidth="1.5"
            />
            <path d="M14 17H34M24 17V34" stroke="#ffffff" strokeWidth="1.8" />
          </svg>
          <div>
            <span className="hud-text-shadow block font-display text-xs font-semibold tracking-[0.34em] text-white sm:text-sm">
              TAITON
            </span>
            <span className="hidden font-mono text-[9px] tracking-[0.24em] text-[#a3acb9] sm:block">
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
              className="hud-text-shadow font-mono text-[11px] uppercase tracking-[0.2em] text-[#cfd6e0] transition-colors hover:text-[#c8a97e]"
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
          className="hairline-border flex items-center gap-1.5 rounded-sm bg-[#050608]/80 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#e6e8ec] backdrop-blur-md transition hover:border-[#c8a97e]/60 sm:hidden"
        >
          {mobileMenuOpen ? <X className="h-3.5 w-3.5 text-[#c8a97e]" /> : <Menu className="h-3.5 w-3.5 text-[#c8a97e]" />}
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
              className="absolute right-0 top-12 z-30 flex w-52 flex-col border border-white/15 bg-[#07090d]/95 p-1.5 shadow-2xl backdrop-blur-xl sm:hidden"
            >
              {NAV_ITEMS.map(([label, key]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenDrawer(key);
                  }}
                  className="flex items-center justify-between px-3 py-2.5 text-left font-mono text-[11px] uppercase tracking-[0.2em] text-[#d6dce6] transition-colors hover:bg-white/5 hover:text-[#c8a97e]"
                >
                  <span>{label}</span>
                  <span className="text-[9px] text-[#c8a97e]/70">↗</span>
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
              className="hud-text-shadow flex flex-col items-center rounded-sm bg-[radial-gradient(ellipse_at_center,rgba(5,6,8,0.72)_0%,rgba(5,6,8,0.34)_58%,transparent_82%)] px-6 py-5 text-center sm:px-12 sm:py-7"
            >
              <span className="mb-3 font-mono text-[10px] tracking-[0.38em] text-[#d7ba90] sm:text-xs">
                PRECISION ARCHITECTURAL SYSTEMS
              </span>
              <h1 className="font-display text-4xl font-semibold tracking-[0.32em] text-white sm:text-6xl md:text-7xl">
                TAITON
              </h1>
              <p className="mt-3 font-mono text-[11px] tracking-[0.38em] text-[#cdd4de] sm:text-xs">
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
              className="hud-text-shadow absolute bottom-3 left-0 max-w-xs rounded-sm border border-white/10 bg-[#050608]/65 px-3.5 py-2.5 backdrop-blur-md sm:bottom-8 sm:max-w-sm sm:px-4 sm:py-3"
            >
              <div className="mb-1.5 flex items-center gap-2 font-mono text-[10px] tracking-[0.26em] text-[#d7ba90]">
                <span>SCENE {activeScene.code}</span>
                <span className="text-white/25">//</span>
                <span className="text-[#a3acb9]">{activeScene.cameraAngleLabel}</span>
              </div>
              <h2 className="font-display text-lg font-medium tracking-[0.14em] text-white sm:text-2xl">
                {activeScene.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#cfd6e0] sm:text-[13px]">
                {activeScene.caption}
              </p>
              {!isMobile && (activeScene.index === 1 || activeScene.index === 3 || activeScene.index === 4 || activeScene.index === 5) && (
                <div className="mt-2.5 inline-flex items-center gap-1.5 font-mono text-[9px] tracking-[0.22em] text-[#a3acb9]">
                  <Compass className="h-3 w-3 text-[#c8a97e]" />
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
              className="pointer-events-auto hud-text-shadow absolute bottom-4 flex flex-col items-center rounded-sm bg-[#050608]/55 px-5 py-4 text-center backdrop-blur-sm sm:bottom-10 sm:px-8 sm:py-5"
            >
              <span className="font-mono text-[10px] tracking-[0.34em] text-[#d7ba90]">
                TAITON ARCHITECTURAL HARDWARE
              </span>
              <h2 className="mt-2 font-display text-2xl font-semibold tracking-[0.28em] text-white sm:text-4xl">
                ENGINEERED FOR FORM
              </h2>
              <p className="mt-2 max-w-md text-xs text-[#cfd6e0] sm:text-sm">
                Custom anodized aluminium extrusions, frameless wet-zone hardware, and kinetic glazing systems.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenDrawer('contact')}
                  className="hairline-titanium bg-[#c8a97e]/15 px-5 py-2.5 font-mono text-[11px] tracking-[0.22em] text-white backdrop-blur-md transition hover:bg-[#c8a97e]/30"
                >
                  REQUEST SPECIFICATION
                </button>
                <button
                  type="button"
                  onClick={() => onJumpToScene(0)}
                  className="hairline-border bg-black/40 px-5 py-2.5 font-mono text-[11px] tracking-[0.22em] text-[#cfd6e0] backdrop-blur-md transition hover:text-white"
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
        <div className="flex items-center gap-3 font-mono text-[10px] tracking-[0.24em]">
          <span className="text-[#c8a97e]">{activeScene.code}</span>
          <span className="text-white/25">/</span>
          <span className="text-[#8d96a6]">07</span>
          <span className="hidden text-white/20 sm:inline">|</span>
          <span className="hidden text-[#b4bcc8] sm:inline">{activeScene.subtitle}</span>
        </div>

        {/* Center: Hero Scroll Cue OR Interactive 7-Node Progress Rail */}
        <div className="flex flex-col items-center gap-2">
          {isHero && (
            <div className="flex animate-pulse items-center gap-2 font-mono text-[10px] tracking-[0.3em] text-[#c8a97e]">
              <ArrowDown className="h-3 w-3" />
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
                    className={`block h-[2px] transition-all duration-300 ${
                      active
                        ? 'w-7 bg-[#c8a97e]'
                        : 'w-3.5 bg-white/25 group-hover:w-5 group-hover:bg-white/60'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="h-[1px] w-48 overflow-hidden bg-white/10 sm:w-64">
            <div
              className="h-full bg-gradient-to-r from-[#8d96a6] to-[#c8a97e]"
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
            className="hairline-border flex items-center gap-2 rounded-sm bg-[#050608]/70 px-3 py-1.5 font-mono text-[10px] tracking-[0.22em] text-[#d6dce6] backdrop-blur-md transition hover:border-[#c8a97e]/50 hover:text-white"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="h-3.5 w-3.5 text-[#c8a97e]" />
                <span>SOUND ON</span>
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5 text-[#8d96a6]" />
                <span>SOUND OFF</span>
              </>
            )}
          </button>
        </div>
      </footer>
    </div>
  );
}
