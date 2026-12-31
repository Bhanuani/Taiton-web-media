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
    if (!active) return;
    const node = wrapperRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) {
          setInView(entries[0].isIntersecting);
        }
      },
      { threshold: 0.01 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [active]);

  const resolvedRadius = borderRadius ?? (compact ? 14 : 24);
  const beamPadding = compact ? '1.5px' : '2px';
  const effectiveActive = active && inView && docVisible;

  return (
    <div
      ref={wrapperRef}
      style={{ contain: 'layout style', transform: 'translateZ(0)' }}
      className={compact ? 'w-fit' : 'w-full'}
    >
      <BorderBeam
        size="md"
        colorVariant="colorful"
        strength={1}
        brightness={2.15}
        saturation={1.65}
        glowSize={compact ? 1.15 : 1.35}
        theme="dark"
        active={effectiveActive}
        borderRadius={resolvedRadius}
        css={`[data-beam="{id}"]::after, [data-beam="{id}"] [data-beam-bloom] { padding: ${beamPadding}; }`}
        style={
          {
            '--beam-stroke-opacity': 3.5,
            '--beam-inner-opacity': 1.5,
            '--beam-bloom-opacity': 2.5,
          } as CSSProperties
        }
        className={`${compact ? 'w-fit' : 'w-full'} ${className}`}
      >
        {children}
      </BorderBeam>
    </div>
  );
}
