import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Check,
  Eraser,
  Hand,
  MousePointer2,
  Pencil,
  Pentagon,
  Redo2,
  RotateCcw,
  Trash2,
  Undo2,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  NormalizedPoint,
  OpeningDrawingTool,
  OpeningSelection,
} from './telescopicTypes';

interface OpeningDrawingEditorProps {
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  initialSelection: OpeningSelection | null;
  onConfirmSelection: (selection: OpeningSelection) => void;
  onBack?: () => void;
}

type HistoryEntry = {
  tool: 'pen' | 'polygon';
  points: NormalizedPoint[];
  closed: boolean;
  smoothed?: boolean;
};

type ActiveDrag =
  | { type: 'vertex'; index: number; startPt: NormalizedPoint }
  | { type: 'move'; startPt: NormalizedPoint; origPoints: NormalizedPoint[] }
  | { type: 'draw'; startPt: NormalizedPoint }
  | { type: 'pan'; startClientX: number; startClientY: number; origX: number; origY: number }
  | { type: 'erase' };

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function computeBounds(points: NormalizedPoint[]): OpeningSelection['bounds'] {
  if (points.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0, centerX: 0, centerY: 0 };
  }
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  for (const pt of points) {
    if (pt.x < minX) minX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y > maxY) maxY = pt.y;
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(0, maxX - minX),
    height: Math.max(0, maxY - minY),
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
  };
}

function pointInPolygon(pt: NormalizedPoint, poly: NormalizedPoint[]): boolean {
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function smoothPathPoints(points: NormalizedPoint[]): NormalizedPoint[] {
  if (points.length < 4) return points;
  const out: NormalizedPoint[] = [];
  for (let i = 0; i < points.length; i++) {
    const prev = points[(i - 1 + points.length) % points.length];
    const curr = points[i];
    const next = points[(i + 1) % points.length];
    out.push({
      x: clamp01(prev.x * 0.2 + curr.x * 0.6 + next.x * 0.2),
      y: clamp01(prev.y * 0.2 + curr.y * 0.6 + next.y * 0.2),
    });
  }
  return out;
}

function distance(a: NormalizedPoint, b: NormalizedPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function OpeningDrawingEditor({
  imageUrl,
  imageWidth,
  imageHeight,
  initialSelection,
  onConfirmSelection,
  onBack,
}: OpeningDrawingEditorProps) {
  const [activeTool, setActiveTool] = useState<OpeningDrawingTool>(
    initialSelection?.tool ?? 'polygon',
  );
  const [points, setPoints] = useState<NormalizedPoint[]>(initialSelection?.points ?? []);
  const [shapeTool, setShapeTool] = useState<'pen' | 'polygon'>(
    initialSelection?.tool ?? 'polygon',
  );
  const [closed, setClosed] = useState<boolean>(initialSelection?.closed ?? false);
  const [smoothed, setSmoothed] = useState<boolean>(initialSelection?.smoothed ?? false);
  const [selectedVertex, setSelectedVertex] = useState<number | null>(null);
  const [lockedConfirmed, setLockedConfirmed] = useState<boolean>(
    initialSelection?.confirmed ?? false,
  );

  // Undo / Redo stacks
  const [past, setPast] = useState<HistoryEntry[]>([]);
  const [future, setFuture] = useState<HistoryEntry[]>([]);

  // Zoom & Pan (strictly independent of normalized selection coordinates!)
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const imageLayerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<ActiveDrag | null>(null);
  const snapshotBeforeDragRef = useRef<HistoryEntry | null>(null);

  const aspectRatio = useMemo(() => {
    if (imageWidth > 0 && imageHeight > 0) return imageWidth / imageHeight;
    return 4 / 3;
  }, [imageWidth, imageHeight]);

  const currentSnapshot = useCallback(
    (): HistoryEntry => ({
      tool: shapeTool,
      points: points.map((p) => ({ x: p.x, y: p.y })),
      closed,
      smoothed,
    }),
    [shapeTool, points, closed, smoothed],
  );

  const pushHistory = useCallback((entry: HistoryEntry) => {
    setPast((prev) => [...prev.slice(-29), entry]);
    setFuture([]);
  }, []);

  const toNormalized = useCallback((clientX: number, clientY: number): NormalizedPoint => {
    const el = imageLayerRef.current;
    if (!el) return { x: 0.5, y: 0.5 };
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return { x: 0.5, y: 0.5 };
    return {
      x: clamp01((clientX - rect.left) / rect.width),
      y: clamp01((clientY - rect.top) / rect.height),
    };
  }, []);

  const handleUndo = () => {
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    setFuture((f) => [currentSnapshot(), ...f.slice(0, 29)]);
    setPast((p) => p.slice(0, -1));
    setShapeTool(prev.tool);
    setPoints(prev.points);
    setClosed(prev.closed);
    setSmoothed(Boolean(prev.smoothed));
    setSelectedVertex(null);
    setLockedConfirmed(false);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setPast((p) => [...p.slice(-29), currentSnapshot()]);
    setFuture((f) => f.slice(1));
    setShapeTool(next.tool);
    setPoints(next.points);
    setClosed(next.closed);
    setSmoothed(Boolean(next.smoothed));
    setSelectedVertex(null);
    setLockedConfirmed(false);
  };

  const handleClear = () => {
    if (points.length === 0) return;
    pushHistory(currentSnapshot());
    setPoints([]);
    setClosed(false);
    setSmoothed(false);
    setSelectedVertex(null);
    setLockedConfirmed(false);
  };

  const handleResetViewAndSelection = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    if (points.length > 0) {
      pushHistory(currentSnapshot());
      setPoints([]);
      setClosed(false);
      setSmoothed(false);
      setSelectedVertex(null);
      setLockedConfirmed(false);
    }
  };

  const handleApplyOptionalSmooth = () => {
    if (points.length < 4) return;
    pushHistory(currentSnapshot());
    setPoints((prev) => smoothPathPoints(prev));
    setSmoothed(true);
    setLockedConfirmed(false);
  };

  const handleDeleteSelectedVertex = () => {
    if (selectedVertex === null || points.length <= 3) return;
    pushHistory(currentSnapshot());
    setPoints((prev) => prev.filter((_, i) => i !== selectedVertex));
    setSelectedVertex(null);
    setLockedConfirmed(false);
  };

  const handleInsertPointOnEdge = (edgeIdx: number, e: React.PointerEvent) => {
    e.stopPropagation();
    if (lockedConfirmed || activeTool === 'pan') return;
    const a = points[edgeIdx];
    const b = points[(edgeIdx + 1) % points.length];
    if (!a || !b) return;
    pushHistory(currentSnapshot());
    const mid: NormalizedPoint = {
      x: clamp01((a.x + b.x) / 2),
      y: clamp01((a.y + b.y) / 2),
    };
    const nextPts = [...points.slice(0, edgeIdx + 1), mid, ...points.slice(edgeIdx + 1)];
    setPoints(nextPts);
    setSelectedVertex(edgeIdx + 1);
    setLockedConfirmed(false);
  };

  const handleVertexPointerDown = (index: number, e: React.PointerEvent) => {
    e.stopPropagation();
    if (lockedConfirmed) return;
    if (activeTool === 'pan') {
      // Allow panning without changing vertex
      dragRef.current = {
        type: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: pan.x,
        origY: pan.y,
      };
      (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      return;
    }
    if (activeTool === 'eraser') {
      if (points.length > 3) {
        pushHistory(currentSnapshot());
        setPoints((prev) => prev.filter((_, i) => i !== index));
        setSelectedVertex(null);
      }
      return;
    }
    // Closing polygon by tapping first vertex while drawing
    if (activeTool === 'polygon' && !closed && index === 0 && points.length >= 3) {
      pushHistory(currentSnapshot());
      setClosed(true);
      setSelectedVertex(0);
      return;
    }
    snapshotBeforeDragRef.current = currentSnapshot();
    setSelectedVertex(index);
    const pt = toNormalized(e.clientX, e.clientY);
    dragRef.current = { type: 'vertex', index, startPt: pt };
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  };

  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (activeTool === 'pan') {
      dragRef.current = {
        type: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: pan.x,
        origY: pan.y,
      };
      e.currentTarget.setPointerCapture?.(e.pointerId);
      return;
    }
    if (lockedConfirmed) return;

    const pt = toNormalized(e.clientX, e.clientY);

    if (activeTool === 'eraser') {
      dragRef.current = { type: 'erase' };
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const hitIdx = points.findIndex((p) => distance(p, pt) < 0.045 / zoom);
      if (hitIdx >= 0) {
        pushHistory(currentSnapshot());
        setPoints((prev) => prev.filter((_, i) => i !== hitIdx));
      }
      return;
    }

    // If selection is closed and pointer starts inside, move the entire selection!
    if (closed && points.length >= 3 && pointInPolygon(pt, points)) {
      snapshotBeforeDragRef.current = currentSnapshot();
      dragRef.current = {
        type: 'move',
        startPt: pt,
        origPoints: points.map((p) => ({ x: p.x, y: p.y })),
      };
      e.currentTarget.setPointerCapture?.(e.pointerId);
      return;
    }

    if (activeTool === 'polygon') {
      if (closed) {
        // Clicking outside while closed does not silently destroy user's selection
        setSelectedVertex(null);
        return;
      }
      pushHistory(currentSnapshot());
      setShapeTool('polygon');
      setSmoothed(false);
      setPoints((prev) => [...prev, pt]);
      setSelectedVertex(points.length);
      return;
    }

    if (activeTool === 'pen') {
      snapshotBeforeDragRef.current = currentSnapshot();
      setShapeTool('pen');
      setSmoothed(false);
      setClosed(false);
      setPoints([pt]);
      setSelectedVertex(null);
      dragRef.current = { type: 'draw', startPt: pt };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;

    if (drag.type === 'pan') {
      const dx = e.clientX - drag.startClientX;
      const dy = e.clientY - drag.startClientY;
      setPan({
        x: Math.max(-280, Math.min(280, drag.origX + dx)),
        y: Math.max(-240, Math.min(240, drag.origY + dy)),
      });
      return;
    }

    const pt = toNormalized(e.clientX, e.clientY);

    if (drag.type === 'vertex') {
      setPoints((prev) => prev.map((p, i) => (i === drag.index ? pt : p)));
      return;
    }

    if (drag.type === 'move') {
      const dx = pt.x - drag.startPt.x;
      const dy = pt.y - drag.startPt.y;
      setPoints(
        drag.origPoints.map((p) => ({
          x: clamp01(p.x + dx),
          y: clamp01(p.y + dy),
        })),
      );
      return;
    }

    if (drag.type === 'draw') {
      setPoints((prev) => {
        const last = prev[prev.length - 1];
        if (!last || distance(last, pt) >= 0.012) {
          return [...prev, pt];
        }
        return prev;
      });
      return;
    }

    if (drag.type === 'erase') {
      setPoints((prev) => prev.filter((p) => distance(p, pt) >= 0.032 / zoom));
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);

    if (drag.type === 'draw') {
      setPoints((prev) => {
        if (prev.length >= 3) {
          if (snapshotBeforeDragRef.current) {
            pushHistory(snapshotBeforeDragRef.current);
          }
          setClosed(true);
        }
        return prev;
      });
    } else if ((drag.type === 'vertex' || drag.type === 'move') && snapshotBeforeDragRef.current) {
      pushHistory(snapshotBeforeDragRef.current);
    }
    snapshotBeforeDragRef.current = null;
  };

  const handleScaleSelection = (factor: number) => {
    if (points.length < 3 || lockedConfirmed) return;
    const b = computeBounds(points);
    pushHistory(currentSnapshot());
    setPoints((prev) =>
      prev.map((p) => ({
        x: clamp01(b.centerX + (p.x - b.centerX) * factor),
        y: clamp01(b.centerY + (p.y - b.centerY) * factor),
      })),
    );
  };

  const canConfirm = points.length >= 3 && closed;

  const handleExplicitConfirm = () => {
    if (!canConfirm) return;
    setLockedConfirmed(true);
    setSelectedVertex(null);
    const bounds = computeBounds(points);
    onConfirmSelection({
      tool: shapeTool,
      points: points.map((p) => ({ x: p.x, y: p.y })),
      closed: true,
      confirmed: true,
      smoothed,
      bounds,
    });
  };

  const svgPointsAttr = points.map((p) => `${(p.x * 1000).toFixed(1)},${(p.y * 1000).toFixed(1)}`).join(' ');

  return (
    <div className="flex h-full flex-col bg-[#F5F5F7]">
      {/* Toolbar */}
      <div className="shrink-0 space-y-2 border-b border-[#D6D6D6] bg-white px-3 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'polygon', label: 'Polygon', icon: Pentagon },
                { id: 'pen', label: 'Freehand', icon: Pencil },
                { id: 'eraser', label: 'Eraser', icon: Eraser },
                { id: 'pan', label: 'Pan', icon: Hand },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                data-testid={`draw-tool-${id}`}
                onClick={() => setActiveTool(id)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  activeTool === id
                    ? 'border-[#0066CC] bg-[#0066CC] text-white'
                    : 'border-[#D6D6D6] bg-[#F5F5F7] text-[#1D1D1F]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              data-testid="draw-undo"
              onClick={handleUndo}
              disabled={past.length === 0}
              aria-label="Undo"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D6D6D6] bg-white text-[#1D1D1F] disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              data-testid="draw-redo"
              onClick={handleRedo}
              disabled={future.length === 0}
              aria-label="Redo"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D6D6D6] bg-white text-[#1D1D1F] disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              data-testid="draw-zoom-out"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.35).toFixed(2))))}
              aria-label="Zoom out"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D6D6D6] bg-white text-[#1D1D1F]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[34px] text-center font-mono text-[10px] font-semibold text-[#1D1D1F]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              data-testid="draw-zoom-in"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.35).toFixed(2))))}
              aria-label="Zoom in"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D6D6D6] bg-white text-[#1D1D1F]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Secondary Edit Controls */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10.5px]">
          <div className="flex flex-wrap items-center gap-1">
            {closed && points.length >= 3 && !lockedConfirmed && (
              <>
                <button
                  type="button"
                  onClick={() => handleScaleSelection(0.92)}
                  className="rounded-full border border-[#D6D6D6] bg-white px-2.5 py-1 font-medium text-[#1D1D1F]"
                >
                  − Size
                </button>
                <button
                  type="button"
                  onClick={() => handleScaleSelection(1.08)}
                  className="rounded-full border border-[#D6D6D6] bg-white px-2.5 py-1 font-medium text-[#1D1D1F]"
                >
                  + Size
                </button>
              </>
            )}
            {points.length >= 4 && !lockedConfirmed && (
              <button
                type="button"
                onClick={handleApplyOptionalSmooth}
                className="inline-flex items-center gap-1 rounded-full border border-[#D6D6D6] bg-white px-2.5 py-1 font-medium text-[#0066CC]"
              >
                <Wand2 className="h-3 w-3" />
                Smooth
              </button>
            )}
            {selectedVertex !== null && points.length > 3 && !lockedConfirmed && (
              <button
                type="button"
                onClick={handleDeleteSelectedVertex}
                className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 font-medium text-red-700"
              >
                <Trash2 className="h-3 w-3" />
                Remove pt
              </button>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              data-testid="draw-clear"
              onClick={handleClear}
              disabled={points.length === 0}
              className="rounded-full border border-[#D6D6D6] bg-white px-2.5 py-1 font-medium text-[#707070] disabled:opacity-35"
            >
              Clear
            </button>
            <button
              type="button"
              data-testid="draw-reset"
              onClick={handleResetViewAndSelection}
              className="inline-flex items-center gap-1 rounded-full border border-[#D6D6D6] bg-white px-2.5 py-1 font-medium text-[#707070]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Drawing Canvas */}
      <div
        ref={stageRef}
        className={`relative flex flex-1 touch-none items-center justify-center overflow-hidden bg-[#101826] p-3 ${
          activeTool === 'pan' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
        }`}
      >
        <div
          ref={imageLayerRef}
          data-testid="opening-drawing-surface"
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
          style={{
            aspectRatio: String(aspectRatio),
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transformOrigin: 'center center',
            maxHeight: '100%',
            maxWidth: '100%',
          }}
          className="relative w-full select-none overflow-visible shadow-2xl"
        >
          <img
            src={imageUrl}
            alt="Room photograph for wall opening selection"
            draggable={false}
            className="h-full w-full rounded-md object-contain pointer-events-none"
          />

          {/* Normalized SVG overlay (0..1000 viewBox maps exactly to 0..1 image coords) */}
          <svg
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
          >
            {closed && points.length >= 3 && (
              <polygon
                points={svgPointsAttr}
                fill={lockedConfirmed ? 'rgba(16, 185, 129, 0.24)' : 'rgba(0, 102, 204, 0.24)'}
                stroke={lockedConfirmed ? '#10b981' : '#38bdf8'}
                strokeWidth={Math.max(2, 4 / zoom)}
                vectorEffect="non-scaling-stroke"
              />
            )}
            {!closed && points.length >= 2 && (
              <polyline
                points={svgPointsAttr}
                fill="none"
                stroke="#38bdf8"
                strokeWidth={Math.max(2, 4 / zoom)}
                strokeDasharray="6 4"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>

          {/* Editable Edge Midpoint Insertion Handles (Polygon closed) */}
          {!lockedConfirmed &&
            closed &&
            shapeTool === 'polygon' &&
            points.length >= 3 &&
            points.length < 24 &&
            points.map((pt, idx) => {
              const next = points[(idx + 1) % points.length];
              const mx = ((pt.x + next.x) / 2) * 100;
              const my = ((pt.y + next.y) / 2) * 100;
              return (
                <button
                  key={`mid-${idx}`}
                  type="button"
                  aria-label={`Insert vertex on edge ${idx + 1}`}
                  onPointerDown={(e) => handleInsertPointOnEdge(idx, e)}
                  style={{ left: `${mx}%`, top: `${my}%` }}
                  className="absolute flex h-4 w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white bg-[#0066CC]/85 text-[10px] font-bold text-white shadow"
                >
                  +
                </button>
              );
            })}

          {/* Editable Vertex Control Handles */}
          {!lockedConfirmed &&
            points.map((pt, idx) => {
              // For dense freehand paths, show sparse editable handles (every 4th point) so UI stays clean
              if (shapeTool === 'pen' && closed && points.length > 18 && idx % 4 !== 0) {
                return null;
              }
              const isSelected = selectedVertex === idx;
              const isFirstUnclosed = !closed && idx === 0 && points.length >= 3;
              return (
                <button
                  key={`vx-${idx}`}
                  type="button"
                  data-testid={`draw-vertex-${idx}`}
                  aria-label={
                    isFirstUnclosed
                      ? 'Close polygon selection'
                      : `Adjust vertex ${idx + 1}`
                  }
                  onPointerDown={(e) => handleVertexPointerDown(idx, e)}
                  style={{ left: `${pt.x * 100}%`, top: `${pt.y * 100}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md transition-transform ${
                    isFirstUnclosed
                      ? 'h-6 w-6 animate-pulse bg-emerald-500'
                      : isSelected
                        ? 'h-5 w-5 scale-110 bg-[#FF9500]'
                        : 'h-4 w-4 bg-[#0066CC]'
                  }`}
                />
              );
            })}
        </div>
      </div>

      {/* Bottom Action & Guidance Bar */}
      <div className="shrink-0 space-y-2 border-t border-[#D6D6D6] bg-white px-3.5 py-2.5">
        <p className="flex items-center gap-1.5 text-[11px] text-[#707070]">
          <MousePointer2 className="h-3.5 w-3.5 shrink-0 text-[#0066CC]" />
          {lockedConfirmed
            ? 'Opening selection locked. Tap Edit Selection to adjust points.'
            : !closed && activeTool === 'polygon'
              ? points.length < 3
                ? 'Tap corners of the wall opening (minimum 3 points).'
                : 'Tap the green starting point to close the polygon.'
              : !closed && activeTool === 'pen'
                ? 'Drag freely around the wall opening boundary.'
                : 'Drag blue handles to adjust corners, drag inside to move, or tap + to add a point.'}
        </p>

        <div className="flex items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="rounded-full border border-[#D6D6D6] bg-[#F5F5F7] px-4 py-2 text-xs font-semibold text-[#1D1D1F]"
            >
              Back
            </button>
          )}
          {activeTool === 'polygon' && !closed && points.length >= 3 && (
            <button
              type="button"
              data-testid="draw-close-polygon"
              onClick={() => {
                pushHistory(currentSnapshot());
                setClosed(true);
              }}
              className="rounded-full border border-[#0066CC] bg-[#F0F7FF] px-3.5 py-2 text-xs font-semibold text-[#0066CC]"
            >
              Close Shape
            </button>
          )}
          {lockedConfirmed ? (
            <button
              type="button"
              data-testid="draw-edit-selection"
              onClick={() => setLockedConfirmed(false)}
              className="flex-1 rounded-full bg-[#1D1D1F] px-4 py-2 text-xs font-semibold text-white"
            >
              Edit Selection
            </button>
          ) : (
            <button
              type="button"
              data-testid="draw-confirm-selection"
              disabled={!canConfirm}
              onClick={handleExplicitConfirm}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0066CC] px-4 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-40"
            >
              <Check className="h-4 w-4" />
              Confirm Selection
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
