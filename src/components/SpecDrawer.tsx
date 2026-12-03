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
          className="fixed right-0 top-0 z-40 flex h-full w-full max-w-md flex-col border-l border-[#AEB8C2]/25 bg-gradient-to-b from-[#222A32] via-[#1B2128] to-[#15191E] p-6 text-[#F4F1EB] shadow-[-16px_0_44px_-12px_rgba(0,0,0,0.75)] backdrop-blur-xl sm:p-8"
          aria-label="Specification Drawer"
        >
          <div className="flex items-center justify-between border-b border-[#AEB8C2]/20 pb-4">
            <span className="font-mono text-[10px] font-medium tracking-[0.28em] text-[#C6A46A]">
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
                  <div className="font-mono text-[10px] font-medium tracking-[0.22em] text-[#AEB6BF]">
                    {selectedApp.category}
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-semibold tracking-[0.06em] text-[#F4F1EB]">
                    {selectedApp.name}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#AEB6BF]">
                    {selectedApp.summary}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-sm border border-[#AEB8C2]/20 bg-[#15191E]/70 p-4 text-xs">
                  <div>
                    <div className="font-mono text-[9px] tracking-[0.2em] text-[#AEB6BF]">ALLOY</div>
                    <div className="mt-1 font-medium text-[#F4F1EB]">{selectedApp.alloy}</div>
                  </div>
                  <div>
                    <div className="font-mono text-[9px] tracking-[0.2em] text-[#AEB6BF]">FINISH</div>
                    <div className="mt-1 font-medium text-[#F4F1EB]">{selectedApp.finish}</div>
                  </div>
                  <div>
                    <div className="font-mono text-[9px] tracking-[0.2em] text-[#AEB6BF]">GLAZING</div>
                    <div className="mt-1 font-medium text-[#F4F1EB]">{selectedApp.glassSpec}</div>
                  </div>
                  <div>
                    <div className="font-mono text-[9px] tracking-[0.2em] text-[#AEB6BF]">RATING</div>
                    <div className="mt-1 font-semibold text-[#C6A46A]">{selectedApp.loadRating}</div>
                  </div>
                </div>

                <div>
                  <div className="mb-2 font-mono text-[10px] tracking-[0.24em] text-[#AEB6BF]">
                    ENGINEERING HIGHLIGHTS
                  </div>
                  <ul className="space-y-2 text-xs text-[#F4F1EB]/90">
                    {selectedApp.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C6A46A]" />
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
                <h3 className="font-display text-2xl font-semibold tracking-[0.08em] text-[#F4F1EB]">
                  PRECISION ARCHITECTURAL HARDWARE
                </h3>
                <p className="text-sm leading-relaxed text-[#AEB6BF]">
                  TAITON engineers minimalist architectural hardware systems for contemporary glass,
                  metal, and interior architecture. Every extrusion, hinge, and roller carriage is
                  machined for silent kinetic motion and generational structural endurance.
                </p>
                <div className="grid grid-cols-3 gap-3 rounded-sm border border-[#AEB8C2]/20 bg-[#15191E]/70 py-4 text-center">
                  <div>
                    <div className="font-display text-xl font-semibold text-[#C6A46A]">±0.05</div>
                    <div className="font-mono text-[9px] tracking-[0.18em] text-[#AEB6BF]">MM TOLERANCE</div>
                  </div>
                  <div>
                    <div className="font-display text-xl font-semibold text-[#F4F1EB]">316L</div>
                    <div className="font-mono text-[9px] tracking-[0.18em] text-[#AEB6BF]">MARINE STEEL</div>
                  </div>
                  <div>
                    <div className="font-display text-xl font-semibold text-[#F4F1EB]">100K</div>
                    <div className="font-mono text-[9px] tracking-[0.18em] text-[#AEB6BF]">CYCLE TESTED</div>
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
                <h3 className="font-display text-xl font-semibold tracking-[0.08em] text-[#F4F1EB]">
                  CORE HARDWARE SERIES
                </h3>
                <p className="text-xs leading-relaxed text-[#AEB6BF]">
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
                      <div className="font-mono text-[9px] font-medium tracking-[0.2em] text-[#C6A46A]">SCENE 03</div>
                      <div className="text-sm font-medium text-[#F4F1EB]">T-45 / T-80 Anodized Profiles</div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-[#AEB8C2]" />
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
                      <div className="font-mono text-[9px] font-medium tracking-[0.2em] text-[#C6A46A]">SCENE 04–05</div>
                      <div className="text-sm font-medium text-[#F4F1EB]">Frameless Hydro-Glass Enclosure</div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-[#AEB8C2]" />
                  </button>
                </div>
              </div>
            )}

            {!selectedApp && drawerSection === 'applications' && (
              <div className="space-y-3">
                <h3 className="font-display text-xl font-semibold tracking-[0.08em] text-[#F4F1EB]">
                  ARCHITECTURAL APPLICATIONS
                </h3>
                <p className="text-xs text-[#AEB6BF]">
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
                        <div className="font-mono text-[9px] font-medium tracking-[0.2em] text-[#C6A46A]">{app.code}</div>
                        <div className="text-sm font-medium text-[#F4F1EB]">{app.name}</div>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-[#AEB8C2]" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!selectedApp && drawerSection === 'contact' && (
              <div className="space-y-4">
                <h3 className="font-display text-xl font-semibold tracking-[0.08em] text-[#F4F1EB]">
                  ARCHITECTURAL INQUIRY
                </h3>
                <p className="text-xs leading-relaxed text-[#AEB6BF]">
                  Request technical DWG/STEP files, custom anodizing finish samples, or project specification support.
                </p>

                {submitted ? (
                  <div className="flex items-start gap-3 rounded-sm border border-[#C6A46A]/60 bg-[#15191E]/85 p-4 text-xs text-[#F4F1EB]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C6A46A]" />
                    <div>
                      <div className="font-semibold">Specification Request Logged</div>
                      <p className="mt-1 text-[#AEB6BF]">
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
                      className="w-full rounded-sm border border-[#AEB8C2]/25 bg-[#15191E]/85 px-3.5 py-2.5 text-xs text-[#F4F1EB] placeholder-[#AEB6BF]/70 transition-colors duration-[250ms] focus:border-[#347EAE] focus:outline-none focus:ring-1 focus:ring-[#347EAE]/45"
                    />
                    <input
                      type="email"
                      required
                      placeholder="Specification Email"
                      className="w-full rounded-sm border border-[#AEB8C2]/25 bg-[#15191E]/85 px-3.5 py-2.5 text-xs text-[#F4F1EB] placeholder-[#AEB6BF]/70 transition-colors duration-[250ms] focus:border-[#347EAE] focus:outline-none focus:ring-1 focus:ring-[#347EAE]/45"
                    />
                    <textarea
                      rows={3}
                      required
                      placeholder="Project scope (e.g. Sliding Folding, Shower Enclosure, T-45 Profiles)"
                      className="w-full rounded-sm border border-[#AEB8C2]/25 bg-[#15191E]/85 px-3.5 py-2.5 text-xs text-[#F4F1EB] placeholder-[#AEB6BF]/70 transition-colors duration-[250ms] focus:border-[#347EAE] focus:outline-none focus:ring-1 focus:ring-[#347EAE]/45"
                    />
                    <button
                      type="submit"
                      className="sky-btn-primary w-full rounded-sm py-2.5 font-mono text-[11px] font-medium tracking-[0.22em]"
                    >
                      SUBMIT SPECIFICATION
                    </button>
                  </form>
                )}

                <div className="border-t border-[#AEB8C2]/20 pt-4 font-mono text-[10px] tracking-[0.18em] text-[#AEB6BF]">
                  <div className="text-[#C6A46A]">SPECIFICATION DESK // SPEC@TAITON-HARDWARE.COM</div>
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
