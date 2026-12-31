import type { TProDetailedRoomAnalysis, TProNormalizedBox } from '../../tproTypes';
import { getTelescopicConfigSpec } from '../data/tavicTelescopicCatalog';
import type {
  TelescopicConfigId,
  TelescopicDirectionRecommendation,
  TelescopicDutyGrade,
  TelescopicHandleSide,
  TelescopicSlideDirection,
} from '../data/tavicTelescopicTypes';

export interface TelescopicPanelComputedState {
  panelIndex: number;
  role: 'fixed' | 'sliding';
  trackLaneIndex: number;
  centerX: number;
  centerZ: number;
  panelWidth: number;
  panelHeight: number;
  isLeadHandlePanel: boolean;
  closedCenterX: number;
  maxOpenCenterX: number;
}

export interface TelescopicAssemblyLayout {
  configId: TelescopicConfigId;
  slidingDirection: TelescopicSlideDirection;
  handleSide: TelescopicHandleSide;
  totalPanels: number;
  trackLaneCount: number;
  panelWidth: number;
  panelHeight: number;
  overlapWidth: number;
  strideX: number;
  profileFaceW: number;
  profileDepthZ: number;
  hookLipW: number;
  trackHeight: number;
  trackDepthPerLane: number;
  totalTrackWidth: number;
  trackCenterX: number;
  trackY: number;
  doorCenterY: number;
  /** Maximum travel distance of the lead panel from 0 -> 1 */
  leadMaxTravel: number;
  panels: readonly TelescopicPanelComputedState[];
}

export interface TelescopicKinematicsParams {
  configId: TelescopicConfigId;
  duty: TelescopicDutyGrade;
  openingWidthWorld: number;
  openingHeightWorld: number;
  openingHeightMm: number;
  handleSide: TelescopicHandleSide;
  /** 0 = closed across entire opening; 1 = fully telescopically stacked */
  openProgress: number;
}

/**
 * Pure mechanical kinematic solver strictly following TAVIC CATALOGUE #EDITION-06 (PDF pp. 5, 8):
 * - Panels slide opposite to handleSide
 * - Parallel stepped track lanes (PLAN view) prevent inter-panel collisions
 * - Interlock overlap matches TAV-VDP-35 (35mm) + TAV-VDP-35-HK (42mm / 4.85mm hook) proportions
 * - Fixed panel (X) remains strictly stationary at displacement = 0
 * - Sliding panels move simultaneously in synchronized telescopic ratios (1x, 2x, 3x, 4x stride)
 */
export function computeTelescopicAssemblyLayout(
  params: TelescopicKinematicsParams
): TelescopicAssemblyLayout {
  const {
    configId,
    duty,
    openingWidthWorld,
    openingHeightWorld,
    openingHeightMm,
    handleSide,
    openProgress,
  } = params;

  const cfg = getTelescopicConfigSpec(configId);
  const clampedP = Math.max(0, Math.min(1, openProgress));
  const totalPanels = cfg.slidingPanelCount + cfg.fixedPanelCount;
  const slidingDirection: TelescopicSlideDirection =
    handleSide === 'right' ? 'left' : 'right';
  const dirSign = slidingDirection === 'left' ? -1 : 1;

  // Scale millimeter extrusion proportions strictly to world height
  const mmToWorld = openingHeightWorld / Math.max(1200, openingHeightMm);
  const profileFaceW = Math.max(0.014, 35 * mmToWorld);
  const hookLipW = Math.max(0.003, 4.85 * mmToWorld);
  const profileDepthZ = Math.max(0.012, 16 * mmToWorld);
  const trackHeight = Math.max(0.024, (duty === 'hd-80kg' ? 46 : 35) * mmToWorld);
  const overlapWidth = totalPanels > 1 ? profileFaceW * 0.85 + hookLipW : 0;

  const panelW =
    totalPanels === 1
      ? openingWidthWorld
      : (openingWidthWorld + (totalPanels - 1) * overlapWidth) / totalPanels;
  const strideX = panelW - overlapWidth;

  const trackLaneCount = cfg.trackCount;
  const trackDepthPerLane = Math.max(0.026, (duty === 'hd-80kg' ? 40 : 36) * mmToWorld);
  const panelHeight = Math.max(0.4, openingHeightWorld - trackHeight * 0.42);
  const doorCenterY = -trackHeight * 0.21;
  const trackY = openingHeightWorld / 2 - trackHeight / 2;

  // Anchor index 0 starts on stack side (-dirSign side of opening)
  // Left slide (dirSign = -1) -> stack side is LEFT (-openingWidthWorld / 2)
  // Right slide (dirSign = +1) -> stack side is RIGHT (+openingWidthWorld / 2)
  const stackEdgeX = dirSign < 0 ? -openingWidthWorld / 2 : openingWidthWorld / 2;

  const panels: TelescopicPanelComputedState[] = [];

  if (cfg.fixedPanelCount === 1) {
    // S+1 Configurations: Panel 0 is FIXED on stack side in rearmost track lane (lane 0)
    // Sliding panels k = 1..S step forward in +Z lane k and move k * strideX in dirSign
    for (let i = 0; i < totalPanels; i += 1) {
      const closedCenterX =
        stackEdgeX - dirSign * (panelW / 2 + i * strideX);
      const travel = i === 0 ? 0 : dirSign * i * strideX;
      const centerX = closedCenterX + travel * clampedP;
      const centerZ = trackDepthPerLane * (i + 0.5);

      panels.push({
        panelIndex: i,
        role: i === 0 ? 'fixed' : 'sliding',
        trackLaneIndex: i,
        centerX,
        centerZ,
        panelWidth: panelW,
        panelHeight,
        isLeadHandlePanel: i === totalPanels - 1,
        closedCenterX,
        maxOpenCenterX: closedCenterX + travel,
      });
    }

    return {
      configId,
      slidingDirection,
      handleSide,
      totalPanels,
      trackLaneCount,
      panelWidth: panelW,
      panelHeight,
      overlapWidth,
      strideX,
      profileFaceW,
      profileDepthZ,
      hookLipW,
      trackHeight,
      trackDepthPerLane,
      totalTrackWidth: openingWidthWorld,
      trackCenterX: 0,
      trackY,
      doorCenterY,
      leadMaxTravel: Math.max(0.05, cfg.slidingPanelCount * strideX),
      panels,
    };
  }

  // S+0 Configurations: No fixed glass panel — wall beside opening acts as stack pocket.
  // Top overhead track extends by 1 full panel bay outside the opening onto the stacking wall!
  // Panel 0 (closest to stack jamb) travels 1 full bay onto the wall so 100% of opening clears.
  const wallPocketBayStride = panelW + profileFaceW * 0.35;
  const wallParkCenterX = stackEdgeX + dirSign * (panelW / 2 + profileFaceW * 0.25);

  for (let i = 0; i < totalPanels; i += 1) {
    const closedCenterX =
      stackEdgeX - dirSign * (panelW / 2 + i * strideX);
    const fullOpenX = wallParkCenterX;
    const travel = fullOpenX - closedCenterX;
    const centerX = closedCenterX + travel * clampedP;
    const centerZ = trackDepthPerLane * (i + 0.5);

    panels.push({
      panelIndex: i,
      role: 'sliding',
      trackLaneIndex: i,
      centerX,
      centerZ,
      panelWidth: panelW,
      panelHeight,
      isLeadHandlePanel: i === totalPanels - 1,
      closedCenterX,
      maxOpenCenterX: fullOpenX,
    });
  }

  const totalTrackWidth = openingWidthWorld + wallPocketBayStride;
  const trackCenterX = dirSign * (wallPocketBayStride / 2);

  return {
    configId,
    slidingDirection,
    handleSide,
    totalPanels,
    trackLaneCount,
    panelWidth: panelW,
    panelHeight,
    overlapWidth,
    strideX,
    profileFaceW,
    profileDepthZ,
    hookLipW,
    trackHeight,
    trackDepthPerLane,
    totalTrackWidth,
    trackCenterX,
    trackY,
    doorCenterY,
    leadMaxTravel: Math.max(
      0.05,
      Math.abs(panels[panels.length - 1]?.maxOpenCenterX - panels[panels.length - 1]?.closedCenterX || panelW)
    ),
    panels,
  };
}

/**
 * Computes incremental change in normalized openProgress [0..1] from a world-X drag delta
 * while enforcing synchronized telescopic coupling and clamping inside track stops.
 */
export function applyTelescopicDragDelta(
  currentProgress: number,
  worldDeltaX: number,
  grabbedPanelIndex: number,
  layout: TelescopicAssemblyLayout
): number {
  const grabbed = layout.panels[grabbedPanelIndex];
  if (!grabbed || grabbed.role === 'fixed') return currentProgress;

  const panelMaxSignedTravel = grabbed.maxOpenCenterX - grabbed.closedCenterX;
  if (Math.abs(panelMaxSignedTravel) < 1e-4) return currentProgress;

  const deltaProgress = worldDeltaX / panelMaxSignedTravel;
  return Math.max(0, Math.min(1, currentProgress + deltaProgress));
}

/**
 * Analyses available side wall clearance around the marked opening & Gemini room cues
 * to recommend slide direction / handle position — or explicitly request user confirmation
 * when left vs right wall margins are nearly equal or ambiguous.
 */
export function recommendTelescopicDirection(
  configId: TelescopicConfigId,
  selectionBounds: TProNormalizedBox | null | undefined,
  roomAnalysis: TProDetailedRoomAnalysis | null
): TelescopicDirectionRecommendation {
  const cfg = getTelescopicConfigSpec(configId);
  const b = selectionBounds ?? roomAnalysis?.suggestedInstallBox ?? {
    x: 0.28,
    y: 0.14,
    width: 0.44,
    height: 0.72,
  };

  const leftWallFraction = Math.max(0, b.x);
  const rightWallFraction = Math.max(0, 1 - (b.x + b.width));
  const diff = Math.abs(leftWallFraction - rightWallFraction);

  // Check if lighting/existing objects analysis hints an obstruction
  const objectsText = (roomAnalysis?.existingObjects ?? []).join(' ').toLowerCase();
  const hasClearLeft = !objectsText.includes('left cabinet') && !objectsText.includes('shelf on left');

  if (!cfg.requiresWallPocketExtension) {
    // S+1 stacks over fixed panel within opening; side wall clearance is less restrictive,
    // though handle side is clearest opposite the side wall near light switch/fixtures
    if (diff < 0.08) {
      return {
        recommendedHandleSide: 'right',
        recommendedSlideDirection: 'left',
        confidence: 'ambiguous-needs-confirmation',
        leftWallFraction,
        rightWallFraction,
        reason:
          'Left and right wall clearances look balanced. Please confirm whether the handle sits on the Right (slides Left) or Left (slides Right).',
      };
    }
    const recommendLeftSlide = rightWallFraction >= leftWallFraction;
    return {
      recommendedHandleSide: recommendLeftSlide ? 'right' : 'left',
      recommendedSlideDirection: recommendLeftSlide ? 'left' : 'right',
      confidence: 'clear-space',
      leftWallFraction,
      rightWallFraction,
      reason: recommendLeftSlide
        ? 'More accessible space on right side for handle entry; fixed panel anchors left and panels telescope left.'
        : 'Fixed panel anchors right; panels telescope right with handle on left stile.',
    };
  }

  // S+0 needs open adjacent wall pocket equal to >= 1 panel width!
  if (diff >= 0.08 && Math.max(leftWallFraction, rightWallFraction) >= 0.14) {
    const parkLeft = leftWallFraction >= rightWallFraction && hasClearLeft;
    return {
      recommendedHandleSide: parkLeft ? 'right' : 'left',
      recommendedSlideDirection: parkLeft ? 'left' : 'right',
      confidence: 'clear-space',
      leftWallFraction,
      rightWallFraction,
      reason: parkLeft
        ? `Left wall offers ~${Math.round(leftWallFraction * 100)}% run width for ${cfg.catalogueCode} wall-mounted track pocket (handle on Right, slides Left).`
        : `Right wall offers ~${Math.round(rightWallFraction * 100)}% run width for ${cfg.catalogueCode} wall-mounted track pocket (handle on Left, slides Right).`,
    };
  }

  return {
    recommendedHandleSide: leftWallFraction >= rightWallFraction ? 'right' : 'left',
    recommendedSlideDirection: leftWallFraction >= rightWallFraction ? 'left' : 'right',
    confidence: 'ambiguous-needs-confirmation',
    leftWallFraction,
    rightWallFraction,
    reason:
      'Wall pocket clearance beside the opening cannot be confirmed solely from this photo. Please confirm Left or Right handle side.',
  };
}
