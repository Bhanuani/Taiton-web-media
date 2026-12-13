import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

export type QuotationAnimationPhase =
  | 'idle'
  | 'launching'
  | 'morphing'
  | 'checked'
  | 'settled';

interface QuotationSubmitButtonProps {
  phase: QuotationAnimationPhase;
  label?: string;
  settledLabel?: string;
}

/**
 * Reproduces the "send Animation" motion sequence from the reference video:
 * 1. Idle pill button -> tap press & upward tilt + paper-plane diagonal launch
 * 2. Button morphs inward into a crisp white centered circle + clockwise orbital arc
 * 3. Royal-blue checkmark draws progressively inside the circle + subtle scale settle
 * 4. Circle shifts left revealing an overlapping white pill ("Ready!")
 */
export function QuotationSubmitButton({
  phase,
  label = 'Confirm Quotation Request',
  settledLabel = 'Ready!',
}: QuotationSubmitButtonProps) {
  const shouldReduceMotion = useReducedMotion();
  const isAnimating = phase !== 'idle';

  if (shouldReduceMotion && isAnimating) {
    return (
      <div className="flex h-[46px] w-full items-center justify-center">
        <div className="relative flex items-center">
          <span className="relative z-10 flex h-11 w-11 items-center justify-center rounded-full border border-[#D5E8F5] bg-[#FFFFFF] shadow-[0_8px_22px_-6px_rgba(20,54,125,0.28)]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
              <path
                d="M5.5 12.5L10 17L18.5 7.5"
                stroke="#2563EB"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="-ml-4 rounded-r-full border border-l-0 border-[#D5E8F5] bg-[#FFFFFF] py-2 pl-6 pr-5 font-mono text-[11px] font-bold tracking-[0.12em] text-[#14367D] shadow-[0_8px_22px_-6px_rgba(20,54,125,0.22)]">
            {settledLabel}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-[48px] w-full items-center justify-center overflow-visible">
      {/* Flying paper-plane icon during launch phase */}
      <AnimatePresence>
        {(phase === 'launching' || phase === 'morphing') && (
          <motion.div
            key="paper-plane-flight"
            initial={{ opacity: 0.95, x: 0, y: 0, scale: 0.9, rotate: -6 }}
            animate={{
              opacity: [0.95, 1, 0],
              x: [0, 38, 86],
              y: [-6, -34, -56],
              scale: [0.9, 1.05, 0.72],
              rotate: [-6, 12, 24],
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute left-1/2 top-2 z-30 -translate-x-1/2"
            aria-hidden="true"
          >
            <svg viewBox="0 0 28 28" className="h-6 w-6 drop-shadow-[0_3px_8px_rgba(20,54,125,0.3)]" fill="none">
              <path
                d="M24 4L3 13L11.5 16.5L24 4ZM24 4L14.5 25L11.5 16.5L24 4Z"
                fill="#FFFFFF"
                stroke="#2563EB"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            </svg>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Button -> Morphing White Circle + Overlapping "Ready!" Pill */}
      {!isAnimating ? (
        <motion.button
          type="submit"
          whileTap={{ scale: 0.98 }}
          className="flex h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#87CEEB] bg-[#14367D] px-4 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#FFFFFF] shadow-[0_10px_22px_-8px_rgba(20,54,125,0.45)] transition-colors hover:bg-[#0F2961]"
        >
          {label}
        </motion.button>
      ) : (
        <motion.div
          role="status"
          aria-live="polite"
          className="relative flex items-center justify-center"
          initial={{ rotate: -2, scale: 0.96 }}
          animate={{
            rotate: phase === 'launching' ? -3 : 0,
            scale: phase === 'checked' ? [1, 1.06, 1] : 1,
          }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Circle + Clockwise Orbit Streak + Checkmark */}
          <motion.div
            animate={{
              width: phase === 'launching' ? 128 : 46,
              height: 46,
              borderRadius: phase === 'launching' ? 18 : 9999,
              x: phase === 'settled' ? -4 : 0,
            }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-20 flex shrink-0 items-center justify-center border border-[#D5E8F5] bg-[#FFFFFF] shadow-[0_10px_26px_-6px_rgba(20,54,125,0.28)]"
          >
            {/* Circular orbit streak during morphing (circumference ~ 151) */}
            {phase === 'morphing' && (
              <motion.svg
                viewBox="0 0 54 54"
                className="pointer-events-none absolute -inset-[4px] h-[54px] w-[54px]"
                fill="none"
                aria-hidden="true"
                initial={{ rotate: -70 }}
                animate={{ rotate: 260 }}
                transition={{ duration: 0.45, ease: 'easeInOut' }}
              >
                <motion.circle
                  cx="27"
                  cy="27"
                  r="24"
                  stroke="#39BDF5"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeDasharray="151"
                  initial={{ strokeDashoffset: 130 }}
                  animate={{ strokeDashoffset: [130, 72, 145] }}
                  transition={{ duration: 0.45, ease: 'easeInOut' }}
                />
              </motion.svg>
            )}

            {/* Progressive royal-blue checkmark draw-in (path length ~ 24) */}
            {(phase === 'checked' || phase === 'settled') && (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
                <motion.path
                  d="M5.5 12.5L10 17L18.5 7.5"
                  stroke="#2563EB"
                  strokeWidth="2.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="24"
                  initial={{ strokeDashoffset: 24, opacity: 0.7 }}
                  animate={{ strokeDashoffset: 0, opacity: 1 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                />
              </svg>
            )}
          </motion.div>

          {/* Overlapping Right Capsule Pill ("Ready!") */}
          <motion.div
            initial={false}
            animate={{
              width: phase === 'settled' ? 116 : 0,
              opacity: phase === 'settled' ? 1 : 0,
              marginLeft: phase === 'settled' ? -18 : 0,
            }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 overflow-hidden rounded-r-xl border border-l-0 border-[#D5E8F5] bg-[#FFFFFF] shadow-[0_10px_24px_-6px_rgba(20,54,125,0.22)]"
          >
            <div className="flex h-[38px] items-center justify-center whitespace-nowrap pl-6 pr-4 font-sans text-[13px] font-bold tracking-[0.02em] text-[#14367D]">
              {settledLabel}
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}
