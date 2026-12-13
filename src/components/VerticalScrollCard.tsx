import type { ReactNode } from 'react';

interface VerticalScrollCardProps {
  /** Index inside the grid/list used for staggered depth and parity offsets. */
  index: number;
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
  className = '',
  children,
}: VerticalScrollCardProps) {
  return (
    <div
      data-vscroll-slot="true"
      data-vscroll-item="true"
      data-vscroll-idx={index}
      className={`flex w-full min-w-0 ${className}`.trim()}
    >
      <div data-vscroll-entry="true" className="flex w-full min-w-0 flex-1">
        <div data-vscroll-vel="true" className="flex w-full min-w-0 flex-1">
          {children}
        </div>
      </div>
    </div>
  );
}
