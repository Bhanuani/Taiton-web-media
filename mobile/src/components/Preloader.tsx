import { AnimatePresence, motion } from 'framer-motion';

interface PreloaderProps {
  progress: number;
  visible: boolean;
}

export function Preloader({ progress, visible }: PreloaderProps) {
  const padded = String(Math.min(100, Math.max(0, Math.round(progress)))).padStart(3, '0');

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="taiton-preloader"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.85, ease: [0.22, 1, 0.36, 1] } }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#FFFFFF] text-[#1D1D1F]"
        >
          <div className="flex flex-col items-center gap-6">
            {/* Minimalist architectural emblem mark */}
            <svg width="42" height="42" viewBox="0 0 48 48" fill="none" aria-hidden="true">
              <polygon
                points="15,4 33,4 44,15 44,33 33,44 15,44 4,33 4,15"
                stroke="#0066CC"
                strokeOpacity="0.95"
                strokeWidth="1.6"
              />
              <path d="M13 16H35M24 16V35" stroke="#1D1D1F" strokeWidth="1.9" />
            </svg>

            <div className="text-center">
              <div className="font-display text-sm tracking-[0.42em] text-[#1D1D1F]">TAITON</div>
              <div className="mt-1 font-mono text-[10px] tracking-[0.28em] text-[#707070]">
                INITIALIZING ARCHITECTURAL SHOWROOM
              </div>
            </div>

            <div className="w-52">
              <div className="h-[2px] w-full overflow-hidden rounded-full bg-[#E6E6E8]">
                <div
                  className="h-full bg-[#0066CC] transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between font-mono text-[10px] tracking-[0.22em] text-[#707070]">
                <span>WEBGL // PBR</span>
                <span className="font-medium text-[#0066CC]">{padded}%</span>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
