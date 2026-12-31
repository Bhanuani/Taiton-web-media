import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  MoveDown,
  MoveUp,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import type { TProDoorAlignment } from '../aluminium-doors/utils/doorPerspectiveAligner';
import type { TProWallInstallationConfig, TProWallPlacementMode } from '../tproTypes';
import {
  DEFAULT_WALL_INSTALLATION_CONFIG,
  getWallPlacementModeLabel,
  solveWallPlacementDepth,
} from '../utils/wallPlacementMath';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

interface RepeatableButtonProps {
  onStep: () => void;
  testId: string;
  ariaLabel: string;
  className?: string;
  children: React.ReactNode;
}

/**
 * Touchable adjustment control supporting crisp single taps and continuous press-and-hold increments.
 */
const RepeatableActionButton: React.FC<RepeatableButtonProps> = ({
  onStep,
  testId,
  ariaLabel,
  className = '',
  children,
}) => {
  const onStepRef = useRef(onStep);
  onStepRef.current = onStep;
  const delayRef = useRef<number | null>(null);
  const repeatRef = useRef<number | null>(null);

  const stopTimers = () => {
    if (delayRef.current !== null) {
      window.clearTimeout(delayRef.current);
      delayRef.current = null;
    }
    if (repeatRef.current !== null) {
      window.clearInterval(repeatRef.current);
      repeatRef.current = null;
    }
  };

  useEffect(() => stopTimers, []);

  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={ariaLabel}
      onClick={() => onStepRef.current()}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        stopTimers();
        delayRef.current = window.setTimeout(() => {
          repeatRef.current = window.setInterval(() => {
            onStepRef.current();
          }, 85);
        }, 280);
      }}
      onPointerUp={stopTimers}
      onPointerCancel={stopTimers}
      onPointerLeave={stopTimers}
      className={`min-h-[36px] px-2 py-1.5 rounded-xl border border-[#D6D6D6] bg-white hover:bg-[#F5F5F7] active:bg-[#EAF3FF] active:border-[#0071E3] text-[#1D1D1F] text-[10.5px] font-semibold flex items-center justify-center gap-1 select-none touch-manipulation transition-colors ${className}`}
    >
      {children}
    </button>
  );
};

export interface TProProductAdjustmentControlsProps {
  alignment: TProDoorAlignment;
  wallPlacement: TProWallInstallationConfig;
  openingHeightMm: number;
  productDepthMm?: number;
  onChangeAlignment: (next: TProDoorAlignment) => void;
  onChangeWallPlacement: (next: TProWallInstallationConfig) => void;
  onResetAlignment: () => void;
  onConfirmPlacement: () => void;
  showWallPositionControls?: boolean;
  /** Optional override testid for Confirm Placement button */
  confirmTestId?: string;
}

/**
 * Shared 3D spatial positioning, tilt/yaw calibration, wall placement mode, and exact mm
 * wall-thickness panel used identically across Aluminium Door and Telescopic Door.
 */
export const TProProductAdjustmentControls: React.FC<TProProductAdjustmentControlsProps> = ({
  alignment,
  wallPlacement,
  openingHeightMm,
  productDepthMm = 60,
  onChangeAlignment,
  onChangeWallPlacement,
  onResetAlignment,
  onConfirmPlacement,
  showWallPositionControls = true,
  confirmTestId = 'tpro-confirm-alignment-btn',
}) => {
  const safeWallCfg = wallPlacement ?? DEFAULT_WALL_INSTALLATION_CONFIG;
  const [wallDraft, setWallDraft] = useState<string>(
    safeWallCfg.wallThicknessMm !== null ? String(safeWallCfg.wallThicknessMm) : ''
  );
  const [wallInputWarning, setWallInputWarning] = useState<string | null>(null);

  useEffect(() => {
    const ext = safeWallCfg.wallThicknessMm !== null ? String(safeWallCfg.wallThicknessMm) : '';
    if (ext !== wallDraft && document.activeElement?.getAttribute('data-testid') !== 'tpro-studio-wall-thickness-input') {
      setWallDraft(ext);
    }
  }, [safeWallCfg.wallThicknessMm, wallDraft]);

  const wallSolvePreview = solveWallPlacementDepth({
    wallPlacement: safeWallCfg,
    openingHeightWorld: 2.0,
    openingHeightMm,
    productDepthWorld: Math.max(0.03, (productDepthMm / 1000) * (2.0 / Math.max(1200, openingHeightMm))),
    productDepthMm,
  });

  const nudgeOffset = (dx: number, dy: number) => {
    onChangeAlignment({
      ...alignment,
      offsetX: Number(clamp(alignment.offsetX + dx, -0.28, 0.28).toFixed(3)),
      offsetY: Number(clamp(alignment.offsetY + dy, -0.24, 0.24).toFixed(3)),
      confirmed: false,
    });
  };

  const nudgeDepthMm = (deltaMm: number) => {
    const nextDepth = clamp(Math.round((safeWallCfg.manualDepthOffsetMm || 0) + deltaMm), -180, 180);
    onChangeWallPlacement({
      ...safeWallCfg,
      manualDepthOffsetMm: nextDepth,
    });
  };

  const nudgeRotation = (dyawDeg: number, dtiltDeg: number) => {
    const nextYaw = Number(clamp((alignment.userYawOffsetDeg ?? 0) + dyawDeg, -28, 28).toFixed(1));
    const nextTilt = Number(clamp((alignment.userTiltOffsetDeg ?? 0) + dtiltDeg, -18, 18).toFixed(1));
    onChangeAlignment({
      ...alignment,
      userYawOffsetDeg: nextYaw,
      userTiltOffsetDeg: nextTilt,
      confirmed: false,
    });
  };

  const nudgeScale = (dw: number, dh: number) => {
    onChangeAlignment({
      ...alignment,
      scaleW: Number(clamp(alignment.scaleW + dw, 0.65, 1.38).toFixed(2)),
      scaleH: Number(clamp(alignment.scaleH + dh, 0.65, 1.38).toFixed(2)),
      confirmed: false,
    });
  };

  const handleResetAll = () => {
    onChangeWallPlacement({
      ...safeWallCfg,
      manualDepthOffsetMm: 0,
    });
    onResetAlignment();
  };

  const handleWallDraftChange = (raw: string) => {
    setWallDraft(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      setWallInputWarning(null);
      onChangeWallPlacement({
        ...safeWallCfg,
        wallThicknessMm: null,
        wallThicknessIsAssumed: true,
      });
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setWallInputWarning('Enter a valid positive thickness in mm.');
      return;
    }
    if (parsed < 60 || parsed > 600) {
      setWallInputWarning('Recommended wall thickness: 60–600 mm.');
    } else {
      setWallInputWarning(null);
    }
    onChangeWallPlacement({
      ...safeWallCfg,
      wallThicknessMm: Math.round(clamp(parsed, 40, 800)),
      wallThicknessIsAssumed: false,
    });
  };

  const handleWallBlur = () => {
    const trimmed = wallDraft.trim();
    if (!trimmed) return;
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed) && parsed > 0) {
      const clamped = Math.round(clamp(parsed, 60, 600));
      setWallDraft(String(clamped));
      setWallInputWarning(null);
      onChangeWallPlacement({
        ...safeWallCfg,
        wallThicknessMm: clamped,
        wallThicknessIsAssumed: false,
      });
    }
  };

  const currentYawDisplay = Number(
    ((alignment.perspectiveYawDeg || 0) + (alignment.userYawOffsetDeg ?? 0)).toFixed(1)
  );
  const currentTiltDisplay = Number(
    ((alignment.perspectiveTiltDeg || 0) + (alignment.userTiltOffsetDeg ?? 0)).toFixed(1)
  );

  return (
    <div className="space-y-2.5" data-testid="tpro-expanded-adjustment-controls">
      {/* Live Spatial Readout + Confirm / Reset Header */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        {!alignment.confirmed ? (
          <button
            type="button"
            onClick={onConfirmPlacement}
            data-testid={confirmTestId}
            className="px-3 py-1.5 rounded-xl bg-[#30D158] hover:bg-[#28B84C] text-white text-[11px] font-bold flex items-center gap-1 shadow-xs"
          >
            <Check className="w-3.5 h-3.5" />
            Confirm Placement
          </button>
        ) : (
          <span
            data-testid="tpro-placement-confirmed-badge"
            className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-bold flex items-center gap-1"
          >
            <Check className="w-3 h-3" />
            Placement Confirmed
          </span>
        )}

        <div className="flex items-center gap-1.5 ml-auto">
          <span className="text-[10px] font-medium text-[#707070]">
            Z {safeWallCfg.manualDepthOffsetMm >= 0 ? `+${safeWallCfg.manualDepthOffsetMm}` : safeWallCfg.manualDepthOffsetMm}mm · Yaw {currentYawDisplay}° · Tilt {currentTiltDisplay}°
          </span>
          <button
            type="button"
            onClick={handleResetAll}
            data-testid="tpro-adjust-reset"
            className="px-2.5 py-1 rounded-xl border border-[#D6D6D6] bg-white hover:bg-[#F5F5F7] text-[10.5px] font-semibold text-[#55555C]"
          >
            Reset Alignment
          </button>
        </div>
      </div>

      {/* 3D Translation Pad: Front, Back, Left, Right, Move Up, Move Down */}
      <div className="space-y-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#707070]">
          Position & Depth
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          <RepeatableActionButton
            testId="tpro-adjust-front"
            ariaLabel="Move product Front toward room"
            onStep={() => nudgeDepthMm(12)}
          >
            <MoveDown className="w-3.5 h-3.5 text-[#0071E3]" />
            <span>Front</span>
          </RepeatableActionButton>
          <RepeatableActionButton
            testId="tpro-adjust-up"
            ariaLabel="Move product Up"
            onStep={() => nudgeOffset(0, -0.012)}
          >
            <ArrowUp className="w-3.5 h-3.5 text-[#0071E3]" />
            <span>Move Up</span>
          </RepeatableActionButton>
          <RepeatableActionButton
            testId="tpro-adjust-back"
            ariaLabel="Move product Back into wall"
            onStep={() => nudgeDepthMm(-12)}
          >
            <MoveUp className="w-3.5 h-3.5 text-[#0071E3]" />
            <span>Back</span>
          </RepeatableActionButton>

          <RepeatableActionButton
            testId="tpro-adjust-left"
            ariaLabel="Move product Left"
            onStep={() => nudgeOffset(-0.012, 0)}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Left</span>
          </RepeatableActionButton>
          <RepeatableActionButton
            testId="tpro-adjust-down"
            ariaLabel="Move product Down"
            onStep={() => nudgeOffset(0, 0.012)}
          >
            <ArrowDown className="w-3.5 h-3.5" />
            <span>Move Down</span>
          </RepeatableActionButton>
          <RepeatableActionButton
            testId="tpro-adjust-right"
            ariaLabel="Move product Right"
            onStep={() => nudgeOffset(0.012, 0)}
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>Right</span>
          </RepeatableActionButton>
        </div>
      </div>

      {/* 3D Orientation Controls: Tilt Up, Tilt Down, Rotate Left, Rotate Right */}
      <div className="space-y-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#707070]">
          Tilt & Rotate Orientation
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          <RepeatableActionButton
            testId="tpro-adjust-tilt-up"
            ariaLabel="Tilt product Up"
            onStep={() => nudgeRotation(0, 2)}
          >
            <ArrowUp className="w-3.5 h-3.5 text-[#0071E3]" />
            <span>Tilt Up</span>
          </RepeatableActionButton>
          <RepeatableActionButton
            testId="tpro-adjust-tilt-down"
            ariaLabel="Tilt product Down"
            onStep={() => nudgeRotation(0, -2)}
          >
            <ArrowDown className="w-3.5 h-3.5 text-[#0071E3]" />
            <span>Tilt Down</span>
          </RepeatableActionButton>
          <RepeatableActionButton
            testId="tpro-adjust-rotate-left"
            ariaLabel="Rotate product Left"
            onStep={() => nudgeRotation(-2, 0)}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Rotate Left</span>
          </RepeatableActionButton>
          <RepeatableActionButton
            testId="tpro-adjust-rotate-right"
            ariaLabel="Rotate product Right"
            onStep={() => nudgeRotation(2, 0)}
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Rotate Right</span>
          </RepeatableActionButton>
        </div>
      </div>

      {/* Fine Fit Scale W / H */}
      <div className="grid grid-cols-4 gap-1.5">
        <RepeatableActionButton testId="tpro-align-scale-w-dec" ariaLabel="Narrow width" onStep={() => nudgeScale(-0.02, 0)}>
          W−
        </RepeatableActionButton>
        <RepeatableActionButton testId="tpro-align-scale-w-inc" ariaLabel="Widen width" onStep={() => nudgeScale(0.02, 0)}>
          W+
        </RepeatableActionButton>
        <RepeatableActionButton testId="tpro-align-scale-h-dec" ariaLabel="Shorten height" onStep={() => nudgeScale(0, -0.02)}>
          H−
        </RepeatableActionButton>
        <RepeatableActionButton testId="tpro-align-scale-h-inc" ariaLabel="Tall height" onStep={() => nudgeScale(0, 0.02)}>
          H+
        </RepeatableActionButton>
      </div>

      {/* Installation Wall Position + Real Millimetre Wall Thickness Input */}
      {showWallPositionControls && (
        <div className="pt-2 border-t border-[#F0F0F4] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#707070]">
              Wall Placement & Thickness
            </span>
            <span className="text-[10px] font-semibold text-[#0071E3]">
              {getWallPlacementModeLabel(safeWallCfg.mode)}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'inside-wall' as TProWallPlacementMode, label: 'Inside Wall' },
                { id: 'middle-wall' as TProWallPlacementMode, label: 'Middle of the Wall' },
                { id: 'outside-wall' as TProWallPlacementMode, label: 'Outside of the Wall' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`tpro-studio-wall-pos-${opt.id}`}
                data-selected={safeWallCfg.mode === opt.id ? 'true' : 'false'}
                onClick={() => onChangeWallPlacement({ ...safeWallCfg, mode: opt.id })}
                className={`py-1.5 px-1.5 rounded-xl border text-[10.5px] font-semibold transition-all ${
                  safeWallCfg.mode === opt.id
                    ? 'border-[#0071E3] bg-blue-50 text-[#0071E3] ring-1 ring-[#0071E3]'
                    : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 text-[10.5px]">
            <label className="flex items-center justify-between gap-1.5 bg-[#F5F5F7] rounded-xl px-2.5 py-1.5">
              <span className="text-[#55555C] font-medium">Wall (mm)</span>
              <input
                type="number"
                inputMode="numeric"
                min={60}
                max={600}
                placeholder="Est. 150"
                data-testid="tpro-studio-wall-thickness-input"
                value={wallDraft}
                onChange={(e) => handleWallDraftChange(e.target.value)}
                onBlur={handleWallBlur}
                className="w-16 px-1.5 py-0.5 rounded-md border border-[#D6D6D6] bg-white text-right font-semibold"
              />
            </label>
            <label className="flex items-center justify-between gap-1.5 bg-[#F5F5F7] rounded-xl px-2.5 py-1.5">
              <span className="text-[#55555C] font-medium">Depth (mm)</span>
              <input
                type="number"
                inputMode="numeric"
                min={-180}
                max={180}
                step={5}
                data-testid="tpro-studio-wall-depth-offset-input"
                value={safeWallCfg.manualDepthOffsetMm}
                onChange={(e) => {
                  const raw = e.target.value.trim();
                  const num = raw === '' ? 0 : clamp(Number(raw) || 0, -180, 180);
                  onChangeWallPlacement({ ...safeWallCfg, manualDepthOffsetMm: num });
                }}
                className="w-16 px-1.5 py-0.5 rounded-md border border-[#D6D6D6] bg-white text-right font-semibold"
              />
            </label>
          </div>

          <p className="text-[10px] text-[#55555C] leading-snug" data-testid="tpro-wall-solve-description">
            {wallSolvePreview.geometricDescription}
          </p>

          {(wallInputWarning || wallSolvePreview.wallValidationWarning) && (
            <p
              role="alert"
              data-testid="tpro-wall-validation-warning"
              className="text-[10px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 leading-tight"
            >
              {wallInputWarning || wallSolvePreview.wallValidationWarning}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
