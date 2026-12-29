/**
 * Development-only runtime performance monitor.
 * Stripped cleanly from production bundles via `if (import.meta.env.DEV)`.
 */

export interface DevPerfSnapshot {
  fps: number;
  p95FrameMs: number;
  longTaskCount: number;
  longTaskMaxMs: number;
  longTaskTotalMs: number;
  maxEventLatencyMs: number;
  cls: number;
  heapMB: number | null;
}

const FRAME_WINDOW = 120;

export function initDevPerfMonitor(): () => void {
  if (!import.meta.env.DEV || typeof window === 'undefined') {
    return () => {};
  }

  const win = window as unknown as {
    __TAITON_PERF__?: {
      getSnapshot: () => DevPerfSnapshot;
      reset: () => void;
    };
  };

  if (win.__TAITON_PERF__) {
    return () => {};
  }

  const frameDurations: number[] = [];
  let longTaskCount = 0;
  let longTaskMaxMs = 0;
  let longTaskTotalMs = 0;
  let maxEventLatencyMs = 0;
  let cls = 0;
  let lastTs = performance.now();
  let rafId = 0;
  let stopped = false;

  const showHud =
    window.location.search.includes('perfHud=1') ||
    window.localStorage?.getItem('taiton_perf_hud') === '1';

  let hudEl: HTMLDivElement | null = null;
  if (showHud && document.body) {
    hudEl = document.createElement('div');
    hudEl.setAttribute('data-testid', 'dev-perf-hud');
    hudEl.style.cssText =
      'position:fixed;top:6px;left:6px;z-index:99999;pointer-events:none;font:600 10px/1.3 monospace;padding:4px 7px;border-radius:8px;background:rgba(7,29,73,0.82);color:#EAF6FF;border:1px solid rgba(135,206,235,0.45)';
    document.body.appendChild(hudEl);
  }

  const observers: PerformanceObserver[] = [];

  if (typeof PerformanceObserver !== 'undefined') {
    const supported = PerformanceObserver.supportedEntryTypes ?? [];
    if (supported.includes('longtask')) {
      const obs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          longTaskCount += 1;
          longTaskTotalMs += entry.duration;
          if (entry.duration > longTaskMaxMs) longTaskMaxMs = entry.duration;
        }
      });
      obs.observe({ entryTypes: ['longtask'] });
      observers.push(obs);
    }
    if (supported.includes('event')) {
      const obs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.duration > maxEventLatencyMs) {
            maxEventLatencyMs = entry.duration;
          }
        }
      });
      obs.observe({ type: 'event', buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
      observers.push(obs);
    }
    if (supported.includes('layout-shift')) {
      const obs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & { value?: number; hadRecentInput?: boolean };
          if (!shift.hadRecentInput && typeof shift.value === 'number') {
            cls += shift.value;
          }
        }
      });
      obs.observe({ type: 'layout-shift', buffered: true } as PerformanceObserverInit);
      observers.push(obs);
    }
  }

  const getSnapshot = (): DevPerfSnapshot => {
    const sorted = [...frameDurations].sort((a, b) => a - b);
    const avgMs =
      frameDurations.length > 0
        ? frameDurations.reduce((a, b) => a + b, 0) / frameDurations.length
        : 16.67;
    const p95 =
      sorted.length > 0
        ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))]
        : 16.67;
    const mem = (performance as unknown as { memory?: { usedJSHeapSize?: number } }).memory;
    return {
      fps: Number((1000 / Math.max(1, avgMs)).toFixed(1)),
      p95FrameMs: Number(p95.toFixed(1)),
      longTaskCount,
      longTaskMaxMs: Number(longTaskMaxMs.toFixed(1)),
      longTaskTotalMs: Number(longTaskTotalMs.toFixed(1)),
      maxEventLatencyMs: Number(maxEventLatencyMs.toFixed(1)),
      cls: Number(cls.toFixed(4)),
      heapMB: mem?.usedJSHeapSize ? Number((mem.usedJSHeapSize / (1024 * 1024)).toFixed(1)) : null,
    };
  };

  let hudFrameTick = 0;
  const tick = (now: number) => {
    if (stopped) return;
    const dt = now - lastTs;
    lastTs = now;
    if (dt > 0 && dt < 2000) {
      frameDurations.push(dt);
      if (frameDurations.length > FRAME_WINDOW) frameDurations.shift();
    }
    hudFrameTick += 1;
    if (hudEl && hudFrameTick % 20 === 0) {
      const s = getSnapshot();
      hudEl.textContent = `${s.fps}fps | p95:${s.p95FrameMs}ms | LT:${s.longTaskCount}(${s.longTaskMaxMs}ms) | CLS:${s.cls}`;
    }
    rafId = window.requestAnimationFrame(tick);
  };

  const onVisibility = () => {
    if (document.visibilityState === 'hidden') {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else if (!stopped && !rafId) {
      lastTs = performance.now();
      rafId = window.requestAnimationFrame(tick);
    }
  };

  document.addEventListener('visibilitychange', onVisibility);
  rafId = window.requestAnimationFrame(tick);

  win.__TAITON_PERF__ = {
    getSnapshot,
    reset: () => {
      frameDurations.length = 0;
      longTaskCount = 0;
      longTaskMaxMs = 0;
      longTaskTotalMs = 0;
      maxEventLatencyMs = 0;
      cls = 0;
    },
  };

  return () => {
    stopped = true;
    if (rafId) window.cancelAnimationFrame(rafId);
    document.removeEventListener('visibilitychange', onVisibility);
    observers.forEach((o) => o.disconnect());
    hudEl?.remove();
    delete win.__TAITON_PERF__;
  };
}
