import React, { useEffect, useRef } from 'react';
import { isNativeAndroid } from '../native/capacitorBridge';
import {
  attachHorizontalMomentumScroller,
  type HorizontalScrollMode,
} from '../utils/smoothScrollMotion';

interface HorizontalMomentumRowProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  scrollMode?: HorizontalScrollMode;
  snapAlign?: 'center' | 'start';
}

/**
 * Reusable horizontal scroll row with 1:1 finger tracking, reference cubic-bezier card-glide
 * landing (default) or free momentum mode for variable-width pill strips.
 */
export function HorizontalMomentumRow({
  children,
  scrollMode = 'card-glide',
  snapAlign = 'start',
  className = '',
  style,
  ...rest
}: HorizontalMomentumRowProps) {
  const rowRef = useRef<HTMLDivElement | null>(null);
  const android = isNativeAndroid();

  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    return attachHorizontalMomentumScroller(el, scrollMode);
  }, [scrollMode]);

  const useAndroidProximitySnap = android && scrollMode === 'card-glide';
  const snapChildClass =
    useAndroidProximitySnap && snapAlign === 'center'
      ? '[&>*]:snap-center '
      : useAndroidProximitySnap
        ? '[&>*]:snap-start '
        : '';

  return (
    <div
      ref={rowRef}
      data-snap-align={snapAlign}
      className={`${snapChildClass}${className}`}
      style={{
        touchAction: 'pan-x pan-y',
        ...(android ? { contain: 'layout paint' } : null),
        ...(useAndroidProximitySnap ? { scrollSnapType: 'x proximity' } : null),
        ...style,
      }}
      {...rest}
    >
      {children}
    </div>
  );
}
