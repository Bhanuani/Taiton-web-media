import React, { useMemo } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Info } from 'lucide-react';
import {
  getTelescopicConfigSpec,
  TAVIC_TELESCOPIC_CONFIGS,
  TAVIC_TELESCOPIC_LIMITS,
  validateTelescopicDimensions,
} from '../data/tavicTelescopicCatalog';
import type {
  TelescopicConfigId,
  TelescopicDutyGrade,
  TelescopicHandleSide,
  TelescopicOpeningInput,
} from '../data/tavicTelescopicTypes';
import { recommendTelescopicDirection } from '../engine/telescopicKinematics';
import type { TProDetailedRoomAnalysis, TProNormalizedBox } from '../../tproTypes';

interface TelescopicSetupStepProps {
  configId: TelescopicConfigId;
  onChangeConfig: (id: TelescopicConfigId) => void;
  duty: TelescopicDutyGrade;
  onChangeDuty: (duty: TelescopicDutyGrade) => void;
  opening: TelescopicOpeningInput;
  onChangeOpening: (next: TelescopicOpeningInput) => void;
  roomAnalysis: TProDetailedRoomAnalysis | null;
  suggestedBox?: TProNormalizedBox | null;
  onContinueToMarkArea: () => void;
  onBack: () => void;
}

const MM_PER_FOOT = 304.8;

export const TelescopicSetupStep: React.FC<TelescopicSetupStepProps> = ({
  configId,
  onChangeConfig,
  duty,
  onChangeDuty,
  opening,
  onChangeOpening,
  roomAnalysis,
  suggestedBox,
  onContinueToMarkArea,
  onBack,
}) => {
  const activeCfg = getTelescopicConfigSpec(configId);
  const totalPanels = activeCfg.slidingPanelCount + activeCfg.fixedPanelCount;

  const dimValidation = useMemo(
    () => validateTelescopicDimensions(configId, opening.widthMm, opening.heightMm),
    [configId, opening.heightMm, opening.widthMm]
  );

  const dirRec = useMemo(
    () => recommendTelescopicDirection(configId, suggestedBox, roomAnalysis),
    [configId, roomAnalysis, suggestedBox]
  );

  const widthFt = Number((opening.widthMm / MM_PER_FOOT).toFixed(2));
  const heightFt = Number((opening.heightMm / MM_PER_FOOT).toFixed(2));

  const setWidthDisplay = (raw: string) => {
    const val = Number(raw);
    if (!Number.isFinite(val)) return;
    const mm = opening.unit === 'mm' ? Math.round(val) : Math.round(val * MM_PER_FOOT);
    onChangeOpening({ ...opening, widthMm: Math.max(600, Math.min(8000, mm)) });
  };

  const setHeightDisplay = (raw: string) => {
    const val = Number(raw);
    if (!Number.isFinite(val)) return;
    const mm = opening.unit === 'mm' ? Math.round(val) : Math.round(val * MM_PER_FOOT);
    onChangeOpening({ ...opening, heightMm: Math.max(1200, Math.min(4000, mm)) });
  };

  return (
    <div
      className="flex-1 overflow-y-auto px-4 py-4 bg-[#FAFAFC]"
      data-testid="tpro-telescopic-setup-step"
    >
      <div className="max-w-3xl mx-auto w-full space-y-4">
      {/* 1. Configuration Selection (All 8 Official TAVIC Configurations, PDF p.5) */}
      <section className="rounded-2xl border border-[#E2E2E7] bg-white p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#1D1D1F]">
              TAVIC Configuration (PDF p.5)
            </h2>
            <p className="text-[11px] text-[#707070] mt-0.5">
              Select sliding + fixed panel layout ({activeCfg.catalogueCode})
            </p>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-[#0071E3]">
            {totalPanels} {totalPanels === 1 ? 'Panel' : 'Panels'} · {activeCfg.trackCount}{' '}
            {activeCfg.trackCount === 1 ? 'Track' : 'Tracks'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {TAVIC_TELESCOPIC_CONFIGS.map((cfg) => {
            const active = cfg.id === configId;
            return (
              <button
                key={cfg.id}
                type="button"
                onClick={() => onChangeConfig(cfg.id)}
                data-testid={`tpro-tavic-config-${cfg.id}`}
                data-selected={active ? 'true' : 'false'}
                className={`rounded-xl border p-2 text-left transition-all flex flex-col gap-1.5 ${
                  active
                    ? 'border-[#0071E3] bg-blue-50/70 ring-2 ring-[#0071E3]/20'
                    : 'border-[#D6D6D6] bg-white hover:border-[#0071E3]'
                }`}
              >
                <div className="w-full h-16 rounded-lg overflow-hidden bg-[#ECEAE6] border border-[#E2E2E7]">
                  <img
                    src={cfg.thumbnail}
                    alt={cfg.catalogueCode}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#1D1D1F]">{cfg.id} System</p>
                  <p className="text-[10px] font-semibold text-[#0071E3] truncate">
                    {cfg.catalogueCode}
                  </p>
                  <p className="text-[10px] text-[#707070]">
                    {cfg.slidingPanelCount} Slide + {cfg.fixedPanelCount === 0 ? 'Wall' : '1 Fixed'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Opening Dimensions & PDF Limit Validation */}
      <section className="rounded-2xl border border-[#E2E2E7] bg-white p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#1D1D1F]">
            Opening Dimensions ({dimValidation.estimatedPanelWidthMm} mm / panel)
          </h3>
          <div className="inline-flex rounded-lg bg-[#F5F5F7] p-0.5 border border-[#E5E5EA]">
            {(['mm', 'ft-in'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => onChangeOpening({ ...opening, unit: u })}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                  opening.unit === u ? 'bg-[#1D1D1F] text-white' : 'text-[#707070]'
                }`}
              >
                {u === 'mm' ? 'mm' : 'Feet'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="space-y-1 block">
            <span className="text-[11px] font-semibold text-[#55555C]">
              Total Opening Width ({opening.unit === 'mm' ? 'mm' : 'ft'})
            </span>
            <input
              type="number"
              step={opening.unit === 'mm' ? 10 : 0.1}
              value={opening.unit === 'mm' ? opening.widthMm : widthFt}
              onChange={(e) => setWidthDisplay(e.target.value)}
              data-testid="tpro-tavic-width-input"
              className="w-full px-3 py-2 rounded-xl border border-[#D6D6D6] text-xs font-semibold text-[#1D1D1F] focus:outline-none focus:border-[#0071E3]"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-[11px] font-semibold text-[#55555C]">
              Opening Height ({opening.unit === 'mm' ? 'mm' : 'ft'})
            </span>
            <input
              type="number"
              step={opening.unit === 'mm' ? 10 : 0.1}
              value={opening.unit === 'mm' ? opening.heightMm : heightFt}
              onChange={(e) => setHeightDisplay(e.target.value)}
              data-testid="tpro-tavic-height-input"
              className="w-full px-3 py-2 rounded-xl border border-[#D6D6D6] text-xs font-semibold text-[#1D1D1F] focus:outline-none focus:border-[#0071E3]"
            />
          </label>
        </div>

        <p className="text-[11px] text-[#707070]">
          Catalogue Panel Limits ({TAVIC_TELESCOPIC_LIMITS.catalogueSource}):{' '}
          {TAVIC_TELESCOPIC_LIMITS.minPanelWidthMm}–{TAVIC_TELESCOPIC_LIMITS.maxPanelWidthMm}mm W × max{' '}
          {TAVIC_TELESCOPIC_LIMITS.maxPanelHeightMm}mm H · Glass {TAVIC_TELESCOPIC_LIMITS.minGlassThicknessMm}–{TAVIC_TELESCOPIC_LIMITS.maxGlassThicknessMm}mm.
        </p>

        {dimValidation.warnings.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800 space-y-1">
            {dimValidation.warnings.map((w, i) => (
              <p key={i} className="flex items-start gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{w}</span>
              </p>
            ))}
          </div>
        )}
      </section>

      {/* 3. Duty / Track Mechanism & Installation Direction Confirmation */}
      <section className="rounded-2xl border border-[#E2E2E7] bg-white p-3.5 space-y-3">
        <div className="space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D1D1F]">
            Track & Weight Capacity (PDF p.5 / Price List pp.7–14)
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                {
                  id: 'normal-60kg',
                  label: 'Normal 60 kg',
                  sub: `${activeCfg.kitCodes.normal ?? 'N/A'} · TAV-TT (35×35mm)`,
                },
                {
                  id: 'hd-80kg',
                  label: 'Heavy Duty 80 kg',
                  sub: `${activeCfg.kitCodes.hd ?? 'N/A'} · TAV-HD-TT (38×46mm)`,
                },
              ] as const
            ).map((opt) => {
              const supported = activeCfg.supportedDuties.includes(opt.id);
              const selected = duty === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!supported}
                  onClick={() => onChangeDuty(opt.id)}
                  data-testid={`tpro-tavic-duty-${opt.id}`}
                  className={`rounded-xl border p-2.5 text-left transition-all ${
                    !supported
                      ? 'border-[#ECECEE] bg-[#F5F5F7] text-[#9A9AA0] opacity-65 cursor-not-allowed'
                      : selected
                      ? 'border-[#0071E3] bg-blue-50 text-[#1D1D1F]'
                      : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                  }`}
                >
                  <p className="text-xs font-bold">{opt.label}</p>
                  <p className="text-[10px] text-[#707070] mt-0.5 truncate">
                    {supported ? opt.sub : 'Not specified in catalogue for this config'}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Inline 1+0 > 1000mm Immediate Alert visible right below Dimensions before scrolling */}
        {validateTelescopicDimensions(configId, opening.widthMm, opening.heightMm)
          .blocksConfirmation && (
          <div
            role="alert"
            data-testid="tpro-tavic-inline-width-block"
            className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-900 space-y-1.5"
          >
            <p className="font-bold leading-snug">
              {
                validateTelescopicDimensions(configId, opening.widthMm, opening.heightMm)
                  .blockingReason
              }
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onChangeOpening({ ...opening, widthMm: 1000 })}
                className="px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-semibold"
              >
                Set Width to 1000 mm
              </button>
              <button
                type="button"
                onClick={() => onChangeConfig('1+1')}
                className="px-2 py-0.5 rounded-md border border-red-300 bg-white text-red-800 text-[10px] font-semibold"
              >
                Switch to 1+1
              </button>
            </div>
          </div>
        )}

        {/* Installation & Sliding Direction Recommendation / User Confirmation */}
        <div className="space-y-2 pt-1 border-t border-[#F0F0F4]">
          <div className="flex items-start gap-2 rounded-xl bg-[#F5F5F7] px-3 py-2 text-[11px] text-[#424245]">
            <Info className="w-4 h-4 text-[#0071E3] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#1D1D1F]">
                {dirRec.confidence === 'ambiguous-needs-confirmation'
                  ? 'Confirm Sliding Direction'
                  : 'Recommended Sliding & Handle Placement'}
              </p>
              <p className="mt-0.5 leading-snug">{dirRec.reason}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                {
                  handle: 'right' as TelescopicHandleSide,
                  title: 'Handle Right',
                  sub: '← Panels Slide Left',
                },
                {
                  handle: 'left' as TelescopicHandleSide,
                  title: 'Handle Left',
                  sub: 'Panels Slide Right →',
                },
              ] as const
            ).map((opt) => {
              const selected = opening.handleSide === opt.handle;
              return (
                <button
                  key={opt.handle}
                  type="button"
                  onClick={() =>
                    onChangeOpening({
                      ...opening,
                      handleSide: opt.handle,
                      directionConfirmedByUser: true,
                    })
                  }
                  data-testid={`tpro-tavic-handle-side-${opt.handle}`}
                  className={`rounded-xl border p-2.5 text-left transition-all flex items-center justify-between ${
                    selected
                      ? 'border-[#0071E3] bg-blue-50 text-[#1D1D1F]'
                      : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold">{opt.title}</p>
                    <p className="text-[10px] text-[#55555C]">{opt.sub}</p>
                  </div>
                  {selected && <CheckCircle2 className="w-4 h-4 text-[#0071E3]" />}
                </button>
              );
            })}
          </div>
        </div>
      </section>

        {validateTelescopicDimensions(configId, opening.widthMm, opening.heightMm)
          .blocksConfirmation && (
          <div
            role="alert"
            data-testid="tpro-tavic-setup-blocking-error"
            className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-900 space-y-2"
          >
            <p className="font-bold">
              {
                validateTelescopicDimensions(configId, opening.widthMm, opening.heightMm)
                  .blockingReason
              }
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                data-testid="tpro-tavic-fix-1000mm-btn"
                onClick={() => onChangeOpening({ ...opening, widthMm: 1000 })}
                className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-semibold"
              >
                Reduce Width to 1000 mm
              </button>
              <button
                type="button"
                data-testid="tpro-tavic-switch-1-1-btn"
                onClick={() => onChangeConfig('1+1')}
                className="px-2.5 py-1 rounded-lg border border-red-300 bg-white text-red-800 text-[11px] font-semibold"
              >
                Switch to 1+1
              </button>
              <button
                type="button"
                data-testid="tpro-tavic-switch-2-0-btn"
                onClick={() => onChangeConfig('2+0')}
                className="px-2.5 py-1 rounded-lg border border-red-300 bg-white text-red-800 text-[11px] font-semibold"
              >
                Switch to 2+0
              </button>
            </div>
          </div>
        )}

      <div
        className="flex items-center gap-2 pt-1"
        style={{ paddingBottom: 'max(0.75rem, var(--cap-safe-bottom, 0px))' }}
      >
        <button
          type="button"
          onClick={onBack}
          className="px-3.5 py-2.5 rounded-xl border border-[#D6D6D6] bg-white text-xs font-semibold text-[#1D1D1F] flex items-center gap-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
        <button
          type="button"
          disabled={
            validateTelescopicDimensions(configId, opening.widthMm, opening.heightMm)
              .blocksConfirmation
          }
          onClick={onContinueToMarkArea}
          data-testid="tpro-tavic-continue-pen-btn"
          className="flex-1 py-2.5 px-4 rounded-xl bg-[#0071E3] hover:bg-[#0066CC] disabled:bg-[#9CA3AF] disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
        >
          Mark Wall Opening
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
      </div>
    </div>
  );
};
