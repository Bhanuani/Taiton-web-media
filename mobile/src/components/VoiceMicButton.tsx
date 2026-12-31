import { useId } from 'react';
import { Mic } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import type { VoiceAnimationPhase } from '../hooks/useTaitonVoiceSearch';

interface VoiceMicButtonProps {
  phase: VoiceAnimationPhase;
  rmsLevel?: number;
  size?: 'compact' | 'default';
  onTap: () => void;
  tabIndex?: number;
}

/**
 * Inline microphone button with Pinterest-matched glowing blue/cyan orbital plasma ring
 * during listening and smooth swirl-contraction closing transition on completion.
 */
export function VoiceMicButton({
  phase,
  rmsLevel = 0,
  size = 'default',
  onTap,
  tabIndex,
}: VoiceMicButtonProps) {
  const uid = useId().replace(/:/g, '');
  const shouldReduceMotion = useReducedMotion();
  const isCompact = size === 'compact';
  const isListening = phase === 'listening';
  const isClosing = phase === 'closing';
  const showOrb = isListening || isClosing;

  const clampedRms = Math.min(Math.max(rmsLevel, 0), 10);
  const reactiveScale = isListening ? 1 + clampedRms * 0.018 : 1;

  const btnDimClass = isCompact ? 'h-5 w-5' : 'h-8 w-8';
  const ringDimClass = isCompact ? 'h-5 w-5' : 'h-8 w-8';
  const iconClass = isCompact ? 'h-2.5 w-2.5' : 'h-4 w-4';

  return (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onTap();
      }}
      tabIndex={tabIndex}
      aria-label={isListening ? 'Stop voice search' : 'Voice search'}
      aria-pressed={isListening}
      data-voice-phase={phase}
      style={{ touchAction: 'manipulation' }}
      className={`relative flex ${btnDimClass} shrink-0 items-center justify-center rounded-full transition-colors focus:outline-none ${
        showOrb
          ? 'text-[#EBF8FF]'
          : isCompact
            ? 'text-[#0066CC] hover:bg-[#0066CC]/10 hover:text-[#1D1D1F]'
            : 'text-[#707070] hover:bg-[#F5F5F7] hover:text-[#1D1D1F]'
      }`}
    >
      {showOrb && (
        <span
          aria-hidden="true"
          style={
            !shouldReduceMotion && isListening
              ? { transform: `scale(${reactiveScale.toFixed(3)})` }
              : undefined
          }
          className={`pointer-events-none absolute inset-0 flex items-center justify-center transition-transform duration-150 ${
            isClosing && !shouldReduceMotion ? 'taiton-voice-close' : ''
          }`}
        >
          {/* Deep sapphire/cobalt atmospheric radial halo (#0A1F66 -> #1D6FFF) */}
          <span
            className={`pointer-events-none absolute inset-[-4px] rounded-full ${
              !shouldReduceMotion && isListening ? 'taiton-voice-breathe' : ''
            }`}
            style={{
              background:
                'radial-gradient(circle, rgba(10,31,102,0.75) 0%, rgba(29,111,255,0.42) 48%, rgba(56,189,248,0.18) 66%, transparent 76%)',
            }}
          />

          {/* Pure dark core matching Pinterest luminous blue-on-black ring */}
          <span
            className="pointer-events-none absolute inset-[2px] rounded-full bg-[#010208]/95"
            style={{
              boxShadow: 'inset 0 0 7px rgba(56,189,248,0.42)',
            }}
          />

          {/* Layer 1: Primary electric royal-to-cyan plasma ribbon sweeping CW (~1.9s) */}
          <svg
            viewBox="0 0 40 40"
            className={`pointer-events-none relative ${ringDimClass} ${
              !shouldReduceMotion && isListening ? 'taiton-voice-orbit-cw' : ''
            }`}
            fill="none"
          >
            <defs>
              <linearGradient id={`vo1-${uid}`} x1="5" y1="6" x2="35" y2="34" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#0044FF" stopOpacity="0.28" />
                <stop offset="30%" stopColor="#1D6FFF" stopOpacity="0.96" />
                <stop offset="52%" stopColor="#D8F4FF" stopOpacity="1" />
                <stop offset="72%" stopColor="#38BDF8" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#0A1F66" stopOpacity="0.22" />
              </linearGradient>
              <linearGradient id={`vo2-${uid}`} x1="34" y1="7" x2="7" y2="34" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#D8F4FF" stopOpacity="1" />
                <stop offset="28%" stopColor="#7AE8FF" stopOpacity="0.92" />
                <stop offset="64%" stopColor="#2563EB" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#7AE8FF" stopOpacity="0.96" />
              </linearGradient>
            </defs>

            <path
              d="M20 4.5 C27.8 4.4 34.9 10.6 35.3 18.9 C35.7 27.6 28.9 34.8 20.1 35.2 C11.4 35.7 4.6 28.5 4.8 19.7 C4.9 11.1 11.9 4.7 20 4.5 Z"
              stroke={`url(#vo1-${uid})`}
              strokeWidth={isCompact ? 2.4 : 2.15}
              strokeLinecap="round"
            />
          </svg>

          {/* Layer 2: Organic inward-curling sinusoidal wave lobe ribbon counter-rippling CCW */}
          <svg
            viewBox="0 0 40 40"
            className={`pointer-events-none absolute inset-0 ${ringDimClass} ${
              !shouldReduceMotion && isListening ? 'taiton-voice-orbit-ccw' : ''
            }`}
            fill="none"
          >
            <path
              d="M20 5.5 C26.6 5.4 31.3 9.4 33.4 15.2 C35.1 19.9 33.1 25.5 29.8 29.6 C25.8 34.4 18.2 35.1 12.6 32.0 C7.3 29.1 5.2 22.8 6.4 16.5 C7.6 10.6 13.5 5.6 20 5.5 Z"
              stroke={`url(#vo2-${uid})`}
              strokeWidth={isCompact ? 1.85 : 1.6}
              strokeLinecap="round"
              opacity="0.94"
            />
          </svg>

          {/* Layer 3: Fine outer harmonic pinch creating intersection flare surges */}
          <svg
            viewBox="0 0 40 40"
            style={!shouldReduceMotion && isListening ? { animationDuration: '2.25s' } : undefined}
            className={`pointer-events-none absolute inset-0 ${ringDimClass} ${
              !shouldReduceMotion && isListening ? 'taiton-voice-orbit-cw' : ''
            }`}
            fill="none"
          >
            <path
              d="M19.8 6.2 C26.4 5.9 33.1 11.4 33.9 18.4 C34.8 26.2 28.6 33.7 20.5 34.1 C12.4 34.5 6.0 27.9 6.2 19.8 C6.4 12.1 12.6 6.5 19.8 6.2 Z"
              stroke={`url(#vo2-${uid})`}
              strokeWidth={isCompact ? 1.1 : 1.0}
              strokeLinecap="round"
              opacity="0.65"
            />
          </svg>
        </span>
      )}

      <Mic
        className={`relative z-10 ${iconClass} transition-transform duration-200 ${
          isListening ? 'scale-[0.88] text-[#EBF8FF]' : 'scale-100'
        }`}
      />
    </button>
  );
}
