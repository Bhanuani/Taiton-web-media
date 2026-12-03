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
    gl_PointSize = aScale * (210.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;

    float distFade = smoothstep(42.0, 4.0, -mvPosition.z);
    vAlpha = distFade * (0.28 + 0.35 * sin(uTime * 1.1 + aScale * 12.0));
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    float circle = smoothstep(0.5, 0.05, d);
    vec3 col = mix(vec3(0.333, 0.663, 0.910), vec3(0.090, 0.412, 0.667), 0.35);
    gl_FragColor = vec4(col, circle * clamp(vAlpha, 0.0, 0.55));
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
        blending: THREE.NormalBlending,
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

    if (keyLightRef.current) {
      // Follow camera focal corridor along Z so hero, profile, enclosure, gallery, and finale all receive sculpted key lighting
      const zFocus = THREE.MathUtils.lerp(2, -52, p);
      keyLightRef.current.position.set(
        5 + Math.sin(p * Math.PI * 2) * 3.5,
        9.5 - p * 1.5,
        zFocus + 6
      );
      keyLightRef.current.target.position.set(0, 1.4, zFocus);
      keyLightRef.current.target.updateMatrixWorld();
      keyLightRef.current.intensity = 155 + Math.sin(p * Math.PI * 3) * 35;
    }

    if (rimLightRef.current) {
      rimLightRef.current.intensity = 1.85 + Math.cos(p * Math.PI * 4) * 0.45;
    }
  });

  return (
    <>
      <color attach="background" args={['#FFFFFF']} />
      <fogExp2 attach="fog" args={['#EAF6FF', deviceTier.isMobile ? 0.022 : 0.018]} />

      {/* Architectural Studio Procedural HDRI Environment */}
      <Environment resolution={deviceTier.envResolution} frames={1}>
        <group rotation={[-Math.PI / 3, 0, 0.2]}>
          <Lightformer
            form="rect"
            intensity={3.6}
            color="#FFFFFF"
            position={[0, 8, -4]}
            scale={[18, 2.2, 1]}
          />
          <Lightformer
            form="rect"
            intensity={2.4}
            color="#55A9E8"
            position={[-9, 3, 2]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[12, 1.1, 1]}
          />
          <Lightformer
            form="rect"
            intensity={2.9}
            color="#EAF6FF"
            position={[9, 4, -2]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[14, 1.8, 1]}
          />
          <Lightformer
            form="ring"
            intensity={1.5}
            color="#FFFFFF"
            position={[0, -5, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={14}
          />
        </group>
      </Environment>

      {/* Main Sculpting Lighting Rig */}
      <ambientLight intensity={0.62} color="#EAF6FF" />
      <directionalLight
        ref={rimLightRef}
        position={[-7, 8, -12]}
        intensity={2.1}
        color="#FFFFFF"
      />
      <spotLight
        ref={keyLightRef}
        position={[5, 9.5, 6]}
        angle={0.48}
        penumbra={0.85}
        intensity={165}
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

      {/* Volumetric atmospheric architectural floor corridor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -22]} receiveShadow>
        <planeGeometry args={[52, 92]} />
        <meshStandardMaterial
          color="#EAF6FF"
          metalness={0.18}
          roughness={0.58}
          roughnessMap={textures.floorRoughness}
          aoMap={textures.floorAo}
          aoMapIntensity={0.45}
          envMapIntensity={0.65}
        />
      </mesh>

      {/* Subtle architectural floor light-guide strips */}
      {[-3.4, 3.4].map((x) => (
        <mesh key={x} position={[x, -0.012, -22]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.025, 80]} />
          <meshBasicMaterial color="#55A9E8" transparent opacity={0.32} />
        </mesh>
      ))}

      {!deviceTier.isMobile && (
        <ContactShadows
          position={[0, 0.002, 0]}
          opacity={0.28}
          scale={24}
          blur={2.4}
          far={5}
          resolution={256}
          color="#123B63"
        />
      )}

      {/* Floating atmospheric dust & micro-metallic particles */}
      <points ref={ambientDustRef} geometry={particleGeometry} material={particleMaterial} />
    </>
  );
}
