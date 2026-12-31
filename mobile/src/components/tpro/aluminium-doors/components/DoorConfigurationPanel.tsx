import React, { useMemo, useState } from 'react';
import { Check, DoorOpen, Eye, Move, PenTool, RotateCcw, Sliders } from 'lucide-react';
import { getDesignsForCategoryMode } from '../data/aluminiumDoorCatalog';
import { mmToFeetInchesText } from '../data/aluminiumDoorDimensions';
import { getFinishSwatch, TRILLIONS_FINISH_SWATCHES } from '../data/aluminiumDoorFinishes';
import {
  getHardwareFinishHex,
  resolveHingeCompatibleOptions,
  TRILLIONS_HANDLES,
} from '../data/aluminiumDoorHardware';
import { validateDoorSelection } from '../data/aluminiumDoorValidation';
import type {
  OpeningDimensionInput,
  TrillionsDoorDesignRecord,
  TrillionsHingeSide,
  TrillionsOpeningDirection,
  TrillionsProfileCode,
  TrillionsProfileSpec,
} from '../data/aluminiumDoorTypes';
import type { StudioInteractionMode } from '../scene/DoorInteractionController';
import type { TProDoorAlignment } from '../utils/doorPerspectiveAligner';
import type { TProWallInstallationConfig, TProWallPlacementMode } from '../../tproTypes';
import {
  DEFAULT_WALL_INSTALLATION_CONFIG,
  getWallPlacementModeLabel,
} from '../../utils/wallPlacementMath';

interface DoorConfigurationPanelProps {
  design: TrillionsDoorDesignRecord;
  profile: TrillionsProfileSpec;
  finishCode: string;
  handleSku: string;
  handleFinishCode: string;
  hingeSku: string;
  hingeFinishCode: string;
  dimensions: OpeningDimensionInput;
  wallPlacement?: TProWallInstallationConfig;
  onChangeWallPlacement?: (cfg: TProWallInstallationConfig) => void;
  interactionMode: StudioInteractionMode;
  leftOpen: boolean;
  rightOpen: boolean;
  orbitYawDeg: number;
  roomYawDeg?: number;
  alignment?: TProDoorAlignment | null;
  isEditingCorners?: boolean;
  onChangeAlignment?: (next: TProDoorAlignment) => void;
  onResetAlignment?: () => void;
  onConfirmAlignment?: () => void;
  onToggleEditCorners?: () => void;
  onChangeDoorType?: (doubleMode: boolean) => void;
  onChangeDesign: (design: TrillionsDoorDesignRecord) => void;
  onChangeProfile: (code: TrillionsProfileCode) => void;
  onChangeFinishCode: (code: string) => void;
  onChangeHandle: (sku: string, finish: string) => void;
  onChangeHinge: (sku: string, finish: string) => void;
  onChangeDirection: (dir: TrillionsOpeningDirection) => void;
  onChangeHingeSide: (side: TrillionsHingeSide) => void;
  onChangeInteractionMode: (mode: StudioInteractionMode) => void;
  onToggleLeft: () => void;
  onToggleRight: () => void;
  onToggleBoth: () => void;
  onResetOrbit: () => void;
  onRedrawArea: () => void;
  onChangeDimensionsStep: () => void;
}

export const DoorConfigurationPanel: React.FC<DoorConfigurationPanelProps> = ({
  design,
  profile,
  finishCode,
  handleSku,
  handleFinishCode,
  hingeSku,
  hingeFinishCode,
  dimensions,
  wallPlacement = DEFAULT_WALL_INSTALLATION_CONFIG,
  onChangeWallPlacement,
  interactionMode,
  leftOpen,
  rightOpen,
  orbitYawDeg,
  roomYawDeg = 0,
  alignment = null,
  isEditingCorners = false,
  onChangeAlignment,
  onResetAlignment,
  onConfirmAlignment,
  onToggleEditCorners,
  onChangeDoorType,
  onChangeDesign,
  onChangeProfile,
  onChangeFinishCode,
  onChangeHandle,
  onChangeHinge,
  onChangeDirection,
  onChangeHingeSide,
  onChangeInteractionMode,
  onToggleLeft,
  onToggleRight,
  onToggleBoth,
  onResetOrbit,
  onRedrawArea,
  onChangeDimensionsStep,
}) => {
  const [showMissingSpecs, setShowMissingSpecs] = useState(false);
  const [showAlignDrawer, setShowAlignDrawer] = useState(false);

  const compatibleDesigns = useMemo(
    () => getDesignsForCategoryMode(design.isDoubleDoor),
    [design.isDoubleDoor]
  );

  const validation = useMemo(
    () => validateDoorSelection(dimensions, design.isDoubleDoor, design),
    [design, dimensions]
  );

  const supportedFinishes = useMemo(
    () =>
      TRILLIONS_FINISH_SWATCHES.filter((sw) =>
        design.supportedFinishCodes.includes(sw.code)
      ),
    [design.supportedFinishCodes]
  );

  const currentHandleSpec = useMemo(
    () => TRILLIONS_HANDLES.find((h) => h.sku === handleSku) ?? TRILLIONS_HANDLES[0],
    [handleSku]
  );

  const compatibleHinges = useMemo(
    () => resolveHingeCompatibleOptions(profile.hingeCodes),
    [profile.hingeCodes]
  );

  const currentHingeSpec = useMemo(
    () =>
      compatibleHinges.find((h) => h.sku === hingeSku) ??
      compatibleHinges[0] ??
      resolveHingeCompatibleOptions(['TA-3DCH'])[0],
    [compatibleHinges, hingeSku]
  );

  const activeSwatch = getFinishSwatch(finishCode);
  const bothOpen = design.isDoubleDoor ? leftOpen && rightOpen : leftOpen;

  return (
    <div className="space-y-3" data-testid="tpro-panel-customize">
      {/* INTERACTION MODE & DOOR SHUTTER CONTROLS (strictly below 3D viewport) */}
      <div className="rounded-2xl border border-[#E2E2E7] bg-white p-2.5 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Room Placement vs Product-Only 360 Inspection Toggle */}
          <div className="inline-flex rounded-xl bg-[#F5F5F7] p-0.5 border border-[#E5E5EA]">
            {(
              [
                { id: 'room-placement', label: 'Room Mode' },
                { id: 'inspection', label: '360° Inspect' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeInteractionMode(m.id)}
                data-testid={`tpro-mode-${m.id}`}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                  interactionMode === m.id
                    ? 'bg-[#1D1D1F] text-white'
                    : 'text-[#707070] hover:text-[#1D1D1F]'
                }`}
              >
                <Eye className="w-3 h-3" />
                {m.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onResetOrbit}
            data-testid="tpro-reset-orbit-btn"
            className="px-2.5 py-1.5 rounded-xl border border-[#D6D6D6] bg-white text-[11px] font-semibold text-[#1D1D1F] flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            Reset View ({interactionMode === 'inspection' ? orbitYawDeg : roomYawDeg || orbitYawDeg}°)
          </button>

          <button
            type="button"
            onClick={onRedrawArea}
            data-testid="tpro-redraw-area-btn"
            className="px-2.5 py-1.5 rounded-xl border border-[#D6D6D6] bg-white text-[11px] font-semibold text-[#1D1D1F] flex items-center gap-1"
          >
            <PenTool className="w-3 h-3" />
            Mark Area
          </button>

          {/* Compact Inside / Outside Swing Selector right next to Mark Area */}
          <div
            className="inline-flex rounded-xl bg-[#F5F5F7] p-0.5 border border-[#E5E5EA]"
            role="group"
            aria-label="Door opening direction"
          >
            {(['inside', 'outside'] as readonly TrillionsOpeningDirection[]).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => onChangeDirection(dir)}
                data-testid={`tpro-quick-dir-${dir}`}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold capitalize transition-colors ${
                  dimensions.openingDirection === dir
                    ? 'bg-[#0071E3] text-white'
                    : 'text-[#55555C] hover:text-[#1D1D1F]'
                }`}
              >
                {dir}
              </button>
            ))}
          </div>

          {!design.isDoubleDoor && (
            <div
              className="inline-flex rounded-xl bg-[#F5F5F7] p-0.5 border border-[#E5E5EA]"
              role="group"
              aria-label="Door hinge hand"
            >
              {(['left', 'right'] as readonly TrillionsHingeSide[]).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => onChangeHingeSide(side)}
                  data-testid={`tpro-quick-hinge-${side}`}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold capitalize transition-colors ${
                    dimensions.hingeSide === side
                      ? 'bg-[#1D1D1F] text-white'
                      : 'text-[#55555C] hover:text-[#1D1D1F]'
                  }`}
                >
                  {side === 'left' ? 'L-Hand' : 'R-Hand'}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Single / Double Shutter Animation Controls */}
        {!design.isDoubleDoor ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleLeft}
              data-testid="tpro-toggle-door-btn"
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                leftOpen
                  ? 'bg-[#1D1D1F] text-white'
                  : 'bg-[#0071E3] text-white hover:bg-[#0066CC]'
              }`}
            >
              <DoorOpen className="w-3.5 h-3.5" />
              {leftOpen ? 'Close Door' : 'Open Door'}
            </button>
            <button
              type="button"
              onClick={onChangeDimensionsStep}
              className="px-3 py-2 rounded-xl border border-[#D6D6D6] bg-white text-[11px] font-semibold text-[#1D1D1F]"
            >
              {dimensions.widthMm}×{dimensions.heightMm} mm
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={onToggleLeft}
              data-testid="tpro-toggle-left-shutter-btn"
              className={`py-1.5 px-2 rounded-xl text-[11px] font-semibold border transition-colors ${
                leftOpen
                  ? 'bg-[#1D1D1F] text-white border-[#1D1D1F]'
                  : 'bg-white text-[#1D1D1F] border-[#D6D6D6]'
              }`}
            >
              {leftOpen ? 'Close Left' : 'Open Left'}
            </button>
            <button
              type="button"
              onClick={onToggleRight}
              data-testid="tpro-toggle-right-shutter-btn"
              className={`py-1.5 px-2 rounded-xl text-[11px] font-semibold border transition-colors ${
                rightOpen
                  ? 'bg-[#1D1D1F] text-white border-[#1D1D1F]'
                  : 'bg-white text-[#1D1D1F] border-[#D6D6D6]'
              }`}
            >
              {rightOpen ? 'Close Right' : 'Open Right'}
            </button>
            <button
              type="button"
              onClick={onToggleBoth}
              data-testid="tpro-toggle-door-btn"
              className={`py-1.5 px-2 rounded-xl text-[11px] font-semibold transition-colors ${
                bothOpen
                  ? 'bg-[#1D1D1F] text-white'
                  : 'bg-[#0071E3] text-white'
              }`}
            >
              {bothOpen ? 'Close Both' : 'Open Both'}
            </button>
          </div>
        )}
      </div>

      {/* SELECTED PRODUCT SUMMARY CARD */}
      <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 flex items-start gap-3">
        <img
          src={design.referenceThumbnail}
          alt={design.productName}
          className="w-14 h-20 rounded-xl object-contain bg-[#F5F5F7] border border-[#EAEAEF] shrink-0 p-0.5"
        />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-bold text-[#1D1D1F] leading-snug">
              {design.productName}
            </p>
            {finishCode !== design.defaultFinishCode && (
              <button
                type="button"
                onClick={() => onChangeFinishCode(design.defaultFinishCode)}
                data-testid="tpro-restore-original-finish-btn"
                className="shrink-0 text-[10px] font-semibold text-[#0071E3] hover:underline"
              >
                Original Finish
              </button>
            )}
          </div>
          <p className="text-[11px] font-semibold text-[#0071E3]">
            {design.productCode} · Series {profile.profileCode} (p.{profile.sourcePage})
          </p>
          <p className="text-[11px] text-[#707070]">
            Leaf {profile.doorLeafThicknessMm}mm · Frame {profile.frameSizeMm}mm ({profile.frameTypeLabel}) · {mmToFeetInchesText(dimensions.widthMm)} × {mmToFeetInchesText(dimensions.heightMm)}
          </p>
          <p className="text-[10px] font-medium text-[#55555C]">
            Handle: <span className="font-bold text-[#1D1D1F]">{currentHandleSpec.sku}</span> ({handleFinishCode}) · Opening: {design.isDoubleDoor ? 'Double' : dimensions.hingeSide === 'left' ? 'Left-Hand' : 'Right-Hand'} {dimensions.openingDirection}
          </p>
          {design.isDoubleDoor && (
            <p className="text-[10px] font-medium text-amber-800 bg-amber-50 rounded-md px-2 py-0.5 inline-block">
              Double Door max dimensions NOT SPECIFIED in PDF — confirmation required
            </p>
          )}
        </div>
      </div>

      {/* DESIGN SWITCHER STRIP + SINGLE/DOUBLE DOOR SWITCH */}
      <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#707070]">
            Catalogue Designs ({design.isDoubleDoor ? 'Double Door' : 'Single Door'})
          </p>
          {onChangeDoorType && (
            <div className="inline-flex rounded-lg bg-[#F5F5F7] p-0.5 border border-[#E5E5EA]">
              <button
                type="button"
                onClick={() => onChangeDoorType(false)}
                data-testid="tpro-studio-type-single"
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                  !design.isDoubleDoor ? 'bg-[#0071E3] text-white' : 'text-[#55555C]'
                }`}
              >
                Single
              </button>
              <button
                type="button"
                onClick={() => onChangeDoorType(true)}
                data-testid="tpro-studio-type-double"
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                  design.isDoubleDoor ? 'bg-[#0071E3] text-white' : 'text-[#55555C]'
                }`}
              >
                Double
              </button>
            </div>
          )}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {compatibleDesigns.map((d) => {
            const active = d.productId === design.productId;
            return (
              <button
                key={d.productId}
                type="button"
                onClick={() => onChangeDesign(d)}
                data-testid={`tpro-quick-design-${d.productId}`}
                className={`shrink-0 w-[88px] rounded-xl border p-1.5 text-center transition-all ${
                  active
                    ? 'border-[#0071E3] bg-blue-50/70'
                    : 'border-[#D6D6D6] bg-white'
                }`}
              >
                <img
                  src={d.referenceThumbnail}
                  alt={d.productName}
                  className="w-full h-16 object-contain rounded-lg bg-[#F5F5F7]"
                />
                <p className="text-[10px] font-bold text-[#1D1D1F] truncate mt-1">
                  {d.productCode}
                </p>
                <p className="text-[9px] text-[#707070] truncate">
                  {d.uploadedReferenceFileName
                    ? d.uploadedReferenceFileName.replace('.png', '')
                    : `p.${d.sourcePage}`}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* COMPATIBLE CATALOGUE PROFILES */}
      <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#707070]">
          Profile Series (Leaf / Frame / Skin)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {validation.compatibleProfiles.map(({ profile: p, compatible, reasons }) => {
            const active = p.profileCode === profile.profileCode;
            return (
              <button
                key={p.profileCode}
                type="button"
                disabled={!compatible}
                onClick={() => {
                  if (compatible) onChangeProfile(p.profileCode);
                }}
                data-testid={`tpro-profile-btn-${p.profileCode}`}
                className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                  !compatible
                    ? 'border-[#E8E8ED] bg-[#F5F5F7] text-[#8E8E93] opacity-70 cursor-not-allowed'
                    : active
                    ? 'border-[#0071E3] bg-blue-50 text-[#1D1D1F]'
                    : 'border-[#D6D6D6] bg-white hover:bg-[#F5F5F7]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold">{p.profileCode}</span>
                  <span className="text-[10px] text-[#707070]">
                    {p.doorLeafThicknessMm}mm / {p.frameSizeMm}mm
                  </span>
                </div>
                <p className="text-[10px] text-[#707070] truncate mt-0.5">
                  {compatible ? `${p.doorSkinOptions.join(' · ')} (${p.application})` : reasons[0]}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* PAGE 7 CATALOGUE FINISH SWATCHES */}
      <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#707070]">
            Catalogue Finishes (p. 7) · {activeSwatch.code}
          </p>
          <span className="text-[10px] text-[#707070]">
            {design.frameFinishMode === 'black-fixed' || activeSwatch.frameRule === 'black-frame-only'
              ? 'Black Frame'
              : 'Matching Frame'}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {supportedFinishes.map((sw) => {
            const active = sw.code === finishCode;
            return (
              <button
                key={sw.code}
                type="button"
                onClick={() => onChangeFinishCode(sw.code)}
                data-testid={`tpro-finish-${sw.code}`}
                className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'border-[#0071E3] bg-blue-50 text-[#0071E3]'
                    : 'border-[#D6D6D6] bg-white text-[#1D1D1F] hover:bg-[#F5F5F7]'
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border border-black/25 shrink-0"
                  style={{ backgroundColor: sw.primaryHex }}
                />
                <span>{sw.code}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* PERSPECTIVE & MANUAL ALIGNMENT BAR (Room Mode only) */}
      {interactionMode === 'room-placement' && alignment && onChangeAlignment && (
        <div
          className="rounded-2xl border border-[#E2E2E7] bg-white p-2.5 space-y-2"
          data-testid="tpro-alignment-panel"
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => setShowAlignDrawer((v) => !v)}
              data-testid="tpro-toggle-align-drawer-btn"
              className="flex items-center gap-1.5 text-[11px] font-bold text-[#1D1D1F]"
            >
              <Sliders className="w-3.5 h-3.5 text-[#0071E3]" />
              <span>
                Alignment ({alignment.confirmed ? 'Confirmed' : 'Auto'}) · {alignment.perspectiveYawDeg}°
              </span>
            </button>

            <div className="flex items-center gap-1">
              {onToggleEditCorners && (
                <button
                  type="button"
                  onClick={onToggleEditCorners}
                  data-testid="tpro-edit-corners-btn"
                  className={`px-2 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 ${
                    isEditingCorners
                      ? 'border-[#0071E3] bg-[#0071E3] text-white'
                      : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                  }`}
                >
                  <Move className="w-3 h-3" />
                  {isEditingCorners ? 'Hide Corners' : '4 Corners'}
                </button>
              )}

              {!alignment.confirmed && onConfirmAlignment && (
                <button
                  type="button"
                  onClick={onConfirmAlignment}
                  data-testid="tpro-align-confirm-btn"
                  className="px-2.5 py-1 rounded-lg bg-[#1D1D1F] text-white text-[11px] font-semibold flex items-center gap-1"
                >
                  <Check className="w-3 h-3" />
                  Confirm
                </button>
              )}
            </div>
          </div>

          {(showAlignDrawer || !alignment.confirmed || isEditingCorners) && (
            <div className="space-y-2 pt-1 border-t border-[#F0F0F5]">
              <p className="text-[10px] text-[#707070] leading-snug">
                {alignment.detectionNote}
              </p>

              <div className="grid grid-cols-2 gap-1.5">
                {/* Move Position */}
                <div className="space-y-1">
                  <span className="text-[10px] font-semibold text-[#707070]">Move</span>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        { id: 'left', label: 'L', dx: -0.01, dy: 0 },
                        { id: 'right', label: 'R', dx: 0.01, dy: 0 },
                        { id: 'up', label: 'U', dx: 0, dy: -0.01 },
                        { id: 'down', label: 'D', dx: 0, dy: 0.01 },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        data-testid={`tpro-align-move-${m.id}`}
                        onClick={() =>
                          onChangeAlignment({
                            ...alignment,
                            offsetX: Number((alignment.offsetX + m.dx).toFixed(3)),
                            offsetY: Number((alignment.offsetY + m.dy).toFixed(3)),
                            confirmed: false,
                          })
                        }
                        className="py-1 rounded-lg border border-[#D6D6D6] bg-[#FAFAFC] text-[10px] font-bold text-[#1D1D1F]"
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Scale Width / Height */}
                <div className="space-y-1">
                  <span className="text-[10px] font-semibold text-[#707070]">Scale W / H</span>
                  <div className="grid grid-cols-4 gap-1">
                    <button
                      type="button"
                      data-testid="tpro-align-scale-w-dec"
                      onClick={() =>
                        onChangeAlignment({
                          ...alignment,
                          scaleW: Math.max(0.65, Number((alignment.scaleW - 0.03).toFixed(2))),
                          confirmed: false,
                        })
                      }
                      className="py-1 rounded-lg border border-[#D6D6D6] bg-[#FAFAFC] text-[10px] font-bold text-[#1D1D1F]"
                    >
                      W-
                    </button>
                    <button
                      type="button"
                      data-testid="tpro-align-scale-w-inc"
                      onClick={() =>
                        onChangeAlignment({
                          ...alignment,
                          scaleW: Math.min(1.4, Number((alignment.scaleW + 0.03).toFixed(2))),
                          confirmed: false,
                        })
                      }
                      className="py-1 rounded-lg border border-[#D6D6D6] bg-[#FAFAFC] text-[10px] font-bold text-[#1D1D1F]"
                    >
                      W+
                    </button>
                    <button
                      type="button"
                      data-testid="tpro-align-scale-h-dec"
                      onClick={() =>
                        onChangeAlignment({
                          ...alignment,
                          scaleH: Math.max(0.65, Number((alignment.scaleH - 0.03).toFixed(2))),
                          confirmed: false,
                        })
                      }
                      className="py-1 rounded-lg border border-[#D6D6D6] bg-[#FAFAFC] text-[10px] font-bold text-[#1D1D1F]"
                    >
                      H-
                    </button>
                    <button
                      type="button"
                      data-testid="tpro-align-scale-h-inc"
                      onClick={() =>
                        onChangeAlignment({
                          ...alignment,
                          scaleH: Math.min(1.4, Number((alignment.scaleH + 0.03).toFixed(2))),
                          confirmed: false,
                        })
                      }
                      className="py-1 rounded-lg border border-[#D6D6D6] bg-[#FAFAFC] text-[10px] font-bold text-[#1D1D1F]"
                    >
                      H+
                    </button>
                  </div>
                </div>
              </div>

              {/* Perspective Yaw / Rotate & Reset */}
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  data-testid="tpro-align-yaw-dec"
                  onClick={() =>
                    onChangeAlignment({
                      ...alignment,
                      perspectiveYawDeg: Math.max(-28, Number((alignment.perspectiveYawDeg - 2).toFixed(1))),
                      confirmed: false,
                    })
                  }
                  className="px-2 py-1 rounded-lg border border-[#D6D6D6] bg-[#FAFAFC] text-[10px] font-semibold text-[#1D1D1F]"
                >
                  Angle -
                </button>
                <button
                  type="button"
                  data-testid="tpro-align-yaw-inc"
                  onClick={() =>
                    onChangeAlignment({
                      ...alignment,
                      perspectiveYawDeg: Math.min(28, Number((alignment.perspectiveYawDeg + 2).toFixed(1))),
                      confirmed: false,
                    })
                  }
                  className="px-2 py-1 rounded-lg border border-[#D6D6D6] bg-[#FAFAFC] text-[10px] font-semibold text-[#1D1D1F]"
                >
                  Angle +
                </button>
                <button
                  type="button"
                  data-testid="tpro-align-rotate-dec"
                  onClick={() =>
                    onChangeAlignment({
                      ...alignment,
                      rotateDeg: Math.max(-15, Number((alignment.rotateDeg - 1).toFixed(1))),
                      confirmed: false,
                    })
                  }
                  className="px-2 py-1 rounded-lg border border-[#D6D6D6] bg-[#FAFAFC] text-[10px] font-semibold text-[#1D1D1F]"
                >
                  Tilt -
                </button>
                <button
                  type="button"
                  data-testid="tpro-align-rotate-inc"
                  onClick={() =>
                    onChangeAlignment({
                      ...alignment,
                      rotateDeg: Math.min(15, Number((alignment.rotateDeg + 1).toFixed(1))),
                      confirmed: false,
                    })
                  }
                  className="px-2 py-1 rounded-lg border border-[#D6D6D6] bg-[#FAFAFC] text-[10px] font-semibold text-[#1D1D1F]"
                >
                  Tilt +
                </button>
                {onResetAlignment && (
                  <button
                    type="button"
                    data-testid="tpro-align-reset-btn"
                    onClick={onResetAlignment}
                    className="ml-auto px-2 py-1 rounded-lg border border-[#D6D6D6] bg-white text-[10px] font-semibold text-[#707070]"
                  >
                    Reset Align
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* OPENING HAND / DIRECTION & HARDWARE COMPATIBILITY (p. 19 + pp. 8–12) */}
      <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-3">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#707070]">
          Hardware & Opening Configuration (p. 19)
        </p>

        {/* Opening Direction & Hinge Side */}
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <span className="text-[10px] font-semibold text-[#707070]">Opening Direction</span>
            <div className="grid grid-cols-2 gap-1">
              {(['inside', 'outside'] as readonly TrillionsOpeningDirection[]).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => onChangeDirection(dir)}
                  data-testid={`tpro-studio-dir-${dir}`}
                  className={`py-1 rounded-lg border text-[11px] font-semibold capitalize ${
                    dimensions.openingDirection === dir
                      ? 'border-[#0071E3] bg-blue-50 text-[#0071E3]'
                      : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                  }`}
                >
                  {dir}
                </button>
              ))}
            </div>
            {dimensions.openingDirection === 'outside' &&
              !profile.supportedOpeningDirections.includes('outside') && (
                <p className="text-[10px] text-amber-700 leading-tight">
                  Previewing Outside swing; confirm site frame stop for Series {profile.profileCode}.
                </p>
              )}
          </div>

          {onChangeWallPlacement && (
            <div className="space-y-1.5 pt-1 border-t border-[#F0F0F4]">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-semibold text-[#707070]">Wall Position</span>
                <span className="font-semibold text-[#0071E3]">
                  {getWallPlacementModeLabel(wallPlacement.mode)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'inside-wall' as TProWallPlacementMode, label: 'Inside Wall' },
                    { id: 'middle-wall' as TProWallPlacementMode, label: 'Middle' },
                    { id: 'outside-wall' as TProWallPlacementMode, label: 'Outside Wall' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`tpro-door-wall-pos-${opt.id}`}
                    data-selected={wallPlacement.mode === opt.id ? 'true' : 'false'}
                    onClick={() =>
                      onChangeWallPlacement({ ...wallPlacement, mode: opt.id })
                    }
                    className={`py-1 px-1 rounded-lg border text-[10px] font-semibold ${
                      wallPlacement.mode === opt.id
                        ? 'border-[#0071E3] bg-blue-50 text-[#0071E3]'
                        : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!design.isDoubleDoor && (
            <div className="space-y-1">
              <span className="text-[10px] font-semibold text-[#707070]">Opening Hand (Hinge Side)</span>
              <div className="grid grid-cols-2 gap-1">
                {(['left', 'right'] as readonly TrillionsHingeSide[]).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => onChangeHingeSide(side)}
                    data-testid={`tpro-studio-hinge-${side}`}
                    className={`py-1 rounded-lg border text-[11px] font-semibold capitalize ${
                      dimensions.hingeSide === side
                        ? 'border-[#0071E3] bg-blue-50 text-[#0071E3]'
                        : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                    }`}
                  >
                    {side === 'left' ? 'Left-Hand' : 'Right-Hand'}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Dedicated Handle Section grouped by exact TAITON SKU with actual reference photos */}
        <div className="space-y-2.5 pt-1" data-testid="tpro-handles-section">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#707070]">
              Door Handle ({currentHandleSpec.sku} · {handleFinishCode})
            </span>
          </div>

          <div className="space-y-2">
            {TRILLIONS_HANDLES.map((h) => (
              <div
                key={h.sku}
                className="rounded-xl border border-[#E6E6EB] bg-[#FAFAFC] p-2 space-y-1.5"
                data-testid={`tpro-handle-group-${h.sku}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold text-[#1D1D1F] block">{h.sku}</span>
                    {h.specificationSummary && (
                      <span className="text-[9.5px] text-[#707070] block truncate">
                        {h.specificationSummary}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-[#707070] shrink-0">
                    {h.variants?.map((v) => v.finishName).join(', ')}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(h.variants ?? []).map((variant) => {
                    const selected =
                      handleSku === h.sku &&
                      (handleFinishCode.toLowerCase() === variant.finishCode.toLowerCase() ||
                        (handleFinishCode.toLowerCase() === 'bm' &&
                          variant.finishCode.toLowerCase().includes('black')));
                    return (
                      <button
                        key={`${h.sku}-${variant.finishCode}`}
                        type="button"
                        onClick={() => onChangeHandle(h.sku, variant.finishCode)}
                        data-testid={`tpro-handle-option-${h.sku}-${variant.finishCode.replace(/\s+/g, '-')}`}
                        data-selected={selected ? 'true' : 'false'}
                        className={`relative rounded-xl border p-1.5 text-left transition-all flex flex-col gap-1 bg-white ${
                          selected
                            ? 'border-[#0071E3] ring-2 ring-[#0071E3]/20'
                            : 'border-[#DCDCE2] hover:border-[#B0B0B8]'
                        }`}
                      >
                        <div className="relative w-full aspect-square rounded-lg bg-white overflow-hidden flex items-center justify-center border border-[#F0F0F4]">
                          <img
                            src={variant.imageSrc}
                            alt={`${h.sku} ${variant.finishName}`}
                            loading="lazy"
                            className="w-full h-full object-contain p-0.5"
                          />
                          {selected && (
                            <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#0071E3] text-white flex items-center justify-center shadow-xs">
                              <Check className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold text-[#1D1D1F] truncate">
                            {h.sku}
                          </p>
                          <p className="text-[10px] font-medium text-[#55555C] truncate">
                            {variant.finishName}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <p className="text-[10px] text-[#707070] leading-tight">
            3D handle shapes reflect supplied hardware photos; exact millimeter CAD tolerances are not included in reference images.
          </p>
        </div>

        {/* Hinges (strictly filtered by profile.hingeCodes) */}
        <div className="space-y-1.5">
          <span className="text-[10px] font-semibold text-[#707070]">
            Compatible Hinge ({currentHingeSpec.sku} · {hingeFinishCode})
          </span>
          <div className="flex flex-wrap gap-1.5">
            {compatibleHinges.map((hg) => {
              const active = hg.sku === currentHingeSpec.sku;
              const nextFin = hg.finishCodes.includes(hingeFinishCode)
                ? hingeFinishCode
                : hg.finishCodes[0];
              return (
                <button
                  key={hg.sku}
                  type="button"
                  onClick={() => onChangeHinge(hg.sku, nextFin)}
                  data-testid={`tpro-hinge-sku-${hg.sku}`}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                    active
                      ? 'border-[#0071E3] bg-blue-50 text-[#0071E3]'
                      : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                  }`}
                >
                  {hg.sku}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {currentHingeSpec.finishCodes.map((fc) => (
              <button
                key={fc}
                type="button"
                onClick={() => onChangeHinge(currentHingeSpec.sku, fc)}
                className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold flex items-center gap-1 ${
                  hingeFinishCode === fc
                    ? 'border-[#0071E3] bg-blue-50 text-[#0071E3]'
                    : 'border-[#D6D6D6] bg-white text-[#707070]'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-black/20"
                  style={{ backgroundColor: getHardwareFinishHex(fc) }}
                />
                {fc}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SOURCE PDF TRACEABILITY & MISSING SPECIFICATIONS DISCLOSURE */}
      <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-1.5 text-[11px] text-[#707070]">
        <button
          type="button"
          onClick={() => setShowMissingSpecs((s) => !s)}
          className="w-full flex items-center justify-between font-semibold text-[#1D1D1F]"
        >
          <span>Catalogue Traceability & Unspecified Details</span>
          <span className="text-[#0071E3]">{showMissingSpecs ? 'Hide' : 'View'}</span>
        </button>
        {showMissingSpecs && (
          <ul className="list-disc list-inside space-y-1 pt-1 leading-relaxed">
            <li>Closer options listed: {profile.doorCloserCodes.join(' / ')} (TSK-60 max weight NOT SPECIFIED on p.19; TSK-45 max 45 kg).</li>
            <li>Stopper: {profile.doorStopperAvailable ? 'TA-DST-1 / TR-808 Available' : 'No'} · Drop-Down Seal: {profile.dropDownSeal ? 'Yes' : 'No'} · Weight: {profile.leafWeightRangeKg.min}-{profile.leafWeightRangeKg.max} Kg.</li>
            {profile.framePlanDrawingNote && <li>{profile.framePlanDrawingNote}</li>}
            {design.missingSpecifications.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
            {profile.missingSpecifications.map((m, i) => (
              <li key={`p-${i}`}>{m}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
