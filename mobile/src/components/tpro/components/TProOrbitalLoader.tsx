import React, { useEffect, useRef } from 'react';

interface TProOrbitalLoaderProps {
  /** Primary stage message reflecting real processing state */
  label?: string;
  /** Optional clarifying detail below primary label (never fake %) */
  sublabel?: string;
  /** Diameter in CSS pixels of the SVG orbital stage */
  size?: number;
  /** Compact inline presentation when decoding image on Upload card */
  compact?: boolean;
  /** Unboxed full-screen canvas integration without white square card frame */
  unboxed?: boolean;
  /** Lifecycle attribute tag for observability */
  lifecycleState?: 'ROOM_ANALYSIS' | 'RECONSTRUCTION';
}

interface ArmSpec {
  color: string;
  baseAngleRad: number;
}

/**
 * Exact 4-arm 12-dot spiral orbital pinwheel reproducing Reference Video 2
 * (Aqua #7FD8D8, Soft Gold #F6DE82, Coral Red #EC2712, Deep Royal Navy #032459)
 * without any third-party watermarks or video decode overhead.
 * Drives DOM SVG attributes directly inside a single requestAnimationFrame loop (0 React re-renders).
 */
const ARMS: readonly ArmSpec[] = [
  { color: '#7FD8D8', baseAngleRad: -Math.PI / 4 },
  { color: '#F6DE82', baseAngleRad: Math.PI / 4 },
  { color: '#EC2712', baseAngleRad: (3 * Math.PI) / 4 },
  { color: '#032459', baseAngleRad: (-3 * Math.PI) / 4 },
];

const DOT_PROFILE = [
  { radialMul: 1.0, maxRadius: 13.5, angleOffsetRad: 0.38 },
  { radialMul: 0.58, maxRadius: 9.6, angleOffsetRad: -0.06 },
  { radialMul: 0.27, maxRadius: 5.8, angleOffsetRad: -0.44 },
] as const;

const CYCLE_DURATION_MS = 2200;

export const TProOrbitalLoader: React.FC<TProOrbitalLoaderProps> = ({
  label,
  sublabel,
  size = 104,
  compact = false,
  unboxed = false,
  lifecycleState,
}) => {
  const circleRefs = useRef<(SVGCircleElement | null)[]>([]);

  useEffect(() => {
    let rafId = 0;
    const startTime = performance.now();

    const stepFrame = (now: number) => {
      const elapsed = now - startTime;
      const phase = (elapsed % CYCLE_DURATION_MS) / CYCLE_DURATION_MS;

      // Clockwise orbital spin (~405 deg per cycle so neighboring arms cross smoothly at midpoint)
      const globalSpin = phase * Math.PI * 2 * 1.125;
      // Smooth spiral out -> peak orbit -> spiral back in to dead center
      const rawSin = Math.sin(Math.PI * phase);
      const radialEnv = Math.pow(Math.max(0, rawSin), 0.72);
      const scalePulse = 0.22 + 0.78 * radialEnv;
      const orbitDist = 66 * radialEnv;

      let idx = 0;
      for (let a = 0; a < ARMS.length; a += 1) {
        const arm = ARMS[a];
        for (let d = 0; d < DOT_PROFILE.length; d += 1) {
          const el = circleRefs.current[idx];
          idx += 1;
          if (!el) continue;

          const dp = DOT_PROFILE[d];
          const theta = arm.baseAngleRad + globalSpin + dp.angleOffsetRad * radialEnv;
          const dist = orbitDist * dp.radialMul;
          const cx = Math.cos(theta) * dist;
          const cy = Math.sin(theta) * dist;
          const r = dp.maxRadius * scalePulse;

          el.setAttribute('cx', cx.toFixed(2));
          el.setAttribute('cy', cy.toFixed(2));
          el.setAttribute('r', Math.max(1.4, r).toFixed(2));
        }
      }

      rafId = window.requestAnimationFrame(stepFrame);
    };

    rafId = window.requestAnimationFrame(stepFrame);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  if (compact) {
    return (
      <div
        className="flex items-center justify-center gap-2.5 py-2"
        data-testid="tpro-orbital-loader"
        data-tpro-lifecycle-state={lifecycleState ?? 'ROOM_ANALYSIS'}
      >
        <svg
          width={size}
          height={size}
          viewBox="-100 -100 200 200"
          aria-hidden="true"
          className="shrink-0 overflow-visible"
        >
          {ARMS.flatMap((arm, aIdx) =>
            DOT_PROFILE.map((_, dIdx) => {
              const i = aIdx * 3 + dIdx;
              return (
                <circle
                  key={`${aIdx}-${dIdx}`}
                  ref={(node) => {
                    circleRefs.current[i] = node;
                  }}
                  cx="0"
                  cy="0"
                  r="3"
                  fill={arm.color}
                />
              );
            })
          )}
        </svg>
        {label && <span className="text-xs font-semibold text-[#1D1D1F]">{label}</span>}
      </div>
    );
  }

  return (
    <div
      className="flex flex-col items-center justify-center text-center space-y-3"
      data-testid="tpro-orbital-loader"
      data-tpro-lifecycle-state={lifecycleState ?? 'ROOM_ANALYSIS'}
    >
      {unboxed ? (
        <svg
          width={size}
          height={size}
          viewBox="-100 -100 200 200"
          aria-hidden="true"
          className="overflow-visible"
        >
          {ARMS.flatMap((arm, aIdx) =>
            DOT_PROFILE.map((_, dIdx) => {
              const i = aIdx * 3 + dIdx;
              return (
                <circle
                  key={`${aIdx}-${dIdx}`}
                  ref={(node) => {
                    circleRefs.current[i] = node;
                  }}
                  cx="0"
                  cy="0"
                  r="3"
                  fill={arm.color}
                />
              );
            })
          )}
        </svg>
      ) : (
        <div
          className="flex items-center justify-center rounded-3xl bg-white/95 border border-[#E5E8F0] shadow-[0_12px_36px_-12px_rgba(3,36,89,0.14)]"
          style={{ width: Math.round(size * 1.18), height: Math.round(size * 1.18) }}
        >
          <svg
            width={size}
            height={size}
            viewBox="-100 -100 200 200"
            aria-hidden="true"
            className="overflow-visible"
          >
            {ARMS.flatMap((arm, aIdx) =>
              DOT_PROFILE.map((_, dIdx) => {
                const i = aIdx * 3 + dIdx;
                return (
                  <circle
                    key={`${aIdx}-${dIdx}`}
                    ref={(node) => {
                      circleRefs.current[i] = node;
                    }}
                    cx="0"
                    cy="0"
                    r="3"
                    fill={arm.color}
                  />
                );
              })
            )}
          </svg>
        </div>
      )}
      {label && <h2 className="text-sm font-bold text-[#1D1D1F]">{label}</h2>}
      {sublabel && (
        <p className="text-xs text-[#707070] leading-relaxed max-w-xs">{sublabel}</p>
      )}
    </div>
  );
};
