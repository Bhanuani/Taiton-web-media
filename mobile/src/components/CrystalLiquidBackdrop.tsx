import React from 'react';
import {
  DynamicCategoryBackground,
  resolveCategoryBackgroundId,
} from './DynamicCategoryBackground';

interface CrystalLiquidBackdropProps {
  className?: string;
  /** Active product/shop category ID so the studio backdrop tracks category switches dynamically. */
  categoryId?: string | null;
  /** Optional product hero URL for subtle soft-focus architectural studio atmosphere. */
  ambientImageSrc?: string | null;
  ambientFilter?: string;
}

/**
 * Category-reactive architectural studio backdrop powered by the restored
 * 12-palette DynamicCategoryBackground system, with optional soft-focus product atmosphere.
 */
export const CrystalLiquidBackdrop = React.memo(function CrystalLiquidBackdrop({
  className = '',
  categoryId = null,
  ambientImageSrc,
  ambientFilter,
}: CrystalLiquidBackdropProps) {
  const activeThemeId = resolveCategoryBackgroundId(categoryId);

  return (
    <div
      aria-hidden="true"
      data-testid="crystal-liquid-backdrop"
      data-active-theme={activeThemeId}
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden ${className}`}
    >
      <DynamicCategoryBackground
        activeSheetId={activeThemeId}
        testId="crystal-category-background"
        className={className}
      />

      {ambientImageSrc && (
        <div
          className="absolute inset-0 z-[1] opacity-[0.14]"
          style={{
            WebkitMaskImage:
              'radial-gradient(ellipse 88% 72% at 50% 42%, #000 18%, rgba(0,0,0,0.45) 56%, transparent 92%)',
            maskImage:
              'radial-gradient(ellipse 88% 72% at 50% 42%, #000 18%, rgba(0,0,0,0.45) 56%, transparent 92%)',
          }}
        >
          <img
            src={ambientImageSrc}
            alt=""
            decoding="async"
            draggable={false}
            style={{
              filter: `${ambientFilter ? `${ambientFilter} ` : ''}blur(16px) saturate(1.1)`,
              transform: 'scale(1.14)',
            }}
            className="h-full w-full object-cover object-center opacity-70"
          />
        </div>
      )}
    </div>
  );
});
