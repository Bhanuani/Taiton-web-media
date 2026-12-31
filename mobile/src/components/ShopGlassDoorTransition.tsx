import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useReducedMotion } from 'framer-motion';

export const SHOP_DOOR_TRANSITION_MS = 1300;
const PHASE_1_COVERED_MS = 150;
const REDUCED_COVERED_MS = 80;
const REDUCED_TOTAL_MS = 240;

interface ShopGlassDoorTransitionProps {
  open: boolean;
  /** Fires at ~150ms when the dark overlay completely covers Home so Shop can swap underneath with zero blank flash. */
  onDoorsCovered: () => void;
  /** Fires at 1300ms (or 240ms if reduced-motion) when doors are off-screen and the outer overlay has faded out. */
  onComplete: () => void;
}

export function ShopGlassDoorTransition({
  open,
  onDoorsCovered,
  onComplete,
}: ShopGlassDoorTransitionProps) {
  const shouldReduceMotion = useReducedMotion();
  const onDoorsCoveredRef = useRef(onDoorsCovered);
  const onCompleteRef = useRef(onComplete);
  onDoorsCoveredRef.current = onDoorsCovered;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    let coveredFired = false;
    let completedFired = false;

    const coveredDelay = shouldReduceMotion ? REDUCED_COVERED_MS : PHASE_1_COVERED_MS;
    const totalDelay = shouldReduceMotion ? REDUCED_TOTAL_MS : SHOP_DOOR_TRANSITION_MS;

    const coverTimer = window.setTimeout(() => {
      if (coveredFired) return;
      coveredFired = true;
      onDoorsCoveredRef.current();
    }, coveredDelay);

    const completeTimer = window.setTimeout(() => {
      if (!coveredFired) {
        coveredFired = true;
        onDoorsCoveredRef.current();
      }
      if (completedFired) return;
      completedFired = true;
      onCompleteRef.current();
    }, totalDelay);

    return () => {
      window.clearTimeout(coverTimer);
      window.clearTimeout(completeTimer);
    };
  }, [open, shouldReduceMotion]);

  if (!open || typeof document === 'undefined') return null;

  const doorPanelContent = (side: 'left' | 'right') => {
    const isLeft = side === 'left';
    return (
      <div
        className={`relative h-full w-1/2 overflow-hidden bg-transparent ${
          isLeft ? 'taiton-door-panel-left' : 'taiton-door-panel-right'
        }`}
      >
        {/* Hollow matte black aluminium perimeter sash (transparent center so interior & Shop show through glass) */}
        <div
          className="relative h-full w-full border-[9px] border-[#151a23] bg-transparent sm:border-[11px]"
          style={{
            boxShadow: isLeft
              ? 'inset -1px 0 0 #07090d, inset 0 1px 0 rgba(164, 194, 235, 0.16), 2px 0 16px rgba(0, 0, 0, 0.45)'
              : 'inset 1px 0 0 #07090d, inset 0 1px 0 rgba(164, 194, 235, 0.16), -2px 0 16px rgba(0, 0, 0, 0.45)',
          }}
        >
          {/* Inner metallic glazing bead + transparent dark-navy tinted glass pane */}
          <div
            className="relative h-full w-full overflow-hidden border border-[#2c384a]"
            style={{
              background: isLeft
                ? 'linear-gradient(156deg, rgba(18, 56, 114, 0.34) 0%, rgba(8, 28, 62, 0.24) 48%, rgba(12, 42, 86, 0.36) 100%)'
                : 'linear-gradient(204deg, rgba(18, 56, 114, 0.34) 0%, rgba(8, 28, 62, 0.24) 48%, rgba(12, 42, 86, 0.36) 100%)',
              boxShadow:
                'inset 0 0 0 1.5px rgba(96, 178, 255, 0.56), inset 0 0 18px rgba(64, 152, 255, 0.22)',
            }}
          >
            {/* Subtle blue edge reflection along inner stiles */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: isLeft
                  ? 'linear-gradient(90deg, rgba(110, 188, 255, 0.18) 0%, rgba(56, 136, 240, 0.05) 18%, transparent 55%, rgba(155, 214, 255, 0.14) 100%)'
                  : 'linear-gradient(270deg, rgba(110, 188, 255, 0.18) 0%, rgba(56, 136, 240, 0.05) 18%, transparent 55%, rgba(155, 214, 255, 0.14) 100%)',
              }}
            />

            {/* Soft diagonal glass reflection sweep */}
            <div
              className="taiton-door-sheen pointer-events-none absolute inset-y-0 -inset-x-6"
              style={{
                background:
                  'linear-gradient(114deg, transparent 24%, rgba(135, 206, 235, 0.1) 43%, rgba(220, 244, 255, 0.18) 49%, transparent 57%)',
              }}
            />
          </div>
        </div>

        {/* Minimal matte-black architectural vertical pull handle on center meeting stile */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 ${
            isLeft ? 'right-[12px] sm:right-[14px]' : 'left-[12px] sm:left-[14px]'
          }`}
        >
          <div
            className="h-[68px] w-[5px] rounded-[2px] border border-[#3a4659] sm:h-[78px]"
            style={{
              background: 'linear-gradient(180deg, #252c38 0%, #090c11 55%, #1c232e 100%)',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.72), 0 0 6px rgba(96, 178, 255, 0.16)',
            }}
          />
        </div>
      </div>
    );
  };

  return createPortal(
    <div
      data-testid="shop-glass-door-transition"
      aria-hidden="true"
      className="taiton-door-shell-in fixed inset-0 z-[95] select-none overflow-hidden"
    >
      <div className="taiton-door-shell-out relative flex h-full w-full flex-col items-center">
        {/* Top dark navy architectural lintel wall (respects Android status bar safe area) */}
        <div
          className="w-full shrink-0"
          style={{
            height: 'max(4.4rem, calc(var(--cap-safe-top, 0px) + 3.1rem))',
            background:
              'linear-gradient(180deg, #020813 0%, #051123 70%, #071730 100%)',
          }}
        />

        {/* Middle band: left/right dark navy walls + central architectural doorframe */}
        <div className="flex min-h-0 w-full flex-1 items-stretch justify-center">
          {/* Left architectural wall */}
          <div
            className="min-w-[16px] flex-1"
            style={{
              background: 'linear-gradient(90deg, #020813 0%, #051226 100%)',
            }}
          />

          {/* Central black aluminium architectural doorframe + sliding glass panels */}
          <div
            className="relative flex w-full max-w-[520px] flex-col border-x-[8px] border-t-[8px] border-[#171c25] bg-transparent sm:border-x-[10px] sm:border-t-[10px]"
            style={{
              width: 'calc(100% - 32px)',
              boxShadow:
                '0 0 42px rgba(2, 8, 22, 0.9), inset 0 1px 0 rgba(164, 192, 232, 0.22)',
            }}
          >
            {/* Doorway aperture */}
            <div className="relative flex h-full w-full overflow-hidden bg-transparent">
              {/* Moody dark-navy architectural showroom interior visible behind closed glass (fades 400-780ms as doors part) */}
              <div
                data-testid="shop-door-interior-veil"
                className="taiton-door-veil-out pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse at 50% 42%, #113466 0%, #081d3d 56%, #030c1c 100%)',
                }}
              >
                {/* Recessed rear showroom wall & architectural depth silhouettes */}
                <div
                  className="absolute inset-x-[13%] top-[8%] bottom-[13%]"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(16, 48, 96, 0.36) 0%, rgba(6, 20, 44, 0.66) 72%, rgba(3, 10, 24, 0.9) 100%)',
                    boxShadow: 'inset 0 0 0 1px rgba(72, 138, 224, 0.1)',
                  }}
                />
                {/* Soft backlit vertical showroom bay accent on left interior wall */}
                <div
                  className="absolute left-[15%] top-[24%] h-[28%] w-[16%] rounded-[2px]"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(112, 192, 255, 0.2) 0%, rgba(22, 62, 118, 0.18) 100%)',
                    boxShadow: '0 0 28px rgba(98, 182, 255, 0.24), inset 0 0 0 1px rgba(159, 216, 255, 0.14)',
                  }}
                />
                {/* Subtle right interior glass partition depth silhouette */}
                <div
                  className="absolute right-[16%] top-[16%] h-[64%] w-[18%] rounded-[2px]"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(56, 132, 224, 0.12) 0%, rgba(10, 30, 62, 0.2) 100%)',
                    boxShadow: 'inset 0 0 0 1px rgba(114, 188, 255, 0.1)',
                  }}
                />
              </div>

              {/* Left & Right Sliding Glass Door Leaves */}
              {doorPanelContent('left')}
              {doorPanelContent('right')}

              {/* Crisp center meeting stile seam before doors unlatch (clears within 110ms at t=400ms) */}
              <div
                className="taiton-door-seam-out pointer-events-none absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 bg-[#070a10] shadow-[0_0_8px_rgba(0,0,0,0.85)]"
              />
            </div>
          </div>

          {/* Right architectural wall */}
          <div
            className="min-w-[16px] flex-1"
            style={{
              background: 'linear-gradient(270deg, #020813 0%, #051226 100%)',
            }}
          />
        </div>

        {/* Bottom dark navy threshold & subtle reflected blue showroom floor glow */}
        <div
          className="relative w-full shrink-0"
          style={{
            height: 'max(4.6rem, calc(var(--cap-safe-bottom, 0px) + 3.6rem))',
            background:
              'linear-gradient(180deg, #051226 0%, #030b1a 60%, #020712 100%)',
          }}
        >
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-full"
            style={{
              background:
                'radial-gradient(ellipse 68% 85% at 50% 0%, rgba(44, 124, 224, 0.3) 0%, rgba(10, 32, 68, 0.14) 48%, transparent 78%)',
            }}
          />
          <div className="mx-auto h-[2px] w-[calc(100%-32px)] max-w-[520px] bg-gradient-to-r from-[#0d1219] via-[#2c3f59] to-[#0d1219]" />
        </div>
      </div>
    </div>,
    document.body,
  );
}
