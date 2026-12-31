import React, { useCallback, useMemo, useRef, useState } from 'react';
import type {
  TProNormalizedBox,
  TProPenMode,
  TProPoint,
  TProRoomImageAsset,
  TProSelectionRegion,
  TProSelectionStroke,
  TProWallInstallationConfig,
  TProWallPlacementMode,
} from './tproTypes';
import { DEFAULT_WALL_INSTALLATION_CONFIG } from './utils/wallPlacementMath';

interface TProAreaSelectorProps {
  imageAsset: TProRoomImageAsset;
  initialSelection: TProSelectionRegion | null;
  suggestedBox?: TProNormalizedBox | null;
  initialWallPlacement?: TProWallInstallationConfig;
  blockingValidationError?: string | null;
  onConfirmSelection: (region: TProSelectionRegion) => void;
  onBackStep: () => void;
}

type SelectorPhase = 'draw' | 'adjust';
type AdjustSubTool = 'edit' | 'add-point' | 'remove-point';

interface DrawSnapshot {
  phase: SelectorPhase;
  strokes: TProSelectionStroke[];
  polygonPoints: TProPoint[];
  polygonClosed: boolean;
  editPoints: TProPoint[];
  manuallyAdjusted: boolean;
}

type ActiveEditDrag =
  | { kind: 'vertex'; index: number; preSnap: DrawSnapshot }
  | { kind: 'edge'; edgeIndex: number; startCursor: TProPoint; origEdgeA: TProPoint; origEdgeB: TProPoint; preSnap: DrawSnapshot }
  | { kind: 'move'; startCursor: TProPoint; origPoints: TProPoint[]; origStrokes: TProSelectionStroke[]; preSnap: DrawSnapshot };

const ZOOM_LEVELS = [1, 1.5, 2] as const;
const ERASER_RADIUS_STROKE = 0.048;
const ERASER_RADIUS_POLY = 0.06;

function clampUnit(value: number): number {
  return Math.max(0.01, Math.min(0.99, value));
}

function pointDistance(a: TProPoint, b: TProPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function distToSegment(p: TProPoint, a: TProPoint, b: TProPoint): { dist: number; proj: TProPoint } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return { dist: pointDistance(p, a), proj: a };
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const proj = { x: a.x + t * dx, y: a.y + t * dy };
  return { dist: pointDistance(p, proj), proj };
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

function computePolygonArea(points: TProPoint[]): number {
  if (points.length < 3) return 0;
  let area = 0;
  for (let i = 0; i < points.length; i += 1) {
    const cur = points[i];
    const next = points[(i + 1) % points.length];
    area += cur.x * next.y - next.x * cur.y;
  }
  return Math.abs(area) / 2;
}

function deriveEditablePolygonFromStrokes(strokes: TProSelectionStroke[]): TProPoint[] {
  const allPts = strokes.flatMap((s) => s.points);
  if (allPts.length < 2) return [];
  const bounds = computeBounds(allPts);
  if (!bounds) return [];
  const hull = allPts.length >= 3 ? computeConvexHull(allPts) : [];
  const boundsArea = bounds.width * bounds.height;
  const hullArea = computePolygonArea(hull);

  // Extract perspective extreme quad corners from hull when user traces angled jambs/lintel/threshold
  if (hull.length >= 4 && hullArea >= boundsArea * 0.56) {
    let tl = hull[0];
    let tr = hull[0];
    let br = hull[0];
    let bl = hull[0];
    let minSum = Infinity;
    let maxSum = -Infinity;
    let maxDiff = -Infinity;
    let minDiff = Infinity;
    for (const p of hull) {
      const sum = p.x + p.y;
      const diff = p.x - p.y;
      if (sum < minSum) { minSum = sum; tl = p; }
      if (sum > maxSum) { maxSum = sum; br = p; }
      if (diff > maxDiff) { maxDiff = diff; tr = p; }
      if (diff < minDiff) { minDiff = diff; bl = p; }
    }
    const validQuad =
      tr.x - tl.x > bounds.width * 0.45 &&
      br.x - bl.x > bounds.width * 0.45 &&
      bl.y - tl.y > bounds.height * 0.45 &&
      br.y - tr.y > bounds.height * 0.45;
    if (validQuad) {
      return [
        { x: clampUnit(tl.x), y: clampUnit(tl.y) },
        { x: clampUnit(tr.x), y: clampUnit(tr.y) },
        { x: clampUnit(br.x), y: clampUnit(br.y) },
        { x: clampUnit(bl.x), y: clampUnit(bl.y) },
      ];
    }
  }

  return [
    { x: clampUnit(bounds.x), y: clampUnit(bounds.y) },
    { x: clampUnit(bounds.x + bounds.width), y: clampUnit(bounds.y) },
    { x: clampUnit(bounds.x + bounds.width), y: clampUnit(bounds.y + bounds.height) },
    { x: clampUnit(bounds.x), y: clampUnit(bounds.y + bounds.height) },
  ];
}

function buildInitialSnapshot(initial: TProSelectionRegion | null): DrawSnapshot {
  if (!initial) {
    return {
      phase: 'draw',
      strokes: [],
      polygonPoints: [],
      polygonClosed: false,
      editPoints: [],
      manuallyAdjusted: false,
    };
  }
  if (initial.polygon && initial.polygon.length >= 3) {
    return {
      phase: 'adjust',
      strokes: initial.strokes ?? [],
      polygonPoints: initial.mode === 'polygon' ? initial.polygon : [],
      polygonClosed: true,
      editPoints: initial.polygon.map((p) => ({ x: clampUnit(p.x), y: clampUnit(p.y) })),
      manuallyAdjusted: Boolean(initial.manuallyAdjusted),
    };
  }
  return {
    phase: 'draw',
    strokes: initial.strokes ?? [],
    polygonPoints: [],
    polygonClosed: false,
    editPoints: [],
    manuallyAdjusted: false,
  };
}

function eraseAtNormalizedPoint(
  snap: DrawSnapshot,
  cursor: TProPoint
): { next: DrawSnapshot; changed: boolean } {
  let changed = false;

  const nextStrokes: TProSelectionStroke[] = [];
  for (const stroke of snap.strokes) {
    const filteredPts = stroke.points.filter((pt) => pointDistance(pt, cursor) > ERASER_RADIUS_STROKE);
    if (filteredPts.length !== stroke.points.length) {
      changed = true;
    }
    if (filteredPts.length >= 2) {
      nextStrokes.push({ ...stroke, points: filteredPts });
    }
  }

  const nextPoly = snap.polygonPoints.filter((pt) => pointDistance(pt, cursor) > ERASER_RADIUS_POLY);
  if (nextPoly.length !== snap.polygonPoints.length) {
    changed = true;
  }

  const nextEdit = snap.editPoints.length > 3
    ? snap.editPoints.filter((pt) => pointDistance(pt, cursor) > ERASER_RADIUS_POLY)
    : snap.editPoints;
  if (nextEdit.length !== snap.editPoints.length) {
    changed = true;
  }

  return {
    changed,
    next: {
      phase: snap.phase,
      strokes: nextStrokes,
      polygonPoints: nextPoly,
      polygonClosed: snap.polygonClosed && nextPoly.length >= 3,
      editPoints: nextEdit,
      manuallyAdjusted: snap.manuallyAdjusted,
    },
  };
}

export const TProAreaSelector: React.FC<TProAreaSelectorProps> = ({
  imageAsset,
  initialSelection,
  suggestedBox,
  initialWallPlacement,
  blockingValidationError = null,
  onConfirmSelection,
  onBackStep,
}) => {
  const [mode, setMode] = useState<TProPenMode>(
    initialSelection?.mode && initialSelection.mode !== 'eraser' ? initialSelection.mode : 'pen'
  );
  const [adjustTool, setAdjustTool] = useState<AdjustSubTool>('edit');
  const [zoom, setZoom] = useState<number>(1);
  const [snapshot, setSnapshot] = useState<DrawSnapshot>(() => buildInitialSnapshot(initialSelection));
  const [past, setPast] = useState<DrawSnapshot[]>([]);
  const [future, setFuture] = useState<DrawSnapshot[]>([]);
  const [activeStroke, setActiveStroke] = useState<TProSelectionStroke | null>(null);
  const [eraserCursor, setEraserCursor] = useState<TProPoint | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showPositionPicker, setShowPositionPicker] = useState(false);
  const [wallPlacement, setWallPlacement] = useState<TProWallInstallationConfig>(
    () =>
      initialSelection?.wallPlacement ??
      initialWallPlacement ??
      DEFAULT_WALL_INSTALLATION_CONFIG
  );
  const [wallThicknessDraft, setWallThicknessDraft] = useState<string>(
    wallPlacement.wallThicknessMm !== null ? String(wallPlacement.wallThicknessMm) : ''
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const activeStrokeRef = useRef<TProSelectionStroke | null>(null);
  const activeEditDragRef = useRef<ActiveEditDrag | null>(null);
  const snapshotRef = useRef<DrawSnapshot>(snapshot);
  snapshotRef.current = snapshot;

  const eraserDragPreRef = useRef<DrawSnapshot | null>(null);
  const eraserDragChangedRef = useRef(false);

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
    if (
      cur.strokes.length === 0 &&
      cur.polygonPoints.length === 0 &&
      cur.editPoints.length === 0
    ) {
      return;
    }
    setAdjustTool('edit');
    commitSnapshot({
      phase: 'draw',
      strokes: [],
      polygonPoints: [],
      polygonClosed: false,
      editPoints: [],
      manuallyAdjusted: false,
    });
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
    setAdjustTool('edit');
    commitSnapshot({
      phase: 'adjust',
      strokes: [],
      polygonPoints: poly,
      polygonClosed: true,
      editPoints: poly,
      manuallyAdjusted: true,
    });
  }, [commitSnapshot, suggestedBox]);

  const enterAdjustModeFromCurrent = useCallback(() => {
    const cur = snapshotRef.current;
    if (cur.editPoints.length >= 3) {
      commitSnapshot({ ...cur, phase: 'adjust', polygonClosed: true });
      return;
    }
    if (cur.polygonPoints.length >= 3) {
      commitSnapshot({
        ...cur,
        phase: 'adjust',
        polygonClosed: true,
        editPoints: cur.polygonPoints.map((p) => ({ x: clampUnit(p.x), y: clampUnit(p.y) })),
      });
      return;
    }
    if (cur.strokes.length > 0) {
      const derived = deriveEditablePolygonFromStrokes(cur.strokes);
      if (derived.length >= 3) {
        commitSnapshot({
          ...cur,
          phase: 'adjust',
          editPoints: derived,
        });
      }
    }
  }, [commitSnapshot]);

  const transformEditPoints = useCallback(
    (updater: (pts: TProPoint[], bounds: TProNormalizedBox) => TProPoint[]) => {
      const cur = snapshotRef.current;
      if (cur.editPoints.length < 3) return;
      const b = computeBounds(cur.editPoints);
      if (!b) return;
      const nextPts = updater(cur.editPoints, b).map((p) => ({
        x: clampUnit(p.x),
        y: clampUnit(p.y),
      }));
      commitSnapshot({
        ...cur,
        editPoints: nextPts,
        manuallyAdjusted: true,
      });
    },
    [commitSnapshot]
  );

  const handleNudgeScale = useCallback(
    (scaleXFactor: number, scaleYFactor: number) => {
      transformEditPoints((pts, b) => {
        const cx = b.x + b.width / 2;
        const cy = b.y + b.height / 2;
        return pts.map((p) => ({
          x: cx + (p.x - cx) * scaleXFactor,
          y: cy + (p.y - cy) * scaleYFactor,
        }));
      });
    },
    [transformEditPoints]
  );

  const handleSkewTop = useCallback(
    (deltaY: number) => {
      transformEditPoints((pts, b) => {
        const midX = b.x + b.width / 2;
        return pts.map((p) => {
          const isTop = p.y < b.y + b.height * 0.45;
          if (!isTop) return p;
          const sign = p.x >= midX ? 1 : -1;
          return { x: p.x, y: p.y + deltaY * sign };
        });
      });
    },
    [transformEditPoints]
  );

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

  const handleAdjustBackgroundDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const point = getNormalizedPoint(e.clientX, e.clientY);
      if (!point) return;

      const cur = snapshotRef.current;
      if (cur.phase !== 'adjust' || cur.editPoints.length < 3) return;

      if (adjustTool === 'add-point') {
        e.stopPropagation();
        let bestIdx = 0;
        let bestDist = Infinity;
        let bestProj = point;
        const pts = cur.editPoints;
        for (let i = 0; i < pts.length; i += 1) {
          const a = pts[i];
          const b = pts[(i + 1) % pts.length];
          const { dist, proj } = distToSegment(point, a, b);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = i + 1;
            bestProj = proj;
          }
        }
        if (bestDist <= 0.14) {
          const inserted = [
            ...pts.slice(0, bestIdx),
            { x: clampUnit(bestProj.x), y: clampUnit(bestProj.y) },
            ...pts.slice(bestIdx),
          ];
          commitSnapshot({
            ...cur,
            editPoints: inserted,
            manuallyAdjusted: true,
          });
        }
      }
    },
    [adjustTool, commitSnapshot, getNormalizedPoint]
  );

  const handleStartVertexInteraction = useCallback(
    (index: number, e: React.PointerEvent<SVGElement>) => {
      e.stopPropagation();
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const cur = snapshotRef.current;
      if (cur.phase !== 'adjust') return;

      if (adjustTool === 'remove-point') {
        if (cur.editPoints.length <= 3) {
          setValidationError('A boundary needs at least 3 corner points.');
          return;
        }
        const nextPts = cur.editPoints.filter((_, i) => i !== index);
        commitSnapshot({
          ...cur,
          editPoints: nextPts,
          manuallyAdjusted: true,
        });
        return;
      }

      if (adjustTool !== 'edit') return;
      try {
        (e.currentTarget.ownerSVGElement ?? e.currentTarget).setPointerCapture?.(e.pointerId);
      } catch {}
      activePointerIdRef.current = e.pointerId;
      activeEditDragRef.current = {
        kind: 'vertex',
        index,
        preSnap: cur,
      };
    },
    [adjustTool, commitSnapshot]
  );

  const handleStartEdgeInteraction = useCallback(
    (edgeIndex: number, e: React.PointerEvent<SVGElement>) => {
      e.stopPropagation();
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const cur = snapshotRef.current;
      const pt = getNormalizedPoint(e.clientX, e.clientY);
      if (cur.phase !== 'adjust' || !pt) return;

      if (adjustTool === 'add-point') {
        const a = cur.editPoints[edgeIndex];
        const b = cur.editPoints[(edgeIndex + 1) % cur.editPoints.length];
        const { proj } = distToSegment(pt, a, b);
        const inserted = [
          ...cur.editPoints.slice(0, edgeIndex + 1),
          { x: clampUnit(proj.x), y: clampUnit(proj.y) },
          ...cur.editPoints.slice(edgeIndex + 1),
        ];
        commitSnapshot({
          ...cur,
          editPoints: inserted,
          manuallyAdjusted: true,
        });
        return;
      }

      if (adjustTool !== 'edit') return;
      const a = cur.editPoints[edgeIndex];
      const b = cur.editPoints[(edgeIndex + 1) % cur.editPoints.length];
      try {
        (e.currentTarget.ownerSVGElement ?? e.currentTarget).setPointerCapture?.(e.pointerId);
      } catch {}
      activePointerIdRef.current = e.pointerId;
      activeEditDragRef.current = {
        kind: 'edge',
        edgeIndex,
        startCursor: pt,
        origEdgeA: a,
        origEdgeB: b,
        preSnap: cur,
      };
    },
    [adjustTool, commitSnapshot, getNormalizedPoint]
  );

  const handleStartMoveSelection = useCallback(
    (e: React.PointerEvent<SVGElement>) => {
      e.stopPropagation();
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const cur = snapshotRef.current;
      const pt = getNormalizedPoint(e.clientX, e.clientY);
      if (cur.phase !== 'adjust' || !pt) return;
      if (adjustTool !== 'edit') {
        return;
      }
      try {
        (e.currentTarget.ownerSVGElement ?? e.currentTarget).setPointerCapture?.(e.pointerId);
      } catch {}
      activePointerIdRef.current = e.pointerId;
      activeEditDragRef.current = {
        kind: 'move',
        startCursor: pt,
        origPoints: cur.editPoints,
        origStrokes: cur.strokes,
        preSnap: cur,
      };
    },
    [adjustTool, getNormalizedPoint]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (snapshotRef.current.phase === 'adjust') {
        handleAdjustBackgroundDown(e);
        return;
      }

      const point = getNormalizedPoint(e.clientX, e.clientY);
      if (!point) return;
      setValidationError(null);

      if (mode === 'eraser') {
        try {
          e.currentTarget.setPointerCapture?.(e.pointerId);
        } catch {}
        activePointerIdRef.current = e.pointerId;
        eraserDragPreRef.current = snapshotRef.current;
        eraserDragChangedRef.current = false;
        setEraserCursor(point);
        const { next, changed } = eraseAtNormalizedPoint(snapshotRef.current, point);
        if (changed) {
          eraserDragChangedRef.current = true;
          snapshotRef.current = next;
          setSnapshot(next);
        }
        return;
      }

      if (mode === 'polygon') {
        const cur = snapshotRef.current;
        const pts = cur.polygonClosed ? [] : cur.polygonPoints;
        if (pts.length >= 3 && pointDistance(point, pts[0]) < 0.042) {
          commitSnapshot({
            phase: 'adjust',
            strokes: [],
            polygonPoints: pts,
            polygonClosed: true,
            editPoints: pts.map((p) => ({ x: clampUnit(p.x), y: clampUnit(p.y) })),
            manuallyAdjusted: false,
          });
          setAdjustTool('edit');
          return;
        }
        commitSnapshot({
          phase: 'draw',
          strokes: [],
          polygonPoints: [...pts, point],
          polygonClosed: false,
          editPoints: [],
          manuallyAdjusted: false,
        });
        return;
      }

      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {}
      activePointerIdRef.current = e.pointerId;
      const started: TProSelectionStroke = {
        id: `stroke-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        mode,
        points: [point],
      };
      activeStrokeRef.current = started;
      setActiveStroke(started);
    },
    [commitSnapshot, getNormalizedPoint, handleAdjustBackgroundDown, mode]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (activePointerIdRef.current !== e.pointerId) return;
      const point = getNormalizedPoint(e.clientX, e.clientY);
      if (!point) return;

      const editDrag = activeEditDragRef.current;
      if (editDrag) {
        const cur = snapshotRef.current;
        if (editDrag.kind === 'vertex') {
          const updated = cur.editPoints.map((p, i) => (i === editDrag.index ? point : p));
          const next = { ...cur, editPoints: updated, manuallyAdjusted: true };
          snapshotRef.current = next;
          setSnapshot(next);
          return;
        }
        if (editDrag.kind === 'edge') {
          const dx = point.x - editDrag.startCursor.x;
          const dy = point.y - editDrag.startCursor.y;
          const nextIdx = (editDrag.edgeIndex + 1) % cur.editPoints.length;
          const updated = cur.editPoints.map((p, i) => {
            if (i === editDrag.edgeIndex) {
              return { x: clampUnit(editDrag.origEdgeA.x + dx), y: clampUnit(editDrag.origEdgeA.y + dy) };
            }
            if (i === nextIdx) {
              return { x: clampUnit(editDrag.origEdgeB.x + dx), y: clampUnit(editDrag.origEdgeB.y + dy) };
            }
            return p;
          });
          const next = { ...cur, editPoints: updated, manuallyAdjusted: true };
          snapshotRef.current = next;
          setSnapshot(next);
          return;
        }
        if (editDrag.kind === 'move') {
          const rawDx = point.x - editDrag.startCursor.x;
          const rawDy = point.y - editDrag.startCursor.y;
          let minX = 1, maxX = 0, minY = 1, maxY = 0;
          for (const p of editDrag.origPoints) {
            minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
            minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
          }
          const dx = Math.max(0.01 - minX, Math.min(0.99 - maxX, rawDx));
          const dy = Math.max(0.01 - minY, Math.min(0.99 - maxY, rawDy));
          const updatedPts = editDrag.origPoints.map((p) => ({ x: p.x + dx, y: p.y + dy }));
          const updatedStrokes = editDrag.origStrokes.map((s) => ({
            ...s,
            points: s.points.map((p) => ({ x: clampUnit(p.x + dx), y: clampUnit(p.y + dy) })),
          }));
          const next = {
            ...cur,
            editPoints: updatedPts,
            strokes: updatedStrokes,
            manuallyAdjusted: true,
          };
          snapshotRef.current = next;
          setSnapshot(next);
          return;
        }
      }

      if (mode === 'eraser') {
        setEraserCursor(point);
        const { next, changed } = eraseAtNormalizedPoint(snapshotRef.current, point);
        if (changed) {
          eraserDragChangedRef.current = true;
          snapshotRef.current = next;
          setSnapshot(next);
        }
        return;
      }

      const currentStroke = activeStrokeRef.current;
      if (!currentStroke) return;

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
      if (activePointerIdRef.current !== e.pointerId) return;
      activePointerIdRef.current = null;
      try {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      } catch {}

      const editDrag = activeEditDragRef.current;
      if (editDrag) {
        activeEditDragRef.current = null;
        const after = snapshotRef.current;
        const changed =
          JSON.stringify(editDrag.preSnap.editPoints) !== JSON.stringify(after.editPoints);
        if (changed) {
          setPast((prev) => [...prev, editDrag.preSnap]);
          setFuture([]);
          setValidationError(null);
        }
        return;
      }

      if (mode === 'eraser') {
        setEraserCursor(null);
        const preSnap = eraserDragPreRef.current;
        eraserDragPreRef.current = null;
        if (eraserDragChangedRef.current && preSnap) {
          setPast((prev) => [...prev, preSnap]);
          setFuture([]);
        }
        eraserDragChangedRef.current = false;
        return;
      }

      const currentStroke = activeStrokeRef.current;
      if (!currentStroke) return;
      activeStrokeRef.current = null;

      const finalPoints = currentStroke.points;
      setActiveStroke(null);
      if (finalPoints.length < 2) return;

      const finished: TProSelectionStroke = {
        ...currentStroke,
        points: finalPoints,
      };
      const curSnap = snapshotRef.current;
      const allStrokes = [...curSnap.strokes, finished];
      const editablePoly = deriveEditablePolygonFromStrokes(allStrokes);

      setAdjustTool('edit');
      commitSnapshot({
        phase: editablePoly.length >= 3 ? 'adjust' : 'draw',
        strokes: allStrokes,
        polygonPoints: [],
        polygonClosed: editablePoly.length >= 3,
        editPoints: editablePoly,
        manuallyAdjusted: false,
      });
    },
    [commitSnapshot, mode]
  );

  const derivedSelection = useMemo(() => {
    if (snapshot.editPoints.length >= 3) {
      const bounds = computeBounds(snapshot.editPoints);
      return {
        polygon: snapshot.editPoints,
        bounds,
        isReady: bounds !== null,
      };
    }

    if (snapshot.polygonPoints.length > 0) {
      const bounds =
        snapshot.polygonPoints.length >= 3 ? computeBounds(snapshot.polygonPoints) : null;
      return {
        polygon: snapshot.polygonPoints,
        bounds,
        isReady: snapshot.polygonPoints.length >= 3 && bounds !== null,
      };
    }

    const allStrokePts = [
      ...snapshot.strokes.flatMap((s) => s.points),
      ...(activeStroke ? activeStroke.points : []),
    ];

    if (allStrokePts.length > 0) {
      const poly = deriveEditablePolygonFromStrokes(
        activeStroke ? [...snapshot.strokes, activeStroke] : snapshot.strokes
      );
      const bounds = computeBounds(poly.length >= 3 ? poly : allStrokePts);
      return {
        polygon: poly,
        bounds,
        isReady: bounds !== null && poly.length >= 3,
      };
    }

    return {
      polygon: [] as TProPoint[],
      bounds: null as TProNormalizedBox | null,
      isReady: false,
    };
  }, [activeStroke, snapshot.editPoints, snapshot.polygonPoints, snapshot.strokes]);

  const handleConfirm = useCallback(() => {
    if (blockingValidationError) {
      setValidationError(blockingValidationError);
      return;
    }
    if (!derivedSelection.bounds || derivedSelection.polygon.length < 3) {
      setValidationError(
        mode === 'polygon'
          ? 'Tap at least 3 corner points around the doorway opening before confirming.'
          : 'Draw around the wall opening and adjust its handles before confirming.'
      );
      return;
    }
    setValidationError(null);
    setShowPositionPicker(true);
  }, [blockingValidationError, derivedSelection.bounds, derivedSelection.polygon.length, mode]);

  const handleFinalizePlacementWithWallPosition = useCallback(() => {
    if (blockingValidationError) {
      setValidationError(blockingValidationError);
      return;
    }
    if (!derivedSelection.bounds || derivedSelection.polygon.length < 3) {
      setShowPositionPicker(false);
      return;
    }

    onConfirmSelection({
      mode: snapshot.phase === 'adjust' ? (mode === 'eraser' ? 'polygon' : mode) : mode === 'eraser' ? 'pen' : mode,
      strokes: snapshot.strokes,
      polygon: derivedSelection.polygon,
      bounds: derivedSelection.bounds,
      manuallyAdjusted: snapshot.manuallyAdjusted,
      wallPlacement,
      confirmedAt: Date.now(),
    });
  }, [
    blockingValidationError,
    derivedSelection.bounds,
    derivedSelection.polygon,
    mode,
    onConfirmSelection,
    snapshot.manuallyAdjusted,
    snapshot.phase,
    snapshot.strokes,
    wallPlacement,
  ]);

  const renderStrokePath = (pts: TProPoint[], closePath = false) => {
    if (pts.length === 0) return '';
    const cmds = pts.map(
      (p, idx) => `${idx === 0 ? 'M' : 'L'} ${(p.x * 1000).toFixed(1)} ${(p.y * 1000).toFixed(1)}`
    );
    if (closePath && pts.length >= 3) cmds.push('Z');
    return cmds.join(' ');
  };

  const isAdjustPhase = snapshot.phase === 'adjust' && snapshot.editPoints.length >= 3;

  return (
    <div className="flex-1 flex flex-col bg-[#FAFAFC] overflow-hidden" data-testid="tpro-pen-selector">
      {/* Phase Indicator + Drawing / Adjustment Mode Toolbar */}
      <div className="px-3 py-2 bg-white border-b border-[#E8E8ED] space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1" role="tablist" aria-label="Selection tool mode">
            {(
              [
                { id: 'pen', label: 'Pen' },
                { id: 'freehand', label: 'Freehand' },
                { id: 'polygon', label: 'Polygon' },
                { id: 'eraser', label: 'Eraser' },
              ] as const
            ).map((item) => {
              const active = snapshot.phase === 'draw' && mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setMode(item.id);
                    if (snapshot.phase === 'adjust') {
                      setSnapshot((prev) => ({ ...prev, phase: 'draw' }));
                    }
                  }}
                  data-testid={`tpro-tool-${item.id}`}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    active
                      ? item.id === 'eraser'
                        ? 'bg-red-600 text-white'
                        : 'bg-[#0071E3] text-white'
                      : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#EAEAEF]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}

            <button
              type="button"
              disabled={!derivedSelection.isReady && snapshot.polygonPoints.length < 3}
              onClick={enterAdjustModeFromCurrent}
              data-testid="tpro-phase-adjust-btn"
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                isAdjustPhase
                  ? 'border-[#30D158] bg-emerald-600 text-white'
                  : 'border-[#D6D6D6] bg-white text-[#1D1D1F] disabled:opacity-40'
              }`}
            >
              Adjust
            </button>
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

        {/* Distinct Adjustment Sub-Tools Row when editing boundary */}
        {isAdjustPhase && (
          <div
            className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-[#F0F0F4]"
            data-testid="tpro-adjust-toolbar"
          >
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'edit', label: 'Drag / Resize' },
                  { id: 'add-point', label: '+ Add Point' },
                  { id: 'remove-point', label: '- Remove' },
                ] as const
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setAdjustTool(sub.id)}
                  data-testid={`tpro-adjust-tool-${sub.id}`}
                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors ${
                    adjustTool === sub.id
                      ? 'border-[#0071E3] bg-blue-50 text-[#0071E3]'
                      : 'border-[#E2E2E7] bg-[#FAFAFC] text-[#55555C]'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleNudgeScale(0.95, 1)}
                data-testid="tpro-nudge-w-dec"
                className="px-1.5 py-0.5 rounded border border-[#D6D6D6] bg-white text-[10px] font-semibold"
              >
                W-
              </button>
              <button
                type="button"
                onClick={() => handleNudgeScale(1.05, 1)}
                data-testid="tpro-nudge-w-inc"
                className="px-1.5 py-0.5 rounded border border-[#D6D6D6] bg-white text-[10px] font-semibold"
              >
                W+
              </button>
              <button
                type="button"
                onClick={() => handleNudgeScale(1, 0.95)}
                data-testid="tpro-nudge-h-dec"
                className="px-1.5 py-0.5 rounded border border-[#D6D6D6] bg-white text-[10px] font-semibold"
              >
                H-
              </button>
              <button
                type="button"
                onClick={() => handleNudgeScale(1, 1.05)}
                data-testid="tpro-nudge-h-inc"
                className="px-1.5 py-0.5 rounded border border-[#D6D6D6] bg-white text-[10px] font-semibold"
              >
                H+
              </button>
              <button
                type="button"
                onClick={() => handleSkewTop(-0.014)}
                data-testid="tpro-nudge-skew-l"
                className="px-1.5 py-0.5 rounded border border-[#D6D6D6] bg-white text-[10px] font-semibold"
              >
                Skew-
              </button>
              <button
                type="button"
                onClick={() => handleSkewTop(0.014)}
                data-testid="tpro-nudge-skew-r"
                className="px-1.5 py-0.5 rounded border border-[#D6D6D6] bg-white text-[10px] font-semibold"
              >
                Skew+
              </button>
            </div>
          </div>
        )}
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
            touchAction: isAdjustPhase ? 'none' : 'pan-x pan-y',
          }}
          data-testid="tpro-selection-stage"
          data-selector-phase={snapshot.phase}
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
            className={`absolute inset-0 w-full h-full ${
              isAdjustPhase ? 'cursor-default' : 'cursor-crosshair'
            }`}
            style={{ touchAction: 'none' }}
            data-testid="tpro-drawing-svg"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
          >
            {/* Unadjusted live strokes shown ONLY while drawing */}
            {!isAdjustPhase && (
              <>
                {derivedSelection.bounds && (
                  <rect
                    x={derivedSelection.bounds.x * 1000}
                    y={derivedSelection.bounds.y * 1000}
                    width={derivedSelection.bounds.width * 1000}
                    height={derivedSelection.bounds.height * 1000}
                    fill="rgba(0, 113, 227, 0.12)"
                    stroke="#0071E3"
                    strokeWidth="4"
                    strokeDasharray="12 8"
                  />
                )}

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
                    key={`poly-${idx}`}
                    cx={pt.x * 1000}
                    cy={pt.y * 1000}
                    r={idx === 0 ? 15 : 10}
                    fill={idx === 0 ? '#30D158' : '#FFFFFF'}
                    stroke="#0071E3"
                    strokeWidth="4"
                  />
                ))}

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
              </>
            )}

            {/* Editable Controlled Boundary with Rigid Move, Edge Resize & Corner Perspective Handles */}
            {isAdjustPhase && snapshot.editPoints.length >= 3 && (
              <>
                <path
                  d={renderStrokePath(snapshot.editPoints, true)}
                  fill="rgba(48, 209, 88, 0.16)"
                  stroke="#30D158"
                  strokeWidth="5.5"
                  strokeLinejoin="round"
                  style={{ cursor: adjustTool === 'edit' ? 'move' : 'crosshair' }}
                  data-testid="tpro-selection-fill-drag"
                  onPointerDown={handleStartMoveSelection}
                />

                {/* Edge Midpoint Resize / Add-Point Handles */}
                {snapshot.editPoints.map((pt, idx) => {
                  const next = snapshot.editPoints[(idx + 1) % snapshot.editPoints.length];
                  const mx = ((pt.x + next.x) / 2) * 1000;
                  const my = ((pt.y + next.y) / 2) * 1000;
                  return (
                    <g key={`edge-handle-${idx}`}>
                      <circle
                        cx={mx}
                        cy={my}
                        r={26}
                        fill="transparent"
                        style={{
                          cursor: adjustTool === 'add-point' ? 'copy' : 'grab',
                        }}
                        data-testid={`tpro-edge-handle-${idx}`}
                        onPointerDown={(e) => handleStartEdgeInteraction(idx, e)}
                      />
                      <rect
                        x={mx - 9}
                        y={my - 9}
                        width={18}
                        height={18}
                        rx={4}
                        transform={`rotate(45 ${mx} ${my})`}
                        fill={adjustTool === 'add-point' ? '#30D158' : '#FFFFFF'}
                        stroke="#0071E3"
                        strokeWidth="4"
                        pointerEvents="none"
                      />
                    </g>
                  );
                })}

                {/* Individual Corner / Boundary Vertex Handles (Large Touch Target) */}
                {snapshot.editPoints.map((pt, idx) => (
                  <g key={`vertex-handle-${idx}`}>
                    <circle
                      cx={pt.x * 1000}
                      cy={pt.y * 1000}
                      r={30}
                      fill="transparent"
                      style={{
                        cursor: adjustTool === 'remove-point' ? 'not-allowed' : 'move',
                      }}
                      data-testid={`tpro-vertex-handle-${idx}`}
                      onPointerDown={(e) => handleStartVertexInteraction(idx, e)}
                    />
                    <circle
                      cx={pt.x * 1000}
                      cy={pt.y * 1000}
                      r={13}
                      fill={adjustTool === 'remove-point' ? '#FF3B30' : '#FFFFFF'}
                      stroke={adjustTool === 'remove-point' ? '#FFFFFF' : '#0071E3'}
                      strokeWidth="5"
                      pointerEvents="none"
                    />
                  </g>
                ))}
              </>
            )}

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

            {eraserCursor && (
              <circle
                cx={eraserCursor.x * 1000}
                cy={eraserCursor.y * 1000}
                r={ERASER_RADIUS_STROKE * 1000}
                fill="rgba(255, 59, 48, 0.2)"
                stroke="#FF3B30"
                strokeWidth="3"
              />
            )}
          </svg>
        </div>
      </div>

      {/* Instructions & Undo/Redo/Clear/Confirm Actions — OR Installation Wall Position Sheet */}
      {showPositionPicker ? (
        <div
          className="px-3.5 pt-3 bg-white border-t border-[#E8E8ED] space-y-2.5"
          data-testid="tpro-wall-position-step"
          style={{ paddingBottom: 'max(0.85rem, var(--cap-safe-bottom, 0px))' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#1D1D1F]">
              Installation Position on Wall Opening
            </span>
            <span className="text-[10px] font-semibold text-[#0071E3]">
              Opening preserved
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                {
                  id: 'inside-wall' as TProWallPlacementMode,
                  title: 'Inside Wall',
                  desc: 'Flush on room wall face',
                },
                {
                  id: 'middle-wall' as TProWallPlacementMode,
                  title: 'Middle of the Wall',
                  desc: 'Centered in wall reveal',
                },
                {
                  id: 'outside-wall' as TProWallPlacementMode,
                  title: 'Outside of the Wall',
                  desc: 'Aligned to outer face',
                },
              ] as const
            ).map((opt) => {
              const selected = wallPlacement.mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`tpro-wall-pos-${opt.id}`}
                  data-selected={selected ? 'true' : 'false'}
                  onClick={() =>
                    setWallPlacement((prev) => ({
                      ...prev,
                      mode: opt.id,
                    }))
                  }
                  className={`rounded-xl border p-2 text-left transition-all ${
                    selected
                      ? 'border-[#0071E3] bg-blue-50/70 ring-1 ring-[#0071E3]'
                      : 'border-[#D6D6D6] bg-white'
                  }`}
                >
                  <p className="text-[11px] font-bold text-[#1D1D1F] leading-tight">
                    {opt.title}
                  </p>
                  <p className="text-[9.5px] text-[#707070] leading-tight mt-0.5">
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-[#ECECEF] bg-[#F5F5F7] px-2.5 py-2 space-y-1.5 text-[10.5px]">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="tpro-wall-thickness-input"
                className="font-semibold text-[#424245]"
              >
                Site Wall Thickness (mm, optional):
              </label>
              <input
                id="tpro-wall-thickness-input"
                data-testid="tpro-wall-thickness-input"
                type="number"
                inputMode="numeric"
                min={60}
                max={600}
                placeholder="Est. (~150)"
                value={wallThicknessDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  setWallThicknessDraft(val);
                  const trimmed = val.trim();
                  if (!trimmed) {
                    setWallPlacement((prev) => ({
                      ...prev,
                      wallThicknessMm: null,
                      wallThicknessIsAssumed: true,
                    }));
                    return;
                  }
                  const parsed = Number(trimmed);
                  if (Number.isFinite(parsed) && parsed > 0) {
                    setWallPlacement((prev) => ({
                      ...prev,
                      wallThicknessMm: Math.round(Math.max(40, Math.min(800, parsed))),
                      wallThicknessIsAssumed: false,
                    }));
                  }
                }}
                onBlur={() => {
                  const trimmed = wallThicknessDraft.trim();
                  if (!trimmed) return;
                  const parsed = Number(trimmed);
                  if (Number.isFinite(parsed) && parsed > 0) {
                    const clamped = Math.round(Math.max(60, Math.min(600, parsed)));
                    setWallThicknessDraft(String(clamped));
                    setWallPlacement((prev) => ({
                      ...prev,
                      wallThicknessMm: clamped,
                      wallThicknessIsAssumed: false,
                    }));
                  }
                }}
                className="w-24 px-2 py-1 rounded-lg border border-[#D6D6D6] bg-white text-[11px] font-semibold text-right"
              />
            </div>
            {wallPlacement.mode === 'middle-wall' && wallPlacement.wallThicknessIsAssumed && (
              <p className="text-[10px] text-amber-800 leading-tight">
                Wall thickness cannot be verified from a single photo alone — enter site mm above or adjust depth after placement.
              </p>
            )}
          </div>

          {(validationError || blockingValidationError) && (
            <p role="alert" className="text-[11px] font-medium text-red-600">
              {blockingValidationError || validationError}
            </p>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPositionPicker(false)}
              data-testid="tpro-wall-pos-back-edit-btn"
              className="px-3 py-2 rounded-xl border border-[#D6D6D6] bg-white text-xs font-semibold text-[#1D1D1F]"
            >
              Adjust Selection
            </button>
            <button
              type="button"
              disabled={Boolean(blockingValidationError)}
              onClick={handleFinalizePlacementWithWallPosition}
              data-testid="tpro-wall-pos-confirm-btn"
              className="flex-1 py-2 px-3 rounded-xl bg-[#0071E3] hover:bg-[#0066CC] disabled:bg-[#9CA3AF] text-white text-xs font-semibold transition-colors"
            >
              Place at Selected Position
            </button>
          </div>
        </div>
      ) : (
        <div
          className="px-3.5 pt-2.5 bg-white border-t border-[#E8E8ED] space-y-2.5"
          style={{ paddingBottom: 'max(0.75rem, var(--cap-safe-bottom, 0px))' }}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#707070]">
            <span>
              {isAdjustPhase
                ? adjustTool === 'add-point'
                  ? 'Adjust Mode: Tap any boundary edge to add a control point.'
                  : adjustTool === 'remove-point'
                  ? 'Adjust Mode: Tap a red vertex point to remove it.'
                  : 'Adjust Mode: Drag corners for perspective, edges to resize, or inside to move before confirming.'
                : mode === 'eraser'
                ? 'Draw Mode: Drag or tap over strokes to erase.'
                : mode === 'polygon'
                ? 'Draw Mode: Tap corners around opening, then tap the green start point to adjust.'
                : 'Draw Mode: Trace around wall opening; release to adjust corners & edges.'}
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

          {(validationError || blockingValidationError) && (
            <p role="alert" className="text-[11px] font-medium text-red-600">
              {blockingValidationError || validationError}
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
              disabled={
                snapshot.strokes.length === 0 &&
                snapshot.polygonPoints.length === 0 &&
                snapshot.editPoints.length === 0
              }
              onClick={handleClear}
              data-testid="tpro-clear-selection-btn"
              className="px-2.5 py-2 rounded-xl border border-[#D6D6D6] bg-white hover:bg-[#F5F5F7] text-xs font-medium text-[#1D1D1F] disabled:opacity-40"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={onBackStep}
              className="px-2.5 py-2 rounded-xl border border-[#D6D6D6] bg-white hover:bg-[#F5F5F7] text-xs font-medium text-[#707070]"
            >
              Back
            </button>
            <button
              type="button"
              disabled={Boolean(blockingValidationError)}
              onClick={handleConfirm}
              data-testid="tpro-confirm-selection-btn"
              className="flex-1 py-2 px-3 rounded-xl bg-[#0071E3] hover:bg-[#0066CC] disabled:bg-[#9CA3AF] text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              Confirm Selection
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
