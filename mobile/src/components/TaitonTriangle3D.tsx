import taitonLogoImg from '../assets/taiton-logo.png';

interface TaitonTriangle3DProps {
  size?: 'header' | 'nav' | 'shop';
  withBackdropPill?: boolean;
}

/**
 * Displays ONLY the exact original triangular symbol slice (x: 0..260 of 988x282)
 * from src/assets/taiton-logo.png with subtle CSS 3D depth, tilt, and metallic sheen.
 */
export function TaitonTriangle3D({
  size = 'header',
  withBackdropPill = false,
}: TaitonTriangle3DProps) {
  const heightClass =
    size === 'shop' ? 'h-[31px]' : size === 'header' ? 'h-7' : 'h-[19px]';

  const triangleMark = (
    <span
      className={`taiton-emblem-3d relative block aspect-[260/282] ${heightClass} shrink-0 overflow-hidden`}
    >
      <img
        src={taitonLogoImg}
        alt=""
        aria-hidden="true"
        className="h-full w-auto max-w-none select-none object-left object-contain"
      />
      <span
        aria-hidden="true"
        className="taiton-emblem-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2"
      />
    </span>
  );

  if (withBackdropPill) {
    return (
      <span className="inline-flex items-center justify-center rounded-[6px] bg-white/95 px-1 py-[3px] shadow-[0_2px_10px_rgba(135,206,235,0.28)]">
        {triangleMark}
      </span>
    );
  }

  return triangleMark;
}

/**
 * Displays the exact original wordmark + underline ("TAITON Architectural Hardware",
 * x: 260..988 of 988x282) from src/assets/taiton-logo.png immediately beside TaitonTriangle3D.
 */
export function TaitonWordmark({ className = 'h-7' }: { className?: string }) {
  return (
    <span className={`relative z-[2] block aspect-[728/282] ${className} shrink-0 overflow-hidden`}>
      <img
        src={taitonLogoImg}
        alt="TAITON Architectural Hardware"
        draggable={false}
        style={{
          transform: 'translate3d(-26.316%, 0, 0)',
          backfaceVisibility: 'hidden',
        }}
        className="h-full w-auto max-w-none select-none object-left object-contain"
      />
    </span>
  );
}
