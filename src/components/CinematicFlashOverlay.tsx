import { forwardRef } from 'react';

/**
 * Full-screen cinematic flash layer controlled exclusively by GSAP timeline
 * once the camera has completely crossed through the center doorway to the other side.
 */
export const CinematicFlashOverlay = forwardRef<HTMLDivElement>(
  function CinematicFlashOverlay(_props, ref) {
    return (
      <div
        ref={ref}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-50"
        style={{
          opacity: 0,
          background:
            'radial-gradient(circle at 50% 50%, rgba(255,255,255,1) 0%, rgba(234,246,255,0.98) 45%, rgba(213,232,245,0.96) 100%)',
          willChange: 'opacity, transform',
        }}
      />
    );
  }
);
