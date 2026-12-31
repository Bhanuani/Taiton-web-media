export type StudioInteractionMode = 'room-placement' | 'inspection';

export type StudioGestureTarget = 'none' | 'room-camera' | 'door-rotate';

export interface DoorOrbitState {
  yaw: number;
  pitch: number;
  zoom: number;
}

export interface RoomCameraState {
  yaw: number;
  pitch: number;
  zoom: number;
}

export const TAP_TRAVEL_THRESHOLD_PX = 8;

export function isPointerTap(
  startX: number,
  startY: number,
  endX: number,
  endY: number
): boolean {
  return Math.hypot(endX - startX, endY - startY) <= TAP_TRAVEL_THRESHOLD_PX;
}

export function clampDoorOrbit(
  next: Partial<DoorOrbitState>,
  current: DoorOrbitState,
  mode: StudioInteractionMode = 'room-placement'
): DoorOrbitState {
  const maxPitch = mode === 'inspection' ? 0.58 : 0.48;
  const minZoom = mode === 'inspection' ? 0.72 : 0.78;
  const maxZoom = mode === 'inspection' ? 1.75 : 1.65;
  return {
    yaw: next.yaw ?? current.yaw,
    pitch: Math.max(-maxPitch, Math.min(maxPitch, next.pitch ?? current.pitch)),
    zoom: Math.max(minZoom, Math.min(maxZoom, next.zoom ?? current.zoom)),
  };
}

/**
 * Allows full continuous 360-degree room orbit (`yaw` unbounded) with safe vertical tilt & zoom bounds.
 */
export function clampRoomCamera(
  next: Partial<RoomCameraState>,
  current: RoomCameraState
): RoomCameraState {
  return {
    yaw: next.yaw ?? current.yaw,
    pitch: Math.max(-0.52, Math.min(0.68, next.pitch ?? current.pitch)),
    zoom: Math.max(0.65, Math.min(2.25, next.zoom ?? current.zoom)),
  };
}
