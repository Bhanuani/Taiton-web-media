import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { TProOrbitalLoader } from './TProOrbitalLoader';

export const TPRO_ANALYSIS_STAGES = [
  'Initialising T-Pro AI',
  'Reading Room Image',
  'Detecting Room Boundaries',
  'Analysing Wall Perspective',
  'Reconstructing Room Geometry',
  'Detecting Opening Dimensions',
  'Calculating Wall Thickness',
  'Analysing Lighting and Shadows',
  'Preparing Product Placement',
  'Generating 3D Room Preview',
  'Finalising 3D Visualisation',
] as const;

interface TProFullScreenAnalysisLoaderProps {
  /** Real active stage number (1..11) reported by actual CV / Gemini pipeline */
  activeStage: number;
  /** Optional uploaded room image subtly veiled across full canvas */
  roomImageUrl?: string | null;
  /** Skip straight to Configuration & Size */
  onSkip: () => void;
}

/**
 * Full-screen sequential processing experience for Step 2 -> Step 3 Room Analysis.
 * Spans the entire marked screen area with zero boxed card container, lightweight GPU-composited
 * ambient lighting & perspective sweep, unboxed pinwheel indicator, and fixed-height 11-stage progression.
 */
export const TProFullScreenAnalysisLoader: React.FC<TProFullScreenAnalysisLoaderProps> = ({
  activeStage,
  roomImageUrl,
  onSkip,
}) => {
  const [inFlightStage, setInFlightStage] = useState(activeStage);
  const [ambientThumbUrl, setAmbientThumbUrl] = useState<string | null>(null);

  useEffect(() => {
    setInFlightStage((prev) => Math.max(prev, activeStage));
  }, [activeStage]);

  // Pre-downscale room photo once into a 48x48 bilinear tint so Android GPU avoids per-frame full-res blur filters
  useEffect(() => {
    if (!roomImageUrl) {
      setAmbientThumbUrl(null);
      return;
    }
    let alive = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!alive) return;
      try {
        const c = document.createElement('canvas');
        c.width = 48;
        c.height = 48;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, 48, 48);
          setAmbientThumbUrl(c.toDataURL('image/jpeg', 0.55));
        }
      } catch {
        setAmbientThumbUrl(null);
      }
    };
    img.src = roomImageUrl;
    return () => {
      alive = false;
    };
  }, [roomImageUrl]);

  // Step active indicator gently across real in-flight inference phases (5..8) while remote
  // analysis awaits response; stages 9..11 activate only once actual analysis resolves.
  useEffect(() => {
    if (activeStage < 4 || activeStage >= 9) return;
    const timer = window.setInterval(() => {
      setInFlightStage((prev) => (prev < 8 ? prev + 1 : prev));
    }, 620);
    return () => window.clearInterval(timer);
  }, [activeStage]);

  const currentStage = Math.max(
    1,
    Math.min(TPRO_ANALYSIS_STAGES.length, Math.max(activeStage, inFlightStage))
  );
  const currentTitle = TPRO_ANALYSIS_STAGES[currentStage - 1];
  const progressFraction = currentStage / TPRO_ANALYSIS_STAGES.length;

  return (
    <div
      data-testid="tpro-fullscreen-analysis-loader"
      data-active-stage={currentStage}
      data-stage-label={currentTitle}
      className="flex-1 w-full h-full relative overflow-hidden flex flex-col justify-between px-5 py-5 select-none"
      style={{
        background: 'linear-gradient(168deg, #F3F8FF 0%, #FFFFFF 46%, #EAF2FF 100%)',
      }}
    >
      {/* Full-bleed subtle architectural room photo atmosphere (zero boxed container or expensive blur shader) */}
      {ambientThumbUrl && (
        <img
          src={ambientThumbUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-[0.06] saturate-50 scale-105"
        />
      )}

      {/* Subtle ambient lighting aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 92% 58% at 50% 38%, rgba(0, 113, 227, 0.13) 0%, rgba(10, 132, 255, 0.05) 56%, rgba(255, 255, 255, 0) 88%)',
        }}
      />

      {/* Lightweight GPU transform horizontal perspective scan sweep (soft feathered edges) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-36 opacity-80"
        style={{
          background:
            'linear-gradient(180deg, rgba(0, 113, 227, 0) 0%, rgba(10, 132, 255, 0.11) 50%, rgba(0, 113, 227, 0) 100%)',
          animation: 'tproFullScanSweep 3.2s cubic-bezier(0.42, 0, 0.58, 1) infinite',
          willChange: 'transform',
        }}
      />

      <style>{`
        @keyframes tproFullScanSweep {
          0% { transform: translate3d(0, -10vh, 0); opacity: 0.35; }
          50% { transform: translate3d(0, 36vh, 0); opacity: 0.85; }
          100% { transform: translate3d(0, 74vh, 0); opacity: 0.25; }
        }
      `}</style>

      {/* Top Edge-to-Edge Progress Strip */}
      <div className="relative z-10 w-full space-y-2">
        <div className="flex items-center justify-between text-[11px] font-semibold text-[#55555C]">
          <span className="uppercase tracking-wider text-[#005BB5]">T-Pro Room Intelligence</span>
          <span data-testid="tpro-analysis-step-counter">
            Stage {currentStage} of {TPRO_ANALYSIS_STAGES.length}
          </span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-[#DCE8F8] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#0A84FF] to-[#005BB5] transition-all duration-300 ease-out"
            style={{ width: `${(progressFraction * 100).toFixed(1)}%` }}
          />
        </div>
      </div>

      {/* Unboxed Central Indicator + Fixed-Height Stage Headline + 11-Stage Timeline */}
      <div className="relative z-10 flex flex-col items-center text-center my-auto py-1">
        <TProOrbitalLoader unboxed size={108} lifecycleState="ROOM_ANALYSIS" />

        <div className="mt-3 min-h-[52px] flex flex-col items-center justify-center max-w-xs">
          <h2
            key={currentTitle}
            data-testid="tpro-analysis-active-stage-title"
            className="text-base font-bold tracking-tight text-[#1D1D1F] transition-opacity duration-200"
          >
            {currentTitle}
          </h2>
          <p className="text-[11px] text-[#55555C] mt-1 leading-snug">
            Original room photograph stays unaltered outside your marked opening.
          </p>
        </div>

        <ol
          data-testid="tpro-analysis-stage-list"
          className="mt-2.5 w-full max-w-sm grid grid-cols-1 gap-0.5 text-left"
        >
          {TPRO_ANALYSIS_STAGES.map((stageLabel, idx) => {
            const stepNum = idx + 1;
            const isDone = stepNum < currentStage;
            const isActive = stepNum === currentStage;
            return (
              <li
                key={stageLabel}
                data-testid={`tpro-analysis-stage-${stepNum}`}
                data-stage-status={isDone ? 'done' : isActive ? 'active' : 'pending'}
                className={`h-[22px] px-2.5 rounded-lg flex items-center gap-2 text-[11px] transition-colors duration-75 ${
                  isActive
                    ? 'bg-[#0071E3]/10 text-[#005BB5] font-bold'
                    : isDone
                    ? 'text-[#2D6A4F] font-medium'
                    : 'text-[#8E8E93] font-normal'
                }`}
              >
                <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0">
                  {isDone ? (
                    <Check className="w-3 h-3 text-[#30D158]" />
                  ) : isActive ? (
                    <span className="w-2 h-2 rounded-full bg-[#0071E3] animate-pulse" />
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#C7C7CC]" />
                  )}
                </span>
                <span className="truncate">
                  {stepNum}. {stageLabel}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Standard Visible Skip Action */}
      <div className="relative z-10 flex justify-center pt-1">
        <button
          type="button"
          onClick={onSkip}
          data-testid="tpro-skip-analysis-btn"
          className="px-4 py-2 rounded-xl text-xs font-semibold text-[#0071E3] hover:bg-[#0071E3]/10 transition-colors"
        >
          Skip to Configuration & Size
        </button>
      </div>
    </div>
  );
};
