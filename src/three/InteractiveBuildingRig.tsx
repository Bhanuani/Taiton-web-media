import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface InteractiveBuildingRigProps {
  position?: [number, number, number];
  initialYaw?: number;
  maxPitchDown?: number;
  maxPitchUp?: number;
  autoCenterActive?: boolean;
  isDraggingObjectRef?: React.MutableRefObject<boolean>;
  children: React.ReactNode;
}

/**
 * Reusable 3D building interaction wrapper supporting smooth 360-degree
 * horizontal drag rotation and controlled vertical tilt for both mouse and touch,
 * without interfering with website vertical scrolling.
 */
export function InteractiveBuildingRig({
  position = [0, 0, 0],
  initialYaw = 0,
  maxPitchDown = -0.14,
  maxPitchUp = 0.28,
  autoCenterActive = false,
  isDraggingObjectRef,
  children,
}: InteractiveBuildingRigProps) {
  const groupRef = useRef<THREE.Group>(null);
  const dragRef = useRef({
    dragging: false,
    pointerId: null as number | null,
    lastX: 0,
    lastY: 0,
    targetYaw: initialYaw,
    currentYaw: initialYaw,
    targetPitch: 0,
    currentPitch: 0,
    hovered: false,
  });

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const ds = dragRef.current;
      if (!ds.dragging || e.pointerId !== ds.pointerId) return;

      const dx = e.clientX - ds.lastX;
      const dy = e.clientY - ds.lastY;
      ds.lastX = e.clientX;
      ds.lastY = e.clientY;

      ds.targetYaw += dx * 0.0075;
      ds.targetPitch = THREE.MathUtils.clamp(
        ds.targetPitch + dy * 0.0038,
        maxPitchDown,
        maxPitchUp
      );
    };

    const stopDragging = (e?: PointerEvent) => {
      const ds = dragRef.current;
      if (!ds.dragging) return;
      if (e && ds.pointerId !== null && e.pointerId !== ds.pointerId) return;
      ds.dragging = false;
      ds.pointerId = null;
      if (isDraggingObjectRef) {
        isDraggingObjectRef.current = false;
      }
      document.body.style.cursor = ds.hovered ? 'grab' : 'auto';
      document.body.style.userSelect = '';
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', stopDragging);
    window.addEventListener('pointercancel', stopDragging);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', stopDragging);
      window.removeEventListener('pointercancel', stopDragging);
      if (isDraggingObjectRef) {
        isDraggingObjectRef.current = false;
      }
      document.body.style.cursor = 'auto';
      document.body.style.userSelect = '';
    };
  }, [isDraggingObjectRef, maxPitchDown, maxPitchUp]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const ds = dragRef.current;

    // Smoothly align building entrance toward initial orientation when camera enters doorway
    if (autoCenterActive && !ds.dragging) {
      ds.targetYaw = initialYaw;
      ds.targetPitch = 0;
    }

    ds.currentYaw = THREE.MathUtils.damp(ds.currentYaw, ds.targetYaw, 6.5, dt);
    ds.currentPitch = THREE.MathUtils.damp(ds.currentPitch, ds.targetPitch, 6.5, dt);

    if (groupRef.current) {
      groupRef.current.rotation.y = ds.currentYaw;
      groupRef.current.rotation.x = ds.currentPitch;
    }
  });

  return (
    <group
      ref={groupRef}
      position={position}
      onPointerOver={(e) => {
        e.stopPropagation();
        dragRef.current.hovered = true;
        if (!dragRef.current.dragging) {
          document.body.style.cursor = 'grab';
        }
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        dragRef.current.hovered = false;
        if (!dragRef.current.dragging) {
          document.body.style.cursor = 'auto';
        }
      }}
      onPointerDown={(e) => {
        if (autoCenterActive) return;
        e.stopPropagation();
        dragRef.current.dragging = true;
        dragRef.current.pointerId = e.pointerId;
        dragRef.current.lastX = e.clientX;
        dragRef.current.lastY = e.clientY;
        if (isDraggingObjectRef) {
          isDraggingObjectRef.current = true;
        }
        document.body.style.cursor = 'grabbing';
        document.body.style.userSelect = 'none';
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        dragRef.current.targetYaw = initialYaw;
        dragRef.current.targetPitch = 0;
      }}
    >
      {children}
    </group>
  );
}
