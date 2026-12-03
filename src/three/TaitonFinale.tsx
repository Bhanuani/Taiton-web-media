import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { bindTaitonPbrMaterials, loadTaitonGLTF } from './gltfLoaderConfig';
import { getProceduralTextures } from './textures';
import type { TaitonMaterialSet } from './materials';

interface TaitonFinaleProps {
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  particleCount: number;
}

const FINALE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uConverge;
  attribute vec3 aScatter;
  varying float vLum;

  void main() {
    // Interpolate between dispersed cosmic dust and crisp architectural ring formation
    vec3 mixed = mix(aScatter, position, uConverge);
    mixed.x += sin(uTime * 0.9 + position.y * 2.0) * (1.0 - uConverge) * 0.35;
    mixed.y += cos(uTime * 0.7 + position.x * 2.0) * (1.0 - uConverge) * 0.35;

    vec4 mvPos = modelViewMatrix * vec4(mixed, 1.0);
    gl_PointSize = (1.35 + uConverge * 0.75) * (42.0 / max(-mvPos.z, 2.0));
    gl_Position = projectionMatrix * mvPos;
    vLum = 0.25 + uConverge * 0.55;
  }
`;

const FINALE_FRAG = /* glsl */ `
  varying float vLum;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    float alpha = smoothstep(0.5, 0.08, d) * vLum;
    vec3 col = mix(vec3(0.682, 0.722, 0.761), vec3(0.776, 0.643, 0.416), 0.62);
    gl_FragColor = vec4(col, alpha * 0.62);
  }
`;

const T_EMBLEM_PARTS = new Set([
  'emblem_t_crossbar',
  'emblem_t_pillar',
  'emblem_titanium_key',
  'emblem_glass_core',
]);

function LeverLockset({
  x,
  y,
  z,
  mat,
}: {
  x: number;
  y: number;
  z: number;
  mat: THREE.Material;
}) {
  return (
    <group position={[x, y, z]}>
      {/* Circular rose escutcheon */}
      <mesh rotation={[Math.PI / 2, 0, 0]} material={mat} castShadow>
        <cylinderGeometry args={[0.014, 0.014, 0.008, 12]} />
      </mesh>
      {/* Horizontal lever grip extending inward */}
      <mesh position={[0.022, 0, 0.012]} material={mat} castShadow>
        <boxGeometry args={[0.052, 0.01, 0.01]} />
      </mesh>
      {/* Key cylinder escutcheon underneath */}
      <mesh position={[0, -0.03, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat}>
        <cylinderGeometry args={[0.011, 0.011, 0.006, 12]} />
      </mesh>
    </group>
  );
}

interface DoorMaterials {
  teakWood: THREE.MeshStandardMaterial;
  teakTrim: THREE.MeshStandardMaterial;
  whiteDoor: THREE.MeshStandardMaterial;
  beigeDoor: THREE.MeshStandardMaterial;
  beigeTrim: THREE.MeshStandardMaterial;
  ashGreyDoor: THREE.MeshStandardMaterial;
  blackDoor: THREE.MeshStandardMaterial;
  hardwareBlack: THREE.MeshStandardMaterial;
  plinthDark: THREE.MeshStandardMaterial;
  visionGlass: THREE.MeshPhysicalMaterial;
}

/**
 * Architectural 5-door showcase collection matching Reference Image 2,
 * cleanly arranged inside the existing octagonal frame where the T emblem sat.
 */
function FinaleDoorCollection() {
  const dm = useMemo<DoorMaterials>(() => {
    const textures = getProceduralTextures();

    const teakWood = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#D47D2C'),
      emissive: new THREE.Color('#2E1603'),
      emissiveIntensity: 0.16,
      map: textures.woodColor,
      bumpMap: textures.woodBump,
      bumpScale: 0.006,
      metalness: 0.05,
      roughness: 0.42,
      envMapIntensity: 1.2,
    });

    const teakTrim = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#BE6D22'),
      emissive: new THREE.Color('#261202'),
      emissiveIntensity: 0.14,
      map: textures.woodColor,
      bumpMap: textures.woodBump,
      bumpScale: 0.005,
      metalness: 0.06,
      roughness: 0.46,
      envMapIntensity: 1.1,
    });

    const whiteDoor = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#F2F4F7'),
      emissive: new THREE.Color('#1B1F24'),
      emissiveIntensity: 0.12,
      metalness: 0.04,
      roughness: 0.34,
      envMapIntensity: 1.15,
    });

    const beigeDoor = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#CFC7BD'),
      emissive: new THREE.Color('#1F1C18'),
      emissiveIntensity: 0.1,
      bumpMap: textures.woodBump,
      bumpScale: 0.0025,
      metalness: 0.04,
      roughness: 0.4,
      envMapIntensity: 1.1,
    });

    const beigeTrim = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#DED8D0'),
      emissive: new THREE.Color('#1D1A16'),
      emissiveIntensity: 0.1,
      metalness: 0.04,
      roughness: 0.38,
      envMapIntensity: 1.1,
    });

    const ashGreyDoor = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#B5A89C'),
      emissive: new THREE.Color('#1C1814'),
      emissiveIntensity: 0.1,
      bumpMap: textures.woodBump,
      bumpScale: 0.003,
      metalness: 0.04,
      roughness: 0.44,
      envMapIntensity: 1.05,
    });

    const blackDoor = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#282D34'),
      emissive: new THREE.Color('#0B0D10'),
      emissiveIntensity: 0.12,
      metalness: 0.28,
      roughness: 0.34,
      envMapIntensity: 1.45,
    });

    const hardwareBlack = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#14171B'),
      metalness: 0.55,
      roughness: 0.28,
      envMapIntensity: 1.25,
    });

    const plinthDark = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1E242B'),
      metalness: 0.4,
      roughness: 0.45,
      envMapIntensity: 1.1,
    });

    const visionGlass = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#D5E3EB'),
      metalness: 0.05,
      roughness: 0.06,
      transparent: true,
      opacity: 0.62,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 0.96,
      envMapIntensity: 2.2,
    });

    return {
      teakWood,
      teakTrim,
      whiteDoor,
      beigeDoor,
      beigeTrim,
      ashGreyDoor,
      blackDoor,
      hardwareBlack,
      plinthDark,
      visionGlass,
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(dm).forEach((m) => m.dispose());
    };
  }, [dm]);

  // All 5 doors align on a crisp shared architectural baseline cleanly inside the octagon opening
  const yBase = -0.74;

  const doorSpecs = [
    { key: 'wood', w: 0.44, h: 1.54, depth: 0.065, frame: 0.028 },
    { key: 'white', w: 0.4, h: 1.38, depth: 0.06, frame: 0.024 },
    { key: 'beige', w: 0.4, h: 1.38, depth: 0.06, frame: 0.024 },
    { key: 'ash', w: 0.36, h: 1.22, depth: 0.056, frame: 0.022 },
    { key: 'black', w: 0.36, h: 1.22, depth: 0.056, frame: 0.022 },
  ] as const;

  const renderDoorPerimeterFrame = (
    w: number,
    h: number,
    d: number,
    t: number,
    mat: THREE.Material
  ) => (
    <group>
      {/* Top header */}
      <mesh position={[0, h - t / 2, 0]} material={mat} castShadow receiveShadow>
        <boxGeometry args={[w, t, d]} />
      </mesh>
      {/* Left jamb */}
      <mesh position={[-(w / 2 - t / 2), h / 2, 0]} material={mat} castShadow receiveShadow>
        <boxGeometry args={[t, h, d]} />
      </mesh>
      {/* Right jamb */}
      <mesh position={[w / 2 - t / 2, h / 2, 0]} material={mat} castShadow receiveShadow>
        <boxGeometry args={[t, h, d]} />
      </mesh>
    </group>
  );

  return (
    <group position={[0, 0.02, 0.04]} scale={0.86}>
      {/* Slim architectural base plinth tucked completely inside the octagonal opening */}
      <mesh position={[0, yBase - 0.015, 0.08]} material={dm.plinthDark} receiveShadow>
        <boxGeometry args={[1.48, 0.028, 0.52]} />
      </mesh>

      {/* =====================================================================
          DOOR 1 (FAR LEFT): Warm Ash-Taupe with Square Glass + White Louvers
         ===================================================================== */}
      <group position={[-0.6, yBase, -0.04]} rotation={[0, 0.24, 0]}>
        {renderDoorPerimeterFrame(
          doorSpecs[3].w,
          doorSpecs[3].h,
          doorSpecs[3].depth,
          doorSpecs[3].frame,
          dm.ashGreyDoor
        )}
        {/* Main flush door slab */}
        <mesh position={[0, doorSpecs[3].h / 2 - 0.01, -0.004]} material={dm.ashGreyDoor} castShadow receiveShadow>
          <boxGeometry args={[doorSpecs[3].w - 0.04, doorSpecs[3].h - 0.02, 0.036]} />
        </mesh>
        {/* Upper white-framed square glazed window */}
        <group position={[0, 0.92, 0.016]}>
          <mesh position={[0, 0.072, 0]} material={dm.whiteDoor}>
            <boxGeometry args={[0.16, 0.016, 0.012]} />
          </mesh>
          <mesh position={[0, -0.072, 0]} material={dm.whiteDoor}>
            <boxGeometry args={[0.16, 0.016, 0.012]} />
          </mesh>
          <mesh position={[-0.072, 0, 0]} material={dm.whiteDoor}>
            <boxGeometry args={[0.016, 0.16, 0.012]} />
          </mesh>
          <mesh position={[0.072, 0, 0]} material={dm.whiteDoor}>
            <boxGeometry args={[0.016, 0.16, 0.012]} />
          </mesh>
          {/* Deep smoked reflective window recess + glazing */}
          <mesh position={[0, 0, -0.004]} material={dm.hardwareBlack}>
            <boxGeometry args={[0.132, 0.132, 0.004]} />
          </mesh>
          <mesh position={[0, 0, 0.001]} material={dm.visionGlass}>
            <boxGeometry args={[0.132, 0.132, 0.006]} />
          </mesh>
        </group>
        {/* Lower white rectangular ventilation louver grille */}
        <group position={[0, 0.3, 0.016]}>
          <mesh position={[0, 0, -0.003]} material={dm.whiteDoor}>
            <boxGeometry args={[0.155, 0.22, 0.008]} />
          </mesh>
          {[-0.08, -0.056, -0.032, -0.008, 0.016, 0.04, 0.064, 0.088].map((ly) => (
            <mesh key={ly} position={[0, ly, 0.003]} rotation={[0.35, 0, 0]} material={dm.whiteDoor}>
              <boxGeometry args={[0.135, 0.01, 0.008]} />
            </mesh>
          ))}
        </group>
        {/* Left-middle black lever lockset */}
        <LeverLockset x={-0.125} y={0.62} z={0.018} mat={dm.hardwareBlack} />
      </group>

      {/* =====================================================================
          DOOR 2 (INNER LEFT): Satin Pure White with Double Vertical Black Inlays
         ===================================================================== */}
      <group position={[-0.33, yBase, 0.1]} rotation={[0, 0.15, 0]}>
        {renderDoorPerimeterFrame(
          doorSpecs[1].w,
          doorSpecs[1].h,
          doorSpecs[1].depth,
          doorSpecs[1].frame,
          dm.whiteDoor
        )}
        {/* White door slab */}
        <mesh position={[0, doorSpecs[1].h / 2 - 0.01, -0.004]} material={dm.whiteDoor} castShadow receiveShadow>
          <boxGeometry args={[doorSpecs[1].w - 0.044, doorSpecs[1].h - 0.02, 0.038]} />
        </mesh>
        {/* Double vertical black inlay line accents near left edge (split around handle) */}
        <mesh position={[-0.12, 1.03, 0.016]} material={dm.hardwareBlack}>
          <boxGeometry args={[0.007, 0.62, 0.004]} />
        </mesh>
        <mesh position={[-0.12, 0.28, 0.016]} material={dm.hardwareBlack}>
          <boxGeometry args={[0.007, 0.56, 0.004]} />
        </mesh>
        {/* Black lever lockset */}
        <LeverLockset x={-0.135} y={0.66} z={0.019} mat={dm.hardwareBlack} />
      </group>

      {/* =====================================================================
          DOOR 4 (INNER RIGHT): Warm Beige with Asymmetric Black Cross Grooves
         ===================================================================== */}
      <group position={[0.33, yBase, 0.1]} rotation={[0, -0.15, 0]}>
        {renderDoorPerimeterFrame(
          doorSpecs[2].w,
          doorSpecs[2].h,
          doorSpecs[2].depth,
          doorSpecs[2].frame,
          dm.beigeTrim
        )}
        {/* Beige door slab */}
        <mesh position={[0, doorSpecs[2].h / 2 - 0.01, -0.004]} material={dm.beigeDoor} castShadow receiveShadow>
          <boxGeometry args={[doorSpecs[2].w - 0.044, doorSpecs[2].h - 0.02, 0.038]} />
        </mesh>
        {/* Continuous horizontal black groove at lower third */}
        <mesh position={[0, 0.48, 0.016]} material={dm.hardwareBlack}>
          <boxGeometry args={[doorSpecs[2].w - 0.048, 0.007, 0.004]} />
        </mesh>
        {/* Full-height vertical black groove on right third */}
        <mesh position={[0.095, doorSpecs[2].h / 2 - 0.01, 0.016]} material={dm.hardwareBlack}>
          <boxGeometry args={[0.007, doorSpecs[2].h - 0.04, 0.004]} />
        </mesh>
      </group>

      {/* =====================================================================
          DOOR 5 (FAR RIGHT): Matte Charcoal-Black with Narrow Vertical Glass Slot
         ===================================================================== */}
      <group position={[0.6, yBase, -0.04]} rotation={[0, -0.24, 0]}>
        {renderDoorPerimeterFrame(
          doorSpecs[4].w,
          doorSpecs[4].h,
          doorSpecs[4].depth,
          doorSpecs[4].frame,
          dm.blackDoor
        )}
        {/* Black door slab */}
        <mesh position={[0, doorSpecs[4].h / 2 - 0.01, -0.004]} material={dm.blackDoor} castShadow receiveShadow>
          <boxGeometry args={[doorSpecs[4].w - 0.04, doorSpecs[4].h - 0.02, 0.036]} />
        </mesh>
        {/* Tall centered narrow glazed glass vision panel with subtle dark beading */}
        <group position={[0, 0.62, 0.016]}>
          <mesh material={dm.hardwareBlack}>
            <boxGeometry args={[0.118, 0.86, 0.005]} />
          </mesh>
          <mesh position={[0, 0, 0.003]} material={dm.visionGlass}>
            <boxGeometry args={[0.096, 0.835, 0.006]} />
          </mesh>
        </group>
        {/* Black lever lockset */}
        <LeverLockset x={-0.125} y={0.56} z={0.018} mat={dm.hardwareBlack} />
      </group>

      {/* =====================================================================
          DOOR 3 (CENTER HERO): Rich Honey-Teak Timber with 3 Horizontal Bars
         ===================================================================== */}
      <group position={[0, yBase, 0.25]}>
        {renderDoorPerimeterFrame(
          doorSpecs[0].w,
          doorSpecs[0].h,
          doorSpecs[0].depth,
          doorSpecs[0].frame,
          dm.teakTrim
        )}
        {/* Flush golden-oak / teak veneered timber slab */}
        <mesh position={[0, doorSpecs[0].h / 2 - 0.01, -0.005]} material={dm.teakWood} castShadow receiveShadow>
          <boxGeometry args={[doorSpecs[0].w - 0.052, doorSpecs[0].h - 0.026, 0.04]} />
        </mesh>
        {/* Three crisp horizontal black inlay groove bars extending across mid-door */}
        {[0.705, 0.675, 0.645].map((gy) => (
          <mesh key={gy} position={[0.055, gy, 0.017]} material={dm.hardwareBlack}>
            <boxGeometry args={[0.275, 0.009, 0.005]} />
          </mesh>
        ))}
        {/* Matte-black lever handle & keyhole escutcheon on left side */}
        <LeverLockset x={-0.145} y={0.68} z={0.021} mat={dm.hardwareBlack} />
      </group>
    </group>
  );
}

/**
 * Scene 07 Finale:
 * Extruded 3D black-chrome octagonal architectural frame holding the five
 * architectural reference doors, framed by a scroll-converging particle halo.
 */
export function TaitonFinale({
  materials,
  scrollProgressRef,
  particleCount,
}: TaitonFinaleProps) {
  const gltf = loadTaitonGLTF('/models/taiton-emblem.glb');
  const finaleRootRef = useRef<THREE.Group>(null);
  const emblemRef = useRef<THREE.Group>(null);
  const lightSweepRef = useRef<THREE.PointLight>(null);

  const emblemClone = useMemo(() => {
    const clone = gltf.scene.clone(true);
    bindTaitonPbrMaterials(clone, materials, true);
    // Keep only the octagonal outer frame; hide the original central T-shaped meshes
    clone.traverse((child) => {
      if (T_EMBLEM_PARTS.has(child.name)) {
        child.visible = false;
      }
    });
    return clone;
  }, [gltf.scene, materials]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uConverge: { value: 0 },
    }),
    []
  );

  const { geometry, shaderMat } = useMemo(() => {
    const count = Math.max(400, Math.floor(particleCount * 1.15));
    const targetPos = new Float32Array(count * 3);
    const scatterPos = new Float32Array(count * 3);

    let seed = 2026;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.2;
      const radius = 2.25 + rand() * 1.25;
      targetPos[i * 3] = Math.cos(angle) * radius;
      targetPos[i * 3 + 1] = Math.sin(angle) * radius;
      targetPos[i * 3 + 2] = -0.35 + (rand() - 0.5) * 0.4;

      scatterPos[i * 3] = (rand() - 0.5) * 14.0;
      scatterPos[i * 3 + 1] = (rand() - 0.5) * 8.5;
      scatterPos[i * 3 + 2] = -1.5 - rand() * 5.0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(targetPos, 3));
    geo.setAttribute('aScatter', new THREE.BufferAttribute(scatterPos, 3));

    const mat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: FINALE_VERT,
      fragmentShader: FINALE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { geometry: geo, shaderMat: mat };
  }, [particleCount, uniforms]);

  useEffect(() => {
    return () => {
      emblemClone.clear();
    };
  }, [emblemClone]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      shaderMat.dispose();
    };
  }, [geometry, shaderMat]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = scrollProgressRef.current;
    const converge = THREE.MathUtils.smoothstep(p, 0.85, 0.95);
    const finaleReveal = THREE.MathUtils.smoothstep(p, 0.83, 0.89);

    if (finaleRootRef.current) {
      finaleRootRef.current.visible = finaleReveal > 0.01;
    }

    uniforms.uTime.value = state.clock.elapsedTime;
    uniforms.uConverge.value = THREE.MathUtils.damp(uniforms.uConverge.value, converge, 4.5, dt);

    if (emblemRef.current) {
      emblemRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.45) * 0.22;
      const scale = Math.max(0.001, (0.9 + converge * 0.2) * finaleReveal);
      emblemRef.current.scale.setScalar(scale);
    }

    if (lightSweepRef.current) {
      lightSweepRef.current.position.x = Math.sin(state.clock.elapsedTime * 0.7) * 3.2;
      lightSweepRef.current.intensity = (18 + converge * 26) * finaleReveal;
    }
  });

  return (
    <group ref={finaleRootRef} position={[0, 2.75, -54]}>
      <pointLight ref={lightSweepRef} position={[2, 1.5, 3.2]} color="#FFE7C4" distance={16} decay={2} />
      <group ref={emblemRef}>
        <primitive object={emblemClone} />
        <FinaleDoorCollection />
      </group>
      <points geometry={geometry} material={shaderMat} />
    </group>
  );
}
