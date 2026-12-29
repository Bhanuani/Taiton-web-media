import React, { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { BorderBeam } from 'border-beam';

const visibilityListeners = new Set<() => void>();
let visibilityTeardown: (() => void) | null = null;

function subscribeDocumentVisible(listener: () => void): () => void {
  if (typeof document !== 'undefined' && !visibilityTeardown) {
    const notify = () => {
      visibilityListeners.forEach((l) => l());
    };
    document.addEventListener('visibilitychange', notify);
    visibilityTeardown = () => {
      document.removeEventListener('visibilitychange', notify);
      visibilityTeardown = null;
    };
  }
  visibilityListeners.add(listener);
  return () => {
    visibilityListeners.delete(listener);
    if (visibilityListeners.size === 0) {
      visibilityTeardown?.();
    }
  };
}

function getDocumentVisible(): boolean {
  return typeof document === 'undefined' || document.visibilityState !== 'hidden';
}

interface AuroraSearchWrapperProps {
  children: React.ReactNode;
  className?: string;
  compact?: boolean;
  active?: boolean;
  borderRadius?: number;
}

/**
 * Search bar light-beam border wrapper matching the official TAITON website's
 * BorderBeam implementation (size="md", colorVariant="colorful", theme="dark").
 * Automatically pauses GPU hue/blur animation when scrolled offscreen or backgrounded.
 */
export function AuroraSearchWrapper({
  children,
  className = '',
  compact = false,
  active = true,
  borderRadius,
}: AuroraSearchWrapperProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(true);
  const docVisible = useSyncExternalStore(
    subscribeDocumentVisible,
    getDocumentVisible,
    () => true,
  );

  useEffect(() => {
    if (!active) {
      return;
    }
    setInView(true);
    const node = wrapperRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) {
          setInView(entries[0].isIntersecting);
        }
      },
      { rootMargin: '120px 0px', threshold: 0.01 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [active]);

  const resolvedRadius = borderRadius ?? (compact ? 17 : 21);
  const beamPadding = compact ? '1.75px' : '2px';
  const effectiveActive = active && inView && docVisible;

  return (
    <div
      ref={wrapperRef}
      style={{ isolation: 'isolate' }}
      className={compact ? 'w-fit' : 'w-full'}
    >
      <BorderBeam
        size="md"
        colorVariant="ocean"
        strength={compact ? 0.65 : 0.85}
        brightness={1.15}
        saturation={1.1}
        glowSize={compact ? 0.65 : 0.85}
        theme="light"
        active={effectiveActive}
        borderRadius={resolvedRadius}
        css={`[data-beam="{id}"]::after, [data-beam="{id}"] [data-beam-bloom] { padding: ${beamPadding}; }`}
        style={
          {
            '--beam-stroke-opacity': 2.0,
            '--beam-inner-opacity': 0.7,
            '--beam-bloom-opacity': 0.95,
          } as CSSProperties
        }
        className={`${compact ? 'w-fit' : 'w-full'} ${className}`}
      >
        {children}
      </BorderBeam>
    </div>
  );
}
