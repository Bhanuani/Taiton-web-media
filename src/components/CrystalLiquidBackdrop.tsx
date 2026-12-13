import React from 'react';

interface CrystalLiquidBackdropProps {
  className?: string;
}

/**
 * Pre-composited architectural sky-blue & crisp-white studio background
 * matching the official TAITON website palette (#FFFFFF / #EAF6FF / #DDEAF6 / #87CEEB).
 */
export const CrystalLiquidBackdrop = React.memo(function CrystalLiquidBackdrop({
  className = '',
}: CrystalLiquidBackdropProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#DDEAF6] ${className}`}
      style={{
        backgroundImage: [
          'radial-gradient(ellipse 90% 45% at 14% 8%, rgba(255, 255, 255, 0.85) 0%, rgba(234, 246, 255, 0.45) 48%, rgba(221, 234, 246, 0) 76%)',
          'radial-gradient(ellipse 85% 50% at 88% 36%, rgba(135, 206, 235, 0.28) 0%, rgba(213, 232, 245, 0.22) 48%, rgba(221, 234, 246, 0) 76%)',
          'radial-gradient(ellipse 95% 48% at 48% 92%, rgba(20, 54, 125, 0.08) 0%, rgba(135, 206, 235, 0.16) 46%, rgba(234, 246, 255, 0) 78%)',
          'radial-gradient(ellipse 115% 75% at 50% 8%, #FFFFFF 0%, #EAF6FF 42%, #CEE8FA 80%, #9BC4E2 100%)',
        ].join(', '),
      }}
    />
  );
});
