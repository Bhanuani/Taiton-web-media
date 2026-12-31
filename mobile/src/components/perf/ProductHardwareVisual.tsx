import { memo, useState, type CSSProperties } from 'react';
import { SAFE_FALLBACK_PLACEHOLDER } from '../../services/storage/imageStorageAdapter';
import { useStudioCutout } from '../../utils/studioCutoutCache';

interface ProductHardwareVisualProps {
  src: string;
  alt: string;
  filter?: string;
  variant?: 'hero' | 'card' | 'thumb';
  eager?: boolean;
  decoding?: 'sync' | 'async';
  imgTestId?: string;
  className?: string;
  imgClassName?: string;
  disableCutout?: boolean;
}

/**
 * Renders any static 2D TAITON architectural hardware image as a dimensional
 * studio-lit 3D catalogue object floating cleanly inside translucent bronze glass:
 * 1. Edge-connected transparent cutout extraction (protects chrome/glass highlights inside shape)
 * 2. Warm bronze ambient studio rim glow + diagonal architectural glass sheen
 * 3. Grounded elliptical Ambient Occlusion (AO) contact shadow + contoured 3D drop-shadow
 * 4. Preserves exact product proportions, color identity, and isolated CSS finish filters
 */
export const ProductHardwareVisual = memo(function ProductHardwareVisual({
  src,
  alt,
  filter,
  variant = 'card',
  eager = false,
  decoding = 'async',
  imgTestId,
  className = '',
  imgClassName = '',
  disableCutout = false,
}: ProductHardwareVisualProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const rawSrc = failedSrc === src ? SAFE_FALLBACK_PLACEHOLDER : (src || SAFE_FALLBACK_PLACEHOLDER);
  const cutout = useStudioCutout(rawSrc, eager || variant === 'hero');
  const resolvedSrc = disableCutout ? rawSrc : cutout.src;
  const isTransparent = !disableCutout && cutout.hasAlpha;

  // Ambient studio rim lighting (cool white + soft blue highlight when transparent; gentle radial fade if unextracted)
  const backdropStyle: CSSProperties = isTransparent
    ? {
        background:
          variant === 'hero'
            ? 'radial-gradient(ellipse 68% 62% at 50% 42%, rgba(255, 255, 255, 0.85) 0%, rgba(0, 102, 204, 0.05) 52%, rgba(250, 250, 252, 0) 80%)'
            : variant === 'thumb'
              ? 'radial-gradient(circle at 50% 46%, rgba(255, 255, 255, 0.72) 0%, rgba(0, 102, 204, 0.04) 56%, rgba(250, 250, 252, 0) 84%)'
              : 'radial-gradient(ellipse 72% 66% at 50% 44%, rgba(255, 255, 255, 0.78) 0%, rgba(0, 102, 204, 0.04) 54%, rgba(250, 250, 252, 0) 82%)',
      }
    : {
        background:
          variant === 'thumb'
            ? 'radial-gradient(circle at 50% 48%, rgba(255, 255, 255, 0.75) 0%, rgba(245, 245, 247, 0.25) 58%, rgba(250, 250, 252, 0) 84%)'
            : 'radial-gradient(ellipse 72% 68% at 50% 48%, rgba(255, 255, 255, 0.75) 0%, rgba(245, 245, 247, 0.22) 54%, rgba(250, 250, 252, 0) 82%)',
      };

  // Apply clean studio drop-shadow + metallic micro-contrast on wrapper so `img.style.filter` stays exact finish-only
  const depthWrapperStyle: CSSProperties = isTransparent
    ? {
        filter:
          variant === 'thumb'
            ? 'contrast(1.03) brightness(1.01) drop-shadow(0 4px 6px rgba(29, 29, 31, 0.16))'
            : variant === 'hero'
              ? 'contrast(1.04) brightness(1.01) saturate(1.03) drop-shadow(0 16px 20px rgba(29, 29, 31, 0.18)) drop-shadow(0 4px 8px rgba(29, 29, 31, 0.1))'
              : 'contrast(1.03) brightness(1.01) saturate(1.03) drop-shadow(0 10px 14px rgba(29, 29, 31, 0.15)) drop-shadow(0 3px 5px rgba(29, 29, 31, 0.09))',
      }
    : {};

  const fallbackMask =
    variant === 'thumb'
      ? 'radial-gradient(ellipse 84% 84% at 50% 50%, #000 58%, rgba(0,0,0,0.72) 80%, transparent 98%)'
      : 'radial-gradient(ellipse 82% 80% at 50% 50%, #000 56%, rgba(0,0,0,0.74) 76%, transparent 96%)';

  const imgStyle: CSSProperties = {
    ...(isTransparent
      ? { mixBlendMode: 'normal' }
      : {
          mixBlendMode: 'multiply',
          WebkitMaskImage: fallbackMask,
          maskImage: fallbackMask,
        }),
    ...(filter ? { filter } : {}),
  };

  return (
    <div
      className={`relative flex items-center justify-center ${className}`}
      style={backdropStyle}
    >
      {/* Dual-layer grounded Ambient Occlusion & Contact Shadow */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-full bg-[#1D1D1F]/[0.16] blur-md ${
          variant === 'hero'
            ? 'bottom-4 h-6 w-3/5 opacity-85'
            : variant === 'thumb'
              ? 'bottom-0.5 h-2 w-3/5 opacity-55'
              : 'bottom-2 h-3.5 w-3/5 opacity-70'
        }`}
      />
      {variant !== 'thumb' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1.5 left-1/2 h-5 w-4/5 -translate-x-1/2 rounded-full bg-[#1D1D1F]/10 blur-xl"
        />
      )}

      <div
        className={`relative flex h-full w-full items-center justify-center ${isTransparent ? 'z-10' : ''}`}
        style={depthWrapperStyle}
      >
        <img
          data-testid={imgTestId}
          src={resolvedSrc}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding={isTransparent ? 'sync' : decoding}
          draggable={false}
          style={imgStyle}
          onLoad={(e) => {
            if (!disableCutout) {
              cutout.onImgLoad(e.currentTarget);
            }
          }}
          onError={() => {
            if (rawSrc !== SAFE_FALLBACK_PLACEHOLDER) {
              setFailedSrc(src);
            }
          }}
          className={`h-full w-full object-contain object-center select-none ${imgClassName}`}
        />
      </div>
    </div>
  );
});
