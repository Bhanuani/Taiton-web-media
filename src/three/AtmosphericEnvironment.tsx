import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { LuxuryHouseEnvironment } from './LuxuryHouseEnvironment';
import type { DeviceTier } from '../types/scene';

interface AtmosphericEnvironmentProps {
  scrollProgressRef: React.MutableRefObject<number>;
  deviceTier: DeviceTier;
}

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SKY_FRAG = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    float h = clamp(vWorldDir.y, -0.2, 1.0);
    vec3 groundCol = vec3(0.76, 0.80, 0.78);
    vec3 horizonCol = vec3(0.93, 0.91, 0.87);
    vec3 midSkyCol = vec3(0.67, 0.83, 0.95);
    vec3 zenithCol = vec3(0.32, 0.56, 0.80);

    vec3 sky = mix(horizonCol, midSkyCol, smoothstep(0.0, 0.28, h));
    sky = mix(sky, zenithCol, smoothstep(0.22, 0.95, h));
    sky = mix(groundCol, sky, smoothstep(-0.12, 0.03, h));

    // Soft natural daylight sun disc & warm atmospheric bloom
    vec3 sunDir = normalize(vec3(0.55, 0.42, 0.62));
    float sunDot = max(dot(normalize(vWorldDir), sunDir), 0.0);
    sky += vec3(1.0, 0.95, 0.84) * pow(sunDot, 12.0) * 0.22;
    sky += vec3(1.0, 0.98, 0.92) * smoothstep(0.996, 0.9995, sunDot) * 0.55;

    gl_FragColor = vec4(sky, 1.0);
  }
`;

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
    pos.z += sin(uScroll * 6.2831 + pos.y) * 0.6;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aScale * (80.0 / max(-mvPosition.z, 2.0));
    gl_Position = projectionMatrix * mvPosition;

    float distFade = smoothstep(38.0, 6.0, -mvPosition.z);
    vAlpha = distFade * (0.12 + 0.16 * sin(uTime * 1.1 + aScale * 12.0));
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    float circle = smoothstep(0.5, 0.08, d);
    vec3 col = mix(vec3(1.0, 0.96, 0.88), vec3(0.529, 0.808, 0.922), 0.35);
    gl_FragColor = vec4(col, circle * clamp(vAlpha, 0.0, 0.26));
  }
`;

export function AtmosphericEnvironment({
  scrollProgressRef,
  deviceTier,
}: AtmosphericEnvironmentProps) {
  const keyLightRef = useRef<THREE.SpotLight>(null);
  const interiorFillRef = useRef<THREE.PointLight>(null);
  const ambientDustRef = useRef<THREE.Points>(null);

  const skyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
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
      positions[i * 3] = (rand() - 0.5) * 20;
      positions[i * 3 + 1] = rand() * 4.6 + 0.3;
      positions[i * 3 + 2] = 10 - rand() * 68;
      scales[i] = 0.5 + rand() * 1.4;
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
      skyMaterial.dispose();
      particleGeometry.dispose();
      particleMaterial.dispose();
    };
  }, [skyMaterial, particleGeometry, particleMaterial]);

  useFrame((state) => {
    const p = scrollProgressRef.current;
    particleUniforms.uTime.value = state.clock.elapsedTime;
    particleUniforms.uScroll.value = p;

    const zFocus = THREE.MathUtils.lerp(2, -52, p);

    if (keyLightRef.current) {
      // Track active architectural zone with warm indoor architectural spotlighting
      keyLightRef.current.position.set(
        3.2 + Math.sin(p * Math.PI * 2) * 2.2,
        4.85,
        zFocus + 3.2
      );
      keyLightRef.current.target.position.set(0, 1.35, zFocus);
      keyLightRef.current.target.updateMatrixWorld();
    }

    if (interiorFillRef.current) {
      interiorFillRef.current.position.set(0, 3.8, zFocus + 1.5);
    }
  });

  return (
    <>
      <color attach="background" args={['#CFE3F2']} />
      <fogExp2 attach="fog" args={['#DFECF4', deviceTier.isMobile ? 0.0068 : 0.0052]} />

      {/* Natural Daylight Architectural Sky Dome */}
      <mesh position={[0, 0, -18]} material={skyMaterial}>
        <sphereGeometry args={[140, 32, 20]} />
      </mesh>

      {/* Photorealistic Outdoor Daylight + Warm Interior Reflection HDRI */}
      <Environment resolution={deviceTier.envResolution} frames={1}>
        <group rotation={[-Math.PI / 3.2, 0, 0.15]}>
          <Lightformer
            form="rect"
            intensity={3.4}
            color="#FFF9EE"
            position={[6, 10, 8]}
            scale={[22, 6, 1]}
          />
          <Lightformer
            form="rect"
            intensity={2.2}
            color="#87CEEB"
            position={[-10, 6, 2]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[18, 4, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.9}
            color="#F4E7D3"
            position={[10, 3.5, -4]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[16, 3, 1]}
          />
          <Lightformer
            form="ring"
            intensity={0.8}
            color="#8FA67E"
            position={[0, -6, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={18}
          />
        </group>
      </Environment>

      {/* Natural Architectural Daylight + Soft Sky Bounce + Warm Interior Fill */}
      <hemisphereLight args={['#D7EBFA', '#9A8C7A', 0.92]} />
      <ambientLight intensity={0.35} color="#FFFDF9" />
      <directionalLight
        position={[24, 30, 26]}
        intensity={2.45}
        color="#FFF5E4"
        castShadow={!deviceTier.isMobile}
        shadow-mapSize-width={deviceTier.shadowMapSize}
        shadow-mapSize-height={deviceTier.shadowMapSize}
        shadow-camera-near={2}
        shadow-camera-far={95}
        shadow-camera-left={-26}
        shadow-camera-right={26}
        shadow-camera-top={26}
        shadow-camera-bottom={-26}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
      />

      {/* Dynamic Architectural Ceiling Spotlight & Warm Interior Ambient */}
      <spotLight
        ref={keyLightRef}
        position={[3.2, 4.85, 5.2]}
        angle={0.55}
        penumbra={0.85}
        intensity={96}
        distance={26}
        decay={1.8}
        color="#FFF2DC"
      />
      <pointLight
        ref={interiorFillRef}
        position={[0, 3.8, 2]}
        intensity={18}
        distance={22}
        decay={1.8}
        color="#FFEAD0"
      />

      {/* Full-Scale Modern Luxury House Exterior & Interior Rooms */}
      <LuxuryHouseEnvironment isMobile={deviceTier.isMobile} />

      {/* Subtle Sunlit Motes */}
      <points ref={ambientDustRef} geometry={particleGeometry} material={particleMaterial} />
    </>
  );
}
