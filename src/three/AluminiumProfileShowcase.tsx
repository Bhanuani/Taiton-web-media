import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getProceduralTextures } from './textures';
import type { TaitonMaterialSet } from './materials';

interface AluminiumProfileShowcaseProps {
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  isMobile?: boolean;
}

const EXTRUSION_LENGTH = 3.2;

/**
 * Builds the custom architectural gold anodized C-channel extrusion cross-section
 * with hollow internal base chambers, asymmetrical interlocking top lips,
 * longitudinal flange groove, central internal circular screw-port with T-wings,
 * and 4 beveled mounting feet.
 */
function createGoldProfileGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();

  // Outer silhouette traced counter-clockwise (bottom-left -> bottom-right -> top-right -> inner cavity -> top-left)
  shape.moveTo(-0.64, -0.345);
  // Foot 1 (far left)
  shape.lineTo(-0.56, -0.345);
  shape.lineTo(-0.525, -0.305);
  shape.lineTo(-0.525, -0.285);
  // Underside web 1
  shape.lineTo(-0.35, -0.285);
  // Foot 2 (inner left)
  shape.lineTo(-0.35, -0.345);
  shape.lineTo(-0.265, -0.345);
  shape.lineTo(-0.245, -0.312);
  shape.lineTo(-0.245, -0.285);
  // Underside web 2
  shape.lineTo(0.11, -0.285);
  // Foot 3 (inner right)
  shape.lineTo(0.11, -0.345);
  shape.lineTo(0.195, -0.345);
  shape.lineTo(0.215, -0.312);
  shape.lineTo(0.215, -0.285);
  // Underside web 3
  shape.lineTo(0.52, -0.285);
  // Foot 4 (far right)
  shape.lineTo(0.52, -0.312);
  shape.lineTo(0.555, -0.348);
  shape.lineTo(0.64, -0.348);

  // Outer right vertical wall -> top-right flange
  shape.lineTo(0.64, 0.34);
  shape.lineTo(0.12, 0.34);

  // Top-right overhanging locking lip & inward bevel nib
  shape.lineTo(0.12, 0.228);
  shape.lineTo(0.055, 0.168);
  shape.lineTo(0.095, 0.138);
  shape.lineTo(0.168, 0.205);
  shape.lineTo(0.168, 0.292);
  shape.lineTo(0.592, 0.292);

  // Inner right vertical wall down to inner channel floor
  shape.lineTo(0.592, -0.2);

  // Inner floor -> central screw-port boss with dual horizontal T-wings
  shape.lineTo(-0.042, -0.2);
  shape.lineTo(-0.042, -0.158);
  shape.lineTo(0.036, -0.158);
  shape.lineTo(0.036, -0.128);
  shape.lineTo(-0.054, -0.128);

  // Semi-circular internal screw-port groove (center [-0.095, -0.162], radius 0.044)
  const cx = -0.095;
  const cy = -0.162;
  const r = 0.044;
  const segments = 12;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = 0.36 - t * (Math.PI + 0.72);
    shape.lineTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
  }

  // Left T-wing & drop to left inner floor
  shape.lineTo(-0.226, -0.128);
  shape.lineTo(-0.226, -0.158);
  shape.lineTo(-0.148, -0.158);
  shape.lineTo(-0.148, -0.2);
  shape.lineTo(-0.592, -0.2);

  // Inner left vertical wall up to top-left ceiling & angled tooth
  shape.lineTo(-0.592, 0.292);
  shape.lineTo(-0.285, 0.292);
  shape.lineTo(-0.285, 0.222);
  shape.lineTo(-0.21, 0.156);
  shape.lineTo(-0.175, 0.19);
  shape.lineTo(-0.236, 0.252);

  // Top-left longitudinal step groove -> outer corner
  shape.lineTo(-0.236, 0.314);
  shape.lineTo(-0.305, 0.314);
  shape.lineTo(-0.315, 0.34);
  shape.lineTo(-0.64, 0.34);
  shape.closePath();

  // Hollow internal base chambers (wound clockwise inside reinforced base webs)
  const leftChamber = new THREE.Path();
  leftChamber.moveTo(-0.535, -0.262);
  leftChamber.lineTo(-0.535, -0.224);
  leftChamber.lineTo(-0.335, -0.224);
  leftChamber.lineTo(-0.335, -0.262);
  leftChamber.closePath();
  shape.holes.push(leftChamber);

  const rightChamber = new THREE.Path();
  rightChamber.moveTo(0.155, -0.262);
  rightChamber.lineTo(0.155, -0.224);
  rightChamber.lineTo(0.495, -0.224);
  rightChamber.lineTo(0.495, -0.262);
  rightChamber.closePath();
  shape.holes.push(rightChamber);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: EXTRUSION_LENGTH,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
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
}: AluminiumProfileShowcaseProps) {
  const sceneRootRef = useRef<THREE.Group>(null);
  const groupRef = useRef<THREE.Group>(null);
  const pointerDrag = useRef({
    targetY: 0,
    currentY: 0,
    targetX: 0,
    currentX: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  const textures = useMemo(() => getProceduralTextures(), []);
  const profileGeometry = useMemo(() => createGoldProfileGeometry(), []);

  // Multi-material array for ExtrudeGeometry:
  // [0] = front/back saw-cut raw brushed silver aluminium cross-section caps
  // [1] = longitudinal champagne/anodized gold brushed extrusion body & bevels
  const profileMaterials = useMemo(() => {
    const cutEndSilver = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#E6EBF0'),
      metalness: 0.74,
      roughness: 0.32,
      roughnessMap: textures.brushedRoughness,
      bumpMap: textures.brushedBump,
      bumpScale: 0.0018,
      clearcoat: 0.2,
      clearcoatRoughness: 0.18,
      emissive: new THREE.Color('#2B3036'),
      emissiveIntensity: 0.16,
      envMapIntensity: 2.0,
    });

    const goldAnodizedBody = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#D8B36A'),
      metalness: 0.88,
      roughness: 0.26,
      roughnessMap: textures.goldExtrusionRoughness,
      bumpMap: textures.goldExtrusionBump,
      bumpScale: 0.0026,
      clearcoat: 0.44,
      clearcoatRoughness: 0.16,
      envMapIntensity: 2.25,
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
      pointerDrag.current.currentY = THREE.MathUtils.damp(
        pointerDrag.current.currentY,
        pointerDrag.current.targetY,
        6,
        dt
      );
      pointerDrag.current.currentX = THREE.MathUtils.damp(
        pointerDrag.current.currentX,
        pointerDrag.current.targetX,
        6,
        dt
      );

      groupRef.current.rotation.y =
        0.26 +
        Math.sin(state.clock.elapsedTime * 0.4) * 0.04 +
        (p - 0.36) * 0.65 +
        pointerDrag.current.currentY;
      groupRef.current.rotation.x = 0.06 + pointerDrag.current.currentX;
      groupRef.current.position.y = 1.46 + Math.sin(state.clock.elapsedTime * 0.8) * 0.025;
    }
  });

  const baseScale = isMobile ? 0.72 : 0.92;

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
        position={[0.15, 1.46, -0.6]}
        scale={baseScale}
        onPointerDown={(e) => {
          e.stopPropagation();
          pointerDrag.current.dragging = true;
          pointerDrag.current.lastX = e.clientX;
          pointerDrag.current.lastY = e.clientY;
        }}
        onPointerMove={(e) => {
          if (!pointerDrag.current.dragging) return;
          const dx = e.clientX - pointerDrag.current.lastX;
          const dy = e.clientY - pointerDrag.current.lastY;
          pointerDrag.current.lastX = e.clientX;
          pointerDrag.current.lastY = e.clientY;
          pointerDrag.current.targetY += dx * 0.008;
          pointerDrag.current.targetX = THREE.MathUtils.clamp(
            pointerDrag.current.targetX + dy * 0.005,
            -0.45,
            0.45
          );
        }}
        onPointerUp={() => {
          pointerDrag.current.dragging = false;
        }}
        onPointerOut={() => {
          pointerDrag.current.dragging = false;
        }}
      >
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
