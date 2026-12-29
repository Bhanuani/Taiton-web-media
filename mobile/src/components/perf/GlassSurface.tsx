import type { HTMLAttributes, ReactNode } from 'react';

export interface GlassSurfaceProps extends HTMLAttributes<HTMLDivElement> {
  blur?: 'none' | 'sm' | 'md' | 'xl';
  children: ReactNode;
}

const BLUR_CLASS: Record<NonNullable<GlassSurfaceProps['blur']>, string> = {
  none: '',
  sm: 'backdrop-blur-sm',
  md: 'backdrop-blur-md',
  xl: 'backdrop-blur-xl',
};

/**
 * Guardrailed Crystal Liquid Glass container enforcing tier-aware blur caps
 * (`index.css` strips heavy blur automatically during Android scroll and low-tier devices).
 */
export function GlassSurface({
  blur = 'md',
  className = '',
  children,
  ...rest
}: GlassSurfaceProps) {
  return (
    <div
      className={`taiton-crystal-surface ${BLUR_CLASS[blur]} ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
}
