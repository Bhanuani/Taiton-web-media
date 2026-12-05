import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { evaluateJourneyCamera } from './cameraMovements';
import type { DeviceTier } from '../types/scene';

interface CameraRigProps {
  scrollProgressRef: React.MutableRefObject<number>;
  deviceTier: DeviceTier;
  inspectedOffset: { yaw: number; pitch: number; active: boolean };
  isDraggingDoorRef: React.MutableRefObject<boolean>;
  showroomReturnKey: number;
  onCrossedDoorway: () => void;
}

export function CameraRig({
  scrollProgressRef,
  deviceTier,
  inspectedOffset,
  isDraggingDoorRef,
  showroomReturnKey,
  onCrossedDoorway,
}: CameraRigProps) {
  void onCrossedDoorway;
  void isDraggingDoorRef;
  const { camera } = useThree();
  const smoothedProgress = useRef(0);

  const initialPose = useMemo(() => evaluateJourneyCamera(0), []);
  const currentPos = useRef(new THREE.Vector3(...initialPose.position));
  const currentTarget = useRef(new THREE.Vector3(...initialPose.target));
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const rollQuat = useMemo(() => new THREE.Quaternion(), []);
  const zAxis = useMemo(() => new THREE.Vector3(0, 0, 1), []);

  // Sync camera immediately to exact scroll position when entering showroom
  useEffect(() => {
    const p = scrollProgressRef.current;
    smoothedProgress.current = p;
    const pose = evaluateJourneyCamera(p);
    currentPos.current.set(...pose.position);
    currentTarget.current.set(...pose.target);
    camera.position.copy(currentPos.current);
    camera.lookAt(currentTarget.current);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
  }, [showroomReturnKey, camera, scrollProgressRef]);

  useFrame((_, delta) => {
    const clampedDelta = Math.min(delta, 0.05);
    const targetProgress = THREE.MathUtils.clamp(scrollProgressRef.current, 0, 1);

    // Responsive 1:1 scroll interpolation (zero independent autoplay, zero drift after stopping)
    const diff = Math.abs(targetProgress - smoothedProgress.current);
    if (diff < 0.00004) {
      smoothedProgress.current = targetProgress;
    } else {
      smoothedProgress.current = THREE.MathUtils.damp(
        smoothedProgress.current,
        targetProgress,
        deviceTier.isMobile ? 12 : 10,
        clampedDelta
      );
    }

    const pose = evaluateJourneyCamera(smoothedProgress.current);

    currentPos.current.set(
      pose.position[0] + (inspectedOffset.active ? inspectedOffset.yaw * 1.4 : 0),
      Math.max(0.25, pose.position[1] + (inspectedOffset.active ? inspectedOffset.pitch * 0.8 : 0)),
      pose.position[2]
    );
    currentTarget.current.set(pose.target[0], pose.target[1], pose.target[2]);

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
      if (Math.abs(camera.fov - targetFov) > 0.04) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
    }
  });

  return null;
}
