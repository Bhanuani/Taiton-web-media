import type { TProNormalizedBox, TProRoomImageAsset, TProSelectionRegion } from '../../tproTypes';
import {
  getEffectiveAlignedBounds,
  type TProDoorAlignment,
} from './doorPerspectiveAligner';

export const STUDIO_CAMERA_Z = 5.2;
export const STUDIO_CAMERA_FOV = 46;
export const ROOM_PRODUCT_BASE_Z = 0.035;

export interface DoorRoomProjection {
  imgX: number;
  imgY: number;
  imgW: number;
  imgH: number;
  roomWorldW: number;
  roomWorldH: number;
  worldX: number;
  worldY: number;
  doorWidth: number;
  doorHeight: number;
  alignedBounds: TProNormalizedBox;
  inspectionScaleFactor: number;
}

export interface DoorRigTransformParams {
  projection: DoorRoomProjection;
  doorYaw: number;
  doorPitch: number;
  doorZoom: number;
  inspectMix: number;
  leftOpen: boolean;
  rightOpen: boolean;
  isDoubleDoor: boolean;
  openingDirection: 'inside' | 'outside';
  frameSizeMm: number;
}

export interface DoorRigTransformResult {
  x: number;
  y: number;
  z: number;
  finalScale: number;
  boundingRadius: number;
  maxFrontExtent: number;
}

/**
 * Computes exact non-clipping 3D door position, scale compensations, and bounding radius
 * shared between the product rig and camera controller so 360° spin + tilt never clip or vanish.
 */
export function computeDoorRigTransform(
  params: DoorRigTransformParams
): DoorRigTransformResult {
  const {
    projection,
    doorYaw,
    doorPitch,
    doorZoom,
    inspectMix,
    leftOpen,
    rightOpen,
    isDoubleDoor,
    openingDirection,
    frameSizeMm,
  } = params;

  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

  const x = lerp(projection.worldX, 0, inspectMix);
  const y = lerp(projection.worldY, 0, inspectMix);
  const inspectScale = lerp(1, projection.inspectionScaleFactor, inspectMix);
  const userScale = inspectScale * doorZoom;

  const halfW = projection.doorWidth * 0.5;
  const halfH = projection.doorHeight * 0.5;
  const frameHalfDepth = Math.max(
    0.045,
    (frameSizeMm / 1000) * 0.5 * (projection.doorHeight / 2.13)
  );
  const anyOpen = leftOpen || rightOpen;
  const swingDepth = anyOpen
    ? isDoubleDoor
      ? projection.doorWidth * 0.49
      : projection.doorWidth * 0.92
    : 0;

  // At rest (yaw=0, pitch=0) outside-swing goes into the Z=0 doorway cutout passage;
  // when rotated/tilted, ensure rotated geometry never penetrates behind the opaque wall around the opening.
  const leafNegZ =
    openingDirection === 'outside'
      ? Math.max(frameHalfDepth + 0.04, swingDepth)
      : frameHalfDepth + 0.04;
  const leafPosZ =
    openingDirection === 'inside'
      ? Math.max(frameHalfDepth + 0.04, swingDepth)
      : frameHalfDepth + 0.04;

  const cosY = Math.cos(doorYaw);
  const sinY = Math.sin(doorYaw);
  const cosP = Math.cos(doorPitch);
  const sinP = Math.sin(doorPitch);

  const negZFromZAxis =
    cosY * cosP >= 0 ? leafNegZ * (cosY * cosP) : leafPosZ * (-cosY * cosP);
  const posZFromZAxis =
    cosY * cosP >= 0 ? leafPosZ * (cosY * cosP) : leafNegZ * (-cosY * cosP);

  const exactWallClearance =
    halfW * Math.abs(sinY) +
    halfH * Math.abs(cosY * sinP) +
    negZFromZAxis +
    0.025;

  const spinWeight = Math.min(1, Math.hypot(doorYaw, doorPitch) * 3.0);
  const scaledWallClearance =
    spinWeight * Math.max(0, exactWallClearance * userScale - ROOM_PRODUCT_BASE_Z);
  const zRotForward = (1 - inspectMix) * scaledWallClearance;

  const distBase = STUDIO_CAMERA_Z - ROOM_PRODUCT_BASE_Z;
  const distSpin = Math.max(
    2.4,
    STUDIO_CAMERA_Z - (ROOM_PRODUCT_BASE_Z + zRotForward)
  );
  const roomSpinComp = lerp(Math.max(0.76, distSpin / distBase), 1, inspectMix);
  const finalScale = userScale * roomSpinComp;
  const zExtent = Math.max(frameHalfDepth + 0.05, swingDepth);
  const boundingRadius = Math.hypot(halfW, halfH, zExtent) * finalScale;
  const maxFrontExtent =
    (halfW * Math.abs(sinY) + halfH * Math.abs(cosY * sinP) + posZFromZAxis) *
    finalScale;

  return {
    x,
    y,
    z: ROOM_PRODUCT_BASE_Z + zRotForward,
    finalScale,
    boundingRadius,
    maxFrontExtent,
  };
}

export function computeRoomDoorProjection(
  viewportW: number,
  viewportH: number,
  imageAsset: TProRoomImageAsset,
  selection: TProSelectionRegion,
  alignment?: TProDoorAlignment | null
): DoorRoomProjection {
  const safeW = Math.max(1, viewportW);
  const safeH = Math.max(1, viewportH);
  const natW = Math.max(1, imageAsset.width);
  const natH = Math.max(1, imageAsset.height);

  // Fit uploaded photo cleanly edge-to-edge on width/height without cropping any visible pixels
  const scale = Math.min(safeW / natW, safeH / natH);
  const imgW = natW * scale;
  const imgH = natH * scale;
  const imgX = (safeW - imgW) / 2;
  const imgY = (safeH - imgH) / 2;

  const visibleH = 2 * STUDIO_CAMERA_Z * Math.tan((STUDIO_CAMERA_FOV * Math.PI) / 360);
  const visibleW = visibleH * (safeW / safeH);

  const roomWorldW = (imgW / safeW) * visibleW;
  const roomWorldH = (imgH / safeH) * visibleH;

  const alignedBounds = alignment
    ? getEffectiveAlignedBounds(alignment).bounds
    : selection.bounds;

  const comp = STUDIO_CAMERA_Z / (STUDIO_CAMERA_Z - ROOM_PRODUCT_BASE_Z);
  const cx = alignedBounds.x + alignedBounds.width / 2;
  const cy = alignedBounds.y + alignedBounds.height / 2;

  const worldX = ((cx - 0.5) * roomWorldW) / comp;
  const worldY = ((0.5 - cy) * roomWorldH) / comp;
  const doorWidth = Math.max(0.42, (alignedBounds.width * roomWorldW) / comp);
  const doorHeight = Math.max(0.84, (alignedBounds.height * roomWorldH) / comp);

  // Fill ~80% of 3D viewport height in 360 Inspect Mode while safe camera distance guards against near clipping
  const desiredInspectionH = visibleH * 0.8;
  const desiredInspectionW = visibleW * 0.74;
  const inspectionScaleFactor = Math.min(
    2.1,
    Math.max(0.88, Math.min(desiredInspectionH / doorHeight, desiredInspectionW / doorWidth))
  );

  return {
    imgX,
    imgY,
    imgW,
    imgH,
    roomWorldW,
    roomWorldH,
    worldX,
    worldY,
    doorWidth,
    doorHeight,
    alignedBounds,
    inspectionScaleFactor,
  };
}
