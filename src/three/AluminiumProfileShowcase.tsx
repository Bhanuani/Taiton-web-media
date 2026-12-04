import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getProceduralTextures } from './textures';
import { InteractiveBuildingRig } from './InteractiveBuildingRig';
import type { TaitonMaterialSet } from './materials';

interface AluminiumProfileShowcaseProps {
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  isMobile?: boolean;
  isDraggingObjectRef?: React.MutableRefObject<boolean>;
}

const EXTRUSION_LENGTH = 2.4;

/**
 * Builds the custom architectural gold anodized C-channel extrusion cross-section
 * matching the reference design with a sleek, uniform 2.0 mm wall thickness throughout
 * (100 mm x 56 mm architectural section -> 1.280 x 0.717 scene units): asymmetrical
 * interlocking top hook sections, longitudinal upper-left retention groove, central
 * internal circular screw-port with dual T-wings, and 4 beveled mounting feet.
 */
function createGoldProfileGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();

  // Reference cross-section: 100 mm wide x 56 mm tall with uniform 2.0 mm wall thickness.
  // Scale: 1 mm = 0.0128 scene units (100 mm = 1.280 width, preserving existing external dimensions, pivot & scale).
  const MM = 0.0128;
  const BEVEL_SIZE = 0.0012;
  const BEVEL_THICKNESS = 0.0022;
  const BEVEL_MM = BEVEL_SIZE / MM; // 0.09375 mm outward bevel offset per side

  // Offset coordinates so final extruded wall thickness (shape + 2 * bevelSize) is exactly 2.00 mm
  const T = 2.0 - 2 * BEVEL_MM; // 1.8125 mm shape wall thickness -> 2.000 mm rendered
  const HALF_W = 50.0 - BEVEL_MM;
  const HALF_H = 28.0;

  const pt = (xMm: number, yMm: number): [number, number] => [
    (xMm - 50.0) * MM,
    (yMm - HALF_H) * MM,
  ];
  const move = (xMm: number, yMm: number) => {
    const [x, y] = pt(xMm, yMm);
    shape.moveTo(x, y);
  };
  const line = (xMm: number, yMm: number) => {
    const [x, y] = pt(xMm, yMm);
    shape.lineTo(x, y);
  };

  const xL = 50.0 - HALF_W;
  const xR = 50.0 + HALF_W;
  const xLIn = xL + T;
  const xRIn = xR - T;

  const yBot = BEVEL_MM;
  const yFloorBot = 8.0 + BEVEL_MM;
  const yFloorTop = yFloorBot + T; // exact 2.0 mm floor web (8.0 .. 10.0 mm rendered)
  const yTopL = 56.0 - BEVEL_MM;
  const yCeilL = yTopL - T; // exact 2.0 mm top-left flange
  const yTopR = 52.4 - BEVEL_MM;
  const yCeilR = yTopR - T; // exact 2.0 mm top-right flange

  // Foot 1 (far left, 2.0 mm vertical wall -> beveled toe -> inner catch)
  move(xL, 2.6);
  line(xL + 1.0, yBot);
  line(xL + 2.0, yBot);
  line(xLIn + 1.1, 3.2);
  line(xLIn, yFloorBot);

  // Underside web 1 -> Foot 2 (inner left, 2.0 mm vertical stem + right catch)
  const f2L = 23.4 + BEVEL_MM;
  const f2R = f2L + T;
  line(f2L, yFloorBot);
  line(f2L, 1.1);
  line(f2L + 0.65, yBot);
  line(f2R, yBot);
  line(f2R + 0.95, 1.45);
  line(f2R, 2.9);
  line(f2R, yFloorBot);

  // Underside web 2 -> Foot 3 (inner right, 2.0 mm vertical stem + right catch)
  const f3L = 62.0 + BEVEL_MM;
  const f3R = f3L + T;
  line(f3L, yFloorBot);
  line(f3L, 1.1);
  line(f3L + 0.65, yBot);
  line(f3R, yBot);
  line(f3R + 0.95, 1.45);
  line(f3R, 2.9);
  line(f3R, yFloorBot);

  // Underside web 3 -> Foot 4 (far right, mirror of Foot 1)
  line(xRIn, yFloorBot);
  line(xRIn - 1.1, 3.2);
  line(xR - 2.0, yBot);
  line(xR - 1.0, yBot);
  line(xR, 2.6);

  // Outer right vertical wall -> top-right horizontal flange
  line(xR, yTopR);
  const hookROuterX = 67.7 + BEVEL_MM;
  const hookRInnerX = hookROuterX + T; // exact 2.0 mm vertical neck
  line(hookROuterX, yTopR);

  // Top-right interlocking hook (2.0 mm vertical neck + 45 deg inward-downward 2.0 mm barb + retention nib)
  line(hookROuterX, 47.2 + BEVEL_MM);
  line(63.6 + BEVEL_MM, 43.1 + BEVEL_MM);
  line(64.3 + BEVEL_MM, 41.6 - BEVEL_MM);
  line(67.8, 44.1 - BEVEL_MM);
  line(69.0, 43.2 - BEVEL_MM);
  line(hookRInnerX, 44.0 - BEVEL_MM);
  line(hookRInnerX, yCeilR);

  // Inner right ceiling -> inner right vertical wall -> inner right floor
  line(xRIn, yCeilR);
  line(xRIn, yFloorTop);

  // Central screw-port boss & dual 2.0 mm horizontal T-wings
  const cx = 47.2;
  const boreR = 2.8 + BEVEL_MM;
  const bossHalfW = 2.8 + T + BEVEL_MM; // 2.8 mm bore radius + 2.0 mm boss wall
  const wingHalfW = 11.2 - BEVEL_MM;
  const wingBotY = yFloorTop + 3.0 + 2 * BEVEL_MM; // 3.0 mm clear undercut above inner floor
  const wingTopY = wingBotY + T; // exact 2.0 mm T-wing thickness
  const slotHalfW = 2.0;
  const slotShapeHalfW = slotHalfW + BEVEL_MM;

  line(cx + bossHalfW, yFloorTop);
  line(cx + bossHalfW, wingBotY);
  line(cx + wingHalfW, wingBotY);
  line(cx + wingHalfW, wingTopY);
  line(cx + slotShapeHalfW, wingTopY);

  // Circular internal screw-port bore (radius 2.8 mm tangent to inner floor at yFloorTop)
  const boreCy = yFloorTop + boreR;
  const startAngle = Math.asin(Math.min(0.99, slotShapeHalfW / boreR));
  const arcSegments = 16;
  for (let i = 0; i <= arcSegments; i++) {
    const t = i / arcSegments;
    const angle = (Math.PI / 2 - startAngle) - t * (Math.PI * 2 - 2 * startAngle);
    line(cx + Math.cos(angle) * boreR, boreCy + Math.sin(angle) * boreR);
  }

  // Left T-wing -> left boss wall -> inner left floor
  line(cx - slotShapeHalfW, wingTopY);
  line(cx - wingHalfW, wingTopY);
  line(cx - wingHalfW, wingBotY);
  line(cx - bossHalfW, wingBotY);
  line(cx - bossHalfW, yFloorTop);
  line(xLIn, yFloorTop);

  // Inner left vertical wall -> inner left ceiling -> left interlocking hook (consistent 2.0 mm wall)
  const hookLOuterX = 29.5 - BEVEL_MM;
  const hookLInnerX = 27.0 + BEVEL_MM; // 2.0 mm wall across neck and recessed groove
  line(xLIn, yCeilL);
  line(hookLInnerX, yCeilL);
  line(hookLInnerX, 48.8);
  line(31.0 - BEVEL_MM, 44.2);
  line(32.2 - BEVEL_MM, 45.2);
  line(29.6 - BEVEL_MM, 49.2);

  // Longitudinal step groove on upper-right edge of left flange -> top-left corner
  line(28.9 - BEVEL_MM, 50.6);
  line(hookLOuterX, 51.4);
  line(hookLOuterX, yTopL);
  line(xL, yTopL);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: EXTRUSION_LENGTH,
    bevelEnabled: true,
    bevelThickness: BEVEL_THICKNESS,
    bevelSize: BEVEL_SIZE,
    bevelSegments: 3,
    curveSegments: 16,
    steps: 1,
  });

  // Center along Z so rotation pivots smoothly around the extrusion midpoint
  geo.translate(0, 0, -EXTRUSION_LENGTH / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Scene 03 Macro Showcase:
 * Realistic 3D gold anodized architectural aluminium extrusion built from a custom
 * multi-chamber 2D Shape + ExtrudeGeometry with longitudinal brushed machining lines,
 * raw machined silver aluminium cut-end cross-section, and interactive 3D inspection.
 */
export function AluminiumProfileShowcase({
  materials,
  scrollProgressRef,
  isMobile = false,
  isDraggingObjectRef,
}: AluminiumProfileShowcaseProps) {
  const { camera } = useThree();
  const sceneRootRef = useRef<THREE.Group>(null);
  const groupRef = useRef<THREE.Group>(null);

  const dragState = useRef({
    dragging: false,
    pointerId: null as number | null,
    lastX: 0,
    lastY: 0,
    hasUserRotated: false,
    hovered: false,
  });

  // Unrestricted quaternion trackball orientation in camera space
  const targetUserQuat = useRef(new THREE.Quaternion());
  const currentUserQuat = useRef(new THREE.Quaternion());
  const baseEuler = useMemo(() => new THREE.Euler(0.05, 0.24, 0, 'XYZ'), []);
  const baseQuat = useMemo(() => new THREE.Quaternion(), []);
  const finalQuat = useMemo(() => new THREE.Quaternion(), []);
  const camRight = useMemo(() => new THREE.Vector3(), []);
  const camUp = useMemo(() => new THREE.Vector3(), []);
  const dragAxis = useMemo(() => new THREE.Vector3(), []);
  const deltaQuat = useMemo(() => new THREE.Quaternion(), []);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const ds = dragState.current;
      if (!ds.dragging || e.pointerId !== ds.pointerId) return;

      const dx = e.clientX - ds.lastX;
      const dy = e.clientY - ds.lastY;
      ds.lastX = e.clientX;
      ds.lastY = e.clientY;

      const dist = Math.hypot(dx, dy);
      if (dist < 0.01) return;

      // Project drag onto camera right & up vectors for true 360-degree combined axis rotation
      camera.updateMatrixWorld();
      camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
      camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

      dragAxis
        .set(0, 0, 0)
        .addScaledVector(camUp, dx)
        .addScaledVector(camRight, dy)
        .normalize();

      const angle = dist * 0.0085;
      deltaQuat.setFromAxisAngle(dragAxis, angle);
      targetUserQuat.current.premultiply(deltaQuat).normalize();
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
      document.body.style.cursor = ds.hovered ? 'grab' : 'auto';
      document.body.style.userSelect = '';
    };

    const preventTouchScrollWhileDragging = (e: TouchEvent) => {
      if (dragState.current.dragging) {
        e.preventDefault();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', stopDragging);
    window.addEventListener('pointercancel', stopDragging);
    window.addEventListener('touchmove', preventTouchScrollWhileDragging, { passive: false });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopDragging);
      window.removeEventListener('pointercancel', stopDragging);
      window.removeEventListener('touchmove', preventTouchScrollWhileDragging);
      if (isDraggingObjectRef) {
        isDraggingObjectRef.current = false;
      }
      document.body.style.cursor = 'auto';
      document.body.style.userSelect = '';
    };
  }, [camera, camRight, camUp, dragAxis, deltaQuat, isDraggingObjectRef]);

  const textures = useMemo(() => getProceduralTextures(), []);
  const profileGeometry = useMemo(() => createGoldProfileGeometry(), []);

  // Multi-material array for ExtrudeGeometry:
  // [0] = front/back saw-cut raw brushed silver aluminium cross-section caps
  // [1] = longitudinal champagne/anodized gold brushed extrusion body & bevels
  const profileMaterials = useMemo(() => {
    const cutEndSilver = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#DCE2E8'),
      metalness: 0.86,
      roughness: 0.42,
      roughnessMap: textures.brushedRoughness,
      bumpMap: textures.brushedBump,
      bumpScale: 0.0018,
      clearcoat: 0.06,
      clearcoatRoughness: 0.28,
      emissive: new THREE.Color('#1E2328'),
      emissiveIntensity: 0.06,
      envMapIntensity: 1.45,
    });

    const goldAnodizedBody = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#CFA252'),
      metalness: 0.9,
      roughness: 0.48,
      roughnessMap: textures.goldExtrusionRoughness,
      bumpMap: textures.goldExtrusionBump,
      bumpScale: 0.0024,
      clearcoat: 0.08,
      clearcoatRoughness: 0.24,
      envMapIntensity: 1.55,
    });

    return [cutEndSilver, goldAnodizedBody];
  }, [textures]);

  useEffect(() => {
    return () => {
      profileGeometry.dispose();
      profileMaterials.forEach((mat) => mat.dispose());
    };
  }, [profileGeometry, profileMaterials]);

  useFrame((state, delta) => {
    const p = scrollProgressRef.current;
    const dt = Math.min(delta, 0.05);

    if (sceneRootRef.current) {
      sceneRootRef.current.visible = p >= 0.18 && p <= 0.54;
    }

    if (groupRef.current) {
      const ds = dragState.current;
      const swayOffset = ds.hasUserRotated ? 0 : Math.sin(state.clock.elapsedTime * 0.4) * 0.09;
      baseEuler.set(0.05, 0.24 + swayOffset + (p - 0.35) * 0.8, 0);
      baseQuat.setFromEuler(baseEuler);

      const slerpAlpha = 1 - Math.exp(-18 * dt);
      currentUserQuat.current.slerp(targetUserQuat.current, slerpAlpha);

      finalQuat.copy(currentUserQuat.current).multiply(baseQuat);
      groupRef.current.quaternion.copy(finalQuat);
      groupRef.current.position.y = 1.4 + Math.sin(state.clock.elapsedTime * 0.8) * 0.03;
    }
  });

  const baseScale = isMobile ? 0.58 : 0.68;
  const pavilionMat = useMemo(
    () => ({
      plaster: new THREE.MeshStandardMaterial({ color: '#EDE7DE', roughness: 0.78 }),
      cedar: new THREE.MeshStandardMaterial({ color: '#8E5A36', roughness: 0.58 }),
      stone: new THREE.MeshStandardMaterial({ color: '#CFC6B8', roughness: 0.68 }),
      oak: new THREE.MeshStandardMaterial({ color: '#B7936B', roughness: 0.5 }),
      water: new THREE.MeshPhysicalMaterial({
        color: '#5CA5C7',
        roughness: 0.06,
        transparent: true,
        opacity: 0.8,
        clearcoat: 1,
      }),
    }),
    []
  );

  useEffect(() => {
    return () => {
      Object.values(pavilionMat).forEach((m) => m.dispose());
    };
  }, [pavilionMat]);

  return (
    <group ref={sceneRootRef}>
      <InteractiveBuildingRig
        position={[18, 0, -34]}
        autoCenterActive={false}
        isDraggingObjectRef={isDraggingObjectRef}
      >
        {/* Dedicated studio lighting inside the Extrusion & Glazing Pavilion */}
        <pointLight position={[1.4, 2.4, 2.6]} intensity={24} distance={12} decay={2} color="#FFF6E5" />
        <pointLight position={[2.4, 3.2, 1.2]} intensity={22} distance={12} decay={2} color="#FFEFD1" />
        <pointLight position={[-1.8, 2.6, -2.8]} intensity={14} distance={12} decay={2} color="#DCE6F0" />

        {/* Architectural Stone Terrace Plinth & Reflecting Water Edge */}
        <mesh position={[0, 0.04, 0]} receiveShadow material={pavilionMat.stone}>
          <boxGeometry args={[12.4, 0.1, 10.6]} />
        </mesh>
        <mesh position={[-5.2, 0.095, 0]} rotation={[-Math.PI / 2, 0, 0]} material={pavilionMat.water}>
          <planeGeometry args={[1.6, 9.6]} />
        </mesh>
        {/* Warm Oak Interior Showroom Floor */}
        <mesh position={[0.6, 0.095, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={pavilionMat.oak}>
          <planeGeometry args={[9.4, 9.4]} />
        </mesh>

        {/* Pavilion Roof Overhang + Warm Cedar Soffit + Architectural Columns */}
        <mesh position={[0, 4.45, 0]} castShadow={!isMobile} material={pavilionMat.plaster}>
          <boxGeometry args={[12.2, 0.34, 10.4]} />
        </mesh>
        <mesh position={[0, 4.25, 0]} material={pavilionMat.cedar}>
          <boxGeometry args={[11.6, 0.08, 9.8]} />
        </mesh>
        {[
          [-4.2, 4.4],
          [5.0, 4.4],
          [-4.2, -4.4],
          [5.0, -4.4],
        ].map(([cx, cz], idx) => (
          <mesh key={idx} position={[cx, 2.18, cz]} material={materials.blackChrome} castShadow={!isMobile}>
            <boxGeometry args={[0.18, 4.25, 0.18]} />
          </mesh>
        ))}

        {/* Rear Plaster Feature Wall & Full-Height Glass Sliding Wall Bay */}
        <mesh position={[0.6, 2.18, -4.6]} material={pavilionMat.plaster} receiveShadow>
          <boxGeometry args={[9.4, 4.2, 0.28]} />
        </mesh>
        <mesh position={[5.2, 2.18, 0]} material={materials.clearGlass}>
          <boxGeometry args={[0.04, 4.1, 8.8]} />
        </mesh>

        {/* Architectural Stone Engineering Pedestal Workbench */}
        <mesh position={[0, 0.45, 0]} receiveShadow castShadow={!isMobile} material={pavilionMat.stone}>
          <boxGeometry args={[2.9, 0.72, 1.55]} />
        </mesh>
        <mesh position={[0, 0.82, 0]} material={materials.anodizedAluminium}>
          <boxGeometry args={[3.0, 0.04, 1.65]} />
        </mesh>

        {/* Interactive Gold Anodized Aluminium Extrusion (independent 360° drag) */}
      <group
        ref={groupRef}
        position={[0, 1.4, 0]}
        scale={baseScale}
        onPointerOver={(e) => {
          e.stopPropagation();
          dragState.current.hovered = true;
          if (!dragState.current.dragging) {
            document.body.style.cursor = 'grab';
          }
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          dragState.current.hovered = false;
          if (!dragState.current.dragging) {
            document.body.style.cursor = 'auto';
          }
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          dragState.current.dragging = true;
          dragState.current.hasUserRotated = true;
          dragState.current.pointerId = e.pointerId;
          dragState.current.lastX = e.clientX;
          dragState.current.lastY = e.clientY;
          if (isDraggingObjectRef) {
            isDraggingObjectRef.current = true;
          }
          document.body.style.cursor = 'grabbing';
          document.body.style.userSelect = 'none';
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          targetUserQuat.current.identity();
          dragState.current.hasUserRotated = false;
        }}
      >
        {/* Invisible zero-draw bounding volume so hollow C-channel cavity clicks/drags reliably */}
        <mesh>
          <boxGeometry args={[1.32, 0.72, EXTRUSION_LENGTH + 0.04]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
        <mesh
          geometry={profileGeometry}
          material={profileMaterials}
          castShadow
          receiveShadow
        />
        </group>
      </InteractiveBuildingRig>
    </group>
  );
}
