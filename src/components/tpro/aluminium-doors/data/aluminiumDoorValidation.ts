import { TRILLIONS_PROFILE_SERIES, mmToFeetInchesText } from './aluminiumDoorDimensions';
import type {
  DoorSelectionValidationResult,
  OpeningDimensionInput,
  ProfileCompatibilityResult,
  TrillionsDoorDesignRecord,
  TrillionsProfileSpec,
} from './aluminiumDoorTypes';

/**
 * Evaluates a user's opening width, height, and opening direction strictly against
 * NEW DOOR CATALOGUE TRILLIONS.pdf profile tables without inventing universal thresholds.
 */
export function evaluateProfileCompatibility(
  profile: TrillionsProfileSpec,
  input: OpeningDimensionInput,
  isDoubleDoor: boolean
): ProfileCompatibilityResult {
  const reasons: string[] = [];
  const warnings: string[] = [];

  if (!Number.isFinite(input.widthMm) || input.widthMm <= 0) {
    return {
      profile,
      compatible: false,
      requiresConfirmation: false,
      reasons: ['Enter a valid opening width greater than 0 mm.'],
      warnings: [],
    };
  }
  if (!Number.isFinite(input.heightMm) || input.heightMm <= 0) {
    return {
      profile,
      compatible: false,
      requiresConfirmation: false,
      reasons: ['Enter a valid opening height greater than 0 mm.'],
      warnings: [],
    };
  }

  // Opening direction validation from pp. 8-12 tables
  if (!profile.supportedOpeningDirections.includes(input.openingDirection)) {
    reasons.push(
      `${profile.profileCode} (p.${profile.sourcePage}) specifies ${profile.supportedOpeningDirections.join('/')} opening only (selected: ${input.openingDirection}).`
    );
  }

  if (isDoubleDoor) {
    // Prompt Section 4: Do NOT assume single-door max defines double-door configuration.
    // Mark as requiring catalogue confirmation and inform per-leaf reference numbers.
    const perLeafWidth = Math.round(input.widthMm / 2);
    const heightMatchSkins = profile.singleSizeLimits.filter(
      (lim) => input.heightMm <= lim.maxHeightMm
    );
    const singleMaxW = Math.max(...profile.singleSizeLimits.map((l) => l.maxWidthMm));
    const singleMaxH = Math.max(...profile.singleSizeLimits.map((l) => l.maxHeightMm));

    if (heightMatchSkins.length === 0) {
      reasons.push(
        `Entered height ${input.heightMm} mm (${mmToFeetInchesText(input.heightMm)}) exceeds ${profile.profileCode} documented max height (${singleMaxH} mm).`
      );
    }

    if (perLeafWidth > singleMaxW) {
      warnings.push(
        `Split per-leaf width (~${perLeafWidth} mm/leaf) exceeds single-leaf reference ${singleMaxW} mm; structural double-door clearance requires factory confirmation.`
      );
    }

    warnings.push(profile.doubleDoorConfirmationNote);
    warnings.push('Minimum manufacturable width/height NOT SPECIFIED in PDF; confirm exact fabrication tolerances.');

    return {
      profile,
      compatible: reasons.length === 0,
      requiresConfirmation: true,
      reasons,
      warnings,
    };
  }

  // Single Door Validation against exact skin limits (e.g. 60-28: SPC 4500x1000 vs Wood 3000x1000)
  const matchingSkins = profile.singleSizeLimits.filter(
    (lim) => input.widthMm <= lim.maxWidthMm && input.heightMm <= lim.maxHeightMm
  );

  if (matchingSkins.length === 0) {
    const limitsText = profile.singleSizeLimits
      .map((l) => `${l.skin}: max ${l.maxHeightMm}x${l.maxWidthMm} mm`)
      .join('; ');
    reasons.push(
      `Opening ${input.heightMm}x${input.widthMm} mm exceeds ${profile.profileCode} single-door max size (${limitsText}).`
    );
  } else if (matchingSkins.length < profile.singleSizeLimits.length) {
    // e.g. 60-28 above 3000 mm height works for 9 mm SPC (max 4500 mm) but not 9 mm Wood (max 3000 mm)
    const allowedSkins = matchingSkins.map((m) => m.skin).join(', ');
    warnings.push(
      `At ${input.heightMm} mm height, ${profile.profileCode} supports ONLY ${allowedSkins} (per p.${profile.sourcePage}).`
    );
  }

  warnings.push(
    'Minimum dimensions & wall-thickness tolerance are NOT SPECIFIED in the catalogue; verify structural clearance before ordering.'
  );

  return {
    profile,
    compatible: reasons.length === 0,
    requiresConfirmation: true,
    reasons,
    warnings,
  };
}

export function validateDoorSelection(
  input: OpeningDimensionInput,
  isDoubleDoor: boolean,
  design?: TrillionsDoorDesignRecord | null
): DoorSelectionValidationResult {
  const pool = design
    ? TRILLIONS_PROFILE_SERIES.filter((p) => design.compatibleProfileCodes.includes(p.profileCode))
    : TRILLIONS_PROFILE_SERIES;

  const evaluations = pool.map((profile) =>
    evaluateProfileCompatibility(profile, input, isDoubleDoor)
  );
  const compatible = evaluations.filter((e) => e.compatible);

  let blockedReason: string | null = null;
  if (compatible.length === 0) {
    if (!input.widthMm || !input.heightMm) {
      blockedReason = 'Enter both opening width and height to check compatible TAITON TRILLIONS profiles.';
    } else if (isDoubleDoor) {
      blockedReason =
        'No documented catalogue profile matches this opening height/direction. Review height limit or opening direction.';
    } else {
      const firstReason = evaluations[0]?.reasons[0] || 'Dimensions exceed single-door catalogue maximums.';
      blockedReason = `${firstReason} Switch to Double Door or adjust dimensions/opening direction.`;
    }
  }

  const warnings: string[] = [];
  if (isDoubleDoor) {
    warnings.push(
      'Double Door overall & per-leaf limits are NOT SPECIFIED in NEW DOOR CATALOGUE TRILLIONS.pdf — factory structural confirmation required.'
    );
  }
  if (input.openingDirection === 'outside' && compatible.length === 1 && compatible[0].profile.profileCode === '60-28') {
    warnings.push('Outside opening is only specified on 60-28 (p.12) in the catalogue.');
  }

  return {
    hasCompatibleProfile: compatible.length > 0,
    requiresDoubleDoorConfirmation: isDoubleDoor,
    requiresMinimumConfirmation: true,
    compatibleProfiles: evaluations,
    blockedReason,
    warnings,
  };
}
