import type { ImgHTMLAttributes } from 'react';
import { SAFE_FALLBACK_PLACEHOLDER } from '../../services/storage/imageStorageAdapter';

export interface OptimizedImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  fallbackSrc?: string;
}

/** Enforces async decoding, lazy loading default, and clean fallback for catalog images. */
export function OptimizedImage({
  loading = 'lazy',
  decoding = 'async',
  draggable = false,
  fallbackSrc = SAFE_FALLBACK_PLACEHOLDER,
  onError,
  ...rest
}: OptimizedImageProps) {
  return (
    <img
      loading={loading}
      decoding={decoding}
      draggable={draggable}
      onError={(e) => {
        if (e.currentTarget.src !== fallbackSrc) {
          e.currentTarget.src = fallbackSrc;
        }
        onError?.(e);
      }}
      {...rest}
    />
  );
}
