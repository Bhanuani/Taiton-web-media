import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getProceduralTextures } from './textures';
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
 * with hollow internal base chambers, asymmetrical interlocking top lips,
 * longitudinal flange groove, central internal circular screw-port with T-wings,
 * and 4 beveled mounting feet.
 */
function createGoldProfileGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();

  // Outer silhouette traced counter-clockwise with uniform slim 2mm-proportioned wall thickness (0.014 + 0.003 bevel = 0.017)
  shape.moveTo(-0.64, -0.345);
  // Foot 1 (far left)
  shape.lineTo(-0.57, -0.345);
  shape.lineTo(-0.535, -0.305);
  shape.lineTo(-0.535, -0.285);
  // Underside web 1
  shape.lineTo(-0.35, -0.285);
  // Foot 2 (inner left)
  shape.lineTo(-0.35, -0.345);
  shape.lineTo(-0.275, -0.345);
  shape.lineTo(-0.255, -0.312);
  shape.lineTo(-0.255, -0.285);
  // Underside web 2
  shape.lineTo(0.11, -0.285);
  // Foot 3 (inner right)
  shape.lineTo(0.11, -0.345);
  shape.lineTo(0.185, -0.345);
  shape.lineTo(0.205, -0.312);
  shape.lineTo(0.205, -0.285);
  // Underside web 3
  shape.lineTo(0.53, -0.285);
  // Foot 4 (far right)
  shape.lineTo(0.53, -0.312);
  shape.lineTo(0.565, -0.348);
  shape.lineTo(0.64, -0.348);

  // Outer right vertical wall -> top-right flange
  shape.lineTo(0.64, 0.34);
  shape.lineTo(0.12, 0.34);

  // Top-right overhanging locking lip & inward bevel nib (slim 2mm wall)
  shape.lineTo(0.12, 0.225);
  shape.lineTo(0.065, 0.17);
  shape.lineTo(0.075, 0.16);
  shape.lineTo(0.134, 0.219);
  shape.lineTo(0.134, 0.326);
  shape.lineTo(0.626, 0.326);

  // Inner right vertical wall down to slim 2mm inner channel floor (-0.271)
  shape.lineTo(0.626, -0.271);

  // Inner floor -> central screw-port boss with slim 2mm dual horizontal T-wings
  shape.lineTo(-0.049, -0.271);
  shape.lineTo(-0.049, -0.228);
  shape.lineTo(0.034, -0.228);
  shape.lineTo(0.034, -0.214);
  shape.lineTo(-0.065, -0.214);

  // Semi-circular internal screw-port groove (center [-0.095, -0.237], radius 0.032)
  const cx = -0.095;
  const cy = -0.237;
  const r = 0.032;
  const segments = 12;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = 0.42 - t * (Math.PI + 0.84);
    shape.lineTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
  }

  // Left T-wing & drop to left inner floor
  shape.lineTo(-0.224, -0.214);
  shape.lineTo(-0.224, -0.228);
  shape.lineTo(-0.141, -0.228);
  shape.lineTo(-0.141, -0.271);
  shape.lineTo(-0.626, -0.271);

  // Inner left vertical wall up to top-left ceiling & angled tooth (slim 2mm wall)
  shape.lineTo(-0.626, 0.326);
  shape.lineTo(-0.324, 0.326);
  shape.lineTo(-0.312, 0.302);
  shape.lineTo(-0.258, 0.302);
  shape.lineTo(-0.258, 0.244);
  shape.lineTo(-0.194, 0.18);
  shape.lineTo(-0.184, 0.19);
  shape.lineTo(-0.244, 0.25);

  // Top-left longitudinal step groove -> outer corner
  shape.lineTo(-0.244, 0.316);
  shape.lineTo(-0.304, 0.316);
  shape.lineTo(-0.316, 0.34);
  shape.lineTo(-0.64, 0.34);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: EXTRUSION_LENGTH,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.0015,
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
      color: new THREE.Color('#D4DCE3'),
      metalness: 0.82,
      roughness: 0.56,
      roughnessMap: textures.brushedRoughness,
      bumpMap: textures.brushedBump,
      bumpScale: 0.0018,
      clearcoat: 0.06,
      clearcoatRoughness: 0.28,
      emissive: new THREE.Color('#1E2328'),
      emissiveIntensity: 0.06,
      envMapIntensity: 1.35,
    });

    const goldAnodizedBody = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#C9933B'),
      metalness: 0.88,
      roughness: 0.68,
      roughnessMap: textures.goldExtrusionRoughness,
      bumpMap: textures.goldExtrusionBump,
      bumpScale: 0.0026,
      clearcoat: 0.06,
      clearcoatRoughness: 0.28,
      envMapIntensity: 1.38,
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
      sceneRootRef.current.visible = p >= 0.21 && p <= 0.5;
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
      groupRef.current.position.y = 1.4 + Math.sin(state.clock.elapsedTime * 0.8) * 0.04;
    }
  });

  const baseScale = isMobile ? 0.58 : 0.68;

  return (
    <group ref={sceneRootRef} position={[0, 0, -12]}>
      {/* Dedicated warm studio lighting sculpting the gold extrusion & bright silver cut-end cross-section */}
      <pointLight position={[1.4, 2.2, 2.6]} intensity={24} distance={11} decay={2} color="#FFF6E5" />
      <pointLight position={[2.4, 3.2, 1.2]} intensity={22} distance={11} decay={2} color="#FFEFD1" />
      <pointLight position={[-1.8, 2.6, -2.8]} intensity={12} distance={11} decay={2} color="#DCE6F0" />

      {/* Matte architectural dark stone showroom plinth */}
      <mesh position={[0, 0.04, 0]} receiveShadow material={materials.architecturalStone}>
        <cylinderGeometry args={[2.55, 2.75, 0.08, 48]} />
      </mesh>
      <mesh position={[0, 0.085, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.titaniumAccent}>
        <torusGeometry args={[2.35, 0.012, 8, 64]} />
      </mesh>

      {/* Interactive Gold Anodized Aluminium Extrusion */}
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
    </group>
  );
}
