import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { getProceduralTextures } from './textures';
import type { DeviceTier } from '../types/scene';

interface AtmosphericEnvironmentProps {
  scrollProgressRef: React.MutableRefObject<number>;
  deviceTier: DeviceTier;
}

const PARTICLE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  attribute float aScale;
  attribute float aSpeed;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    pos.y += sin(uTime * aSpeed + pos.x * 0.7) * 0.35;
    pos.x += cos(uTime * aSpeed * 0.7 + pos.z * 0.4) * 0.25;
    // Slight forward drift linked to scroll
    pos.z += sin(uScroll * 6.2831 + pos.y) * 0.6;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aScale * (96.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;

    float distFade = smoothstep(42.0, 6.0, -mvPosition.z);
    vAlpha = distFade * (0.18 + 0.22 * sin(uTime * 1.1 + aScale * 12.0));
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    float circle = smoothstep(0.5, 0.08, d);
    vec3 col = mix(vec3(0.529, 0.808, 0.922), vec3(0.078, 0.212, 0.490), 0.42);
    gl_FragColor = vec4(col, circle * clamp(vAlpha, 0.0, 0.44));
  }
`;

export function AtmosphericEnvironment({
  scrollProgressRef,
  deviceTier,
}: AtmosphericEnvironmentProps) {
  const textures = useMemo(() => getProceduralTextures(), []);
  const keyLightRef = useRef<THREE.SpotLight>(null);
  const rimLightRef = useRef<THREE.DirectionalLight>(null);
  const ambientDustRef = useRef<THREE.Points>(null);
  const bgColorRef = useRef<THREE.Color>(null);
  const fogRef = useRef<THREE.FogExp2>(null);
  const floorMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const atmosphereStops = useMemo(
    () => ({
      bgCharcoal: new THREE.Color('#FFFFFF'),
      bgGraphite: new THREE.Color('#F3FAFF'),
      bgShowroomWarm: new THREE.Color('#EAF6FF'),
      bgGallery: new THREE.Color('#F5FAFF'),
      bgFinale: new THREE.Color('#EAF6FF'),
      floorCharcoal: new THREE.Color('#F5FAFF'),
      floorGraphite: new THREE.Color('#EAF6FF'),
      floorWarm: new THREE.Color('#E3F2FD'),
      floorFinale: new THREE.Color('#DCEEFB'),
    }),
    []
  );

  const particleUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uScroll: { value: 0 },
    }),
    []
  );

  const particleGeometry = useMemo(() => {
    const count = deviceTier.particleCount;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const speeds = new Float32Array(count);

    let seed = 9001;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * 26;
      positions[i * 3 + 1] = rand() * 8.5 + 0.2;
      positions[i * 3 + 2] = 14 - rand() * 76; // Spans z = +14 down to -62
      scales[i] = 0.6 + rand() * 1.9;
      speeds[i] = 0.2 + rand() * 0.45;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    return geo;
  }, [deviceTier.particleCount]);

  const particleMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: particleUniforms,
        vertexShader: PARTICLE_VERT,
        fragmentShader: PARTICLE_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [particleUniforms]
  );

  useEffect(() => {
    return () => {
      particleGeometry.dispose();
      particleMaterial.dispose();
    };
  }, [particleGeometry, particleMaterial]);

  useFrame((state) => {
    const p = scrollProgressRef.current;
    particleUniforms.uTime.value = state.clock.elapsedTime;
    particleUniforms.uScroll.value = p;

    if (bgColorRef.current && fogRef.current && floorMatRef.current) {
      const techW = THREE.MathUtils.smoothstep(p, 0.24, 0.36) * (1 - THREE.MathUtils.smoothstep(p, 0.42, 0.5));
      const warmW = THREE.MathUtils.smoothstep(p, 0.44, 0.56) * (1 - THREE.MathUtils.smoothstep(p, 0.72, 0.8));
      const galleryW = THREE.MathUtils.smoothstep(p, 0.7, 0.8) * (1 - THREE.MathUtils.smoothstep(p, 0.86, 0.94));
      const finaleW = THREE.MathUtils.smoothstep(p, 0.85, 0.95);

      bgColorRef.current
        .copy(atmosphereStops.bgCharcoal)
        .lerp(atmosphereStops.bgGraphite, techW)
        .lerp(atmosphereStops.bgShowroomWarm, warmW)
        .lerp(atmosphereStops.bgGallery, galleryW)
        .lerp(atmosphereStops.bgFinale, finaleW);

      fogRef.current.color.copy(bgColorRef.current);

      floorMatRef.current.color
        .copy(atmosphereStops.floorCharcoal)
        .lerp(atmosphereStops.floorGraphite, techW)
        .lerp(atmosphereStops.floorWarm, Math.max(warmW, galleryW))
        .lerp(atmosphereStops.floorFinale, finaleW);
    }

    if (keyLightRef.current) {
      // Follow camera focal corridor along Z so hero, profile, enclosure, gallery, and finale receive warm showroom sculpting
      const zFocus = THREE.MathUtils.lerp(2, -52, p);
      keyLightRef.current.position.set(
        5 + Math.sin(p * Math.PI * 2) * 3.5,
        9.5 - p * 1.5,
        zFocus + 6
      );
      keyLightRef.current.target.position.set(0, 1.4, zFocus);
      keyLightRef.current.target.updateMatrixWorld();
      const finaleDim = 1 - THREE.MathUtils.smoothstep(p, 0.85, 0.95) * 0.4;
      keyLightRef.current.intensity = (182 + Math.sin(p * Math.PI * 3) * 28) * finaleDim;
    }

    if (rimLightRef.current) {
      rimLightRef.current.intensity = 2.15 + Math.cos(p * Math.PI * 4) * 0.35;
    }
  });

  return (
    <>
      <color ref={bgColorRef} attach="background" args={['#FFFFFF']} />
      <fogExp2 ref={fogRef} attach="fog" args={['#FFFFFF', deviceTier.isMobile ? 0.018 : 0.015]} />

      {/* Bright Architectural Showroom HDRI Environment */}
      <Environment resolution={deviceTier.envResolution} frames={1}>
        <group rotation={[-Math.PI / 3, 0, 0.2]}>
          <Lightformer
            form="rect"
            intensity={3.2}
            color="#FFFFFF"
            position={[0, 8, -4]}
            scale={[18, 2.4, 1]}
          />
          <Lightformer
            form="rect"
            intensity={2.4}
            color="#87CEEB"
            position={[-9, 3.5, 2]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[12, 1.4, 1]}
          />
          <Lightformer
            form="rect"
            intensity={2.5}
            color="#EAF6FF"
            position={[9, 4, -2]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[14, 1.8, 1]}
          />
          <Lightformer
            form="ring"
            intensity={0.9}
            color="#D5E8F5"
            position={[0, -5, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={14}
          />
        </group>
      </Environment>

      {/* Crisp Showroom Spotlights + Sky Architectural Rim Rig */}
      <ambientLight intensity={0.85} color="#FFFFFF" />
      <directionalLight
        ref={rimLightRef}
        position={[-7, 8, -12]}
        intensity={2.2}
        color="#EAF6FF"
      />
      <spotLight
        ref={keyLightRef}
        position={[5, 9.5, 6]}
        angle={0.46}
        penumbra={0.85}
        intensity={182}
        distance={38}
        decay={1.8}
        color="#FFFFFF"
        castShadow={!deviceTier.isMobile}
        shadow-mapSize-width={deviceTier.shadowMapSize}
        shadow-mapSize-height={deviceTier.shadowMapSize}
        shadow-bias={-0.0002}
        shadow-normalBias={0.035}
        shadow-radius={3}
      />

      {/* Light Honed Architectural Terrazzo / Stone Floor Corridor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -28]} receiveShadow>
        <planeGeometry args={[90, 130]} />
        <meshStandardMaterial
          ref={floorMatRef}
          color="#F5FAFF"
          metalness={0.08}
          roughness={0.72}
          aoMap={textures.floorAo}
          aoMapIntensity={0.35}
          envMapIntensity={0.2}
        />
      </mesh>

      {/* Subtle Navy Architectural Floor Light-Guide Strips */}
      {[-3.4, 3.4].map((x) => (
        <mesh key={x} position={[x, -0.012, -22]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.024, 80]} />
          <meshBasicMaterial color="#14367D" transparent opacity={0.32} />
        </mesh>
      ))}

      {/* Subtle Architectural Showroom Pilasters along outer gallery flanks */}
      {[-6, -20, -34, -48].map((z) =>
        [-10.5, 10.5].map((x) => (
          <group key={`${x}_${z}`} position={[x, 4.4, z]}>
            <mesh receiveShadow>
              <boxGeometry args={[0.55, 9.0, 1.35]} />
              <meshStandardMaterial color="#EAF6FF" metalness={0.04} roughness={0.82} />
            </mesh>
            <mesh position={[x < 0 ? 0.28 : -0.28, -0.5, 0]}>
              <boxGeometry args={[0.02, 7.6, 0.04]} />
              <meshBasicMaterial color="#14367D" transparent opacity={0.28} />
            </mesh>
          </group>
        ))
      )}

      {!deviceTier.isMobile && (
        <ContactShadows
          position={[0, 0.002, 0]}
          opacity={0.25}
          scale={24}
          blur={2.4}
          far={5}
          resolution={256}
          color="#172B3A"
        />
      )}

      {/* Floating atmospheric dust & micro-metallic particles */}
      <points ref={ambientDustRef} geometry={particleGeometry} material={particleMaterial} />
    </>
  );
}
