import React, { useMemo } from 'react';
import {
  feetInchesToMm,
  mmToFeetInchesText,
} from '../data/aluminiumDoorDimensions';
import { validateDoorSelection } from '../data/aluminiumDoorValidation';
import type {
  OpeningDimensionInput,
  TrillionsHingeSide,
  TrillionsOpeningDirection,
} from '../data/aluminiumDoorTypes';
import type { TProDetailedRoomAnalysis } from '../../tproTypes';

interface DoorTypeAndSizeStepProps {
  isDoubleDoor: boolean;
  onChangeDoorType: (isDouble: boolean) => void;
  dimensions: OpeningDimensionInput;
  onChangeDimensions: (next: OpeningDimensionInput) => void;
  roomAnalysis: TProDetailedRoomAnalysis | null;
  onContinue: () => void;
  onBack: () => void;
}

function splitMmToFeetInches(mm: number): { feet: number; inches: number } {
  const totalIn = Math.max(0, mm) / 25.4;
  let feet = Math.floor(totalIn / 12);
  let inches = Math.round(totalIn - feet * 12);
  if (inches === 12) {
    feet += 1;
    inches = 0;
  }
  return { feet, inches };
}

export const DoorTypeAndSizeStep: React.FC<DoorTypeAndSizeStepProps> = ({
  isDoubleDoor,
  onChangeDoorType,
  dimensions,
  onChangeDimensions,
  roomAnalysis,
  onContinue,
  onBack,
}) => {
  const validation = useMemo(
    () => validateDoorSelection(dimensions, isDoubleDoor, null),
    [dimensions, isDoubleDoor]
  );

  const widthFtIn = useMemo(
    () => splitMmToFeetInches(dimensions.widthMm),
    [dimensions.widthMm]
  );
  const heightFtIn = useMemo(
    () => splitMmToFeetInches(dimensions.heightMm),
    [dimensions.heightMm]
  );

  const handleToggleUnit = (unit: 'mm' | 'ft-in') => {
    onChangeDimensions({ ...dimensions, unit });
  };

  const compatibleList = validation.compatibleProfiles.filter((c) => c.compatible);

  return (
    <div
      className="flex-1 overflow-y-auto px-4 py-3.5 bg-[#FAFAFC]"
      data-testid="tpro-door-type-size-step"
    >
      <div className="max-w-3xl mx-auto w-full space-y-3.5">
      {/* Photo Analysis & Honest Dimension Guidance */}
      <div className="rounded-2xl border border-[#E2E2E7] bg-white p-3.5 space-y-1.5">
        <p className="text-xs font-bold text-[#1D1D1F]">
          Confirm Door Configuration & Opening Dimensions
        </p>
        <p className="text-[11px] text-[#707070] leading-relaxed">
          {roomAnalysis?.apiStatus === 'success'
            ? `Photo observation: ${roomAnalysis.estimatedDimensions}. Confirm exact site measurements below before filtering compatible TAITON TRILLIONS profiles.`
            : 'Room width cannot be determined reliably from a single photo alone. Enter actual opening width and height below to validate compatible TAITON TRILLIONS systems.'}
        </p>
      </div>

      {/* Single vs Double Door Selector */}
      <section className="space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#707070]">
          1. Select Door Configuration
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          {(
            [
              {
                id: 'single',
                isDouble: false,
                title: 'A. Single Door',
                subtitle: 'Catalogue max widths: 976 mm or 1220 mm by profile',
              },
              {
                id: 'double',
                isDouble: true,
                title: 'B. Double Door',
                subtitle: 'Twin shutters (p.16); site confirmation required',
              },
            ] as const
          ).map((opt) => {
            const active = isDoubleDoor === opt.isDouble;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeDoorType(opt.isDouble)}
                data-testid={`tpro-doortype-${opt.id}`}
                className={`rounded-2xl border p-3 text-left transition-all ${
                  active
                    ? 'border-[#0071E3] bg-blue-50/70 ring-2 ring-[#0071E3]/20'
                    : 'border-[#D6D6D6] bg-white hover:bg-[#F5F5F7]'
                }`}
              >
                <p className="text-xs font-bold text-[#1D1D1F]">{opt.title}</p>
                <p className="text-[11px] text-[#707070] mt-0.5 leading-snug">
                  {opt.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Dimension Inputs with mm / ft+in toggle */}
      <section className="rounded-2xl border border-[#D6D6D6] bg-white p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#707070]">
            2. Actual Opening Size
          </p>
          <div className="inline-flex rounded-lg border border-[#D6D6D6] p-0.5 bg-[#F5F5F7]">
            {(['mm', 'ft-in'] as const).map((unit) => (
              <button
                key={unit}
                type="button"
                onClick={() => handleToggleUnit(unit)}
                data-testid={`tpro-unit-${unit}`}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  dimensions.unit === unit
                    ? 'bg-[#0071E3] text-white'
                    : 'text-[#1D1D1F] hover:text-[#0071E3]'
                }`}
              >
                {unit === 'mm' ? 'mm' : 'ft / in'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {/* WIDTH */}
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[#1D1D1F]">
              Opening Width ({mmToFeetInchesText(dimensions.widthMm)} · {dimensions.widthMm} mm)
            </label>
            {dimensions.unit === 'mm' ? (
              <input
                type="number"
                inputMode="numeric"
                min={300}
                max={5000}
                value={dimensions.widthMm || ''}
                onChange={(e) =>
                  onChangeDimensions({
                    ...dimensions,
                    widthMm: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                data-testid="tpro-input-width-mm"
                className="w-full px-3 py-2 rounded-xl border border-[#D6D6D6] text-xs font-medium focus:outline-none focus:border-[#0071E3]"
              />
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={15}
                  value={widthFtIn.feet}
                  onChange={(e) =>
                    onChangeDimensions({
                      ...dimensions,
                      widthMm: feetInchesToMm(Number(e.target.value) || 0, widthFtIn.inches),
                    })
                  }
                  aria-label="Width feet"
                  className="w-full px-2 py-2 rounded-xl border border-[#D6D6D6] text-xs font-medium"
                />
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={11}
                  value={widthFtIn.inches}
                  onChange={(e) =>
                    onChangeDimensions({
                      ...dimensions,
                      widthMm: feetInchesToMm(widthFtIn.feet, Number(e.target.value) || 0),
                    })
                  }
                  aria-label="Width inches"
                  className="w-full px-2 py-2 rounded-xl border border-[#D6D6D6] text-xs font-medium"
                />
              </div>
            )}
          </div>

          {/* HEIGHT */}
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[#1D1D1F]">
              Opening Height ({mmToFeetInchesText(dimensions.heightMm)} · {dimensions.heightMm} mm)
            </label>
            {dimensions.unit === 'mm' ? (
              <input
                type="number"
                inputMode="numeric"
                min={500}
                max={6000}
                value={dimensions.heightMm || ''}
                onChange={(e) =>
                  onChangeDimensions({
                    ...dimensions,
                    heightMm: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                data-testid="tpro-input-height-mm"
                className="w-full px-3 py-2 rounded-xl border border-[#D6D6D6] text-xs font-medium focus:outline-none focus:border-[#0071E3]"
              />
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={20}
                  value={heightFtIn.feet}
                  onChange={(e) =>
                    onChangeDimensions({
                      ...dimensions,
                      heightMm: feetInchesToMm(Number(e.target.value) || 0, heightFtIn.inches),
                    })
                  }
                  aria-label="Height feet"
                  className="w-full px-2 py-2 rounded-xl border border-[#D6D6D6] text-xs font-medium"
                />
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={11}
                  value={heightFtIn.inches}
                  onChange={(e) =>
                    onChangeDimensions({
                      ...dimensions,
                      heightMm: feetInchesToMm(heightFtIn.feet, Number(e.target.value) || 0),
                    })
                  }
                  aria-label="Height inches"
                  className="w-full px-2 py-2 rounded-xl border border-[#D6D6D6] text-xs font-medium"
                />
              </div>
            )}
          </div>
        </div>

        {/* Wall Depth + Opening Direction + Hinge Hand */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[#1D1D1F]">
              Wall Thickness (mm, opt.)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={50}
              max={600}
              placeholder="e.g. 115"
              value={dimensions.wallDepthMm ?? ''}
              onChange={(e) =>
                onChangeDimensions({
                  ...dimensions,
                  wallDepthMm: e.target.value ? Number(e.target.value) : null,
                })
              }
              className="w-full px-2.5 py-1.5 rounded-xl border border-[#D6D6D6] text-xs"
            />
          </div>

          <div className="space-y-1">
            <span className="block text-[11px] font-semibold text-[#1D1D1F]">
              Opening Direction
            </span>
            <div className="grid grid-cols-2 gap-1">
              {(['inside', 'outside'] as readonly TrillionsOpeningDirection[]).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => onChangeDimensions({ ...dimensions, openingDirection: dir })}
                  data-testid={`tpro-dir-${dir}`}
                  className={`py-1.5 rounded-xl border text-[11px] font-semibold capitalize ${
                    dimensions.openingDirection === dir
                      ? 'border-[#0071E3] bg-blue-50 text-[#0071E3]'
                      : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                  }`}
                >
                  {dir}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <span className="block text-[11px] font-semibold text-[#1D1D1F]">
              {isDoubleDoor ? 'Active / Passive Pair' : 'Hinge Handing'}
            </span>
            {isDoubleDoor ? (
              <div className="px-2.5 py-1.5 rounded-xl border border-[#E5E5EA] bg-[#F5F5F7] text-[11px] text-[#707070]">
                Left + Right Hinged Pair
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1">
                {(['left', 'right'] as readonly TrillionsHingeSide[]).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => onChangeDimensions({ ...dimensions, hingeSide: side })}
                    data-testid={`tpro-hinge-${side}`}
                    className={`py-1.5 rounded-xl border text-[11px] font-semibold capitalize ${
                      dimensions.hingeSide === side
                        ? 'border-[#0071E3] bg-blue-50 text-[#0071E3]'
                        : 'border-[#D6D6D6] bg-white text-[#1D1D1F]'
                    }`}
                  >
                    {side}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Live Catalogue Validation Feedback */}
      <section className="rounded-2xl border border-[#D6D6D6] bg-white p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#707070]">
            Compatible Catalogue Profiles ({compatibleList.length}/5)
          </p>
        </div>

        {validation.blockedReason && (
          <div
            role="alert"
            data-testid="tpro-dimension-error"
            className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 font-medium"
          >
            {validation.blockedReason}
          </div>
        )}

        {validation.warnings.map((w, idx) => (
          <p
            key={idx}
            className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900"
          >
            {w}
          </p>
        ))}

        <div className="space-y-1.5">
          {validation.compatibleProfiles.map(({ profile, compatible, reasons }) => (
            <div
              key={profile.profileCode}
              data-testid={`tpro-profile-check-${profile.profileCode}`}
              className={`rounded-xl border px-3 py-2 text-xs flex items-start justify-between gap-2 ${
                compatible
                  ? 'border-emerald-200 bg-emerald-50/50 text-[#1D1D1F]'
                  : 'border-[#E8E8ED] bg-[#F5F5F7] text-[#8E8E93]'
              }`}
            >
              <div className="min-w-0">
                <p className="font-bold">
                  Series {profile.profileCode} (p.{profile.sourcePage}) · Leaf {profile.doorLeafThicknessMm}mm · Frame {profile.frameSizeMm}mm
                </p>
                <p className="text-[11px] mt-0.5">
                  {compatible
                    ? `Skins: ${profile.doorSkinOptions.join(' / ')} · Max single: ${profile.singleSizeLimits.map((l) => `${l.maxHeightMm}x${l.maxWidthMm} mm`).join(' | ')}`
                    : reasons[0]}
                </p>
              </div>
              <span
                className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                  compatible
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#E5E5EA] text-[#6E6E73]'
                }`}
              >
                {compatible ? 'Compatible' : 'Incompatible'}
              </span>
            </div>
          ))}
        </div>
      </section>

      <div
        className="flex items-center gap-2 pt-1"
        style={{ paddingBottom: 'max(0.75rem, var(--cap-safe-bottom, 0px))' }}
      >
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2.5 rounded-xl border border-[#D6D6D6] bg-white text-xs font-semibold text-[#1D1D1F]"
        >
          Back
        </button>
        <button
          type="button"
          disabled={!validation.hasCompatibleProfile}
          onClick={onContinue}
          data-testid="tpro-continue-to-designs-btn"
          className="flex-1 py-2.5 px-4 rounded-xl bg-[#0071E3] hover:bg-[#0066CC] text-white text-xs font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
        >
          Browse Compatible Door Designs
        </button>
      </div>
      </div>
    </div>
  );
};
