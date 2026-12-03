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
          className="fixed right-0 top-0 z-40 flex h-full w-full max-w-md flex-col border-l border-white/15 bg-[#07090d]/90 p-6 text-[#e6e8ec] backdrop-blur-xl sm:p-8"
          aria-label="Specification Drawer"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <span className="font-mono text-[10px] tracking-[0.28em] text-[#c8a97e]">
              {selectedApp
                ? `${selectedApp.code} // SPECIFICATION`
                : `TAITON // ${drawerSection?.toUpperCase()}`}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="rounded-sm border border-white/15 p-1.5 text-[#b4bcc8] transition hover:border-[#c8a97e]/50 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-6 flex-1 overflow-y-auto pr-1">
            {selectedApp && (
              <div className="space-y-5">
                <div>
                  <div className="font-mono text-[10px] tracking-[0.22em] text-[#8d96a6]">
                    {selectedApp.category}
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-semibold tracking-[0.06em] text-white">
                    {selectedApp.name}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#b4bcc8]">
                    {selectedApp.summary}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 border-y border-white/10 py-4 text-xs">
                  <div>
                    <div className="font-mono text-[9px] tracking-[0.2em] text-[#8d96a6]">ALLOY</div>
                    <div className="mt-1 text-white">{selectedApp.alloy}</div>
                  </div>
                  <div>
                    <div className="font-mono text-[9px] tracking-[0.2em] text-[#8d96a6]">FINISH</div>
                    <div className="mt-1 text-white">{selectedApp.finish}</div>
                  </div>
                  <div>
                    <div className="font-mono text-[9px] tracking-[0.2em] text-[#8d96a6]">GLAZING</div>
                    <div className="mt-1 text-white">{selectedApp.glassSpec}</div>
                  </div>
                  <div>
                    <div className="font-mono text-[9px] tracking-[0.2em] text-[#8d96a6]">RATING</div>
                    <div className="mt-1 text-[#c8a97e]">{selectedApp.loadRating}</div>
                  </div>
                </div>

                <div>
                  <div className="mb-2 font-mono text-[10px] tracking-[0.24em] text-[#8d96a6]">
                    ENGINEERING HIGHLIGHTS
                  </div>
                  <ul className="space-y-2 text-xs text-[#d2d7e0]">
                    {selectedApp.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#c8a97e]" />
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
                  className="hairline-titanium mt-4 flex w-full items-center justify-center gap-2 bg-[#c8a97e]/15 py-3 font-mono text-[11px] tracking-[0.22em] text-white transition hover:bg-[#c8a97e]/30"
                >
                  <span>REQUEST CAD & BIM PACK</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {!selectedApp && drawerSection === 'about' && (
              <div className="space-y-5">
                <h3 className="font-display text-2xl font-semibold tracking-[0.08em] text-white">
                  PRECISION ARCHITECTURAL HARDWARE
                </h3>
                <p className="text-sm leading-relaxed text-[#b4bcc8]">
                  TAITON engineers minimalist architectural hardware systems for contemporary glass,
                  metal, and interior architecture. Every extrusion, hinge, and roller carriage is
                  machined for silent kinetic motion and generational structural endurance.
                </p>
                <div className="grid grid-cols-3 gap-3 border-y border-white/10 py-4 text-center">
                  <div>
                    <div className="font-display text-xl text-[#c8a97e]">±0.05</div>
                    <div className="font-mono text-[9px] tracking-[0.18em] text-[#8d96a6]">MM TOLERANCE</div>
                  </div>
                  <div>
                    <div className="font-display text-xl text-white">316L</div>
                    <div className="font-mono text-[9px] tracking-[0.18em] text-[#8d96a6]">MARINE STEEL</div>
                  </div>
                  <div>
                    <div className="font-display text-xl text-white">100K</div>
                    <div className="font-mono text-[9px] tracking-[0.18em] text-[#8d96a6]">CYCLE TESTED</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onJumpToScene(0.35);
                  }}
                  className="hairline-border w-full py-2.5 font-mono text-[10px] tracking-[0.24em] text-[#d6dce6] transition hover:border-[#c8a97e]/60"
                >
                  INSPECT PROFILE EXTRUSIONS
                </button>
              </div>
            )}

            {!selectedApp && drawerSection === 'products' && (
              <div className="space-y-4">
                <h3 className="font-display text-xl font-semibold tracking-[0.08em] text-white">
                  CORE HARDWARE SERIES
                </h3>
                <p className="text-xs leading-relaxed text-[#8d96a6]">
                  Jump directly to the 3D spatial stations or inspect technical tolerances.
                </p>
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpToScene(0.36);
                    }}
                    className="hairline-border flex w-full items-center justify-between p-3.5 text-left transition hover:border-[#c8a97e]/60"
                  >
                    <div>
                      <div className="font-mono text-[9px] tracking-[0.2em] text-[#c8a97e]">SCENE 03</div>
                      <div className="text-sm font-medium text-white">T-45 / T-80 Anodized Profiles</div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-[#8d96a6]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpToScene(0.54);
                    }}
                    className="hairline-border flex w-full items-center justify-between p-3.5 text-left transition hover:border-[#c8a97e]/60"
                  >
                    <div>
                      <div className="font-mono text-[9px] tracking-[0.2em] text-[#c8a97e]">SCENE 04–05</div>
                      <div className="text-sm font-medium text-white">Frameless Hydro-Glass Enclosure</div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-[#8d96a6]" />
                  </button>
                </div>
              </div>
            )}

            {!selectedApp && drawerSection === 'applications' && (
              <div className="space-y-3">
                <h3 className="font-display text-xl font-semibold tracking-[0.08em] text-white">
                  ARCHITECTURAL APPLICATIONS
                </h3>
                <p className="text-xs text-[#8d96a6]">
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
                      className="hairline-border flex w-full items-center justify-between p-3 text-left transition hover:border-[#c8a97e]/60"
                    >
                      <div>
                        <div className="font-mono text-[9px] tracking-[0.2em] text-[#c8a97e]">{app.code}</div>
                        <div className="text-sm font-medium text-white">{app.name}</div>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-[#8d96a6]" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!selectedApp && drawerSection === 'contact' && (
              <div className="space-y-4">
                <h3 className="font-display text-xl font-semibold tracking-[0.08em] text-white">
                  ARCHITECTURAL INQUIRY
                </h3>
                <p className="text-xs leading-relaxed text-[#8d96a6]">
                  Request technical DWG/STEP files, custom anodizing finish samples, or project specification support.
                </p>

                {submitted ? (
                  <div className="hairline-titanium flex items-start gap-3 bg-[#c8a97e]/10 p-4 text-xs text-white">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#c8a97e]" />
                    <div>
                      <div className="font-medium">Specification Request Logged</div>
                      <p className="mt-1 text-[#b4bcc8]">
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
                      className="w-full border border-white/15 bg-black/50 px-3.5 py-2.5 text-xs text-white placeholder-[#6f7785] focus:border-[#c8a97e] focus:outline-none"
                    />
                    <input
                      type="email"
                      required
                      placeholder="Specification Email"
                      className="w-full border border-white/15 bg-black/50 px-3.5 py-2.5 text-xs text-white placeholder-[#6f7785] focus:border-[#c8a97e] focus:outline-none"
                    />
                    <textarea
                      rows={3}
                      required
                      placeholder="Project scope (e.g. Sliding Folding, Shower Enclosure, T-45 Profiles)"
                      className="w-full border border-white/15 bg-black/50 px-3.5 py-2.5 text-xs text-white placeholder-[#6f7785] focus:border-[#c8a97e] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="hairline-titanium w-full bg-[#c8a97e]/20 py-2.5 font-mono text-[11px] tracking-[0.22em] text-white transition hover:bg-[#c8a97e]/35"
                    >
                      SUBMIT SPECIFICATION
                    </button>
                  </form>
                )}

                <div className="border-t border-white/10 pt-4 font-mono text-[10px] tracking-[0.18em] text-[#8d96a6]">
                  <div>SPECIFICATION DESK // SPEC@TAITON-HARDWARE.COM</div>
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
