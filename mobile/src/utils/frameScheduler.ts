/**
 * Shared single-pump requestAnimationFrame clock & cached viewport observer.
 * Stops completely when zero loops are subscribed or when the document is hidden.
 */

export type FrameLoopCallback = (now: number) => boolean;

const activeLoops = new Map<string, FrameLoopCallback>();
let pumpRafId = 0;
let listenersBound = false;

let cachedWidth = typeof window !== 'undefined' ? window.innerWidth : 392;
let cachedHeight = typeof window !== 'undefined' ? window.innerHeight : 850;
let cachedDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

function updateViewportCache(): void {
  if (typeof window === 'undefined') return;
  cachedWidth = window.innerWidth || 392;
  cachedHeight = window.innerHeight || 850;
  cachedDpr = window.devicePixelRatio || 1;
}

function isDocumentHidden(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden';
}

function stepPump(now: number): void {
  pumpRafId = 0;
  if (isDocumentHidden() || activeLoops.size === 0) return;

  const entries = Array.from(activeLoops.entries());
  for (let i = 0; i < entries.length; i++) {
    const [id, cb] = entries[i];
    if (!activeLoops.has(id)) continue;
    let keepAlive = false;
    try {
      keepAlive = Boolean(cb(now));
    } catch {
      keepAlive = false;
    }
    if (!keepAlive) {
      activeLoops.delete(id);
    }
  }

  if (activeLoops.size > 0 && !isDocumentHidden() && !pumpRafId) {
    pumpRafId = window.requestAnimationFrame(stepPump);
  }
}

function ensureListeners(): void {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;
  updateViewportCache();
  window.addEventListener('resize', updateViewportCache, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (isDocumentHidden()) {
      if (pumpRafId) {
        window.cancelAnimationFrame(pumpRafId);
        pumpRafId = 0;
      }
    } else if (activeLoops.size > 0 && !pumpRafId) {
      pumpRafId = window.requestAnimationFrame(stepPump);
    }
  });
}

export function getCachedViewportMetrics(): { width: number; height: number; dpr: number } {
  ensureListeners();
  return { width: cachedWidth, height: cachedHeight, dpr: cachedDpr };
}

export function scheduleFrameLoop(id: string, cb: FrameLoopCallback): void {
  if (typeof window === 'undefined') return;
  ensureListeners();
  activeLoops.set(id, cb);
  if (!isDocumentHidden() && !pumpRafId) {
    pumpRafId = window.requestAnimationFrame(stepPump);
  }
}

export function cancelFrameLoop(id: string): void {
  activeLoops.delete(id);
  if (activeLoops.size === 0 && pumpRafId && typeof window !== 'undefined') {
    window.cancelAnimationFrame(pumpRafId);
    pumpRafId = 0;
  }
}

export function getActiveFrameLoopCount(): number {
  return activeLoops.size;
}
