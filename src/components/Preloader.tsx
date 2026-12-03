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
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b from-[#FFFFFF] via-[#F5F7F8] to-[#D8C6AD]/25 text-[#292D32]"
        >
          <div className="flex flex-col items-center gap-6">
            {/* Minimalist architectural emblem mark */}
            <svg width="42" height="42" viewBox="0 0 48 48" fill="none" aria-hidden="true">
              <polygon
                points="15,4 33,4 44,15 44,33 33,44 15,44 4,33 4,15"
                stroke="#D6C1A0"
                strokeOpacity="0.95"
                strokeWidth="1.6"
              />
              <path d="M13 16H35M24 16V35" stroke="#174C78" strokeWidth="1.9" />
            </svg>

            <div className="text-center">
              <div className="font-display text-sm tracking-[0.42em] text-[#102F4A]">TAITON</div>
              <div className="mt-1 font-mono text-[10px] tracking-[0.28em] text-[#68717A]">
                INITIALIZING ARCHITECTURAL SHOWROOM
              </div>
            </div>

            <div className="w-52">
              <div className="h-[2px] w-full overflow-hidden rounded-full bg-[#B8BEC4]/45">
                <div
                  className="h-full bg-gradient-to-r from-[#174C78] to-[#55A9E8] transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between font-mono text-[10px] tracking-[0.22em] text-[#68717A]">
                <span>WEBGL // PBR</span>
                <span className="font-medium text-[#174C78]">{padded}%</span>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
