import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { APPLICATIONS } from '../data/scenes';
import type { ApplicationSpec, DrawerSection } from '../types/scene';

interface SpecDrawerProps {
  drawerSection: DrawerSection;
  selectedApp: ApplicationSpec | null;
  onClose: () => void;
  onSelectApp: (app: ApplicationSpec) => void;
  onJumpToScene: (progress: number) => void;
}

export function SpecDrawer({
  drawerSection,
  selectedApp,
  onClose,
  onSelectApp,
  onJumpToScene,
}: SpecDrawerProps) {
  const [submitted, setSubmitted] = useState(false);
  const isOpen = drawerSection !== null || selectedApp !== null;

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          key="spec-drawer"
          initial={{ x: '100%', opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '100%', opacity: 0 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="fixed right-0 top-0 z-40 flex h-full w-full max-w-md flex-col border-l border-[#B8BEC4]/55 bg-gradient-to-b from-[#FFFFFF] via-[#F5F7F8] to-[#D8C6AD]/20 p-6 text-[#292D32] shadow-[-14px_0_40px_-14px_rgba(16,47,74,0.18)] backdrop-blur-xl sm:p-8"
          aria-label="Specification Drawer"
        >
          <div className="flex items-center justify-between border-b border-[#B8BEC4]/50 pb-4">
            <span className="font-mono text-[10px] font-medium tracking-[0.28em] text-[#174C78]">
              {selectedApp
                ? `${selectedApp.code} // SPECIFICATION`
                : `TAITON // ${drawerSection?.toUpperCase()}`}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="sky-btn-secondary rounded-sm p-1.5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-6 flex-1 overflow-y-auto pr-1">
            {selectedApp && (
              <div className="space-y-5">
                <div>
                  <div className="font-mono text-[10px] font-medium tracking-[0.22em] text-[#5E6770]">
                    {selectedApp.category}
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-semibold tracking-[0.06em] text-[#102F4A]">
                    {selectedApp.name}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#292D32]">
                    {selectedApp.summary}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-sm border border-[#B8BEC4]/50 bg-[#FFFFFF]/85 p-4 text-xs shadow-[0_6px_18px_-8px_rgba(16,47,74,0.1)]">
                  <div>
                    <div className="font-mono text-[9px] tracking-[0.2em] text-[#5E6770]">ALLOY</div>
                    <div className="mt-1 font-medium text-[#102F4A]">{selectedApp.alloy}</div>
                  </div>
                  <div>
                    <div className="font-mono text-[9px] tracking-[0.2em] text-[#5E6770]">FINISH</div>
                    <div className="mt-1 font-medium text-[#102F4A]">{selectedApp.finish}</div>
                  </div>
                  <div>
                    <div className="font-mono text-[9px] tracking-[0.2em] text-[#5E6770]">GLAZING</div>
                    <div className="mt-1 font-medium text-[#102F4A]">{selectedApp.glassSpec}</div>
                  </div>
                  <div>
                    <div className="font-mono text-[9px] tracking-[0.2em] text-[#5E6770]">RATING</div>
                    <div className="mt-1 font-semibold text-[#174C78]">{selectedApp.loadRating}</div>
                  </div>
                </div>

                <div>
                  <div className="mb-2 font-mono text-[10px] tracking-[0.24em] text-[#5E6770]">
                    ENGINEERING HIGHLIGHTS
                  </div>
                  <ul className="space-y-2 text-xs text-[#292D32]">
                    {selectedApp.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#55A9E8]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onJumpToScene(0.95);
                  }}
                  className="sky-btn-primary mt-4 flex w-full items-center justify-center gap-2 rounded-sm py-3 font-mono text-[11px] font-medium tracking-[0.22em]"
                >
                  <span>REQUEST CAD & BIM PACK</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {!selectedApp && drawerSection === 'about' && (
              <div className="space-y-5">
                <h3 className="font-display text-2xl font-semibold tracking-[0.08em] text-[#174C78]">
                  PRECISION ARCHITECTURAL HARDWARE
                </h3>
                <p className="text-sm leading-relaxed text-[#292D32]">
                  TAITON engineers minimalist architectural hardware systems for contemporary glass,
                  metal, and interior architecture. Every extrusion, hinge, and roller carriage is
                  machined for silent kinetic motion and generational structural endurance.
                </p>
                <div className="grid grid-cols-3 gap-3 rounded-sm border border-[#B8BEC4]/50 bg-[#FFFFFF]/85 py-4 text-center shadow-[0_6px_18px_-8px_rgba(16,47,74,0.1)]">
                  <div>
                    <div className="font-display text-xl font-semibold text-[#174C78]">±0.05</div>
                    <div className="font-mono text-[9px] tracking-[0.18em] text-[#5E6770]">MM TOLERANCE</div>
                  </div>
                  <div>
                    <div className="font-display text-xl font-semibold text-[#102F4A]">316L</div>
                    <div className="font-mono text-[9px] tracking-[0.18em] text-[#5E6770]">MARINE STEEL</div>
                  </div>
                  <div>
                    <div className="font-display text-xl font-semibold text-[#102F4A]">100K</div>
                    <div className="font-mono text-[9px] tracking-[0.18em] text-[#5E6770]">CYCLE TESTED</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onJumpToScene(0.35);
                  }}
                  className="sky-btn-primary w-full rounded-sm py-2.5 font-mono text-[10px] font-medium tracking-[0.24em]"
                >
                  INSPECT PROFILE EXTRUSIONS
                </button>
              </div>
            )}

            {!selectedApp && drawerSection === 'products' && (
              <div className="space-y-4">
                <h3 className="font-display text-xl font-semibold tracking-[0.08em] text-[#174C78]">
                  CORE HARDWARE SERIES
                </h3>
                <p className="text-xs leading-relaxed text-[#5E6770]">
                  Jump directly to the 3D spatial stations or inspect technical tolerances.
                </p>
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpToScene(0.36);
                    }}
                    className="sky-btn-secondary flex w-full items-center justify-between rounded-sm p-3.5 text-left"
                  >
                    <div>
                      <div className="font-mono text-[9px] font-medium tracking-[0.2em] text-[#55A9E8]">SCENE 03</div>
                      <div className="text-sm font-medium text-[#102F4A]">T-45 / T-80 Anodized Profiles</div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-[#174C78]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpToScene(0.54);
                    }}
                    className="sky-btn-secondary flex w-full items-center justify-between rounded-sm p-3.5 text-left"
                  >
                    <div>
                      <div className="font-mono text-[9px] font-medium tracking-[0.2em] text-[#55A9E8]">SCENE 04–05</div>
                      <div className="text-sm font-medium text-[#102F4A]">Frameless Hydro-Glass Enclosure</div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-[#174C78]" />
                  </button>
                </div>
              </div>
            )}

            {!selectedApp && drawerSection === 'applications' && (
              <div className="space-y-3">
                <h3 className="font-display text-xl font-semibold tracking-[0.08em] text-[#174C78]">
                  ARCHITECTURAL APPLICATIONS
                </h3>
                <p className="text-xs text-[#5E6770]">
                  Five integrated systems engineered for spatial continuity.
                </p>
                <div className="space-y-2.5 pt-2">
                  {APPLICATIONS.map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => {
                        onJumpToScene(0.8);
                        onSelectApp(app);
                      }}
                      className="sky-btn-secondary flex w-full items-center justify-between rounded-sm p-3 text-left"
                    >
                      <div>
                        <div className="font-mono text-[9px] font-medium tracking-[0.2em] text-[#55A9E8]">{app.code}</div>
                        <div className="text-sm font-medium text-[#102F4A]">{app.name}</div>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-[#174C78]" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!selectedApp && drawerSection === 'contact' && (
              <div className="space-y-4">
                <h3 className="font-display text-xl font-semibold tracking-[0.08em] text-[#174C78]">
                  ARCHITECTURAL INQUIRY
                </h3>
                <p className="text-xs leading-relaxed text-[#5E6770]">
                  Request technical DWG/STEP files, custom anodizing finish samples, or project specification support.
                </p>

                {submitted ? (
                  <div className="flex items-start gap-3 rounded-sm border border-[#D6C1A0] bg-[#FFFFFF] p-4 text-xs text-[#102F4A] shadow-sm">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#174C78]" />
                    <div>
                      <div className="font-semibold">Specification Request Logged</div>
                      <p className="mt-1 text-[#292D32]">
                        Our architectural engineering desk will respond with CAD documentation and finish samples.
                      </p>
                    </div>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setSubmitted(true);
                    }}
                    className="space-y-3"
                  >
                    <input
                      type="text"
                      required
                      placeholder="Studio / Firm Name"
                      className="w-full rounded-sm border border-[#B8BEC4]/70 bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#292D32] placeholder-[#5E6770] transition-colors duration-[250ms] focus:border-[#55A9E8] focus:outline-none focus:ring-1 focus:ring-[#55A9E8]/35"
                    />
                    <input
                      type="email"
                      required
                      placeholder="Specification Email"
                      className="w-full rounded-sm border border-[#B8BEC4]/70 bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#292D32] placeholder-[#5E6770] transition-colors duration-[250ms] focus:border-[#55A9E8] focus:outline-none focus:ring-1 focus:ring-[#55A9E8]/35"
                    />
                    <textarea
                      rows={3}
                      required
                      placeholder="Project scope (e.g. Sliding Folding, Shower Enclosure, T-45 Profiles)"
                      className="w-full rounded-sm border border-[#B8BEC4]/70 bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#292D32] placeholder-[#5E6770] transition-colors duration-[250ms] focus:border-[#55A9E8] focus:outline-none focus:ring-1 focus:ring-[#55A9E8]/35"
                    />
                    <button
                      type="submit"
                      className="sky-btn-primary w-full rounded-sm py-2.5 font-mono text-[11px] font-medium tracking-[0.22em]"
                    >
                      SUBMIT SPECIFICATION
                    </button>
                  </form>
                )}

                <div className="border-t border-[#B8BEC4]/50 pt-4 font-mono text-[10px] tracking-[0.18em] text-[#5E6770]">
                  <div className="text-[#174C78]">SPECIFICATION DESK // SPEC@TAITON-HARDWARE.COM</div>
                  <div className="mt-1">ZÜRICH · MILAN · SINGAPORE</div>
                </div>
              </div>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
