import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { TaitonMaterialSet } from './materials';
import { isNativeAndroid } from '../native/capacitorBridge';

interface ShowerEnclosureShowcaseProps {
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  basePosition?: [number, number, number];
  visibilityRange?: [number, number];
  swingRange?: [number, number];
  isDraggingObjectRef?: React.MutableRefObject<boolean>;
}

const PANEL_HEIGHT = 2.68;
const PANEL_WIDTH = 1.04;
const GLASS_THICKNESS = 0.022;
const FLOOR_CLEARANCE = 0.012;
const MODEL_DISPLAY_SCALE = 0.78;

/**
 * Scene 04–05 Product Showcase:
 * Twin-panel architectural tempered glass door system with slim blue-grey
 * transmissive panels, polished sea-green tempered glass edges, horizontal
 * stainless steel top transom bar, corner patch brackets, floor pivot plates,
 * vertical stainless steel handles, and interactive orbital inspection.
 */
export function ShowerEnclosureShowcase({
  materials,
  scrollProgressRef,
  basePosition = [0, 0, 0],
  visibilityRange = [0, 0.14],
  swingRange = [0.015, 0.07],
  isDraggingObjectRef,
}: ShowerEnclosureShowcaseProps) {
  const rootRef = useRef<THREE.Group>(null);
  const turntableRef = useRef<THREE.Group>(null);
  const pivotDoorRef = useRef<THREE.Group>(null);
  const rightPivotDoorRef = useRef<THREE.Group>(null);
  const hideCircularPlatform = useMemo(() => isNativeAndroid(), []);
  const [doorOpen, setDoorOpen] = useState(true);
  const userToggledDoor = useRef(false);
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
        userToggledDoor.current = true;
        setDoorOpen((prev) => !prev);
      }
    };

    const handleSpinEvent = (e: Event) => {
      const custom = e as CustomEvent<{ sceneIndex: number; action?: 'spin' | 'reset' }>;
      if (custom.detail?.sceneIndex !== 1) return;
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

  const localMaterials = useMemo(() => {
    const enableTransmission = materials.clearGlass.transmission > 0;

    // Crystal-clear architectural tempered glass face with real optical thickness & Fresnel edge specular
    const face = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#D5ECF4'),
      metalness: 0.02,
      roughness: 0.04,
      transmission: enableTransmission ? 0.88 : 0.0,
      transparent: true,
      opacity: enableTransmission ? 1.0 : 0.36,
      ior: 1.52,
      thickness: 0.14,
      attenuationColor: new THREE.Color('#A8CDD8'),
      attenuationDistance: 2.8,
      specularIntensity: 1.0,
      specularColor: new THREE.Color('#FFFFFF'),
      clearcoat: 1.0,
      clearcoatRoughness: 0.025,
      reflectivity: 1.0,
      envMapIntensity: 2.65,
      side: THREE.DoubleSide,
    });

    // Signature sea-green / teal polished edge of architectural tempered glass
    const edge = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#86DEC9'),
      emissive: new THREE.Color('#134038'),
      emissiveIntensity: 0.2,
      metalness: 0.08,
      roughness: 0.06,
      transparent: true,
      opacity: 0.92,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 2.45,
    });

    // Authentic brushed 316L satin stainless steel for brackets, transom bar, and floor plates
    const satinStainless = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#E6ECF2'),
      emissive: new THREE.Color('#18202B'),
      emissiveIntensity: 0.08,
      metalness: 0.92,
      roughness: 0.17,
      roughnessMap: materials.brushedSteel.roughnessMap,
      bumpMap: materials.brushedSteel.bumpMap,
      bumpScale: 0.002,
      clearcoat: 0.65,
      clearcoatRoughness: 0.09,
      reflectivity: 1.0,
      envMapIntensity: 2.65,
    });

    // Mirror-polished 316L stainless steel for vertical door pull handles
    const handleSteel = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#F2F6FA'),
      emissive: new THREE.Color('#1A222E'),
      emissiveIntensity: 0.06,
      metalness: 0.96,
      roughness: 0.075,
      clearcoat: 0.88,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
      envMapIntensity: 2.85,
    });

    // BoxGeometry face order: +x, -x, +y, -y, +z, -z
    return {
      face,
      edge,
      satinStainless,
      handleSteel,
      boxArray: [edge, edge, edge, edge, face, face] as THREE.Material[],
    };
  }, [materials.clearGlass.transmission, materials.brushedSteel]);

  useEffect(() => {
    return () => {
      localMaterials.face.dispose();
      localMaterials.edge.dispose();
      localMaterials.satinStainless.dispose();
      localMaterials.handleSteel.dispose();
    };
  }, [localMaterials]);

  useFrame((_, delta) => {
    const p = scrollProgressRef.current;
    const isVisible = p >= visibilityRange[0] && p <= visibilityRange[1];

    if (rootRef.current) {
      rootRef.current.visible = isVisible;
    }
    if (!isVisible) return;

    const dt = Math.min(delta, 0.05);

    // Both left and right glass doors open simultaneously in opposite directions around their outer hinges
    const scrollOpen = THREE.MathUtils.smoothstep(p, swingRange[0], swingRange[1]);
    const targetSwing = userToggledDoor.current
      ? doorOpen
        ? 1.25
        : 0.03
      : 0.65 + scrollOpen * 0.6;

    if (pivotDoorRef.current) {
      pivotDoorRef.current.rotation.y = THREE.MathUtils.damp(
        pivotDoorRef.current.rotation.y,
        -targetSwing,
        5.5,
        dt
      );
    }

    if (rightPivotDoorRef.current) {
      rightPivotDoorRef.current.rotation.y = THREE.MathUtils.damp(
        rightPivotDoorRef.current.rotation.y,
        targetSwing,
        5.5,
        dt
      );
    }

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
  });

  const panelCenterY = FLOOR_CLEARANCE + PANEL_HEIGHT / 2;
  const topEdgeY = FLOOR_CLEARANCE + PANEL_HEIGHT;

  return (
    <group
      ref={rootRef}
      position={basePosition}
      onPointerDown={(e) => {
        e.stopPropagation();
        dragState.current.dragging = true;
        dragState.current.pointerId = e.pointerId;
        dragState.current.downX = e.clientX;
        dragState.current.downY = e.clientY;
        dragState.current.lastX = e.clientX;
        dragState.current.lastY = e.clientY;
        dragState.current.movedDist = 0;
        if (isDraggingObjectRef) isDraggingObjectRef.current = true;
        document.body.style.cursor = 'grabbing';
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        dragState.current.targetYaw = 0;
        dragState.current.targetPitch = 0;
      }}
    >
      {/* Grounded Circular Stone & Anodized Aluminium Exhibition Pad */}
      <mesh position={[0, 0.04, 0]} receiveShadow castShadow material={materials.architecturalStone}>
        <cylinderGeometry args={hideCircularPlatform ? [1.75, 1.9, 0.08, 48] : [2.25, 2.42, 0.08, 48]} />
      </mesh>
      <mesh position={[0, 0.082, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={hideCircularPlatform ? [1.62, 1.67, 48] : [2.12, 2.17, 48]} />
        <meshBasicMaterial color="#87CEEB" transparent opacity={0.62} side={THREE.DoubleSide} />
      </mesh>

      {/* Centered Vertical & Horizontal Pivot for Full 360° + Up/Down Inspection */}
      <group ref={turntableRef} position={[0, 0.08 + 1.34 * MODEL_DISPLAY_SCALE, 0]} scale={MODEL_DISPLAY_SCALE}>
        <group position={[0, -1.34, 0]}>
        {/* Top Horizontal Stainless Steel Transom Support Rail */}
        <mesh
          position={[0.02, topEdgeY - 0.028, 0]}
          material={localMaterials.satinStainless}
          castShadow
        >
          <boxGeometry args={[2.14, 0.022, 0.022]} />
        </mesh>

        {/* Top-Left Jamb Pivot Bracket connecting Transom Rail to Door Pivot Axis */}
        <mesh
          position={[-0.99, topEdgeY - 0.036, 0]}
          material={localMaterials.satinStainless}
          castShadow
        >
          <boxGeometry args={[0.14, 0.052, 0.04]} />
        </mesh>

        {/* Flush Floor Pivot Plates underneath BOTH Left & Right Door Hinge Axes */}
        <mesh
          position={[-0.96, 0.004, 0.05]}
          material={localMaterials.satinStainless}
          receiveShadow
        >
          <boxGeometry args={[0.24, 0.008, 0.095]} />
        </mesh>
        <mesh
          position={[0.98, 0.004, 0.05]}
          material={localMaterials.satinStainless}
          receiveShadow
        >
          <boxGeometry args={[0.24, 0.008, 0.095]} />
        </mesh>

        {/* Top-Right Jamb Pivot Bracket connecting Transom Rail to Right Door Pivot Axis */}
        <mesh
          position={[1.01, topEdgeY - 0.036, 0]}
          material={localMaterials.satinStainless}
          castShadow
        >
          <boxGeometry args={[0.14, 0.052, 0.04]} />
        </mesh>

        {/* =====================================================================
            LEFT PIVOTING / SLIDING DOOR LEAF (hinged at x = -1.04, z = 0)
           ===================================================================== */}
        <group ref={pivotDoorRef} name="PivotDoorGroup" position={[-1.04, 0, 0]} rotation={[0, -1.32, 0]}>
          {/* Left Frameless Tempered Glass Panel */}
          <mesh
            position={[PANEL_WIDTH / 2, panelCenterY, 0]}
            material={localMaterials.boxArray}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[PANEL_WIDTH, PANEL_HEIGHT, GLASS_THICKNESS]} />
          </mesh>

          {/* Top-Rear Stainless Pivot Patch Bracket */}
          <mesh
            position={[0.055, topEdgeY - 0.024, 0]}
            material={localMaterials.satinStainless}
            castShadow
          >
            <boxGeometry args={[0.11, 0.048, GLASS_THICKNESS + 0.014]} />
          </mesh>

          {/* Top-Front Corner Stainless Patch Fitting */}
          <mesh
            position={[PANEL_WIDTH - 0.034, topEdgeY - 0.022, 0]}
            material={localMaterials.satinStainless}
            castShadow
          >
            <boxGeometry args={[0.068, 0.044, GLASS_THICKNESS + 0.014]} />
          </mesh>

          {/* Bottom-Rear Stainless Pivot Patch Fitting */}
          <mesh
            position={[0.055, FLOOR_CLEARANCE + 0.024, 0]}
            material={localMaterials.satinStainless}
            castShadow
          >
            <boxGeometry args={[0.11, 0.048, GLASS_THICKNESS + 0.014]} />
          </mesh>

          {/* Bottom-Front Corner Stainless Patch Fitting */}
          <mesh
            position={[PANEL_WIDTH - 0.034, FLOOR_CLEARANCE + 0.022, 0]}
            material={localMaterials.satinStainless}
            castShadow
          >
            <boxGeometry args={[0.068, 0.044, GLASS_THICKNESS + 0.014]} />
          </mesh>

          {/* Long Vertical Back-to-Back Tubular Stainless Pull Handle near Front Edge */}
          <group position={[PANEL_WIDTH - 0.11, 1.06, 0]}>
            <mesh
              position={[0, 0, -(GLASS_THICKNESS / 2 + 0.044)]}
              material={localMaterials.handleSteel}
              castShadow
            >
              <cylinderGeometry args={[0.013, 0.013, 0.76, 18]} />
            </mesh>
            <mesh
              position={[0, 0, GLASS_THICKNESS / 2 + 0.044]}
              material={localMaterials.handleSteel}
              castShadow
            >
              <cylinderGeometry args={[0.013, 0.013, 0.76, 18]} />
            </mesh>
            {[0.24, -0.24].map((offsetY) => (
              <mesh
                key={offsetY}
                position={[0, offsetY, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                material={localMaterials.satinStainless}
                castShadow
              >
                <cylinderGeometry args={[0.01, 0.01, GLASS_THICKNESS + 0.088, 14]} />
              </mesh>
            ))}
          </group>
        </group>

        {/* =====================================================================
            RIGHT PIVOTING TEMPERED GLASS DOOR LEAF (hinged at x = +1.06, swings +Y opposite left leaf)
           ===================================================================== */}
        <group ref={rightPivotDoorRef} name="RightPivotDoorGroup" position={[1.06, 0, 0]} rotation={[0, 1.25, 0]}>
          <group position={[-1.04, 0, 0]}>
          {/* Right Frameless Tempered Glass Panel */}
          <mesh
            position={[PANEL_WIDTH / 2, panelCenterY, 0]}
            material={localMaterials.boxArray}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[PANEL_WIDTH, PANEL_HEIGHT, GLASS_THICKNESS]} />
          </mesh>

          {/* Top-Left Stepped Stainless Steel Patch Bracket */}
          <group position={[0.065, topEdgeY - 0.024, 0]}>
            <mesh position={[0, -0.008, 0]} material={localMaterials.satinStainless} castShadow>
              <boxGeometry args={[0.13, 0.044, GLASS_THICKNESS + 0.016]} />
            </mesh>
            <mesh position={[-0.025, 0.024, 0]} material={localMaterials.satinStainless} castShadow>
              <boxGeometry args={[0.19, 0.036, GLASS_THICKNESS + 0.018]} />
            </mesh>
          </group>

          {/* Top-Right Stainless Steel Patch Bracket */}
          <group position={[PANEL_WIDTH - 0.055, topEdgeY - 0.024, 0]}>
            <mesh position={[0, -0.006, 0]} material={localMaterials.satinStainless} castShadow>
              <boxGeometry args={[0.12, 0.048, GLASS_THICKNESS + 0.016]} />
            </mesh>
            <mesh position={[0.015, 0.024, 0]} material={localMaterials.satinStainless} castShadow>
              <boxGeometry args={[0.15, 0.036, GLASS_THICKNESS + 0.018]} />
            </mesh>
          </group>

          {/* Bottom-Left Stainless Steel Patch Bracket */}
          <mesh
            position={[0.058, FLOOR_CLEARANCE + 0.023, 0]}
            material={localMaterials.satinStainless}
            castShadow
          >
            <boxGeometry args={[0.116, 0.046, GLASS_THICKNESS + 0.016]} />
          </mesh>

          {/* Bottom-Right Stainless Steel Patch Bracket */}
          <mesh
            position={[PANEL_WIDTH - 0.058, FLOOR_CLEARANCE + 0.023, 0]}
            material={localMaterials.satinStainless}
            castShadow
          >
            <boxGeometry args={[0.116, 0.046, GLASS_THICKNESS + 0.016]} />
          </mesh>

          {/* Vertical Stainless Steel Handle mounted near Lower-Left Edge of Right Panel */}
          <group position={[0.115, 1.06, 0]}>
            <mesh
              position={[0, 0, GLASS_THICKNESS / 2 + 0.032]}
              material={localMaterials.handleSteel}
              castShadow
            >
              <cylinderGeometry args={[0.0115, 0.0115, 0.74, 18]} />
            </mesh>
            <mesh
              position={[0, 0, -(GLASS_THICKNESS / 2 + 0.032)]}
              material={localMaterials.handleSteel}
              castShadow
            >
              <cylinderGeometry args={[0.0115, 0.0115, 0.74, 18]} />
            </mesh>
            {[0.25, -0.25].map((offsetY) => (
              <mesh
                key={offsetY}
                position={[0, offsetY, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                material={localMaterials.satinStainless}
                castShadow
              >
                <cylinderGeometry args={[0.009, 0.009, GLASS_THICKNESS + 0.064, 14]} />
              </mesh>
            ))}
          </group>
          </group>
        </group>
        </group>
      </group>
    </group>
  );
}
