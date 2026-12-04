import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { InteractiveBuildingRig } from './InteractiveBuildingRig';
import type { TaitonMaterialSet } from './materials';

interface ShowerEnclosureShowcaseProps {
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  isMobile?: boolean;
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
  isMobile = false,
  isDraggingObjectRef,
}: ShowerEnclosureShowcaseProps) {
  const sceneRootRef = useRef<THREE.Group>(null);
  const rootRef = useRef<THREE.Group>(null);
  const pivotDoorRef = useRef<THREE.Group>(null);
  const dragState = useRef({
    dragging: false,
    pointerId: null as number | null,
    lastX: 0,
    targetYaw: 0,
    currentYaw: 0,
  });

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const ds = dragState.current;
      if (!ds.dragging || e.pointerId !== ds.pointerId) return;
      const dx = e.clientX - ds.lastX;
      ds.lastX = e.clientX;
      ds.targetYaw += dx * 0.0075;
    };

    const stopDragging = (e?: PointerEvent) => {
      const ds = dragState.current;
      if (!ds.dragging) return;
      if (e && ds.pointerId !== null && e.pointerId !== ds.pointerId) return;
      ds.dragging = false;
      ds.pointerId = null;
      if (isDraggingObjectRef) {
        isDraggingObjectRef.current = false;
      }
      document.body.style.cursor = 'auto';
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
    };
  }, [isDraggingObjectRef]);

  const localMaterials = useMemo(() => {
    const enableTransmission = materials.clearGlass.transmission > 0;

    // Cool steel blue-grey translucent architectural tempered glass face
    const face = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#CBE1E8'),
      metalness: 0.03,
      roughness: 0.12,
      transmission: enableTransmission ? 0.84 : 0.0,
      transparent: true,
      opacity: enableTransmission ? 1.0 : 0.44,
      ior: 1.52,
      thickness: 0.08,
      attenuationColor: new THREE.Color('#97B5C0'),
      attenuationDistance: 3.0,
      clearcoat: 0.9,
      clearcoatRoughness: 0.04,
      reflectivity: 0.92,
      envMapIntensity: 2.0,
      side: THREE.DoubleSide,
    });

    // Signature sea-green / teal polished edge of architectural tempered glass
    const edge = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#86DEC9'),
      emissive: new THREE.Color('#134038'),
      emissiveIntensity: 0.28,
      metalness: 0.08,
      roughness: 0.1,
      transparent: true,
      opacity: 0.9,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 2.2,
    });

    // Bright satin 316L stainless steel for brackets, transom bar, and floor plates
    const satinStainless = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#EEF3F8'),
      emissive: new THREE.Color('#3B4552'),
      emissiveIntensity: 0.25,
      metalness: 0.62,
      roughness: 0.22,
      clearcoat: 0.55,
      clearcoatRoughness: 0.12,
      envMapIntensity: 2.5,
    });

    // Bright polished stainless steel for vertical door pull handles
    const handleSteel = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#F5F8FC'),
      emissive: new THREE.Color('#424C59'),
      emissiveIntensity: 0.22,
      metalness: 0.72,
      roughness: 0.12,
      clearcoat: 0.75,
      clearcoatRoughness: 0.08,
      envMapIntensity: 2.6,
    });

    // BoxGeometry face order: +x, -x, +y, -y, +z, -z
    return {
      face,
      edge,
      satinStainless,
      handleSteel,
      boxArray: [edge, edge, edge, edge, face, face] as THREE.Material[],
    };
  }, [materials.clearGlass.transmission]);

  const villaMats = useMemo(
    () => ({
      limestone: new THREE.MeshStandardMaterial({ color: '#DCD4C8', roughness: 0.68 }),
      plaster: new THREE.MeshStandardMaterial({ color: '#F0ECE4', roughness: 0.78 }),
      cedar: new THREE.MeshStandardMaterial({ color: '#8C5B38', roughness: 0.56 }),
      walnut: new THREE.MeshStandardMaterial({ color: '#563B27', roughness: 0.52 }),
      mirror: new THREE.MeshStandardMaterial({ color: '#DCE8F2', metalness: 0.92, roughness: 0.08 }),
      glow: new THREE.MeshBasicMaterial({ color: '#FFF0D6' }),
    }),
    []
  );

  useEffect(() => {
    return () => {
      localMaterials.face.dispose();
      localMaterials.edge.dispose();
      localMaterials.satinStainless.dispose();
      localMaterials.handleSteel.dispose();
      Object.values(villaMats).forEach((m) => m.dispose());
    };
  }, [localMaterials, villaMats]);

  useFrame((_, delta) => {
    const p = scrollProgressRef.current;
    const dt = Math.min(delta, 0.05);

    // Smoothly articulate the pivoting glass door while preserving open architectural pose
    const doorSwing = 1.3 + THREE.MathUtils.smoothstep(p, 0.47, 0.63) * 0.22;
    if (pivotDoorRef.current) {
      pivotDoorRef.current.rotation.y = THREE.MathUtils.damp(
        pivotDoorRef.current.rotation.y,
        -doorSwing,
        4.5,
        dt
      );
    }

    if (sceneRootRef.current) {
      sceneRootRef.current.visible = p >= 0.38 && p <= 0.78;
    }

    if (rootRef.current) {
      dragState.current.currentYaw = THREE.MathUtils.damp(
        dragState.current.currentYaw,
        dragState.current.targetYaw,
        6,
        dt
      );
      rootRef.current.rotation.y = dragState.current.currentYaw;
    }
  });

  const panelCenterY = FLOOR_CLEARANCE + PANEL_HEIGHT / 2;
  const topEdgeY = FLOOR_CLEARANCE + PANEL_HEIGHT;

  return (
    <group ref={sceneRootRef}>
      <InteractiveBuildingRig
        position={[-16, 0, -68]}
        autoCenterActive={false}
        isDraggingObjectRef={isDraggingObjectRef}
      >
        <pointLight position={[0, 4.1, 2.2]} intensity={24} distance={14} decay={2} color="#FFF6E8" />
        <pointLight position={[-3.5, 2.4, -1.0]} intensity={14} distance={12} decay={2} color="#FFEBD0" />

        {/* Luxury Spa Bath Villa Floor, Raised Wet-Zone Plinth & Courtyard Deck */}
        <mesh position={[0, 0.02, 0]} receiveShadow material={villaMats.limestone}>
          <boxGeometry args={[12.8, 0.1, 11.4]} />
        </mesh>
        <mesh position={[0, 0.075, 0]} receiveShadow material={villaMats.plaster}>
          <boxGeometry args={[3.2, 0.06, 2.6]} />
        </mesh>

        {/* Limestone Side Walls, Cedar Accent & Overhead Daylight Skylight */}
        <mesh position={[-5.9, 2.35, 0]} material={villaMats.limestone} receiveShadow castShadow={!isMobile}>
          <boxGeometry args={[0.45, 4.6, 10.6]} />
        </mesh>
        <mesh position={[5.9, 2.35, 0]} material={villaMats.limestone} receiveShadow castShadow={!isMobile}>
          <boxGeometry args={[0.45, 4.6, 10.6]} />
        </mesh>
        <mesh position={[0, 2.35, -5.1]} material={villaMats.plaster} receiveShadow>
          <boxGeometry args={[12.2, 4.6, 0.35]} />
        </mesh>
        {/* Skylight roof */}
        <mesh position={[-3.9, 4.65, 0]} material={villaMats.plaster}>
          <boxGeometry args={[4.4, 0.28, 10.8]} />
        </mesh>
        <mesh position={[3.9, 4.65, 0]} material={villaMats.plaster}>
          <boxGeometry args={[4.4, 0.28, 10.8]} />
        </mesh>
        <mesh position={[0, 4.78, 0]} rotation={[Math.PI / 2, 0, 0]} material={villaMats.glow}>
          <planeGeometry args={[3.6, 4.8]} />
        </mesh>

        {/* Floating Limestone Double Vanity & Backlit Mirror */}
        <group position={[-5.2, 0, 0]}>
          <mesh position={[0, 0.84, 0]} material={villaMats.limestone} castShadow={!isMobile}>
            <boxGeometry args={[0.9, 0.24, 3.4]} />
          </mesh>
          <mesh position={[0, 0.65, 0]} material={villaMats.walnut}>
            <boxGeometry args={[0.84, 0.2, 3.25]} />
          </mesh>
          {[-0.85, 0.85].map((bz) => (
            <mesh key={bz} position={[0.04, 1.02, bz]} material={villaMats.plaster}>
              <cylinderGeometry args={[0.3, 0.24, 0.14, 18]} />
            </mesh>
          ))}
          <mesh position={[-0.4, 2.02, 0]} material={villaMats.glow}>
            <boxGeometry args={[0.04, 1.6, 3.1]} />
          </mesh>
          <mesh position={[-0.37, 2.02, 0]} material={villaMats.mirror}>
            <boxGeometry args={[0.03, 1.48, 2.98]} />
          </mesh>
        </group>

        {/* Cedar Spa Bench & Louvered Accent Wall */}
        <group position={[5.1, 0, 0]}>
          <mesh position={[0.52, 2.25, 0]} material={villaMats.cedar}>
            <boxGeometry args={[0.14, 4.2, 5.2]} />
          </mesh>
          <mesh position={[-0.25, 0.44, 0]} material={villaMats.walnut} castShadow={!isMobile}>
            <boxGeometry args={[0.72, 0.08, 2.2]} />
          </mesh>
        </group>

        {/* Interactive Frameless Tempered Glass Shower Enclosure */}
        <group
          ref={rootRef}
          position={[0, 0.08, 0]}
          onPointerDown={(e) => {
            e.stopPropagation();
            dragState.current.dragging = true;
            dragState.current.pointerId = e.pointerId;
            dragState.current.lastX = e.clientX;
            if (isDraggingObjectRef) {
              isDraggingObjectRef.current = true;
            }
            document.body.style.cursor = 'grabbing';
            document.body.style.userSelect = 'none';
          }}
        >
      <group scale={MODEL_DISPLAY_SCALE}>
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

        {/* Flush Floor Pivot Plate underneath Left Door Hinge Axis */}
        <mesh
          position={[-0.96, 0.004, 0.05]}
          material={localMaterials.satinStainless}
          receiveShadow
        >
          <boxGeometry args={[0.24, 0.008, 0.095]} />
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
            RIGHT FIXED / SLIDING TEMPERED GLASS PANEL
           ===================================================================== */}
        <group position={[0.02, 0, 0]}>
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

          {/* Flush Floor Base Guide Plate underneath Bottom-Right Bracket */}
          <mesh
            position={[PANEL_WIDTH - 0.06, 0.004, 0.01]}
            material={localMaterials.satinStainless}
            receiveShadow
          >
            <boxGeometry args={[0.18, 0.008, 0.075]} />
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
      </InteractiveBuildingRig>
    </group>
  );
}
