import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Mic, RotateCcw, X } from 'lucide-react';

export type VoiceSearchStatus =
  | 'idle'
  | 'requesting_permission'
  | 'listening'
  | 'processing'
  | 'results_found'
  | 'no_match'
  | 'permission_denied'
  | 'unavailable'
  | 'cancelled';

export type VoiceLocale = 'en-IN' | 'te-IN';

interface VoiceSearchSiriOverlayProps {
  status: VoiceSearchStatus;
  language: VoiceLocale;
  rmsLevel: number;
  partialTranscript: string;
  normalizedQuery: string;
  matchCount: number;
  onChangeLanguage: (lang: VoiceLocale) => void;
  onCancel: () => void;
  onRetry: () => void;
  onDismiss: () => void;
}

const WAVE_BAR_MULTIPLIERS = [0.42, 0.72, 1.0, 0.85, 1.0, 0.68, 0.45];

/**
 * Floating Siri-inspired liquid cyan/blue/purple voice search HUD docked cleanly
 * below the Shop search bar without altering the search box height or pushing cards.
 */
export function VoiceSearchSiriOverlay({
  status,
  language,
  rmsLevel,
  partialTranscript,
  normalizedQuery,
  matchCount,
  onChangeLanguage,
  onCancel,
  onRetry,
  onDismiss,
}: VoiceSearchSiriOverlayProps) {
  const shouldReduceMotion = useReducedMotion();
  if (status === 'idle') return null;

  const isListening = status === 'listening';
  const isProcessing = status === 'processing';
  const isActiveWave = isListening || isProcessing;

  const statusHeadline = (() => {
    switch (status) {
      case 'requesting_permission':
        return 'Requesting microphone access...';
      case 'listening':
        return language === 'te-IN'
          ? 'వినబడుతోంది — ఉత్పత్తి కోడ్ చెప్పండి'
          : 'Listening — speak product code or category';
      case 'processing':
        return 'Processing speech...';
      case 'results_found':
        return `Found ${matchCount} matching TAITON item${matchCount === 1 ? '' : 's'} for "${normalizedQuery}"`;
      case 'no_match':
        return `No TAITON product matched "${normalizedQuery || partialTranscript}"`;
      case 'permission_denied':
        return 'Microphone permission denied — enable mic access or type below.';
      case 'unavailable':
        return 'Speech recognition unavailable on this device — type to search.';
      case 'cancelled':
        return 'Voice search cancelled.';
      default:
        return '';
    }
  })();

  return (
    <AnimatePresence>
      <motion.div
        key="siri-voice-hud"
        role="status"
        aria-live="polite"
        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto mt-2 max-w-6xl"
      >
        <div className="relative overflow-hidden rounded-2xl border border-[#D6D6D6] bg-[#FFFFFF]/[0.97] px-3.5 py-2.5 text-[#1D1D1F] shadow-[0_12px_28px_-12px_rgba(29,29,31,0.16)] backdrop-blur-xl">
          {/* Subtle Apple Blue studio aura gradient */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-45"
            style={{
              background:
                'radial-gradient(60% 100% at 18% 50%, rgba(0,102,204,0.08), transparent 70%), radial-gradient(60% 100% at 85% 50%, rgba(0,113,227,0.06), transparent 70%)',
            }}
          />

          <div className="relative z-10 flex items-center justify-between gap-2.5">
            {/* Fluid Waveform Indicator */}
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <div className="flex h-7 w-10 shrink-0 items-center justify-center gap-[3px]" aria-hidden="true">
                {isActiveWave ? (
                  WAVE_BAR_MULTIPLIERS.map((mult, idx) => {
                    const dynamicScale = isListening
                      ? 0.28 + Math.max(0.18, rmsLevel) * 0.92 * mult
                      : 0.45 * mult;
                    const colorClass =
                      idx % 3 === 0
                        ? 'bg-[#0066CC]'
                        : idx % 3 === 1
                          ? 'bg-[#0071E3]'
                          : 'bg-[#1D1D1F]';
                    return (
                      <motion.span
                        key={`wave-${idx}`}
                        animate={
                          shouldReduceMotion
                            ? { scaleY: dynamicScale }
                            : { scaleY: [dynamicScale * 0.72, Math.min(1.25, dynamicScale * 1.15), dynamicScale * 0.8] }
                        }
                        transition={{
                          repeat: Infinity,
                          duration: 0.48 + idx * 0.06,
                          ease: 'easeInOut',
                        }}
                        className={`h-5 w-[2.5px] rounded-full ${colorClass}`}
                        style={{ transformOrigin: 'center' }}
                      />
                    );
                  })
                ) : (
                  <Mic className="h-4 w-4 text-[#0066CC]" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-[11.5px] font-medium text-[#1D1D1F]">{statusHeadline}</p>
                {partialTranscript && isActiveWave && (
                  <p className="truncate font-mono text-[10px] text-[#0066CC]">
                    &ldquo;{partialTranscript}&rdquo;
                  </p>
                )}
              </div>
            </div>

            {/* Language & Controls */}
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangeLanguage(language === 'en-IN' ? 'te-IN' : 'en-IN')}
                className="rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#0066CC] transition-colors hover:border-[#0066CC] hover:bg-[#E6E6E8]"
              >
                {language === 'en-IN' ? 'EN-IN' : 'తెలుగు'}
              </button>

              {status === 'no_match' || status === 'cancelled' ? (
                <button
                  type="button"
                  onClick={onRetry}
                  aria-label="Retry voice search"
                  className="flex h-6 w-6 items-center justify-center rounded-full border border-[#D6D6D6] bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#E6E6E8]"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              ) : null}

              <button
                type="button"
                onClick={isActiveWave ? onCancel : onDismiss}
                aria-label={isActiveWave ? 'Cancel voice search' : 'Close voice status'}
                className="flex h-6 w-6 items-center justify-center rounded-full border border-[#D6D6D6] bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#E6E6E8]"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
