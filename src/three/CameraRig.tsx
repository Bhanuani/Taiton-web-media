import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CAMERA_KEYFRAMES, FINALE_DOORWAY_Z } from '../data/scenes';
import type { DeviceTier } from '../types/scene';

// Center doorway world Z and post-crossing flash plane
const DOORWAY_PLANE_Z = FINALE_DOORWAY_Z;
const POST_DOORWAY_FLASH_Z = DOORWAY_PLANE_Z - 0.6;

interface CameraRigProps {
  scrollProgressRef: React.MutableRefObject<number>;
  deviceTier: DeviceTier;
  inspectedOffset: { yaw: number; pitch: number; active: boolean };
  isDraggingDoorRef: React.MutableRefObject<boolean>;
  showroomReturnKey: number;
  onCrossedDoorway: () => void;
  paused?: boolean;
}

function sampleKeyframes(progress: number) {
  const p = THREE.MathUtils.clamp(progress, 0, 1);
  let i = 0;
  while (i < CAMERA_KEYFRAMES.length - 2 && p > CAMERA_KEYFRAMES[i + 1].progress) {
    i++;
  }
  const a = CAMERA_KEYFRAMES[i];
  const b = CAMERA_KEYFRAMES[i + 1];
  const span = Math.max(b.progress - a.progress, 0.0001);
  const rawT = THREE.MathUtils.clamp((p - a.progress) / span, 0, 1);
  // Smoothstep cubic-like easing between spline segments
  const t = rawT * rawT * (3 - 2 * rawT);

  return {
    position: [
      THREE.MathUtils.lerp(a.position[0], b.position[0], t),
      THREE.MathUtils.lerp(a.position[1], b.position[1], t),
      THREE.MathUtils.lerp(a.position[2], b.position[2], t),
    ] as [number, number, number],
    target: [
      THREE.MathUtils.lerp(a.target[0], b.target[0], t),
      THREE.MathUtils.lerp(a.target[1], b.target[1], t),
      THREE.MathUtils.lerp(a.target[2], b.target[2], t),
    ] as [number, number, number],
    fov: THREE.MathUtils.lerp(a.fov, b.fov, t),
    roll: THREE.MathUtils.lerp(a.roll ?? 0, b.roll ?? 0, t),
  };
}

export function CameraRig({
  scrollProgressRef,
  deviceTier,
  inspectedOffset,
  isDraggingDoorRef,
  showroomReturnKey,
  onCrossedDoorway,
  paused = false,
}: CameraRigProps) {
  const { camera, pointer } = useThree();
  const smoothedProgress = useRef(0);
  const currentPos = useRef(new THREE.Vector3(-9.6, 3.6, 22.8));
  const currentTarget = useRef(new THREE.Vector3(0.6, 6.2, -3.0));
  const crossedTriggeredRef = useRef(false);
  const pressedKeysRef = useRef<Set<string>>(new Set());
  const keyboardOffsetRef = useRef({ x: 0, y: 0 });
  const desiredPos = useMemo(() => new THREE.Vector3(), []);
  const desiredTarget = useMemo(() => new THREE.Vector3(), []);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const rollQuat = useMemo(() => new THREE.Quaternion(), []);
  const zAxis = useMemo(() => new THREE.Vector3(0, 0, 1), []);

  // Snap camera immediately when returning from homepage so it never re-triggers post-doorway flash
  useEffect(() => {
    const p = scrollProgressRef.current;
    const kf = sampleKeyframes(p);
    smoothedProgress.current = p;
    currentPos.current.set(kf.position[0], kf.position[1], kf.position[2]);
    currentTarget.current.set(kf.target[0], kf.target[1], kf.target[2]);
    keyboardOffsetRef.current.x = 0;
    keyboardOffsetRef.current.y = 0;
    camera.position.copy(currentPos.current);
    camera.lookAt(currentTarget.current);
    crossedTriggeredRef.current = false;
  }, [showroomReturnKey, camera, scrollProgressRef]);

  // Allow users to explore rooms using keyboard controls (A/D or Left/Right pan, Q/E height, W/S walk, R reset)
  useEffect(() => {
    if (paused) {
      pressedKeysRef.current.clear();
      return;
    }

    const isInteractiveElement = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isInteractiveElement(e.target)) return;
      if (e.code === 'KeyR') {
        keyboardOffsetRef.current.x = 0;
        keyboardOffsetRef.current.y = 0;
        return;
      }
      pressedKeysRef.current.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeysRef.current.delete(e.code);
    };

    const onBlur = () => {
      pressedKeysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      pressedKeysRef.current.clear();
    };
  }, [paused]);

  useFrame((state, delta) => {
    const clampedDelta = Math.min(delta, 0.05);
    const targetProgress = scrollProgressRef.current;
    smoothedProgress.current = THREE.MathUtils.damp(
      smoothedProgress.current,
      targetProgress,
      deviceTier.isMobile ? 7.5 : 5.2,
      clampedDelta
    );

    const kf = sampleKeyframes(smoothedProgress.current);

    // Subtle slow orbital float on Hero (Scene 01) + mouse parallax (suppressed while dragging a door or entering doorway)
    const heroWeight = 1 - THREE.MathUtils.smoothstep(smoothedProgress.current, 0.02, 0.16);
    const t = state.clock.elapsedTime;
    const orbitalDriftX = Math.sin(t * 0.22) * 1.15 * heroWeight;
    const orbitalDriftZ = (Math.cos(t * 0.22) - 1) * 0.65 * heroWeight;

    const doorwayCenterLock = 1 - THREE.MathUtils.smoothstep(smoothedProgress.current, 0.89, 0.945);
    const dragLock = isDraggingDoorRef.current ? 0 : 1;
    const parallaxScale = (deviceTier.isMobile ? 0 : 0.45) * doorwayCenterLock * dragLock;
    const mouseX = pointer.x * parallaxScale;
    const mouseY = pointer.y * (parallaxScale * 0.55);

    const keys = pressedKeysRef.current;
    if (keys.size > 0) {
      const panSpeed = 1.85 * clampedDelta;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) {
        keyboardOffsetRef.current.x = THREE.MathUtils.clamp(keyboardOffsetRef.current.x - panSpeed, -1.6, 1.6);
      }
      if (keys.has('ArrowRight') || keys.has('KeyD')) {
        keyboardOffsetRef.current.x = THREE.MathUtils.clamp(keyboardOffsetRef.current.x + panSpeed, -1.6, 1.6);
      }
      if (keys.has('KeyQ')) {
        keyboardOffsetRef.current.y = THREE.MathUtils.clamp(keyboardOffsetRef.current.y - panSpeed * 0.6, -0.45, 0.55);
      }
      if (keys.has('KeyE')) {
        keyboardOffsetRef.current.y = THREE.MathUtils.clamp(keyboardOffsetRef.current.y + panSpeed * 0.6, -0.45, 0.55);
      }
      if (keys.has('KeyW')) {
        window.scrollBy({ top: 360 * clampedDelta, behavior: 'auto' });
      }
      if (keys.has('KeyS')) {
        window.scrollBy({ top: -360 * clampedDelta, behavior: 'auto' });
      }
    }

    const kbX = keyboardOffsetRef.current.x * doorwayCenterLock;
    const kbY = keyboardOffsetRef.current.y * doorwayCenterLock;

    desiredPos.set(
      kf.position[0] + orbitalDriftX + mouseX + kbX + (inspectedOffset.active ? inspectedOffset.yaw * 1.4 : 0),
      kf.position[1] + mouseY + kbY + (inspectedOffset.active ? inspectedOffset.pitch * 0.8 : 0),
      kf.position[2] + orbitalDriftZ
    );
    desiredTarget.set(kf.target[0] + kbX * 0.35, kf.target[1] + kbY * 0.25, kf.target[2]);

    currentPos.current.lerp(desiredPos, 1 - Math.exp(-6.5 * clampedDelta));
    currentTarget.current.lerp(desiredTarget, 1 - Math.exp(-6.5 * clampedDelta));

    camera.position.copy(currentPos.current);
    camera.up.copy(upVec);
    camera.lookAt(currentTarget.current);

    // Trigger cinematic flash ONLY after the camera has physically crossed to the other side of the doorway
    if (
      !crossedTriggeredRef.current &&
      smoothedProgress.current >= 0.965 &&
      camera.position.z <= POST_DOORWAY_FLASH_Z
    ) {
      crossedTriggeredRef.current = true;
      onCrossedDoorway();
    } else if (camera.position.z > DOORWAY_PLANE_Z + 0.5) {
      crossedTriggeredRef.current = false;
    }

    if (Math.abs(kf.roll) > 0.0005 && !deviceTier.isMobile) {
      rollQuat.setFromAxisAngle(zAxis, kf.roll);
      camera.quaternion.multiply(rollQuat);
    }

    if (camera instanceof THREE.PerspectiveCamera) {
      const aspectBoost = camera.aspect < 1.45 ? Math.min(18, (1.45 - camera.aspect) * 20) : 0;
      const targetFov = Math.min(68, kf.fov + (deviceTier.isMobile ? 6 : 0) + aspectBoost);
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 5, clampedDelta);
        camera.updateProjectionMatrix();
      }
    }
  });

  return null;
}
