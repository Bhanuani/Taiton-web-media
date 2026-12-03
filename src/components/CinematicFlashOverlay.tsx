import { forwardRef } from 'react';

interface CinematicFlashOverlayProps {
  preFlashIntensity: number;
}

/**
 * Full-screen doorway light flash layer.
 * Smoothly ramps a warm radial doorway bloom during approach (0.94..0.98)
 * and hands off seamlessly to GSAP timeline control (via ref) for peak white
 * flash expansion and cross-dissolve into the TAITON homepage.
 */
export const CinematicFlashOverlay = forwardRef<HTMLDivElement, CinematicFlashOverlayProps>(
  function CinematicFlashOverlay({ preFlashIntensity }, ref) {
    const clamped = Math.max(0, Math.min(1, preFlashIntensity));

    return (
      <div
        ref={ref}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-50"
        style={{
          opacity: clamped > 0.002 ? clamped : 0,
          background:
            'radial-gradient(circle at 50% 48%, rgba(255,255,255,1) 0%, rgba(255,248,236,0.96) 36%, rgba(255,240,214,0.82) 68%, rgba(255,252,246,0.65) 100%)',
          willChange: 'opacity, transform',
        }}
      />
    );
  }
);
