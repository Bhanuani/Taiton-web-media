import { useCallback, useEffect, useRef } from 'react';
import taitonAceConfirmImg from '../assets/taiton-ace-confirm.png';

interface TruckSlideConfirmSliderProps {
  /** Instruction shown inside the slider track while resting at 0%. */
  label?: string;
  /** Label shown while awaiting async confirmation after a complete swipe. */
  confirmingLabel?: string;
  /** Disables interaction (e.g. empty bucket). */
  disabled?: boolean;
  /** Indicates submission in progress after a complete swipe. */
  submitting?: boolean;
  /**
   * Optional synchronous validation hook checked when the swipe reaches the
   * confirmation threshold. Returning false cancels confirmation and springs
   * the truck cleanly back to start without calling onConfirm.
   */
  onBeforeConfirm?: () => boolean;
  /** Triggered at most once per complete swipe after passing validation. */
  onConfirm: () => void | Promise<void>;
  /** Reset key (e.g. modal open count or items signature) to restore start position. */
  resetKey?: string | number;
  /** Removes the rectangular frosted plate behind the truck handle (Bucket screen). */
  transparentHandle?: boolean;
  testId?: string;
}

const CONFIRM_THRESHOLD_RATIO = 0.86;
const MIN_DRAG_DISTANCE_PX = 56;
const WHEEL_RADIUS_PX = 6.2;

/**
 * Reusable 120Hz Apple-style slide-to-confirm control with the TAITON miniature
 * truck as the draggable handle and distance-driven rotating wheel hubs.
 * Uses direct GPU-composited DOM transforms during drag to avoid React re-renders.
 */
export function TruckSlideConfirmSlider({
  label = 'Slide to Confirm',
  confirmingLabel = 'Confirming...',
  disabled = false,
  submitting = false,
  onBeforeConfirm,
  onConfirm,
  resetKey,
  transparentHandle = false,
  testId = 'truck-slide-confirm',
}: TruckSlideConfirmSliderProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<HTMLDivElement | null>(null);
  const fillRef = useRef<HTMLDivElement | null>(null);
  const promptRef = useRef<HTMLDivElement | null>(null);
  const rearWheelRef = useRef<SVGSVGElement | null>(null);
  const frontWheelRef = useRef<SVGSVGElement | null>(null);

  const draggingRef = useRef(false);
  const confirmedRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const startClientXRef = useRef(0);
  const startOffsetRef = useRef(0);
  const maxTravelRef = useRef(0);
  const currentOffsetRef = useRef(0);
  const rafApplyIdRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);

  const applyVisualProgress = useCallback((offsetPx: number, animateTransition: boolean) => {
    const handle = handleRef.current;
    const track = trackRef.current;
    if (!handle || !track) return;

    const maxTravel = maxTravelRef.current;
    const clamped = Math.max(0, Math.min(offsetPx, maxTravel));
    const progress = maxTravel > 0 ? clamped / maxTravel : 0;
    const wheelDeg = (clamped / WHEEL_RADIUS_PX) * (180 / Math.PI);
    const transitionStr = animateTransition
      ? 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)'
      : 'none';
    const opacityTransitionStr = animateTransition
      ? 'opacity 280ms ease-out'
      : 'none';

    currentOffsetRef.current = clamped;

    handle.style.transition = transitionStr;
    handle.style.transform = `translate3d(${clamped}px, 0, 0)`;

    const wheelTransform = `rotate(${wheelDeg.toFixed(1)}deg)`;
    if (rearWheelRef.current) {
      rearWheelRef.current.style.transition = transitionStr;
      rearWheelRef.current.style.transform = wheelTransform;
    }
    if (frontWheelRef.current) {
      frontWheelRef.current.style.transition = transitionStr;
      frontWheelRef.current.style.transform = wheelTransform;
    }

    if (fillRef.current) {
      fillRef.current.style.transition = transitionStr;
      fillRef.current.style.transform = `scaleX(${Math.max(0.001, progress).toFixed(4)})`;
      fillRef.current.style.opacity = progress > 0.01 ? '1' : '0';
    }

    if (promptRef.current) {
      promptRef.current.style.transition = opacityTransitionStr;
      const fadedOpacity = Math.max(0, 1 - progress * 1.45);
      promptRef.current.style.opacity = fadedOpacity.toFixed(3);
    }

    track.dataset.progress = progress.toFixed(3);
    track.dataset.wheelDeg = wheelDeg.toFixed(1);
    track.dataset.confirmed = confirmedRef.current ? 'true' : 'false';
  }, []);

  const springToStart = useCallback(() => {
    draggingRef.current = false;
    activePointerIdRef.current = null;
    applyVisualProgress(0, true);
  }, [applyVisualProgress]);

  useEffect(() => {
    confirmedRef.current = false;
    draggingRef.current = false;
    activePointerIdRef.current = null;
    applyVisualProgress(0, false);
  }, [resetKey, applyVisualProgress]);

  useEffect(() => {
    if (!submitting && confirmedRef.current) {
      // Allow re-use only after submission completes cleanly (if dialog stays open)
      resetTimerRef.current = window.setTimeout(() => {
        confirmedRef.current = false;
        applyVisualProgress(0, true);
      }, 320);
      return () => {
        if (resetTimerRef.current !== null) {
          window.clearTimeout(resetTimerRef.current);
          resetTimerRef.current = null;
        }
      };
    }
    return undefined;
  }, [submitting, applyVisualProgress]);

  useEffect(() => {
    return () => {
      if (rafApplyIdRef.current !== null) {
        window.cancelAnimationFrame(rafApplyIdRef.current);
      }
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const measureMaxTravel = (): number => {
    const track = trackRef.current;
    const handle = handleRef.current;
    if (!track || !handle) return 0;
    return Math.max(0, track.clientWidth - handle.offsetWidth - 8);
  };

  const finishDrag = useCallback(
    (finalOffset: number) => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      activePointerIdRef.current = null;

      if (rafApplyIdRef.current !== null) {
        window.cancelAnimationFrame(rafApplyIdRef.current);
        rafApplyIdRef.current = null;
      }

      const maxTravel = maxTravelRef.current;
      const ratio = maxTravel > 0 ? finalOffset / maxTravel : 0;

      if (
        !disabled &&
        !submitting &&
        !confirmedRef.current &&
        maxTravel > MIN_DRAG_DISTANCE_PX &&
        finalOffset >= MIN_DRAG_DISTANCE_PX &&
        ratio >= CONFIRM_THRESHOLD_RATIO
      ) {
        if (onBeforeConfirm && !onBeforeConfirm()) {
          applyVisualProgress(0, true);
          return;
        }
        confirmedRef.current = true;
        applyVisualProgress(maxTravel, true);
        void Promise.resolve(onConfirm()).finally(() => {
          if (resetTimerRef.current !== null) {
            window.clearTimeout(resetTimerRef.current);
          }
          resetTimerRef.current = window.setTimeout(() => {
            resetTimerRef.current = null;
            if (confirmedRef.current && !submitting) {
              confirmedRef.current = false;
              applyVisualProgress(0, true);
            }
          }, 340);
        });
        return;
      }

      applyVisualProgress(0, true);
    },
    [applyVisualProgress, disabled, submitting, onBeforeConfirm, onConfirm],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || submitting || confirmedRef.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const handle = handleRef.current;
    if (!handle) return;

    // Require press near or inside the left truck handle so random track taps do not drag
    const handleRect = handle.getBoundingClientRect();
    const forgivingPad = 14;
    if (
      e.clientX < handleRect.left - forgivingPad ||
      e.clientX > handleRect.right + forgivingPad * 1.5
    ) {
      return;
    }

    e.stopPropagation();
    draggingRef.current = true;
    activePointerIdRef.current = e.pointerId;
    startClientXRef.current = e.clientX;
    startOffsetRef.current = currentOffsetRef.current;
    maxTravelRef.current = measureMaxTravel();

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Non-fatal on synthetic WebView pointer dispatch
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    if (
      activePointerIdRef.current !== null &&
      e.pointerId !== activePointerIdRef.current
    ) {
      return;
    }
    e.stopPropagation();
    const maxTravel = maxTravelRef.current || measureMaxTravel();
    maxTravelRef.current = maxTravel;
    const rawOffset = startOffsetRef.current + (e.clientX - startClientXRef.current);
    const clamped = Math.max(0, Math.min(rawOffset, maxTravel));

    if (rafApplyIdRef.current !== null) {
      window.cancelAnimationFrame(rafApplyIdRef.current);
    }
    rafApplyIdRef.current = window.requestAnimationFrame(() => {
      rafApplyIdRef.current = null;
      applyVisualProgress(clamped, false);
    });
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    if (
      activePointerIdRef.current !== null &&
      e.pointerId !== activePointerIdRef.current
    ) {
      return;
    }
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore synthetic capture release failure
    }
    const maxTravel = maxTravelRef.current || measureMaxTravel();
    maxTravelRef.current = maxTravel;
    const rawOffset = startOffsetRef.current + (e.clientX - startClientXRef.current);
    const clamped = Math.max(0, Math.min(rawOffset, maxTravel));
    finishDrag(clamped);
  };

  const renderWheelOverlay = (
    refObj: React.RefObject<SVGSVGElement>,
    leftPct: string,
  ) => (
    <svg
      ref={refObj}
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ left: leftPct, top: '78%', willChange: 'transform' }}
      className="pointer-events-none absolute h-[32%] w-[15.4%] -translate-x-1/2 -translate-y-1/2"
    >
      <circle cx="12" cy="12" r="9.5" fill="rgba(225,235,245,0.22)" stroke="rgba(18,32,56,0.55)" strokeWidth="2.2" />
      <line x1="12" y1="3.5" x2="12" y2="20.5" stroke="rgba(255,255,255,0.72)" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="3.5" y1="12" x2="20.5" y2="12" stroke="rgba(255,255,255,0.72)" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="12" cy="12" r="2.6" fill="#14367D" />
    </svg>
  );

  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={submitting ? 100 : 0}
      aria-disabled={disabled || submitting}
      data-testid={testId}
      data-progress="0.000"
      data-wheel-deg="0.0"
      data-confirmed="false"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={() => springToStart()}
      style={{ touchAction: 'none', contain: 'layout style paint' }}
      className={`relative flex h-[48px] w-full select-none items-center overflow-hidden rounded-2xl border border-[#14367D] bg-[#14367D] shadow-[0_12px_26px_-10px_rgba(20,54,125,0.5)] transition-opacity ${
        disabled ? 'pointer-events-none cursor-not-allowed opacity-45' : ''
      }`}
    >
      {/* Dynamic progress sweep behind handle & label */}
      <div
        ref={fillRef}
        aria-hidden="true"
        style={{ transform: 'scaleX(0.001)', opacity: 0, willChange: 'transform, opacity' }}
        className="pointer-events-none absolute inset-0 origin-left bg-gradient-to-r from-[#0B4F91] via-[#176EC2] to-[#39BDF5]/75"
      />

      {/* Instruction text + animated >> chevrons */}
      {submitting ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none relative z-10 flex w-full items-center justify-center pl-4 pr-[78px]"
        >
          <span className="font-sans text-[14px] font-semibold tracking-wide text-[#FFFFFF]">
            {confirmingLabel}
          </span>
        </div>
      ) : (
        <div
          ref={promptRef}
          data-testid={`${testId}-prompt`}
          aria-hidden="true"
          style={{ willChange: 'opacity' }}
          className="pointer-events-none relative z-10 flex w-full items-center justify-center gap-2.5 pl-[78px] pr-4"
        >
          <span
            data-testid={`${testId}-chevrons`}
            className="taiton-slider-chevrons inline-flex items-center font-mono text-[13px] font-bold tracking-[-0.1em] text-[#8CE2FF]"
          >
            <span>&gt;</span>
            <span>&gt;</span>
            <span>&gt;</span>
          </span>
          <span
            data-testid={`${testId}-label`}
            className="truncate font-sans text-[13.5px] font-semibold tracking-[0.04em] text-[#FFFFFF]/95"
          >
            {label}
          </span>
        </div>
      )}

      {/* Left-docked draggable TAITON truck handle with rotating wheel overlays */}
      <div
        ref={handleRef}
        data-testid={`${testId}-handle`}
        style={{ willChange: 'transform', touchAction: 'none' }}
        className={
          transparentHandle
            ? 'absolute left-1 top-1 z-20 flex h-[40px] cursor-grab items-center justify-center px-2 active:cursor-grabbing'
            : 'absolute left-1 top-1 z-20 flex h-[40px] cursor-grab items-center justify-center rounded-xl border border-white/30 bg-[#FFFFFF]/[0.14] px-2 shadow-[0_4px_14px_-4px_rgba(4,16,42,0.45),inset_0_1px_1px_rgba(255,255,255,0.38)] backdrop-blur-sm active:cursor-grabbing'
        }
      >
        <div className="relative aspect-[264/127] h-[28px] shrink-0">
          <img
            src={taitonAceConfirmImg}
            alt=""
            aria-hidden="true"
            draggable={false}
            decoding="async"
            className="h-full w-full select-none object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)]"
          />
          {renderWheelOverlay(rearWheelRef, '27.3%')}
          {renderWheelOverlay(frontWheelRef, '78.4%')}
        </div>
      </div>
    </div>
  );
}
