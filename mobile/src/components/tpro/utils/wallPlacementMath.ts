import type { TProWallInstallationConfig, TProWallPlacementMode } from '../tproTypes';

export const DEFAULT_WALL_INSTALLATION_CONFIG: TProWallInstallationConfig = {
  mode: 'middle-wall',
  wallThicknessMm: null,
  manualDepthOffsetMm: 0,
  wallThicknessIsAssumed: true,
};

export interface WallPlacementSolveInput {
  wallPlacement?: TProWallInstallationConfig | null;
  openingHeightWorld: number;
  openingHeightMm: number;
  productDepthWorld: number;
  productDepthMm?: number;
}

export interface WallPlacementSolveOutput {
  mode: TProWallPlacementMode;
  /** World Z coordinate of product center relative to Z=0 interior wall face (normal +Z) */
  productCenterZOffset: number;
  /** World Z of interior wall surface (0), wall midpoint (-T/2), and exterior wall surface (-T) */
  wallInsidePlaneZ: number;
  wallMiddlePlaneZ: number;
  wallOutsidePlaneZ: number;
  /** True when the Z=0 photo opening needs an alpha cutout so recessed/outward doors are not occluded */
  needsOpeningCutout: boolean;
  /** Depth of the interior architectural reveal (0 for proud Inside Wall mount; >0 only for cutout backdrop) */
  interiorRevealDepthWorld: number;
  /** Scale factor accounting for flange lap (inside wall) vs recessed jamb inset (middle/outside) */
  openingFitScale: number;
  /** Actual or assumed wall thickness in world units */
  wallThicknessWorld: number;
  wallThicknessIsAssumed: boolean;
  wallValidationWarning: string | null;
  label: string;
  geometricDescription: string;
}

export function getWallPlacementModeLabel(mode: TProWallPlacementMode): string {
  if (mode === 'inside-wall') return 'Inside Wall';
  if (mode === 'outside-wall') return 'Outside of the Wall';
  return 'Middle of the Wall';
}

/**
 * Computes exact Z-depth plane and wall reveal parameters relative to the room photo wall (Z = 0,
 * room-facing normal +Z), without floating products into empty room space or generating white jamb boxes.
 */
export function solveWallPlacementDepth(
  input: WallPlacementSolveInput
): WallPlacementSolveOutput {
  const cfg = input.wallPlacement ?? DEFAULT_WALL_INSTALLATION_CONFIG;
  const safeHeightMm = Math.max(1200, input.openingHeightMm || 2134);
  const mmToWorld = input.openingHeightWorld / safeHeightMm;

  const rawWallMm = cfg.wallThicknessMm;
  const hasMeasuredWall =
    typeof rawWallMm === 'number' &&
    Number.isFinite(rawWallMm) &&
    rawWallMm >= 60 &&
    rawWallMm <= 600;

  let wallValidationWarning: string | null = null;
  if (typeof rawWallMm === 'number' && Number.isFinite(rawWallMm) && (rawWallMm < 60 || rawWallMm > 600)) {
    wallValidationWarning = `Wall thickness ${Math.round(rawWallMm)} mm is outside 60–600 mm range; clamped to safe structural bounds.`;
  }

  // Never claim an unmeasured wall thickness is exact; keep visual reveal proportional
  const nominalRevealMm =
    typeof rawWallMm === 'number' && Number.isFinite(rawWallMm)
      ? Math.max(60, Math.min(600, rawWallMm))
      : 150;
  const wallThicknessWorld = Math.max(0.05, nominalRevealMm * mmToWorld);
  const manualWorld = Math.max(-0.22, Math.min(0.22, (cfg.manualDepthOffsetMm || 0) * mmToWorld));
  const halfProd = Math.max(0.014, input.productDepthWorld * 0.5);

  if (!wallValidationWarning && hasMeasuredWall && input.productDepthMm && nominalRevealMm < input.productDepthMm && cfg.mode !== 'inside-wall') {
    wallValidationWarning = `Wall thickness (${Math.round(nominalRevealMm)} mm) is narrower than product depth (${Math.round(input.productDepthMm)} mm); frame sits partially proud.`;
  }

  const wallInsidePlaneZ = 0;
  const wallMiddlePlaneZ = -wallThicknessWorld * 0.5;
  const wallOutsidePlaneZ = -wallThicknessWorld;

  if (cfg.mode === 'inside-wall') {
    // Attach rear mounting surface directly onto Z=0 interior wall plane (zero air gap).
    // Slight engagement allowance scales smoothly with measured wall thickness while staying <= 6 mm world.
    const flushContactOffset = hasMeasuredWall
      ? Math.min(0.006, Math.max(0.001, wallThicknessWorld * 0.02))
      : 0.002;
    const centerZ = halfProd + flushContactOffset + manualWorld;
    return {
      mode: 'inside-wall',
      productCenterZOffset: centerZ,
      wallInsidePlaneZ,
      wallMiddlePlaneZ,
      wallOutsidePlaneZ,
      needsOpeningCutout: centerZ < halfProd * 0.65,
      interiorRevealDepthWorld: 0,
      openingFitScale: 1.008,
      wallThicknessWorld,
      wallThicknessIsAssumed: !hasMeasuredWall,
      wallValidationWarning,
      label: 'Inside Wall',
      geometricDescription: hasMeasuredWall
        ? `Attached flush onto the interior wall face (0 mm gap · ${Math.round(nominalRevealMm)} mm wall reference).`
        : 'Attached flush onto the interior wall face with zero air gap.',
    };
  }

  if (cfg.mode === 'outside-wall') {
    const outerInset = Math.min(halfProd, wallThicknessWorld * 0.34);
    const centerZ = wallOutsidePlaneZ + outerInset + manualWorld;
    return {
      mode: 'outside-wall',
      productCenterZOffset: centerZ,
      wallInsidePlaneZ,
      wallMiddlePlaneZ,
      wallOutsidePlaneZ,
      needsOpeningCutout: true,
      interiorRevealDepthWorld: wallThicknessWorld * 0.92,
      openingFitScale: 0.985,
      wallThicknessWorld,
      wallThicknessIsAssumed: !hasMeasuredWall,
      wallValidationWarning,
      label: 'Outside of the Wall',
      geometricDescription: hasMeasuredWall
        ? `Aligned to the exterior face at −${Math.round(nominalRevealMm)} mm behind the room wall.`
        : 'Aligned to the estimated exterior wall face inside the doorway opening.',
    };
  }

  // middle-wall: geometric center plane inside [0, -wallThicknessWorld]
  const midCenterZ = wallMiddlePlaneZ + manualWorld;
  return {
    mode: 'middle-wall',
    productCenterZOffset: midCenterZ,
    wallInsidePlaneZ,
    wallMiddlePlaneZ,
    wallOutsidePlaneZ,
    needsOpeningCutout: true,
    interiorRevealDepthWorld: wallThicknessWorld * 0.5,
    openingFitScale: 0.994,
    wallThicknessWorld,
    wallThicknessIsAssumed: !hasMeasuredWall,
    wallValidationWarning,
    label: 'Middle of the Wall',
    geometricDescription: hasMeasuredWall
      ? `Centered at −${Math.round(nominalRevealMm * 0.5)} mm (midpoint of ${Math.round(nominalRevealMm)} mm wall thickness).`
      : 'Centered within the estimated 150 mm wall midpoint (enter site wall mm for exact plane).',
  };
}
