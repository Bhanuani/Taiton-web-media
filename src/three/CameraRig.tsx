import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { SCENES } from '../data/scenes';
import { evaluateJourneyCamera, SCENE_CAMERA_EVALUATORS } from './cameraMovements';
import { getMilestoneOrigin } from '../data/scenes';
import type { DeviceTier } from '../types/scene';

interface CameraRigProps {
  scrollProgressRef: React.MutableRefObject<number>;
  deviceTier: DeviceTier;
  inspectedOffset: { yaw: number; pitch: number; active: boolean };
  isDraggingDoorRef: React.MutableRefObject<boolean>;
  showroomReturnKey: number;
  onCrossedDoorway: () => void;
}

function getSceneIndexForProgress(p: number): number {
  let idx = 0;
  for (let i = 0; i < SCENES.length; i++) {
    if (p >= SCENES[i].range[0]) {
      idx = i;
    }
  }
  return idx;
}

const SCENE_CHOREOGRAPHY_DURATION = [
  2.4, // 01 Cosmic Hyper Zoom
  2.6, // 02 Tilt Up
  3.2, // 03 Fast 360 Orbit
  2.6, // 04 Crane Down
  2.8, // 05 Epic Drone Reveal
  2.8, // 06 FPV Drone Aggressive
  3.0, // 07 Bullet Time
  3.4, // 08 Large Scale Drone Orbit
  2.8, // 09 Epic Drone Reveal Alt
  2.6, // 10 Crane Up
  3.0, // 11 Slow Cinematic Arc
  2.5, // 12 Pedestal Down
  3.0, // 13 Slow Dolly Out
];

export function CameraRig({
  scrollProgressRef,
  deviceTier,
  inspectedOffset,
  isDraggingDoorRef,
  showroomReturnKey,
  onCrossedDoorway,
}: CameraRigProps) {
  void onCrossedDoorway;
  const { camera, pointer } = useThree();
  const smoothedProgress = useRef(0);
  const prevTargetProgress = useRef(0);
  const activeSceneIdxRef = useRef(0);
  const arrivalElapsedRef = useRef(0);

  const initialPose = useMemo(() => SCENE_CAMERA_EVALUATORS[0](getMilestoneOrigin(0), 0), []);
  const currentPos = useRef(new THREE.Vector3(...initialPose.position));
  const currentTarget = useRef(new THREE.Vector3(...initialPose.target));
  const desiredPos = useMemo(() => new THREE.Vector3(), []);
  const desiredTarget = useMemo(() => new THREE.Vector3(), []);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const rollQuat = useMemo(() => new THREE.Quaternion(), []);
  const zAxis = useMemo(() => new THREE.Vector3(0, 0, 1), []);

  // Re-trigger entry camera choreography cleanly on return from homepage
  useEffect(() => {
    const p = scrollProgressRef.current;
    const idx = getSceneIndexForProgress(p);
    smoothedProgress.current = p;
    prevTargetProgress.current = p;
    activeSceneIdxRef.current = idx;
    arrivalElapsedRef.current = 0;

    const startPose = SCENE_CAMERA_EVALUATORS[idx](getMilestoneOrigin(idx), 0);
    currentPos.current.set(...startPose.position);
    currentTarget.current.set(...startPose.target);
    camera.position.copy(currentPos.current);
    camera.lookAt(currentTarget.current);
  }, [showroomReturnKey, camera, scrollProgressRef]);

  useFrame((_, delta) => {
    const clampedDelta = Math.min(delta, 0.05);
    const targetProgress = scrollProgressRef.current;
    const targetIdx = getSceneIndexForProgress(targetProgress);

    // Detect timeline jump or transition into a new milestone scene -> play that scene's unique movement
    if (targetIdx !== activeSceneIdxRef.current) {
      activeSceneIdxRef.current = targetIdx;
      arrivalElapsedRef.current = 0;
    }

    // Also replay arrival move cleanly if user jumps far inside the same scene via button
    const progressStep = Math.abs(targetProgress - prevTargetProgress.current);
    prevTargetProgress.current = targetProgress;

    const dampSpeed = progressStep > 0.09 ? 14 : deviceTier.isMobile ? 8 : 5.8;
    smoothedProgress.current = THREE.MathUtils.damp(
      smoothedProgress.current,
      targetProgress,
      dampSpeed,
      clampedDelta
    );

    const dur = SCENE_CHOREOGRAPHY_DURATION[targetIdx] ?? 2.8;
    arrivalElapsedRef.current = Math.min(dur, arrivalElapsedRef.current + clampedDelta);
    const arrivalU = THREE.MathUtils.clamp(arrivalElapsedRef.current / dur, 0, 1);

    const pose = evaluateJourneyCamera(smoothedProgress.current, arrivalU);

    const dragLock = isDraggingDoorRef.current ? 0 : 1;
    const parallaxScale = (deviceTier.isMobile ? 0 : 0.28) * dragLock;
    const mouseX = pointer.x * parallaxScale;
    const mouseY = pointer.y * (parallaxScale * 0.45);

    desiredPos.set(
      pose.position[0] + mouseX + (inspectedOffset.active ? inspectedOffset.yaw * 1.4 : 0),
      Math.max(0.25, pose.position[1] + mouseY + (inspectedOffset.active ? inspectedOffset.pitch * 0.8 : 0)),
      pose.position[2]
    );
    desiredTarget.set(pose.target[0], pose.target[1], pose.target[2]);

    const lerpRate = 1 - Math.exp(-7.2 * clampedDelta);
    currentPos.current.lerp(desiredPos, lerpRate);
    currentTarget.current.lerp(desiredTarget, lerpRate);

    camera.position.copy(currentPos.current);
    camera.up.copy(upVec);
    camera.lookAt(currentTarget.current);

    if (Math.abs(pose.roll) > 0.0005 && !deviceTier.isMobile) {
      rollQuat.setFromAxisAngle(zAxis, pose.roll);
      camera.quaternion.multiply(rollQuat);
    }

    if (camera instanceof THREE.PerspectiveCamera) {
      const aspectBoost = camera.aspect < 1.45 ? Math.min(18, (1.45 - camera.aspect) * 20) : 0;
      const targetFov = Math.min(72, pose.fov + (deviceTier.isMobile ? 6 : 0) + aspectBoost);
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 5.5, clampedDelta);
        camera.updateProjectionMatrix();
      }
    }
  });

  return null;
}
