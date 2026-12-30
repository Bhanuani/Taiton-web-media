import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Lock,
  Move,
  PenTool,
  RotateCcw,
} from 'lucide-react';
import type { TProDoorAlignment } from '../../aluminium-doors/utils/doorPerspectiveAligner';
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
  TelescopicFinishCode,
  TelescopicGlassTypeId,
  TelescopicHandleSide,
  TelescopicHandleSku,
  TelescopicSystemState,
} from '../data/tavicTelescopicTypes';

interface TelescopicConfigurationPanelProps {
  state: TelescopicSystemState;
  openPercent: number;
  roomYawDeg: number;
  alignment: TProDoorAlignment | null;
  isEditingCorners: boolean;
  onChangeState: React.Dispatch<React.SetStateAction<TelescopicSystemState>>;
  onResetRoomOrbit: () => void;
  onRedrawArea: () => void;
  onToggleEditCorners: () => void;
  onChangeAlignment: (next: TProDoorAlignment) => void;
  onResetAlignment: () => void;
  onConfirmAlignment: () => void;
}

export const TelescopicConfigurationPanel: React.FC<TelescopicConfigurationPanelProps> = ({
  state,
  openPercent,
  roomYawDeg,
  alignment,
  isEditingCorners,
  onChangeState,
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
    state.duty === 'hd-80kg'
      ? cfg.kitCodes.hd ?? cfg.kitCodes.normal ?? 'TAV-AL KIT'
      : cfg.kitCodes.normal ?? 'TAV-AL KIT';
  const activeTrackCode =
    state.duty === 'hd-80kg' ? 'TAV-HD-TT (38×46mm)' : `${cfg.trackProfileCode} (35×35mm)`;
  const slideDirText = state.opening.handleSide === 'right' ? '← Slides Left' : 'Slides Right →';

  return (
    <div className="space-y-3" data-testid="tpro-telescopic-panel-customize">
      {/* LIVE MECHANICAL STATUS + VIEWPORT ALIGNMENT CONTROLS (strictly below 3D viewport) */}
      <div className="rounded-2xl border border-[#E2E2E7] bg-white p-2.5 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="px-2.5 py-1.5 rounded-xl bg-[#F5F5F7] border border-[#E5E5EA] text-[11px] font-bold text-[#1D1D1F]"
            data-testid="tpro-telescopic-slide-readout"
          >
            Slide: {openPercent}% · {slideDirText}
          </span>

          <button
            type="button"
            onClick={onResetRoomOrbit}
            data-testid="tpro-reset-orbit-btn"
            className="px-2.5 py-1.5 rounded-xl border border-[#D6D6D6] bg-white text-[11px] font-semibold text-[#1D1D1F] flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            Reset Room ({roomYawDeg}°)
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
        </div>

        <p className="text-[10px] text-[#707070] leading-tight">
          Drag any sliding panel along the top track to move panels together (fixed panel stays locked; drag background to orbit room 360°).
        </p>

        {alignment && !alignment.confirmed && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#F0F0F4]">
            <button
              type="button"
              onClick={onConfirmAlignment}
              data-testid="tpro-confirm-alignment-btn"
              className="px-2.5 py-1 rounded-lg bg-[#30D158] text-white text-[10px] font-bold"
            >
              Confirm Placement
            </button>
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
              onClick={onResetAlignment}
              className="ml-auto px-2 py-1 rounded-lg border border-[#D6D6D6] bg-white text-[10px] font-semibold text-[#707070]"
            >
              Reset Align
            </button>
          </div>
        )}
      </div>

      {/* SELECTED SYSTEM SUMMARY CARD */}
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
            Finish: {activeSwatch.name} ({activeSwatch.code}) · Handle: {activeHandle.sku} ({state.handleFinishCode}) · Opening: {state.opening.widthMm}×{state.opening.heightMm}mm
          </p>
          {dimValidation.warnings.length > 0 && (
            <p className="text-[10px] font-medium text-amber-800 bg-amber-50 rounded-md px-2 py-0.5 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span>{dimValidation.warnings[0]}</span>
            </p>
          )}
        </div>
      </div>

      {/* 8 CATALOGUE CONFIGURATIONS (1+0 TO 4+1, PDF p.5) */}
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

      {/* SLIDING DIRECTION & DUTY GRADE */}
      <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-3">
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

      {/* PROFILE & TRACK FINISHES (BM / BG / RG / GRY / CHM, PDF pp. 5, 8) */}
      <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#707070]">
          Profile Finish ({activeSwatch.code} · {activeSwatch.name})
        </span>
        <div className="flex flex-wrap gap-2">
          {supportedFinishes.map((sw) => {
            const active = sw.code === state.finishCode;
            return (
              <button
                key={sw.code}
                type="button"
                onClick={() => onChangeState((prev) => ({ ...prev, finishCode: sw.code }))}
                data-testid={`tpro-tavic-finish-${sw.code}`}
                className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1.5 transition-all ${
                  active
                    ? 'border-[#0071E3] bg-blue-50/70 ring-1 ring-[#0071E3] text-[#1D1D1F]'
                    : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                  style={{ backgroundColor: sw.primaryHex }}
                />
                <span>{sw.code}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* OFFICIAL TAVIC SLIDING HANDLES (PDF p. 9) & KEY LOCK */}
      <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-2.5" data-testid="tpro-tavic-handles-section">
        <div className="flex items-center justify-between gap-2">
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
                      <span className="text-xs font-bold text-[#1D1D1F]">{h.sku} — {h.name}</span>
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

        {/* Optional Key Lock (TAV-SDL-35-S, PDF p.8) */}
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

      {/* ARCHITECTURAL GLASS INFILL OPTIONS (5–10mm per PDF p.5) */}
      <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3 space-y-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#707070]">
          Glass Options (5–10mm · PDF p.5)
        </span>
        <div className="grid grid-cols-2 gap-1.5">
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
                className={`p-2 rounded-xl border text-left transition-all flex items-center gap-2 ${
                  active
                    ? 'border-[#0071E3] bg-blue-50/70 ring-1 ring-[#0071E3]'
                    : 'border-[#DCDCE2] bg-white'
                }`}
              >
                <span
                  className="w-5 h-5 rounded-md border border-black/15 shrink-0"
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

      {/* UNVERIFIED / MISSING CATALOGUE DETAILS DISCLOSURE */}
      <div className="rounded-2xl border border-[#E2E2E7] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMissingSpecs((v) => !v)}
          className="w-full px-3 py-2.5 flex items-center justify-between text-[11px] font-semibold text-[#55555C]"
        >
          <span>Catalogue Extrusion Codes & Missing Spec Notes</span>
          {showMissingSpecs ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {showMissingSpecs && (
          <div className="px-3 pb-3 space-y-1.5 text-[10px] text-[#55555C] border-t border-[#F0F0F4] pt-2">
            <p>
              <strong>Profiles (PDF p.8):</strong> TAV-VDP-35 (35×16mm), TAV-VDP-35-HK (42×16mm, 4.85mm hook), TAV-HDP-35 (35×30mm), TAV-TT (35×35mm) / TAV-HD-TT (38×46mm), TAV-35-L-CNTR connector.
            </p>
            {[...cfg.missingSpecifications, ...activeHandle.missingSpecifications].map((note, idx) => (
              <p key={idx}>• {note}</p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
