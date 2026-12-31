import { useEffect, useRef, type VideoHTMLAttributes } from 'react';

export interface LazyVideoProps extends VideoHTMLAttributes<HTMLVideoElement> {
  active: boolean;
  poster: string;
}

/** Attaches media source and hardware decoder strictly while active and visible. */
export function LazyVideo({
  active,
  src,
  poster,
  muted = true,
  playsInline = true,
  ...rest
}: LazyVideoProps) {
  const ref = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!active && !el.paused) {
      el.pause();
    }
  }, [active]);

  return (
    <video
      ref={ref}
      src={active ? src : undefined}
      poster={poster}
      muted={muted}
      playsInline={playsInline}
      preload={active ? 'auto' : 'none'}
      disablePictureInPicture
      {...rest}
    />
  );
}
