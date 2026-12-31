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
}

export interface WallPlacementSolveOutput {
  mode: TProWallPlacementMode;
  /** Offset added in front of Z=0 room plane (in world units) */
  productCenterZOffset: number;
  /** Depth of the interior architectural wall reveal box (0 for inside-wall proud mount) */
  interiorRevealDepthWorld: number;
  /** Scale factor accounting for flange lap (inside wall) vs recessed jamb inset (middle/outside) */
  openingFitScale: number;
  /** Actual or assumed wall thickness in world units */
  wallThicknessWorld: number;
  wallThicknessIsAssumed: boolean;
  label: string;
  geometricDescription: string;
}

export function getWallPlacementModeLabel(mode: TProWallPlacementMode): string {
  if (mode === 'inside-wall') return 'Inside Wall';
  if (mode === 'outside-wall') return 'Outside of the Wall';
  return 'Middle of the Wall';
}

/**
 * Computes exact Z-depth plane and masonry reveal parameters across the three wall
 * installation modes without inventing unmeasured site wall thickness.
 */
export function solveWallPlacementDepth(
  input: WallPlacementSolveInput
): WallPlacementSolveOutput {
  const cfg = input.wallPlacement ?? DEFAULT_WALL_INSTALLATION_CONFIG;
  const safeHeightMm = Math.max(1200, input.openingHeightMm || 2134);
  const mmToWorld = input.openingHeightWorld / safeHeightMm;

  const hasMeasuredWall =
    typeof cfg.wallThicknessMm === 'number' &&
    Number.isFinite(cfg.wallThicknessMm) &&
    cfg.wallThicknessMm >= 60 &&
    cfg.wallThicknessMm <= 600;

  // Never claim an unmeasured wall thickness is exact; keep visual reveal proportional
  const nominalRevealMm = hasMeasuredWall ? cfg.wallThicknessMm! : 150;
  const wallThicknessWorld = Math.max(0.06, nominalRevealMm * mmToWorld);
  const manualWorld = Math.max(-0.15, Math.min(0.15, (cfg.manualDepthOffsetMm || 0) * mmToWorld));
  const halfProd = Math.max(0.015, input.productDepthWorld * 0.5);

  if (cfg.mode === 'inside-wall') {
    return {
      mode: 'inside-wall',
      // Mounted proud on the room-side face of the wall around the opening
      productCenterZOffset: halfProd + wallThicknessWorld * 0.68 + 0.025 + manualWorld,
      interiorRevealDepthWorld: 0,
      openingFitScale: 1.018,
      wallThicknessWorld,
      wallThicknessIsAssumed: !hasMeasuredWall,
      label: 'Inside Wall',
      geometricDescription:
        'Mounted flush against the interior wall plane overlapping the opening boundary.',
    };
  }

  if (cfg.mode === 'outside-wall') {
    return {
      mode: 'outside-wall',
      // Positioned closest to the far/exterior opening plane with full interior reveal depth visible when orbiting
      productCenterZOffset: halfProd + 0.012 + manualWorld,
      interiorRevealDepthWorld: wallThicknessWorld * 0.92,
      openingFitScale: 0.978,
      wallThicknessWorld,
      wallThicknessIsAssumed: !hasMeasuredWall,
      label: 'Outside of the Wall',
      geometricDescription:
        'Aligned to the exterior wall face with interior wall reveal depth preserved ahead of the unit.',
    };
  }

  // middle-wall: geometric midpoint between room face and exterior reveal face
  return {
    mode: 'middle-wall',
    productCenterZOffset: halfProd + wallThicknessWorld * 0.36 + manualWorld,
    interiorRevealDepthWorld: wallThicknessWorld * 0.5,
    openingFitScale: 0.992,
    wallThicknessWorld,
    wallThicknessIsAssumed: !hasMeasuredWall,
    label: 'Middle of the Wall',
    geometricDescription: hasMeasuredWall
      ? `Centered at the middle plane of the ${Math.round(cfg.wallThicknessMm!)} mm wall thickness.`
      : 'Centered within the estimated wall reveal (enter site wall thickness in mm for exact reveal depth).',
  };
}
