import React, { useCallback, useMemo, useRef, useState } from 'react';
import type {
  TProNormalizedBox,
  TProPenMode,
  TProPoint,
  TProRoomImageAsset,
  TProSelectionRegion,
  TProSelectionStroke,
} from './tproTypes';

interface TProAreaSelectorProps {
  imageAsset: TProRoomImageAsset;
  initialSelection: TProSelectionRegion | null;
  suggestedBox?: TProNormalizedBox | null;
  onConfirmSelection: (region: TProSelectionRegion) => void;
  onBackToCategory: () => void;
}

interface DrawSnapshot {
  strokes: TProSelectionStroke[];
  polygonPoints: TProPoint[];
  polygonClosed: boolean;
}

const ZOOM_LEVELS = [1, 1.5, 2] as const;

function clampUnit(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function pointDistance(a: TProPoint, b: TProPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function computeConvexHull(points: TProPoint[]): TProPoint[] {
  if (points.length <= 3) return points;
  const sorted = [...points].sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));
  const cross = (o: TProPoint, a: TProPoint, b: TProPoint) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const lower: TProPoint[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }

  const upper: TProPoint[] = [];
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }

  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

function computeBounds(points: TProPoint[]): TProNormalizedBox | null {
  if (points.length === 0) return null;
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const width = clampUnit(maxX) - clampUnit(minX);
  const height = clampUnit(maxY) - clampUnit(minY);
  if (width < 0.03 || height < 0.03) return null;
  return {
    x: clampUnit(minX),
    y: clampUnit(minY),
    width,
    height,
  };
}

function buildInitialSnapshot(initial: TProSelectionRegion | null): DrawSnapshot {
  if (!initial) {
    return { strokes: [], polygonPoints: [], polygonClosed: false };
  }
  if (initial.mode === 'polygon' && initial.polygon.length >= 3) {
    return {
      strokes: [],
      polygonPoints: initial.polygon,
      polygonClosed: true,
    };
  }
  return {
    strokes: initial.strokes ?? [],
    polygonPoints: [],
    polygonClosed: false,
  };
}

export const TProAreaSelector: React.FC<TProAreaSelectorProps> = ({
  imageAsset,
  initialSelection,
  suggestedBox,
  onConfirmSelection,
  onBackToCategory,
}) => {
  const [mode, setMode] = useState<TProPenMode>(initialSelection?.mode ?? 'pen');
  const [zoom, setZoom] = useState<number>(1);
  const [snapshot, setSnapshot] = useState<DrawSnapshot>(() => buildInitialSnapshot(initialSelection));
  const [past, setPast] = useState<DrawSnapshot[]>([]);
  const [future, setFuture] = useState<DrawSnapshot[]>([]);
  const [activeStroke, setActiveStroke] = useState<TProSelectionStroke | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const activeStrokeRef = useRef<TProSelectionStroke | null>(null);
  const snapshotRef = useRef<DrawSnapshot>(snapshot);
  snapshotRef.current = snapshot;

  const commitSnapshot = useCallback((next: DrawSnapshot) => {
    const currentSnap = snapshotRef.current;
    snapshotRef.current = next;
    setPast((prevPast) => [...prevPast, currentSnap]);
    setFuture([]);
    setSnapshot(next);
    setValidationError(null);
  }, []);

  const canUndo = past.length > 0;
  const canRedo = future.length > 0;

  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    const currentSnap = snapshotRef.current;
    snapshotRef.current = previous;
    setPast((prev) => prev.slice(0, -1));
    setFuture((prev) => [currentSnap, ...prev]);
    setSnapshot(previous);
    setValidationError(null);
  }, [past]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const restored = future[0];
    const currentSnap = snapshotRef.current;
    snapshotRef.current = restored;
    setFuture((prev) => prev.slice(1));
    setPast((prev) => [...prev, currentSnap]);
    setSnapshot(restored);
    setValidationError(null);
  }, [future]);

  const handleClear = useCallback(() => {
    const cur = snapshotRef.current;
    if (cur.strokes.length === 0 && cur.polygonPoints.length === 0) return;
    commitSnapshot({ strokes: [], polygonPoints: [], polygonClosed: false });
  }, [commitSnapshot]);

  const handleApplySuggestedArea = useCallback(() => {
    if (!suggestedBox) return;
    const x1 = clampUnit(suggestedBox.x);
    const y1 = clampUnit(suggestedBox.y);
    const x2 = clampUnit(suggestedBox.x + suggestedBox.width);
    const y2 = clampUnit(suggestedBox.y + suggestedBox.height);
    const poly: TProPoint[] = [
      { x: x1, y: y1 },
      { x: x2, y: y1 },
      { x: x2, y: y2 },
      { x: x1, y: y2 },
    ];
    setMode('polygon');
    commitSnapshot({ strokes: [], polygonPoints: poly, polygonClosed: true });
  }, [commitSnapshot, suggestedBox]);

  const getNormalizedPoint = useCallback((clientX: number, clientY: number): TProPoint | null => {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: clampUnit((clientX - rect.left) / rect.width),
      y: clampUnit((clientY - rect.top) / rect.height),
    };
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const point = getNormalizedPoint(e.clientX, e.clientY);
      if (!point) return;

      setValidationError(null);

      if (mode === 'polygon') {
        const cur = snapshotRef.current;
        const pts = cur.polygonClosed ? [] : cur.polygonPoints;
        if (pts.length >= 3 && pointDistance(point, pts[0]) < 0.038) {
          commitSnapshot({
            strokes: [],
            polygonPoints: pts,
            polygonClosed: true,
          });
          return;
        }
        commitSnapshot({
          strokes: [],
          polygonPoints: [...pts, point],
          polygonClosed: false,
        });
        return;
      }

      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore synthetic pointer capture rejection when testing via dispatched DOM PointerEvents
      }
      activePointerIdRef.current = e.pointerId;
      const started: TProSelectionStroke = {
        id: `stroke-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        mode,
        points: [point],
      };
      activeStrokeRef.current = started;
      setActiveStroke(started);
    },
    [commitSnapshot, getNormalizedPoint, mode]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const currentStroke = activeStrokeRef.current;
      if (activePointerIdRef.current !== e.pointerId || !currentStroke) return;
      const point = getNormalizedPoint(e.clientX, e.clientY);
      if (!point) return;

      const last = currentStroke.points[currentStroke.points.length - 1];
      const minStep = mode === 'freehand' ? 0.004 : 0.007;
      if (last && pointDistance(last, point) < minStep) return;

      const updated: TProSelectionStroke = {
        ...currentStroke,
        points: [...currentStroke.points, point],
      };
      activeStrokeRef.current = updated;
      setActiveStroke(updated);
    },
    [getNormalizedPoint, mode]
  );

  const finishStroke = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const currentStroke = activeStrokeRef.current;
      if (activePointerIdRef.current !== e.pointerId || !currentStroke) return;
      activePointerIdRef.current = null;
      activeStrokeRef.current = null;
      try {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      } catch {
        // Safe cleanup for synthetic PointerEvents
      }

      const finalPoints = currentStroke.points;
      setActiveStroke(null);
      if (finalPoints.length < 2) return;

      const finished: TProSelectionStroke = {
        ...currentStroke,
        points: finalPoints,
      };
      const curSnap = snapshotRef.current;
      commitSnapshot({
        strokes: [...curSnap.strokes, finished],
        polygonPoints: [],
        polygonClosed: false,
      });
    },
    [commitSnapshot]
  );

  const derivedSelection = useMemo(() => {
    const allStrokePts = [
      ...snapshot.strokes.flatMap((s) => s.points),
      ...(activeStroke ? activeStroke.points : []),
    ];

    if (snapshot.polygonPoints.length > 0) {
      const bounds =
        snapshot.polygonPoints.length >= 3
          ? computeBounds(snapshot.polygonPoints)
          : null;
      return {
        polygon: snapshot.polygonPoints,
        bounds,
        isReady: snapshot.polygonPoints.length >= 3 && bounds !== null,
      };
    }

    if (allStrokePts.length > 0) {
      const bounds = computeBounds(allStrokePts);
      const hull = allStrokePts.length >= 3 ? computeConvexHull(allStrokePts) : [];
      const fallbackPoly =
        hull.length >= 3
          ? hull
          : bounds
          ? [
              { x: bounds.x, y: bounds.y },
              { x: bounds.x + bounds.width, y: bounds.y },
              { x: bounds.x + bounds.width, y: bounds.y + bounds.height },
              { x: bounds.x, y: bounds.y + bounds.height },
            ]
          : [];
      return {
        polygon: fallbackPoly,
        bounds,
        isReady: bounds !== null && fallbackPoly.length >= 3,
      };
    }

    return {
      polygon: [] as TProPoint[],
      bounds: null as TProNormalizedBox | null,
      isReady: false,
    };
  }, [activeStroke, snapshot.polygonPoints, snapshot.strokes]);

  const handleConfirm = useCallback(() => {
    if (!derivedSelection.bounds || derivedSelection.polygon.length < 3) {
      setValidationError(
        mode === 'polygon'
          ? 'Tap at least 3 corner points around the doorway opening before confirming.'
          : 'Draw around the doorway opening where you want the Aluminium Door installed.'
      );
      return;
    }

    onConfirmSelection({
      mode,
      strokes: snapshot.strokes,
      polygon: derivedSelection.polygon,
      bounds: derivedSelection.bounds,
      confirmedAt: Date.now(),
    });
  }, [derivedSelection.bounds, derivedSelection.polygon, mode, onConfirmSelection, snapshot.strokes]);

  const renderStrokePath = (pts: TProPoint[], closePath = false) => {
    if (pts.length === 0) return '';
    const cmds = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${(p.x * 1000).toFixed(1)} ${(p.y * 1000).toFixed(1)}`);
    if (closePath && pts.length >= 3) cmds.push('Z');
    return cmds.join(' ');
  };

  return (
    <div className="flex-1 flex flex-col bg-[#FAFAFC] overflow-hidden" data-testid="tpro-pen-selector">
      {/* Drawing Mode & Zoom Toolbar */}
      <div className="px-3.5 py-2.5 bg-white border-b border-[#E8E8ED] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1" role="tablist" aria-label="Selection tool mode">
          {(
            [
              { id: 'pen', label: 'Pen' },
              { id: 'freehand', label: 'Freehand' },
              { id: 'polygon', label: 'Polygon' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={mode === item.id}
              onClick={() => setMode(item.id)}
              data-testid={`tpro-tool-${item.id}`}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                mode === item.id
                  ? 'bg-[#0071E3] text-white'
                  : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#EAEAEF]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          {ZOOM_LEVELS.map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZoom(z)}
              data-testid={`tpro-zoom-${z}x`}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                zoom === z
                  ? 'bg-[#1D1D1F] text-white'
                  : 'bg-[#F5F5F7] text-[#707070] hover:text-[#1D1D1F]'
              }`}
            >
              {z}x
            </button>
          ))}
        </div>
      </div>

      {/* Non-destructive Interactive Canvas Overlay */}
      <div className="flex-1 overflow-auto p-3 flex items-center justify-center bg-[#1C1C1E]/95">
        <div
          ref={stageRef}
          className="relative shrink-0 shadow-lg rounded-lg overflow-hidden bg-black select-none"
          style={{
            width: `${zoom * 100}%`,
            maxWidth: zoom === 1 ? '100%' : 'none',
            aspectRatio: `${imageAsset.width} / ${imageAsset.height}`,
          }}
          data-testid="tpro-selection-stage"
        >
          <img
            src={imageAsset.dataUrl}
            alt="Mark installation doorway"
            draggable={false}
            className="w-full h-full object-fill select-none pointer-events-none block"
          />

          <svg
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full cursor-crosshair"
            style={{ touchAction: 'none' }}
            data-testid="tpro-drawing-svg"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
          >
            {/* Confirmed bounds indicator box */}
            {derivedSelection.bounds && (
              <rect
                x={derivedSelection.bounds.x * 1000}
                y={derivedSelection.bounds.y * 1000}
                width={derivedSelection.bounds.width * 1000}
                height={derivedSelection.bounds.height * 1000}
                fill="rgba(0, 113, 227, 0.14)"
                stroke="#0071E3"
                strokeWidth="4"
                strokeDasharray="12 8"
              />
            )}

            {/* Polygon overlay */}
            {snapshot.polygonPoints.length >= 2 && (
              <path
                d={renderStrokePath(
                  snapshot.polygonPoints,
                  snapshot.polygonClosed || snapshot.polygonPoints.length >= 3
                )}
                fill={
                  snapshot.polygonClosed
                    ? 'rgba(0, 113, 227, 0.22)'
                    : 'rgba(0, 113, 227, 0.10)'
                }
                stroke="#0A84FF"
                strokeWidth="5"
                strokeLinejoin="round"
              />
            )}

            {snapshot.polygonPoints.map((pt, idx) => (
              <circle
                key={`${idx}-${pt.x}`}
                cx={pt.x * 1000}
                cy={pt.y * 1000}
                r={idx === 0 ? 13 : 9}
                fill={idx === 0 ? '#30D158' : '#FFFFFF'}
                stroke="#0071E3"
                strokeWidth="4"
              />
            ))}

            {/* Pen / Freehand strokes */}
            {snapshot.strokes.map((stroke) => (
              <path
                key={stroke.id}
                d={renderStrokePath(
                  stroke.points,
                  stroke.mode === 'freehand' && stroke.points.length >= 3
                )}
                fill={
                  stroke.mode === 'freehand'
                    ? 'rgba(0, 113, 227, 0.16)'
                    : 'none'
                }
                stroke="#0A84FF"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}

            {activeStroke && (
              <path
                d={renderStrokePath(activeStroke.points, false)}
                fill="none"
                stroke="#30D158"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>
        </div>
      </div>

      {/* Instructions & Undo/Redo/Clear/Confirm Actions */}
      <div
        className="px-3.5 pt-2.5 bg-white border-t border-[#E8E8ED] space-y-2.5"
        style={{ paddingBottom: 'max(0.75rem, var(--cap-safe-bottom, 0px))' }}
      >
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#707070]">
          <span>
            {mode === 'polygon'
              ? 'Tap doorway corners in order, then close or confirm.'
              : mode === 'freehand'
              ? 'Trace continuously around the doorway opening with finger or stylus.'
              : 'Sketch around the doorway opening; original room image stays untouched.'}
          </span>
          {suggestedBox && (
            <button
              type="button"
              onClick={handleApplySuggestedArea}
              data-testid="tpro-use-ai-area-btn"
              className="shrink-0 text-[11px] font-semibold text-[#0071E3] hover:underline"
            >
              Use AI Suggestion
            </button>
          )}
        </div>

        {validationError && (
          <p role="alert" className="text-[11px] font-medium text-red-600">
            {validationError}
          </p>
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!canUndo}
            onClick={handleUndo}
            data-testid="tpro-undo-btn"
            className="px-2.5 py-2 rounded-xl border border-[#D6D6D6] bg-white hover:bg-[#F5F5F7] text-xs font-medium text-[#1D1D1F] disabled:opacity-40"
          >
            Undo
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={handleRedo}
            data-testid="tpro-redo-btn"
            className="px-2.5 py-2 rounded-xl border border-[#D6D6D6] bg-white hover:bg-[#F5F5F7] text-xs font-medium text-[#1D1D1F] disabled:opacity-40"
          >
            Redo
          </button>
          <button
            type="button"
            disabled={snapshot.strokes.length === 0 && snapshot.polygonPoints.length === 0}
            onClick={handleClear}
            data-testid="tpro-clear-selection-btn"
            className="px-2.5 py-2 rounded-xl border border-[#D6D6D6] bg-white hover:bg-[#F5F5F7] text-xs font-medium text-[#1D1D1F] disabled:opacity-40"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={onBackToCategory}
            className="px-2.5 py-2 rounded-xl border border-[#D6D6D6] bg-white hover:bg-[#F5F5F7] text-xs font-medium text-[#707070]"
          >
            Back
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            data-testid="tpro-confirm-selection-btn"
            className="flex-1 py-2 px-3 rounded-xl bg-[#0071E3] hover:bg-[#0066CC] text-white text-xs font-semibold transition-colors disabled:opacity-50"
          >
            Confirm Selection
          </button>
        </div>
      </div>
    </div>
  );
};
