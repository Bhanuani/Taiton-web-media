import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

const MAX_TRACKED_REVEALS = 600;
const revealedCardKeys = new Set<string>();

function rememberReveal(key: string): void {
  if (revealedCardKeys.size >= MAX_TRACKED_REVEALS) {
    revealedCardKeys.clear();
  }
  revealedCardKeys.add(key);
}

interface VerticalScrollCardProps {
  /** Index inside the grid/list used for staggered depth and parity offsets. */
  index: number;
  /** Optional stable key so card reveal plays at most once per session key. */
  revealKey?: string;
  /** Optional class override on the outer spatial slot element. */
  className?: string;
  children: ReactNode;
}

/**
 * Three-layer compositor-only wrapper separating:
 * 1) CSS `animation-timeline: view(block)` spatial curve (`data-vscroll-slot`),
 * 2) One-shot IntersectionObserver entry (`data-vscroll-entry`), and
 * 3) Velocity-reactive scroll depth/settle transform (`data-vscroll-vel`).
 */
export function VerticalScrollCard({
  index,
  revealKey,
  className = '',
  children,
}: VerticalScrollCardProps) {
  const [revealDone, setRevealDone] = useState(() => {
    if (typeof window !== 'undefined') {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
      if (reduced) return true;
    }
    return revealKey ? revealedCardKeys.has(revealKey) : false;
  });

  useEffect(() => {
    if (revealDone) {
      if (revealKey) rememberReveal(revealKey);
      return undefined;
    }
    const delayMs = (index < 8 ? index : index % 4) * 36;
    const tid = window.setTimeout(() => {
      if (revealKey) rememberReveal(revealKey);
      setRevealDone(true);
    }, 420 + delayMs);
    return () => window.clearTimeout(tid);
  }, [index, revealDone, revealKey]);

  const revealDelayMs = (index < 8 ? index : index % 4) * 36;
  const revealStyle = !revealDone
    ? ({ '--taiton-reveal-delay': `${revealDelayMs}ms` } as CSSProperties)
    : undefined;

  return (
    <div
      data-vscroll-slot="true"
      data-vscroll-item="true"
      data-vscroll-idx={index}
      className={`flex w-full min-w-0 ${className}`.trim()}
    >
      <div data-vscroll-entry="true" className="flex w-full min-w-0 flex-1">
        <div
          data-vscroll-vel="true"
          data-card-reveal={revealDone ? 'done' : 'animating'}
          style={revealStyle}
          onAnimationEnd={() => {
            if (revealKey) rememberReveal(revealKey);
            setRevealDone(true);
          }}
          className={`flex w-full min-w-0 flex-1${revealDone ? '' : ' taiton-card-reveal-once'}`}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
