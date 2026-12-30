import type { TrillionsProfileCode, TrillionsProfileSpec } from './aluminiumDoorTypes';

/**
 * Authoritative technical specifications from NEW DOOR CATALOGUE TRILLIONS.pdf Pages 8–12.
 * Note: Maximum Door Size applies to documented single-leaf tables ONLY.
 * Minimum dimensions and Double Door max limits are NOT SPECIFIED in the PDF.
 */
export const TRILLIONS_PROFILE_SERIES: readonly TrillionsProfileSpec[] = [
  {
    profileCode: '45-60',
    sourcePage: 8,
    sourceConfidence: 'verified-table',
    doorLeafThicknessMm: 45,
    doorSkinOptions: ['2.2 mm SPC'],
    frameSizeMm: 60,
    framePlanDrawingNote: 'Plan drawing dims: 60 mm frame, 45 mm leaf, 2.04 mm rabbet detail',
    frameTypeLabel: 'Inside Frame',
    supportedOpeningDirections: ['inside'],
    application: 'Interior',
    hingeCodes: ['TA-BFH-SC-5', 'TAV-AL-BFH'],
    doorCloserCodes: ['TSK-45', 'TSK-60'],
    doorStopperAvailable: true,
    dropDownSeal: false,
    singleSizeLimits: [
      {
        skin: '2.2 mm SPC',
        maxHeightMm: 2438,
        maxWidthMm: 976,
        minHeightMm: null,
        minWidthMm: null,
      },
    ],
    doubleDoorConfirmationNote:
      'Catalogue does NOT specify Double Door maximum dimensions or per-leaf limits for 45-60; fabrication confirmation required.',
    leafWeightRangeKg: { min: 25, max: 35 },
    missingSpecifications: [
      'Minimum width/height NOT SPECIFIED',
      'Wall thickness fit range NOT SPECIFIED',
      'Double door per-leaf/overall max size NOT SPECIFIED',
      'Table cites TAV-BFH-SC-5 vs p.19 TA-BFH-SC-5',
    ],
  },
  {
    profileCode: '45-28',
    sourcePage: 9,
    sourceConfidence: 'verified-table',
    doorLeafThicknessMm: 45,
    doorSkinOptions: ['2.2 mm SPC'],
    frameSizeMm: 28,
    framePlanDrawingNote: 'Plan drawing dims: 28 mm frame, 45 mm leaf',
    frameTypeLabel: 'Inside Frame',
    supportedOpeningDirections: ['inside'],
    application: 'Interior',
    hingeCodes: ['TA-BFH-SC-5', 'TAV-AL-BFH', 'TAV-AL-CDH'],
    doorCloserCodes: ['TSK-45', 'TSK-60'],
    doorStopperAvailable: true,
    dropDownSeal: true,
    singleSizeLimits: [
      {
        skin: '2.2 mm SPC',
        maxHeightMm: 2744,
        maxWidthMm: 976,
        minHeightMm: null,
        minWidthMm: null,
      },
    ],
    doubleDoorConfirmationNote:
      'Catalogue does NOT specify Double Door maximum dimensions or per-leaf limits for 45-28; fabrication confirmation required.',
    leafWeightRangeKg: { min: 30, max: 35 },
    missingSpecifications: [
      'Minimum width/height NOT SPECIFIED',
      'Wall thickness fit range NOT SPECIFIED',
      'Double door per-leaf/overall max size NOT SPECIFIED',
      'Table cites TAV-BFH-SC-5 vs p.19 TA-BFH-SC-5',
    ],
  },
  {
    profileCode: '50-38',
    sourcePage: 10,
    sourceConfidence: 'verified-table',
    doorLeafThicknessMm: 50,
    doorSkinOptions: ['9 mm Wood', '9 mm SPC'],
    frameSizeMm: 38,
    framePlanDrawingNote: 'Plan drawing dims: 38 mm outside cap frame, 50 mm leaf, 12 mm wall lip',
    frameTypeLabel: 'Outside Frame with Cap',
    supportedOpeningDirections: ['inside'],
    application: 'Interior & Exterior',
    hingeCodes: ['TA-3DCH', 'TAV-AL-CDH'],
    doorCloserCodes: ['TSK-45', 'TSK-60'],
    doorStopperAvailable: true,
    dropDownSeal: false,
    singleSizeLimits: [
      {
        skin: '9 mm Wood',
        maxHeightMm: 3048,
        maxWidthMm: 1220,
        minHeightMm: null,
        minWidthMm: null,
      },
      {
        skin: '9 mm SPC',
        maxHeightMm: 3048,
        maxWidthMm: 1220,
        minHeightMm: null,
        minWidthMm: null,
      },
    ],
    doubleDoorConfirmationNote:
      'Catalogue does NOT specify Double Door maximum dimensions or per-leaf limits for 50-38; fabrication confirmation required.',
    leafWeightRangeKg: { min: 30, max: 40 },
    missingSpecifications: [
      'Minimum width/height NOT SPECIFIED',
      'Wall thickness fit range NOT SPECIFIED',
      'Double door per-leaf/overall max size NOT SPECIFIED',
    ],
  },
  {
    profileCode: '50-INVISIBLE',
    sourcePage: 11,
    sourceConfidence: 'verified-table',
    doorLeafThicknessMm: 50,
    doorSkinOptions: ['9 mm Wood', '9 mm SPC'],
    frameSizeMm: 28,
    framePlanDrawingNote: 'Plan drawing dims: 28 mm concealed wall-clad frame, 50 mm leaf, 13.5 / 23.4 / 33 mm frame detail',
    frameTypeLabel: 'Outside Frame (concealed by wall cladding)',
    supportedOpeningDirections: ['inside'],
    application: 'Interior & Exterior',
    hingeCodes: ['TA-3DCH', 'TAV-AL-CDH'],
    doorCloserCodes: ['TSK-45', 'TSK-60'],
    doorStopperAvailable: true,
    dropDownSeal: true,
    singleSizeLimits: [
      {
        skin: '9 mm Wood',
        maxHeightMm: 3048,
        maxWidthMm: 1220,
        minHeightMm: null,
        minWidthMm: null,
      },
      {
        skin: '9 mm SPC',
        maxHeightMm: 3048,
        maxWidthMm: 1220,
        minHeightMm: null,
        minWidthMm: null,
      },
    ],
    doubleDoorConfirmationNote:
      'Catalogue does NOT specify Double Door maximum dimensions or per-leaf limits for 50-INVISIBLE; fabrication confirmation required.',
    leafWeightRangeKg: { min: 30, max: 40 },
    missingSpecifications: [
      'Minimum width/height NOT SPECIFIED',
      'Wall cladding recess tolerance NOT SPECIFIED',
      'Double door per-leaf/overall max size NOT SPECIFIED',
    ],
  },
  {
    profileCode: '60-28',
    sourcePage: 12,
    sourceConfidence: 'conflict-noted',
    doorLeafThicknessMm: 60,
    doorSkinOptions: ['9 mm Wood', '9 mm SPC'],
    frameSizeMm: 28,
    framePlanDrawingNote: 'Plan drawing shows 60 mm leaf and 35 mm outer frame flange (table prints Frame Size: 28 mm)',
    frameTypeLabel: 'Inside Frame / Outside Frame',
    supportedOpeningDirections: ['inside', 'outside'],
    application: 'Interior & Exterior',
    hingeCodes: ['TA-BFH-SC-5', 'TAV-AL-BFH', 'TAV-AL-CDH'],
    doorCloserCodes: ['TSK-45', 'TSK-60'],
    doorStopperAvailable: true,
    dropDownSeal: true,
    singleSizeLimits: [
      {
        skin: '9 mm SPC',
        maxHeightMm: 4500,
        maxWidthMm: 1000,
        minHeightMm: null,
        minWidthMm: null,
      },
      {
        skin: '9 mm Wood',
        maxHeightMm: 3000,
        maxWidthMm: 1000,
        minHeightMm: null,
        minWidthMm: null,
      },
    ],
    doubleDoorConfirmationNote:
      'Catalogue does NOT specify Double Door maximum dimensions or per-leaf limits for 60-28; fabrication confirmation required.',
    leafWeightRangeKg: { min: 30, max: 40 },
    extrusionSectionCodes: ['D-A572', 'D-A723', 'D-A729', 'D-A727'],
    missingSpecifications: [
      'Frame Size discrepancy: Table prints 28 mm while plan drawing prints 35 mm outer flange',
      'Minimum width/height NOT SPECIFIED',
      'Double door per-leaf/overall max size NOT SPECIFIED',
    ],
  },
];

export function getProfileSpec(code: TrillionsProfileCode): TrillionsProfileSpec {
  return (
    TRILLIONS_PROFILE_SERIES.find((p) => p.profileCode === code) ??
    TRILLIONS_PROFILE_SERIES[2]
  );
}

export function mmToFeetInchesText(mm: number): string {
  const totalInches = mm / 25.4;
  let feet = Math.floor(totalInches / 12);
  let inches = Math.round(totalInches - feet * 12);
  if (inches === 12) {
    feet += 1;
    inches = 0;
  }
  return `${feet}' ${inches}"`;
}

export function feetInchesToMm(feet: number, inches: number): number {
  const safeFt = Number.isFinite(feet) ? Math.max(0, feet) : 0;
  const safeIn = Number.isFinite(inches) ? Math.max(0, inches) : 0;
  return Math.round((safeFt * 12 + safeIn) * 25.4);
}
