import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AUTOMATIC_DOOR_ASSET_SLOT } from '../data/milestoneAssets';
import type { TaitonMaterialSet } from './materials';
import { isNativeAndroid } from '../native/capacitorBridge';

interface TavicPartitionShowcaseProps {
  position: [number, number, number];
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  visibilityRange: [number, number];
  isMobile?: boolean;
  isDraggingObjectRef?: React.MutableRefObject<boolean>;
}

/**
 * Scene 06 (2021): TAVIC Office Partition & Prepared Automatic Door Bay
 * Replaces the previous incorrect swing entrance door next to TAVIC with:
 * 1) Left Wing: Genuine slimline TAVIC double-glazed acoustic office partition wall.
 * 2) Right Wing: Clean Automatic Door portal bay with overhead drive beam, track rail,
 *    and ready asset slot (`AUTOMATIC_DOOR_ASSET_SLOT.imageUrl`) for the user's reference asset.
 * - Full independent 360° vertical rotation and click-to-operate automatic sliding glass doors.
 */
export function TavicPartitionShowcase({
  position,
  materials,
  scrollProgressRef,
  visibilityRange,
  isMobile = false,
  isDraggingObjectRef,
}: TavicPartitionShowcaseProps) {
  const rootRef = useRef<THREE.Group>(null);
  const turntableRef = useRef<THREE.Group>(null);
  const leftAutoDoorRef = useRef<THREE.Group>(null);
  const rightAutoDoorRef = useRef<THREE.Group>(null);
  const isAndroidShowroom = useMemo(() => isNativeAndroid(), []);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [autoDoorTex, setAutoDoorTex] = useState<THREE.Texture | null>(null);
  const dragState = useRef({
    dragging: false,
    pointerId: null as number | null,
    downX: 0,
    downY: 0,
    lastX: 0,
    lastY: 0,
    movedDist: 0,
    targetYaw: 0,
    currentYaw: 0,
    targetPitch: 0,
    currentPitch: 0,
  });

  const officeConcrete = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#272C33'),
        roughness: 0.72,
        metalness: 0.14,
      }),
    []
  );

  useEffect(() => {
    return () => officeConcrete.dispose();
  }, [officeConcrete]);

  useEffect(() => {
    if (!AUTOMATIC_DOOR_ASSET_SLOT.imageUrl) {
      setAutoDoorTex(null);
      return;
    }
    let disposed = false;
    const loader = new THREE.TextureLoader();
    const tex = loader.load(AUTOMATIC_DOOR_ASSET_SLOT.imageUrl, (resolved) => {
      if (disposed) {
        resolved.dispose();
        return;
      }
      resolved.colorSpace = THREE.SRGBColorSpace;
      resolved.anisotropy = 8;
      setAutoDoorTex(resolved);
    });
    return () => {
      disposed = true;
      tex.dispose();
    };
  }, []);

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const ds = dragState.current;
      if (!ds.dragging || e.pointerId !== ds.pointerId) return;
      const dx = e.clientX - ds.lastX;
      const dy = e.clientY - ds.lastY;
      ds.lastX = e.clientX;
      ds.lastY = e.clientY;
      ds.movedDist = Math.hypot(e.clientX - ds.downX, e.clientY - ds.downY);
      ds.targetYaw += dx * 0.008;
      ds.targetPitch = THREE.MathUtils.clamp(ds.targetPitch + dy * 0.007, -1.0, 1.0);
    };

    const handleUp = (e: PointerEvent) => {
      const ds = dragState.current;
      if (!ds.dragging || e.pointerId !== ds.pointerId) return;
      const wasClick = ds.movedDist < 6;
      ds.dragging = false;
      ds.pointerId = null;
      if (isDraggingObjectRef) isDraggingObjectRef.current = false;
      document.body.style.cursor = 'auto';
      if (wasClick) {
        setDoorsOpen((prev) => !prev);
      }
    };

    const handleSpinEvent = (e: Event) => {
      const custom = e as CustomEvent<{ sceneIndex: number; action?: 'spin' | 'reset' }>;
      if (custom.detail?.sceneIndex !== 6) return;
      if (custom.detail.action === 'reset') {
        dragState.current.targetYaw = 0;
        dragState.current.targetPitch = 0;
      } else {
        dragState.current.targetYaw += Math.PI * 2;
      }
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    window.addEventListener('taiton:rotate360', handleSpinEvent);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      window.removeEventListener('taiton:rotate360', handleSpinEvent);
    };
  }, [isDraggingObjectRef]);

  useFrame((_, delta) => {
    const p = scrollProgressRef.current;
    const isVisible = p >= visibilityRange[0] && p <= visibilityRange[1];

    if (rootRef.current) {
      rootRef.current.visible = isVisible;
    }
    if (!isVisible) return;

    const dt = Math.min(delta, 0.05);

    if (turntableRef.current) {
      dragState.current.currentYaw = THREE.MathUtils.damp(
        dragState.current.currentYaw,
        dragState.current.targetYaw,
        7.5,
        dt
      );
      dragState.current.currentPitch = THREE.MathUtils.damp(
        dragState.current.currentPitch,
        dragState.current.targetPitch,
        7.5,
        dt
      );
      turntableRef.current.rotation.order = 'YXZ';
      turntableRef.current.rotation.y = dragState.current.currentYaw;
      turntableRef.current.rotation.x = dragState.current.currentPitch;
    }

    const travel = doorsOpen ? 0.52 : 0;
    if (leftAutoDoorRef.current && rightAutoDoorRef.current) {
      leftAutoDoorRef.current.position.x = THREE.MathUtils.damp(
        leftAutoDoorRef.current.position.x,
        -0.31 - travel,
        6,
        dt
      );
      rightAutoDoorRef.current.position.x = THREE.MathUtils.damp(
        rightAutoDoorRef.current.position.x,
        0.31 + travel,
        6,
        dt
      );
    }
  });

  const displayScale = isMobile ? 0.76 : 1.0;

  return (
    <group
      ref={rootRef}
      position={position}
      onPointerDown={(e) => {
        e.stopPropagation();
        const ds = dragState.current;
        ds.dragging = true;
        ds.pointerId = e.pointerId;
        ds.downX = e.clientX;
        ds.downY = e.clientY;
        ds.lastX = e.clientX;
        ds.lastY = e.clientY;
        ds.movedDist = 0;
        if (isDraggingObjectRef) isDraggingObjectRef.current = true;
        document.body.style.cursor = 'grabbing';
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        dragState.current.targetYaw = 0;
        dragState.current.targetPitch = 0;
      }}
    >
      <pointLight position={[0, 3.6, 3.6]} intensity={26} distance={13} decay={2} color="#EAF5FF" />
      <pointLight position={[0, 2.8, -3.4]} intensity={16} distance={12} decay={2} color="#DCEEFF" />

      {/* Grounded Stationary Concrete Office Floor Slab */}
      <group scale={displayScale}>
        <mesh position={[0, 0.04, 0]} material={officeConcrete} receiveShadow castShadow>
          <boxGeometry args={[4.6, 0.08, isAndroidShowroom ? 1.35 : 1.75]} />
        </mesh>
        <mesh position={[0, 0.084, isAndroidShowroom ? 0.66 : 0.86]} material={materials.titaniumAccent}>
          <boxGeometry args={[4.54, 0.008, 0.014]} />
        </mesh>
      </group>

      <group ref={turntableRef} position={[0, 1.33 * displayScale, 0]} scale={displayScale}>
        <group position={[0, -1.33, 0]}>
        {/* Structural Wall Assembly flush atop suite pad (min.y = 0.08) */}
        <group position={[0, 0.08, 0]}>
          {/* Continuous Ceiling Deflection Header & Bottom Floor Channel */}
          <mesh position={[0, 2.48, 0]} material={materials.blackChrome} castShadow>
            <boxGeometry args={[4.12, 0.14, 0.14]} />
          </mesh>
          <mesh position={[0, 0.02, 0]} material={materials.anodizedAluminium} receiveShadow>
            <boxGeometry args={[4.12, 0.04, 0.14]} />
          </mesh>

          {/* Outer Jambs & Center Mullion Dividing TAVIC Office Partition (Left) and Automatic Door Bay (Right) */}
          {[-2.02, -0.08, 2.02].map((mx) => (
            <mesh key={mx} position={[mx, 1.25, 0]} material={materials.blackChrome} castShadow>
              <boxGeometry args={[0.075, 2.46, 0.13]} />
            </mesh>
          ))}

          {/* LEFT WING: Slimline TAVIC Acoustic Double-Glazed Office Partition (x = -2.02 .. -0.08) */}
          <mesh position={[-1.05, 1.25, 0.022]} material={materials.clearGlass}>
            <boxGeometry args={[1.86, 2.38, 0.014]} />
          </mesh>
          <mesh position={[-1.05, 1.25, -0.022]} material={materials.clearGlass}>
            <boxGeometry args={[1.86, 2.38, 0.014]} />
          </mesh>
          {/* Slim intermediate TAVIC partition vertical & horizontal glazing bars */}
          <mesh position={[-1.05, 1.25, 0]} material={materials.blackChrome} castShadow>
            <boxGeometry args={[0.036, 2.4, 0.095]} />
          </mesh>
          <mesh position={[-1.05, 1.65, 0]} material={materials.blackChrome} castShadow>
            <boxGeometry args={[1.9, 0.036, 0.095]} />
          </mesh>

          {/* RIGHT WING: Dedicated Automatic Door Position (x = -0.08 .. +2.02) */}
          <group position={[0.97, 0, 0]}>
            {/* Overhead Automatic Sensor & Operator Pelmet Box */}
            <mesh position={[0, 2.28, 0.02]} material={materials.anodizedAluminium} castShadow>
              <boxGeometry args={[2.02, 0.18, 0.16]} />
            </mesh>
            {/* Dark Infrared Presence Sensor Lens */}
            <mesh position={[0, 2.28, 0.102]} material={materials.blackChrome}>
              <boxGeometry args={[0.32, 0.045, 0.01]} />
            </mesh>

            {autoDoorTex ? (
              /* Mounted Automatic Door Reference Image Asset once supplied */
              <mesh position={[0, 1.12, 0.02]}>
                <planeGeometry args={[1.96, 2.18]} />
                <meshBasicMaterial map={autoDoorTex} toneMapped={false} />
              </mesh>
            ) : (
              /* Prepared Frameless Bi-Parting Automatic Sliding Glass Door Assembly */
              <>
                <mesh position={[-0.76, 1.11, -0.02]} material={materials.clearGlass}>
                  <boxGeometry args={[0.42, 2.16, 0.014]} />
                </mesh>
                <mesh position={[0.76, 1.11, -0.02]} material={materials.clearGlass}>
                  <boxGeometry args={[0.42, 2.16, 0.014]} />
                </mesh>

                {/* Active Sliding Door Leaves along Automatic Track */}
                <group ref={leftAutoDoorRef} position={[-0.31, 1.11, 0.028]}>
                  <mesh material={materials.clearGlass}>
                    <boxGeometry args={[0.58, 2.14, 0.016]} />
                  </mesh>
                  <mesh position={[0, 1.05, 0]} material={materials.blackChrome}>
                    <boxGeometry args={[0.58, 0.045, 0.032]} />
                  </mesh>
                  <mesh position={[0, -1.05, 0]} material={materials.blackChrome}>
                    <boxGeometry args={[0.58, 0.045, 0.032]} />
                  </mesh>
                </group>

                <group ref={rightAutoDoorRef} position={[0.31, 1.11, 0.028]}>
                  <mesh material={materials.clearGlass}>
                    <boxGeometry args={[0.58, 2.14, 0.016]} />
                  </mesh>
                  <mesh position={[0, 1.05, 0]} material={materials.blackChrome}>
                    <boxGeometry args={[0.58, 0.045, 0.032]} />
                  </mesh>
                  <mesh position={[0, -1.05, 0]} material={materials.blackChrome}>
                    <boxGeometry args={[0.58, 0.045, 0.032]} />
                  </mesh>
                </group>
              </>
            )}
          </group>
        </group>
        </group>
      </group>
    </group>
  );
}
