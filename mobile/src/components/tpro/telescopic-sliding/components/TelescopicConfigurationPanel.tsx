import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  Lock,
  Move,
  PenTool,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { TProDoorAlignment } from '../../aluminium-doors/utils/doorPerspectiveAligner';
import type { TProWallPlacementMode } from '../../tproTypes';
import {
  DEFAULT_WALL_INSTALLATION_CONFIG,
  getWallPlacementModeLabel,
} from '../../utils/wallPlacementMath';
import {
  getTelescopicConfigSpec,
  getTelescopicFinishSwatch,
  getTelescopicHandleSpec,
  getTelescopicSupportedFinishes,
  TAVIC_GLASS_OPTIONS,
  TAVIC_HANDLES,
  TAVIC_TELESCOPIC_CONFIGS,
  validateTelescopicDimensions,
} from '../data/tavicTelescopicCatalog';
import type {
  TelescopicConfigId,
  TelescopicDutyGrade,
  TelescopicFeatureId,
  TelescopicFinishCode,
  TelescopicGlassTypeId,
  TelescopicHandleSide,
  TelescopicHandleSku,
  TelescopicSystemState,
} from '../data/tavicTelescopicTypes';

interface TelescopicConfigurationPanelProps {
  activeFeature: TelescopicFeatureId;
  state: TelescopicSystemState;
  openPercent: number;
  roomYawDeg: number;
  roomPitchDeg?: number;
  roomZoom?: number;
  roomPanX?: number;
  roomPanY?: number;
  viewMode?: 'room' | '360';
  showOriginalReference?: boolean;
  productYawDeg?: number;
  productZoom?: number;
  alignment: TProDoorAlignment | null;
  isEditingCorners: boolean;
  onChangeState: React.Dispatch<React.SetStateAction<TelescopicSystemState>>;
  onChangeViewMode?: (mode: 'room' | '360') => void;
  onToggleOriginalReference?: () => void;
  onApplyRoomPreset?: (
    yawDeg: number,
    pitchDeg: number,
    zoom: number,
    panX: number,
    panY: number
  ) => void;
  onApply360Preset?: (yawDeg: number, pitchDeg: number, zoom: number) => void;
  onResetRoomOrbit: () => void;
  onRedrawArea: () => void;
  onToggleEditCorners: () => void;
  onChangeAlignment: (next: TProDoorAlignment) => void;
  onResetAlignment: () => void;
  onConfirmAlignment: () => void;
}

const FEATURE_DISPLAY_TITLES: Record<TelescopicFeatureId, string> = {
  configuration: 'Configuration',
  adjustment: 'Adjustment',
  'profile-finish': 'Profile / Finish',
  glass: 'Glass Options',
  handles: 'Handles & Lock',
  'view-360': '360° Product View',
};

export const TelescopicConfigurationPanel: React.FC<TelescopicConfigurationPanelProps> = ({
  activeFeature,
  state,
  openPercent,
  roomYawDeg,
  roomPitchDeg = 0,
  roomZoom = 1,
  roomPanX = 0,
  roomPanY = 0,
  viewMode = 'room',
  showOriginalReference = false,
  productYawDeg = 0,
  productZoom = 1,
  alignment,
  isEditingCorners,
  onChangeState,
  onChangeViewMode,
  onToggleOriginalReference,
  onApplyRoomPreset,
  onApply360Preset,
  onResetRoomOrbit,
  onRedrawArea,
  onToggleEditCorners,
  onChangeAlignment,
  onResetAlignment,
  onConfirmAlignment,
}) => {
  const [showMissingSpecs, setShowMissingSpecs] = useState(false);

  const cfg = getTelescopicConfigSpec(state.configId);
  const supportedFinishes = useMemo(
    () => getTelescopicSupportedFinishes(state.configId, state.duty),
    [state.configId, state.duty]
  );
  const activeSwatch = getTelescopicFinishSwatch(state.finishCode);
  const activeHandle = getTelescopicHandleSpec(state.handleSku);
  const activeGlass =
    TAVIC_GLASS_OPTIONS.find((g) => g.id === state.glassTypeId) ?? TAVIC_GLASS_OPTIONS[0];
  const dimValidation = useMemo(
    () => validateTelescopicDimensions(state.configId, state.opening.widthMm, state.opening.heightMm),
    [state.configId, state.opening.heightMm, state.opening.widthMm]
  );

  const updateConfig = (id: TelescopicConfigId) => {
    onChangeState((prev) => {
      const nextCfg = getTelescopicConfigSpec(id);
      const nextDuty: TelescopicDutyGrade = nextCfg.supportedDuties.includes(prev.duty)
        ? prev.duty
        : nextCfg.defaultDuty;
      const nextFinishes = getTelescopicSupportedFinishes(id, nextDuty);
      const nextFinish: TelescopicFinishCode = nextFinishes.some((f) => f.code === prev.finishCode)
        ? prev.finishCode
        : nextFinishes[0]?.code ?? 'BM';
      return {
        ...prev,
        configId: id,
        duty: nextDuty,
        finishCode: nextFinish,
      };
    });
  };

  const updateDuty = (nextDuty: TelescopicDutyGrade) => {
    onChangeState((prev) => {
      const nextFinishes = getTelescopicSupportedFinishes(prev.configId, nextDuty);
      const nextFinish = nextFinishes.some((f) => f.code === prev.finishCode)
        ? prev.finishCode
        : nextFinishes[0]?.code ?? 'BM';
      return {
        ...prev,
        duty: nextDuty,
        finishCode: nextFinish,
      };
    });
  };

  const updateHandle = (sku: TelescopicHandleSku, fin?: TelescopicFinishCode) => {
    onChangeState((prev) => {
      const spec = getTelescopicHandleSpec(sku);
      const targetFin =
        fin && spec.supportedFinishes.includes(fin)
          ? fin
          : spec.supportedFinishes.includes(prev.handleFinishCode)
          ? prev.handleFinishCode
          : spec.supportedFinishes[0] ?? 'BM';
      return {
        ...prev,
        handleSku: sku,
        handleFinishCode: targetFin,
      };
    });
  };

  const activeKitCode =
    state.duty === 'hd-80kg' ? cfg.kitCodes.hd ?? cfg.kitCodes.normal : cfg.kitCodes.normal;
  const activeTrackCode =
    state.duty === 'hd-80kg' ? 'TAV-HD-TT (38×46mm)' : `${cfg.trackProfileCode} (35×35mm)`;
  const slideDirText = state.opening.handleSide === 'right' ? '← Slides Left' : 'Slides Right →';
  const activeWallCfg = state.wallPlacement ?? DEFAULT_WALL_INSTALLATION_CONFIG;

  const updateWallPlacementMode = (nextMode: TProWallPlacementMode) => {
    onChangeState((prev) => ({
      ...prev,
      wallPlacement: {
        ...(prev.wallPlacement ?? DEFAULT_WALL_INSTALLATION_CONFIG),
        mode: nextMode,
      },
    }));
  };

  return (
    <div
      className="space-y-3"
      data-testid="tpro-telescopic-panel-customize"
      data-active-feature={activeFeature}
      data-wall-position={activeWallCfg.mode}
    >
      {/* MANDATORY HARD BLOCKING VALIDATION ALERT (e.g. TAVIC 1+0 > 1000mm panel width) */}
      {dimValidation.blocksConfirmation && (
        <div
          role="alert"
          data-testid="tpro-tavic-panel-blocking-error"
          className="rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-red-900 space-y-2"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <p className="font-bold leading-snug">{dimValidation.blockingReason}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              data-testid="tpro-tavic-panel-fix-1000mm-btn"
              onClick={() =>
                onChangeState((prev) => ({
                  ...prev,
                  opening: { ...prev.opening, widthMm: 1000 },
                }))
              }
              className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-semibold"
            >
              Set Width to 1000 mm
            </button>
            <button
              type="button"
              data-testid="tpro-tavic-panel-fix-1-1-btn"
              onClick={() => updateConfig('1+1')}
              className="px-2.5 py-1 rounded-lg border border-red-300 bg-white text-red-800 text-[11px] font-semibold"
            >
              Switch to 1+1
            </button>
            <button
              type="button"
              data-testid="tpro-tavic-panel-fix-2-0-btn"
              onClick={() => updateConfig('2+0')}
              className="px-2.5 py-1 rounded-lg border border-red-300 bg-white text-red-800 text-[11px] font-semibold"
            >
              Switch to 2+0
            </button>
          </div>
        </div>
      )}

      {/* COMPACT ACTIVE FEATURE STATUS STRIP (Shows only active feature + wall position + live slide readout) */}
      <div className="flex items-center justify-between gap-2 px-1">
        <span
          className="text-xs font-bold text-[#1D1D1F] truncate"
          data-testid="tpro-active-feature-title"
        >
          {FEATURE_DISPLAY_TITLES[activeFeature]}
        </span>
        <span
          data-testid="tpro-active-wall-position-badge"
          className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[10px] font-semibold text-[#0071E3] truncate"
        >
          {getWallPlacementModeLabel(activeWallCfg.mode)}
        </span>
        <span
          className="px-2.5 py-0.5 rounded-full bg-[#F2F2F7] border border-[#E5E5EA] text-[10.5px] font-bold text-[#1D1D1F] shrink-0"
          data-testid="tpro-telescopic-slide-readout"
        >
          Slide: {openPercent}% · {slideDirText}
        </span>
      </div>

      {/* ============================================================
          FEATURE 1: ADJUSTMENT (Room 3D Camera + Opening Perspective)
      ============================================================ */}
      {activeFeature === 'adjustment' && (
        <div className="space-y-3" data-testid="tpro-feature-section-adjustment">
          {/* Room 3D Camera Orbit, Pan, Zoom & Reference Photo Compare */}
          <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="inline-flex rounded-xl bg-[#F5F5F7] p-0.5 border border-[#E5E5EA]">
                <button
                  type="button"
                  onClick={() => onChangeViewMode?.('room')}
                  data-testid="tpro-tavic-room-btn"
                  data-active={viewMode === 'room' ? 'true' : 'false'}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all ${
                    viewMode === 'room'
                      ? 'bg-[#0071E3] text-white shadow-xs'
                      : 'text-[#1D1D1F] hover:bg-white/70'
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  Room 3D
                </button>
                <button
                  type="button"
                  disabled={dimValidation.blocksConfirmation}
                  onClick={() => onChangeViewMode?.('360')}
                  data-testid="tpro-tavic-360-btn"
                  data-active={viewMode === '360' ? 'true' : 'false'}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                    viewMode === '360'
                      ? 'bg-[#1D1D1F] text-white shadow-xs'
                      : 'text-[#1D1D1F] hover:bg-white/70'
                  }`}
                >
                  <Box className="w-3 h-3" />
                  360° Product
                </button>
              </div>

              {viewMode === 'room' && (
                <button
                  type="button"
                  onClick={() => onToggleOriginalReference?.()}
                  data-testid="tpro-original-photo-toggle"
                  data-active={showOriginalReference ? 'true' : 'false'}
                  className={`px-2.5 py-1 rounded-xl border text-[10.5px] font-semibold transition-colors ${
                    showOriginalReference
                      ? 'border-[#0071E3] bg-[#0071E3] text-white'
                      : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                  }`}
                >
                  {showOriginalReference ? 'Showing Original Photo' : 'Original Photo'}
                </button>
              )}
            </div>

            {viewMode === 'room' ? (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onResetRoomOrbit}
                    data-testid="tpro-reset-orbit-btn"
                    className="px-2.5 py-1 rounded-xl border border-[#D6D6D6] bg-white text-[11px] font-semibold text-[#1D1D1F] flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset Room ({roomYawDeg}°)
                  </button>

                  <button
                    type="button"
                    onClick={() => onApplyRoomPreset?.(-28, 6, 1.08, roomPanX, roomPanY)}
                    data-testid="tpro-room-angle-left"
                    className="px-2 py-1 rounded-xl border border-[#D6D6D6] bg-white text-[10.5px] font-semibold text-[#1D1D1F]"
                  >
                    Left Angle
                  </button>
                  <button
                    type="button"
                    onClick={() => onApplyRoomPreset?.(28, 6, 1.08, roomPanX, roomPanY)}
                    data-testid="tpro-room-angle-right"
                    className="px-2 py-1 rounded-xl border border-[#D6D6D6] bg-white text-[10.5px] font-semibold text-[#1D1D1F]"
                  >
                    Right Angle
                  </button>

                  <div className="inline-flex items-center gap-1 ml-auto">
                    <button
                      type="button"
                      aria-label="Zoom out room camera"
                      data-testid="tpro-room-zoom-out"
                      onClick={() =>
                        onApplyRoomPreset?.(
                          roomYawDeg,
                          roomPitchDeg,
                          Math.max(0.72, Number((roomZoom - 0.2).toFixed(2))),
                          roomPanX,
                          roomPanY
                        )
                      }
                      className="p-1 rounded-lg border border-[#D6D6D6] bg-white text-[#1D1D1F]"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Zoom in room camera"
                      data-testid="tpro-room-zoom-in"
                      onClick={() =>
                        onApplyRoomPreset?.(
                          roomYawDeg,
                          roomPitchDeg,
                          Math.min(2.45, Number((roomZoom + 0.2).toFixed(2))),
                          roomPanX,
                          roomPanY
                        )
                      }
                      className="p-1 rounded-lg border border-[#D6D6D6] bg-white text-[#1D1D1F]"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Camera Horizontal / Vertical Pan Pad */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#F0F0F4]">
                  <span className="text-[10px] font-semibold text-[#707070] mr-1">Camera Move:</span>
                  <button
                    type="button"
                    aria-label="Pan camera left"
                    onClick={() => onApplyRoomPreset?.(roomYawDeg, roomPitchDeg, roomZoom, roomPanX - 0.18, roomPanY)}
                    className="p-1 rounded-lg border border-[#D6D6D6] bg-white"
                  >
                    <ArrowLeft className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="Pan camera right"
                    onClick={() => onApplyRoomPreset?.(roomYawDeg, roomPitchDeg, roomZoom, roomPanX + 0.18, roomPanY)}
                    className="p-1 rounded-lg border border-[#D6D6D6] bg-white"
                  >
                    <ArrowRight className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="Pan camera up"
                    onClick={() => onApplyRoomPreset?.(roomYawDeg, roomPitchDeg, roomZoom, roomPanX, roomPanY + 0.16)}
                    className="p-1 rounded-lg border border-[#D6D6D6] bg-white"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="Pan camera down"
                    onClick={() => onApplyRoomPreset?.(roomYawDeg, roomPitchDeg, roomZoom, roomPanX, roomPanY - 0.16)}
                    className="p-1 rounded-lg border border-[#D6D6D6] bg-white"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <span className="ml-auto text-[10px] text-[#707070]">Zoom {roomZoom.toFixed(1)}×</span>
                </div>

                <p className="text-[10px] text-[#707070] leading-tight">
                  Single-photo perspective 3D preview: drag outside the door to orbit, pinch to zoom, or drag a sliding panel along its track.
                </p>
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onApply360Preset?.(0, 3, 1)}
                  data-testid="tpro-tavic-360-front"
                  className="px-2.5 py-1 rounded-xl border border-[#D6D6D6] bg-white text-[11px] font-semibold text-[#1D1D1F]"
                >
                  Front
                </button>
                <button
                  type="button"
                  onClick={() => onApply360Preset?.(62, 6, 1.05)}
                  data-testid="tpro-tavic-360-side"
                  className="px-2.5 py-1 rounded-xl border border-[#D6D6D6] bg-white text-[11px] font-semibold text-[#1D1D1F]"
                >
                  Side
                </button>
                <button
                  type="button"
                  onClick={() => onApply360Preset?.(180, 5, 1)}
                  data-testid="tpro-tavic-360-rear"
                  className="px-2.5 py-1 rounded-xl border border-[#D6D6D6] bg-white text-[11px] font-semibold text-[#1D1D1F]"
                >
                  Rear 180°
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onApply360Preset?.(0, 2, 1);
                    onResetRoomOrbit();
                  }}
                  data-testid="tpro-reset-orbit-btn"
                  className="px-2.5 py-1 rounded-xl border border-[#D6D6D6] bg-white text-[11px] font-semibold text-[#1D1D1F] flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset 360° ({productYawDeg}°)
                </button>
              </div>
            )}
          </div>

          {/* Opening Perspective Alignment & Fine Corner Calibration */}
          <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onRedrawArea}
                data-testid="tpro-redraw-area-btn"
                className="px-2.5 py-1.5 rounded-xl border border-[#D6D6D6] bg-white text-[11px] font-semibold text-[#1D1D1F] flex items-center gap-1"
              >
                <PenTool className="w-3 h-3" />
                Mark Area
              </button>

              <button
                type="button"
                onClick={onToggleEditCorners}
                data-testid="tpro-toggle-corner-edit-btn"
                className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1 ${
                  isEditingCorners
                    ? 'border-[#0071E3] bg-[#0071E3] text-white'
                    : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                }`}
              >
                <Move className="w-3 h-3" />
                {isEditingCorners ? 'Editing Corners' : 'Align Corners'}
              </button>

              {alignment && (
                <button
                  type="button"
                  onClick={onResetAlignment}
                  className="ml-auto px-2.5 py-1.5 rounded-xl border border-[#D6D6D6] bg-white text-[11px] font-semibold text-[#707070]"
                >
                  Reset Align
                </button>
              )}
            </div>

            {alignment?.detectionNote && (
              <p className="text-[10.5px] text-[#55555C] leading-snug bg-[#F5F5F7] rounded-xl px-2.5 py-1.5">
                {alignment.detectionNote}
              </p>
            )}

            {alignment && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#F0F0F4]">
                {!alignment.confirmed && (
                  <button
                    type="button"
                    onClick={onConfirmAlignment}
                    data-testid="tpro-confirm-alignment-btn"
                    className="px-2.5 py-1 rounded-lg bg-[#30D158] text-white text-[10.5px] font-bold"
                  >
                    Confirm Placement
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onChangeAlignment({
                      ...alignment,
                      offsetX: Number((alignment.offsetX - 0.015).toFixed(3)),
                    })
                  }
                  className="px-2 py-1 rounded-lg border border-[#D6D6D6] bg-white text-[10px] font-semibold"
                >
                  ← Move
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeAlignment({
                      ...alignment,
                      offsetX: Number((alignment.offsetX + 0.015).toFixed(3)),
                    })
                  }
                  className="px-2 py-1 rounded-lg border border-[#D6D6D6] bg-white text-[10px] font-semibold"
                >
                  Move →
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeAlignment({
                      ...alignment,
                      offsetY: Number((alignment.offsetY - 0.015).toFixed(3)),
                    })
                  }
                  className="px-2 py-1 rounded-lg border border-[#D6D6D6] bg-white text-[10px] font-semibold"
                >
                  ↑ Up
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeAlignment({
                      ...alignment,
                      offsetY: Number((alignment.offsetY + 0.015).toFixed(3)),
                    })
                  }
                  className="px-2 py-1 rounded-lg border border-[#D6D6D6] bg-white text-[10px] font-semibold"
                >
                  ↓ Down
                </button>
              </div>
            )}
          </div>

          {/* Wall Installation Position Switcher (Preserves Opening Drawing & Config) */}
          <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#707070]">
                Installation Wall Position
              </span>
              <span className="text-[10px] font-semibold text-[#0071E3]">
                {getWallPlacementModeLabel(activeWallCfg.mode)}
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
                  data-selected={activeWallCfg.mode === opt.id ? 'true' : 'false'}
                  onClick={() => updateWallPlacementMode(opt.id)}
                  className={`py-1.5 px-1.5 rounded-xl border text-[10.5px] font-semibold transition-all ${
                    activeWallCfg.mode === opt.id
                      ? 'border-[#0071E3] bg-blue-50 text-[#0071E3] ring-1 ring-[#0071E3]'
                      : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1 text-[10.5px]">
              <label className="flex items-center justify-between gap-1.5 bg-[#F5F5F7] rounded-xl px-2.5 py-1.5">
                <span className="text-[#55555C] font-medium">Wall (mm)</span>
                <input
                  type="number"
                  min={60}
                  max={600}
                  placeholder="Est."
                  data-testid="tpro-studio-wall-thickness-input"
                  value={activeWallCfg.wallThicknessMm ?? ''}
                  onChange={(e) => {
                    const v = e.target.value.trim();
                    const num = v ? Math.max(60, Math.min(600, Number(v) || 150)) : null;
                    onChangeState((prev) => ({
                      ...prev,
                      wallPlacement: {
                        ...(prev.wallPlacement ?? DEFAULT_WALL_INSTALLATION_CONFIG),
                        wallThicknessMm: num,
                        wallThicknessIsAssumed: num === null,
                      },
                    }));
                  }}
                  className="w-14 px-1.5 py-0.5 rounded-md border border-[#D6D6D6] bg-white text-right font-semibold"
                />
              </label>
              <label className="flex items-center justify-between gap-1.5 bg-[#F5F5F7] rounded-xl px-2.5 py-1.5">
                <span className="text-[#55555C] font-medium">Depth (mm)</span>
                <input
                  type="number"
                  min={-100}
                  max={100}
                  step={5}
                  data-testid="tpro-studio-wall-depth-offset-input"
                  value={activeWallCfg.manualDepthOffsetMm}
                  onChange={(e) => {
                    const num = Math.max(-100, Math.min(100, Number(e.target.value) || 0));
                    onChangeState((prev) => ({
                      ...prev,
                      wallPlacement: {
                        ...(prev.wallPlacement ?? DEFAULT_WALL_INSTALLATION_CONFIG),
                        manualDepthOffsetMm: num,
                      },
                    }));
                  }}
                  className="w-14 px-1.5 py-0.5 rounded-md border border-[#D6D6D6] bg-white text-right font-semibold"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          FEATURE 2: GLASS OPTIONS (5–10mm per TAVIC PDF p.5)
      ============================================================ */}
      {activeFeature === 'glass' && (
        <div className="space-y-3" data-testid="tpro-feature-section-glass">
          <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#707070]">
                Glass Options (5–10mm · PDF p.5)
              </span>
              <span className="text-[10px] font-semibold text-[#0071E3]">
                {activeGlass.name}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {TAVIC_GLASS_OPTIONS.map((g) => {
                const active = g.id === state.glassTypeId;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() =>
                      onChangeState((prev) => ({
                        ...prev,
                        glassTypeId: g.id as TelescopicGlassTypeId,
                      }))
                    }
                    data-testid={`tpro-tavic-glass-${g.id}`}
                    data-selected={active ? 'true' : 'false'}
                    className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2 ${
                      active
                        ? 'border-[#0071E3] bg-blue-50/70 ring-1 ring-[#0071E3]'
                        : 'border-[#DCDCE2] bg-white'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-md border border-black/15 shrink-0"
                      style={{ backgroundColor: g.tintHex }}
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#1D1D1F] truncate">{g.name}</p>
                      <p className="text-[9.5px] text-[#707070] truncate">{g.thicknessNote}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          FEATURE 3: PROFILE / FINISH (BM / BG / RG / GRY / CHM)
      ============================================================ */}
      {activeFeature === 'profile-finish' && (
        <div className="space-y-3" data-testid="tpro-feature-section-profile-finish">
          <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#707070]">
                Profile Finish ({activeSwatch.code} · {activeSwatch.name})
              </span>
              <span className="text-[10px] font-semibold text-[#0071E3]">{activeTrackCode}</span>
            </div>

            <div className="flex flex-wrap gap-2">
              {supportedFinishes.map((sw) => {
                const active = sw.code === state.finishCode;
                return (
                  <button
                    key={sw.code}
                    type="button"
                    onClick={() => onChangeState((prev) => ({ ...prev, finishCode: sw.code }))}
                    data-testid={`tpro-tavic-finish-${sw.code}`}
                    data-selected={active ? 'true' : 'false'}
                    className={`px-3 py-2 rounded-xl border text-[11px] font-semibold flex items-center gap-2 transition-all ${
                      active
                        ? 'border-[#0071E3] bg-blue-50/70 ring-1 ring-[#0071E3] text-[#1D1D1F]'
                        : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: sw.primaryHex }}
                    />
                    <span>
                      {sw.name} ({sw.code})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E2E7] bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setShowMissingSpecs((v) => !v)}
              className="w-full px-3 py-2.5 flex items-center justify-between text-[11px] font-semibold text-[#55555C]"
            >
              <span>Catalogue Extrusion Codes & Profile Sections</span>
              {showMissingSpecs ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
            {showMissingSpecs && (
              <div className="px-3 pb-3 space-y-1.5 text-[10px] text-[#55555C] border-t border-[#F0F0F4] pt-2">
                <p>
                  <strong>Extrusions (PDF p.8):</strong> TAV-VDP-35 (35×16mm stile/rail),
                  TAV-VDP-35-HK (42×16mm interlock, 4.85mm hook), TAV-HDP-35 (35×30mm jamb),
                  TAV-TT (35×35mm) / TAV-HD-TT (38×46mm), TAV-35-L-CNTR corner joint.
                </p>
                {[...cfg.missingSpecifications, ...activeHandle.missingSpecifications].map(
                  (note, idx) => (
                    <p key={idx}>• {note}</p>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================
          FEATURE 4: CONFIGURATION (1+0..4+1, Direction, Duty, Summary)
      ============================================================ */}
      {activeFeature === 'configuration' && (
        <div className="space-y-3" data-testid="tpro-feature-section-configuration">
          {/* Selected System Summary */}
          <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 flex items-start gap-3">
            <img
              src={cfg.thumbnail}
              alt={cfg.catalogueCode}
              className="w-20 h-16 rounded-xl object-contain bg-[#ECEAE6] border border-[#E2E2E7] shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-xs font-bold text-[#1D1D1F] leading-snug">
                {cfg.catalogueCode} — {cfg.label}
              </p>
              <p className="text-[11px] font-semibold text-[#0071E3]">
                Kit: {activeKitCode} · {cfg.trackCount} {cfg.trackCount === 1 ? 'Track' : 'Tracks'} · {activeTrackCode}
              </p>
              <p className="text-[10px] text-[#55555C]">
                Finish: {activeSwatch.name} ({activeSwatch.code}) · Handle: {activeHandle.sku} ({state.handleFinishCode}) · Opening: {state.opening.widthMm}×{state.opening.heightMm}mm ({dimValidation.estimatedPanelWidthMm}mm/panel) · {getWallPlacementModeLabel(activeWallCfg.mode)}
              </p>
              <p className="text-[9.5px] text-[#707070] leading-tight">
                {dimValidation.perConfigLimitNote}
              </p>
              {dimValidation.warnings.length > 0 && !dimValidation.blocksConfirmation && (
                <p className="text-[10px] font-medium text-amber-800 bg-amber-50 rounded-md px-2 py-0.5 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>{dimValidation.warnings[0]}</span>
                </p>
              )}
            </div>
          </div>

          {/* Opening Width/Height Quick Calibration (Enforces 1+0 <= 1000mm without silent shrinkage) */}
          <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#707070]">
                Opening Dimensions (mm)
              </span>
              <span className="text-[10px] font-semibold text-[#55555C]">
                Panel ~{dimValidation.estimatedPanelWidthMm} mm wide
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="flex items-center justify-between gap-2 bg-[#F5F5F7] rounded-xl px-2.5 py-1.5">
                <span className="text-[11px] font-semibold text-[#55555C]">Width</span>
                <input
                  type="number"
                  min={500}
                  max={4800}
                  step={50}
                  data-testid="tpro-tavic-studio-width-input"
                  value={state.opening.widthMm}
                  onChange={(e) => {
                    const nextW = Math.max(400, Math.min(4800, Number(e.target.value) || 1000));
                    onChangeState((prev) => ({
                      ...prev,
                      opening: { ...prev.opening, widthMm: nextW },
                    }));
                  }}
                  className="w-20 px-2 py-1 rounded-lg border border-[#D6D6D6] bg-white text-right font-bold text-xs"
                />
              </label>
              <label className="flex items-center justify-between gap-2 bg-[#F5F5F7] rounded-xl px-2.5 py-1.5">
                <span className="text-[11px] font-semibold text-[#55555C]">Height</span>
                <input
                  type="number"
                  min={1800}
                  max={3200}
                  step={50}
                  data-testid="tpro-tavic-studio-height-input"
                  value={state.opening.heightMm}
                  onChange={(e) => {
                    const nextH = Math.max(1500, Math.min(3500, Number(e.target.value) || 2400));
                    onChangeState((prev) => ({
                      ...prev,
                      opening: { ...prev.opening, heightMm: nextH },
                    }));
                  }}
                  className="w-20 px-2 py-1 rounded-lg border border-[#D6D6D6] bg-white text-right font-bold text-xs"
                />
              </label>
            </div>
          </div>

          {/* 8 Catalogue Configurations */}
          <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#707070]">
                Configuration (TAVIC PDF p.5)
              </p>
              <span className="text-[10px] font-semibold text-[#0071E3]">{cfg.catalogueCode}</span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {TAVIC_TELESCOPIC_CONFIGS.map((item) => {
                const active = item.id === state.configId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => updateConfig(item.id)}
                    data-testid={`tpro-panel-tavic-config-${item.id}`}
                    data-selected={active ? 'true' : 'false'}
                    className={`rounded-xl border p-1.5 text-center transition-all ${
                      active
                        ? 'border-[#0071E3] bg-blue-50/70 ring-1 ring-[#0071E3]'
                        : 'border-[#DCDCE2] bg-white hover:border-[#0071E3]'
                    }`}
                  >
                    <img
                      src={item.thumbnail}
                      alt={item.catalogueCode}
                      className="w-full h-11 object-contain rounded-md bg-[#ECEAE6]"
                    />
                    <p className="text-[10px] font-bold text-[#1D1D1F] mt-1">{item.id}</p>
                    <p className="text-[9px] text-[#707070] truncate">
                      {item.slidingPanelCount}+{item.fixedPanelCount} ({item.trackCount}T)
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Slide Direction & Track Grade */}
          <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <span className="text-[10px] font-semibold text-[#707070]">
                  Handle & Slide Direction
                </span>
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { side: 'left' as TelescopicHandleSide, label: 'H-Left →' },
                      { side: 'right' as TelescopicHandleSide, label: '← H-Right' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.side}
                      type="button"
                      onClick={() =>
                        onChangeState((prev) => ({
                          ...prev,
                          opening: {
                            ...prev.opening,
                            handleSide: opt.side,
                            directionConfirmedByUser: true,
                          },
                        }))
                      }
                      data-testid={`tpro-tavic-panel-dir-${opt.side}`}
                      className={`py-1.5 px-1 rounded-lg border text-[10px] font-semibold ${
                        state.opening.handleSide === opt.side
                          ? 'border-[#0071E3] bg-blue-50 text-[#0071E3]'
                          : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-semibold text-[#707070]">Weight / Track Grade</span>
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'normal-60kg' as TelescopicDutyGrade, label: 'Normal 60kg' },
                      { id: 'hd-80kg' as TelescopicDutyGrade, label: 'HD 80kg' },
                    ] as const
                  ).map((d) => {
                    const ok = cfg.supportedDuties.includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        disabled={!ok}
                        onClick={() => updateDuty(d.id)}
                        data-testid={`tpro-tavic-panel-duty-${d.id}`}
                        className={`py-1.5 px-1 rounded-lg border text-[10px] font-semibold ${
                          !ok
                            ? 'border-[#ECECEE] bg-[#F5F5F7] text-[#9A9AA0] cursor-not-allowed'
                            : state.duty === d.id
                            ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
                            : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          FEATURE 5: HANDLES & LOCK (TAV-HL-35 / TAV-H-35 / TAV-STH + Key Lock)
      ============================================================ */}
      {activeFeature === 'handles' && (
        <div
          className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-2.5"
          data-testid="tpro-feature-section-handles"
        >
          <div className="flex items-center justify-between gap-2" data-testid="tpro-tavic-handles-section">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#707070]">
              Sliding Handle ({activeHandle.sku} · {state.handleFinishCode})
            </span>
          </div>

          <div className="space-y-2">
            {TAVIC_HANDLES.map((h) => {
              const selected = h.sku === state.handleSku;
              return (
                <div
                  key={h.sku}
                  data-testid={`tpro-tavic-handle-card-${h.sku}`}
                  data-selected={selected ? 'true' : 'false'}
                  className={`rounded-xl border p-2.5 space-y-2 transition-all ${
                    selected
                      ? 'border-[#0071E3] bg-blue-50/40 ring-1 ring-[#0071E3]'
                      : 'border-[#DCDCE2] bg-[#FAFAFC]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => updateHandle(h.sku)}
                    className="w-full flex items-center gap-2.5 text-left"
                  >
                    <div className="w-12 h-12 rounded-lg bg-white border border-[#E6E6EB] p-1 flex items-center justify-center shrink-0">
                      <img
                        src={h.thumbnail}
                        alt={`${h.sku} ${h.name}`}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-[#1D1D1F]">
                          {h.sku} — {h.name}
                        </span>
                        {selected && (
                          <span className="w-4 h-4 rounded-full bg-[#0071E3] text-white flex items-center justify-center shrink-0">
                            <Check className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-[#707070] leading-tight mt-0.5">
                        {h.specificationNote}
                      </p>
                    </div>
                  </button>

                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {h.supportedFinishes.map((finCode) => {
                      const sw = getTelescopicFinishSwatch(finCode);
                      const finActive = selected && state.handleFinishCode === finCode;
                      return (
                        <button
                          key={`${h.sku}-${finCode}`}
                          type="button"
                          onClick={() => updateHandle(h.sku, finCode)}
                          data-testid={`tpro-tavic-handle-${h.sku}-${finCode}`}
                          className={`px-2 py-0.5 rounded-lg border text-[10px] font-semibold flex items-center gap-1 ${
                            finActive
                              ? 'border-[#0071E3] bg-[#0071E3] text-white'
                              : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/20"
                            style={{ backgroundColor: sw.primaryHex }}
                          />
                          {finCode}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onChangeState((prev) => ({ ...prev, includeLock: !prev.includeLock }))}
            data-testid="tpro-tavic-lock-toggle"
            className={`w-full py-2 px-3 rounded-xl border text-left text-xs font-semibold flex items-center justify-between ${
              state.includeLock
                ? 'border-[#0071E3] bg-blue-50 text-[#0071E3]'
                : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
            }`}
          >
            <span className="flex items-center gap-2">
              <Lock className="w-3.5 h-3.5" />
              Sliding Lock with Key (TAV-SDL-35-S · PDF p.8)
            </span>
            <span className="text-[11px]">{state.includeLock ? 'Included' : 'Optional'}</span>
          </button>
        </div>
      )}

      {/* ============================================================
          FEATURE 6: 360° PRODUCT VIEW (Isolated Product Showcase Controls)
      ============================================================ */}
      {activeFeature === 'view-360' && (
        <div
          className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-2.5"
          data-testid="tpro-feature-section-view-360"
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="inline-flex rounded-xl bg-[#F5F5F7] p-0.5 border border-[#E5E5EA]">
              <button
                type="button"
                onClick={() => onChangeViewMode?.('room')}
                data-testid="tpro-tavic-room-btn"
                data-active={viewMode === 'room' ? 'true' : 'false'}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all ${
                  viewMode === 'room'
                    ? 'bg-[#0071E3] text-white shadow-xs'
                    : 'text-[#1D1D1F] hover:bg-white/70'
                }`}
              >
                <Eye className="w-3 h-3" />
                Room 3D
              </button>
              <button
                type="button"
                onClick={() => onChangeViewMode?.('360')}
                data-testid="tpro-tavic-360-btn"
                data-active={viewMode === '360' ? 'true' : 'false'}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all ${
                  viewMode === '360'
                    ? 'bg-[#1D1D1F] text-white shadow-xs'
                    : 'text-[#1D1D1F] hover:bg-white/70'
                }`}
              >
                <Box className="w-3 h-3" />
                360° Product
              </button>
            </div>

            <span className="text-[10.5px] font-semibold text-[#55555C]">
              Angle {productYawDeg}° · {productZoom.toFixed(1)}×
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onChangeViewMode?.('360');
                onApply360Preset?.(0, 3, 1);
              }}
              data-testid="tpro-tavic-360-front"
              className="px-2.5 py-1.5 rounded-xl border border-[#D6D6D6] bg-white text-[11px] font-semibold text-[#1D1D1F]"
            >
              Front
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeViewMode?.('360');
                onApply360Preset?.(62, 6, 1.05);
              }}
              data-testid="tpro-tavic-360-side"
              className="px-2.5 py-1.5 rounded-xl border border-[#D6D6D6] bg-white text-[11px] font-semibold text-[#1D1D1F]"
            >
              Side
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeViewMode?.('360');
                onApply360Preset?.(180, 5, 1);
              }}
              data-testid="tpro-tavic-360-rear"
              className="px-2.5 py-1.5 rounded-xl border border-[#D6D6D6] bg-white text-[11px] font-semibold text-[#1D1D1F]"
            >
              Rear 180°
            </button>
            <button
              type="button"
              onClick={() => {
                onApply360Preset?.(0, 2, 1);
                onResetRoomOrbit();
              }}
              data-testid="tpro-reset-orbit-btn"
              className="px-2.5 py-1.5 rounded-xl border border-[#D6D6D6] bg-white text-[11px] font-semibold text-[#1D1D1F] flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              Reset 360° ({productYawDeg}°)
            </button>

            <div className="inline-flex items-center gap-1 ml-auto">
              <button
                type="button"
                aria-label="Zoom out 360 product view"
                data-testid="tpro-tavic-360-zoom-out"
                onClick={() =>
                  onApply360Preset?.(
                    productYawDeg,
                    4,
                    Math.max(0.65, Number((productZoom - 0.2).toFixed(2)))
                  )
                }
                className="p-1.5 rounded-lg border border-[#D6D6D6] bg-white text-[#1D1D1F]"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Zoom in 360 product view"
                data-testid="tpro-tavic-360-zoom-in"
                onClick={() =>
                  onApply360Preset?.(
                    productYawDeg,
                    4,
                    Math.min(2.35, Number((productZoom + 0.2).toFixed(2)))
                  )
                }
                className="p-1.5 rounded-lg border border-[#D6D6D6] bg-white text-[#1D1D1F]"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <p className="text-[10px] text-[#707070] leading-tight">
            Drag anywhere outside sliding panels to inspect all 360° sides & extrusions; drag any panel to test telescopic sliding.
          </p>
        </div>
      )}
    </div>
  );
};
