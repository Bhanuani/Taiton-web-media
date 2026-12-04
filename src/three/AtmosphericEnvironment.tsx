import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, MeshReflectorMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { getProceduralTextures } from './textures';
import type { DeviceTier } from '../types/scene';

interface AtmosphericEnvironmentProps {
  scrollProgressRef: React.MutableRefObject<number>;
  deviceTier: DeviceTier;
}

const SPACE_SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SPACE_SKY_FRAG = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float y = clamp(d.y, -0.25, 1.0);

    // Deep navy outer-space atmosphere matching Reference Image 1
    vec3 abyssNavy = vec3(0.012, 0.032, 0.082);
    vec3 deepSpace = vec3(0.022, 0.068, 0.165);
    vec3 horizonBlue = vec3(0.055, 0.215, 0.445);

    vec3 col = mix(horizonBlue, deepSpace, smoothstep(-0.02, 0.28, y));
    col = mix(col, abyssNavy, smoothstep(0.22, 0.78, y));

    // Luminous blue nebula wisps on left and right flanks
    float leftNebula = exp(-length((d.xy - vec2(-0.55, 0.18)) * vec2(1.4, 2.2)) * 2.8) * step(d.z, 0.2);
    float rightNebula = exp(-length((d.xy - vec2(0.62, 0.14)) * vec2(1.5, 2.4)) * 3.0) * step(d.z, 0.2);
    float ridge = 0.65 + 0.35 * sin(d.x * 11.0 + d.y * 9.0) * cos(d.y * 14.0 - d.z * 8.0);
    col += vec3(0.11, 0.42, 0.85) * (leftNebula + rightNebula * 0.85) * ridge * 0.75;
    col += vec3(0.32, 0.72, 1.0) * pow(leftNebula, 2.0) * 0.45;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const EARTH_HORIZON_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const EARTH_HORIZON_FRAG = /* glsl */ `
  uniform sampler2D uEarthMap;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec2 vUv;

  void main() {
    vec3 texCol = texture2D(uEarthMap, vUv).rgb;
    float fresnel = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewDir)), 0.0), 2.6);

    // Intense electric cyan-blue atmospheric limb glow along curved Earth horizon
    vec3 limbCyan = vec3(0.22, 0.76, 1.0);
    vec3 limbBright = vec3(0.74, 0.94, 1.0);
    vec3 col = texCol + limbCyan * fresnel * 1.45 + limbBright * pow(fresnel, 2.2) * 1.1;

    gl_FragColor = vec4(col, 1.0);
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
    gl_PointSize = aScale * (96.0 / max(-mvPosition.z, 2.0));
    gl_Position = projectionMatrix * mvPosition;

    float distFade = smoothstep(42.0, 6.0, -mvPosition.z);
    vAlpha = distFade * (0.2 + 0.24 * sin(uTime * 1.1 + aScale * 12.0));
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    float circle = smoothstep(0.5, 0.08, d);
    vec3 col = mix(vec3(0.58, 0.85, 1.0), vec3(0.92, 0.97, 1.0), 0.55);
    gl_FragColor = vec4(col, circle * clamp(vAlpha, 0.0, 0.45));
  }
`;

function createSpaceSceneTextures() {
  const randFactory = (seed0: number) => {
    let s = seed0;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  };

  // 1. Cratered Moon surface albedo + bump map
  const moonCanvas = document.createElement('canvas');
  moonCanvas.width = 512;
  moonCanvas.height = 512;
  const mCtx = moonCanvas.getContext('2d')!;
  mCtx.fillStyle = '#9AA7B8';
  mCtx.fillRect(0, 0, 512, 512);
  const mRand = randFactory(3071);

  // Dark lunar maria patches
  for (let i = 0; i < 28; i++) {
    const x = mRand() * 512;
    const y = mRand() * 512;
    const r = 24 + mRand() * 72;
    const grad = mCtx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, 'rgba(62, 74, 92, 0.48)');
    grad.addColorStop(1, 'rgba(62, 74, 92, 0)');
    mCtx.fillStyle = grad;
    mCtx.beginPath();
    mCtx.arc(x, y, r, 0, Math.PI * 2);
    mCtx.fill();
  }
  // Crisp impact craters & bright ejecta rims
  for (let i = 0; i < 160; i++) {
    const x = mRand() * 512;
    const y = mRand() * 512;
    const r = 3 + mRand() * 18;
    mCtx.fillStyle = 'rgba(54, 65, 82, 0.35)';
    mCtx.beginPath();
    mCtx.arc(x, y, r, 0, Math.PI * 2);
    mCtx.fill();

    mCtx.strokeStyle = 'rgba(218, 232, 248, 0.35)';
    mCtx.lineWidth = 1.2;
    mCtx.beginPath();
    mCtx.arc(x - 1, y - 1, r, 0.2, 3.2);
    mCtx.stroke();
  }
  const moonTex = new THREE.CanvasTexture(moonCanvas);
  moonTex.colorSpace = THREE.SRGBColorSpace;

  // 2. Planet Earth night/twilight ocean, clouds, and city lights texture
  const earthCanvas = document.createElement('canvas');
  earthCanvas.width = 1024;
  earthCanvas.height = 512;
  const eCtx = earthCanvas.getContext('2d')!;
  const eGrad = eCtx.createLinearGradient(0, 0, 0, 512);
  eGrad.addColorStop(0, '#0C3E7A');
  eGrad.addColorStop(0.45, '#082957');
  eGrad.addColorStop(1, '#04122B');
  eCtx.fillStyle = eGrad;
  eCtx.fillRect(0, 0, 1024, 512);

  const eRand = randFactory(7741);
  // Subtle continental landmasses & twilight cloud bands
  for (let i = 0; i < 75; i++) {
    const x = eRand() * 1024;
    const y = eRand() * 340;
    const rx = 30 + eRand() * 130;
    const ry = 10 + eRand() * 36;
    const cGrad = eCtx.createRadialGradient(x, y, 2, x, y, rx);
    cGrad.addColorStop(0, 'rgba(130, 195, 245, 0.28)');
    cGrad.addColorStop(1, 'rgba(130, 195, 245, 0)');
    eCtx.fillStyle = cGrad;
    eCtx.save();
    eCtx.translate(x, y);
    eCtx.scale(1, ry / rx);
    eCtx.beginPath();
    eCtx.arc(0, 0, rx, 0, Math.PI * 2);
    eCtx.fill();
    eCtx.restore();
  }
  // Glowing golden city-light hubs & metropolitan veins along upper-mid horizon
  for (let cluster = 0; cluster < 42; cluster++) {
    const cx = eRand() * 1024;
    const cy = 24 + eRand() * 240;
    const hubGlow = eCtx.createRadialGradient(cx, cy, 1, cx, cy, 24);
    hubGlow.addColorStop(0, 'rgba(255, 232, 168, 0.85)');
    hubGlow.addColorStop(0.35, 'rgba(255, 196, 98, 0.35)');
    hubGlow.addColorStop(1, 'rgba(255, 196, 98, 0)');
    eCtx.fillStyle = hubGlow;
    eCtx.beginPath();
    eCtx.arc(cx, cy, 24, 0, Math.PI * 2);
    eCtx.fill();

    for (let s = 0; s < 26; s++) {
      const sx = cx + (eRand() - 0.5) * 76;
      const sy = cy + (eRand() - 0.5) * 28;
      eCtx.fillStyle = 'rgba(255, 224, 148, 0.72)';
      eCtx.fillRect(sx, sy, 1.8, 1.8);
    }
  }
  const earthTex = new THREE.CanvasTexture(earthCanvas);
  earthTex.colorSpace = THREE.SRGBColorSpace;
  earthTex.wrapS = THREE.RepeatWrapping;

  // 3. Spiral Galaxy texture (warm golden core + blue/violet spiral arms)
  const galCanvas = document.createElement('canvas');
  galCanvas.width = 512;
  galCanvas.height = 512;
  const gCtx = galCanvas.getContext('2d')!;
  gCtx.clearRect(0, 0, 512, 512);
  const gRand = randFactory(9913);

  const coreGrad = gCtx.createRadialGradient(256, 256, 2, 256, 256, 220);
  coreGrad.addColorStop(0, 'rgba(255, 248, 228, 0.98)');
  coreGrad.addColorStop(0.14, 'rgba(255, 206, 142, 0.78)');
  coreGrad.addColorStop(0.38, 'rgba(105, 152, 235, 0.36)');
  coreGrad.addColorStop(0.75, 'rgba(54, 98, 196, 0.1)');
  coreGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  gCtx.fillStyle = coreGrad;
  gCtx.fillRect(0, 0, 512, 512);

  for (let arm = 0; arm < 2; arm++) {
    const baseAngle = arm * Math.PI;
    for (let i = 0; i < 650; i++) {
      const t = i / 650;
      const r = 14 + t * 215;
      const angle = baseAngle + t * 4.4 + (gRand() - 0.5) * 0.45;
      const x = 256 + Math.cos(angle) * r;
      const y = 256 + Math.sin(angle) * r;
      const alpha = (1 - t) * (0.28 + gRand() * 0.45);
      const size = 1.2 + (1 - t) * 4.2;
      gCtx.fillStyle =
        t < 0.25
          ? `rgba(255, 230, 185, ${alpha})`
          : `rgba(130, 185, 255, ${alpha * 0.85})`;
      gCtx.beginPath();
      gCtx.arc(x, y, size, 0, Math.PI * 2);
      gCtx.fill();
    }
  }
  const galaxyTex = new THREE.CanvasTexture(galCanvas);
  galaxyTex.colorSpace = THREE.SRGBColorSpace;

  // 4. Soft circular floor ring halo texture
  const ringCanvas = document.createElement('canvas');
  ringCanvas.width = 256;
  ringCanvas.height = 256;
  const rCtx = ringCanvas.getContext('2d')!;
  const rGrad = rCtx.createRadialGradient(128, 128, 92, 128, 128, 126);
  rGrad.addColorStop(0, 'rgba(90, 195, 255, 0)');
  rGrad.addColorStop(0.45, 'rgba(135, 222, 255, 0.35)');
  rGrad.addColorStop(0.55, 'rgba(235, 250, 255, 0.92)');
  rGrad.addColorStop(0.65, 'rgba(105, 200, 255, 0.35)');
  rGrad.addColorStop(1, 'rgba(90, 195, 255, 0)');
  rCtx.fillStyle = rGrad;
  rCtx.fillRect(0, 0, 256, 256);
  const floorRingTex = new THREE.CanvasTexture(ringCanvas);
  floorRingTex.colorSpace = THREE.SRGBColorSpace;

  return {
    moonTex,
    earthTex,
    galaxyTex,
    floorRingTex,
    dispose: () => {
      moonTex.dispose();
      earthTex.dispose();
      galaxyTex.dispose();
      floorRingTex.dispose();
    },
  };
}

export function AtmosphericEnvironment({
  scrollProgressRef,
  deviceTier,
}: AtmosphericEnvironmentProps) {
  const textures = useMemo(() => getProceduralTextures(), []);
  const spaceTextures = useMemo(() => createSpaceSceneTextures(), []);
  const keyLightRef = useRef<THREE.SpotLight>(null);
  const rimLightRef = useRef<THREE.DirectionalLight>(null);
  const ambientDustRef = useRef<THREE.Points>(null);
  const bgColorRef = useRef<THREE.Color>(null);
  const fogRef = useRef<THREE.FogExp2>(null);

  const skyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SPACE_SKY_VERT,
        fragmentShader: SPACE_SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    []
  );

  const earthUniforms = useMemo(
    () => ({
      uEarthMap: { value: spaceTextures.earthTex },
    }),
    [spaceTextures.earthTex]
  );

  const earthMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: earthUniforms,
        vertexShader: EARTH_HORIZON_VERT,
        fragmentShader: EARTH_HORIZON_FRAG,
        fog: false,
      }),
    [earthUniforms]
  );

  const atmosphereStops = useMemo(
    () => ({
      bgHero: new THREE.Color('#040D1E'),
      bgMid: new THREE.Color('#06152E'),
      bgFinale: new THREE.Color('#041024'),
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
      positions[i * 3 + 2] = 14 - rand() * 76;
      scales[i] = 0.6 + rand() * 1.9;
      speeds[i] = 0.2 + rand() * 0.45;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    return geo;
  }, [deviceTier.particleCount]);

  const starGeometry = useMemo(() => {
    const starCount = deviceTier.isMobile ? 650 : 1400;
    const pos = new Float32Array(starCount * 3);
    let seed = 4817;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < starCount; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = rand() * Math.PI * 0.46;
      const r = 88;
      pos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      pos[i * 3 + 1] = Math.cos(phi) * r + 1.0;
      pos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r - 22;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return geo;
  }, [deviceTier.isMobile]);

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
      earthMaterial.dispose();
      spaceTextures.dispose();
      particleGeometry.dispose();
      starGeometry.dispose();
      particleMaterial.dispose();
    };
  }, [skyMaterial, earthMaterial, spaceTextures, particleGeometry, starGeometry, particleMaterial]);

  useFrame((state) => {
    const p = scrollProgressRef.current;
    particleUniforms.uTime.value = state.clock.elapsedTime;
    particleUniforms.uScroll.value = p;

    if (bgColorRef.current && fogRef.current) {
      const midW = THREE.MathUtils.smoothstep(p, 0.24, 0.45) * (1 - THREE.MathUtils.smoothstep(p, 0.72, 0.88));
      const finW = THREE.MathUtils.smoothstep(p, 0.85, 0.95);
      bgColorRef.current
        .copy(atmosphereStops.bgHero)
        .lerp(atmosphereStops.bgMid, midW)
        .lerp(atmosphereStops.bgFinale, finW);
      fogRef.current.color.copy(bgColorRef.current);
    }

    if (keyLightRef.current) {
      const zFocus = THREE.MathUtils.lerp(2, -52, p);
      keyLightRef.current.position.set(
        5 + Math.sin(p * Math.PI * 2) * 3.5,
        9.5 - p * 1.5,
        zFocus + 6
      );
      keyLightRef.current.target.position.set(0, 1.4, zFocus);
      keyLightRef.current.target.updateMatrixWorld();
      const finaleDim = 1 - THREE.MathUtils.smoothstep(p, 0.85, 0.95) * 0.4;
      keyLightRef.current.intensity = (185 + Math.sin(p * Math.PI * 3) * 28) * finaleDim;
    }

    if (rimLightRef.current) {
      rimLightRef.current.intensity = 2.4 + Math.cos(p * Math.PI * 4) * 0.3;
    }
  });

  return (
    <>
      <color ref={bgColorRef} attach="background" args={['#040D1E']} />
      <fogExp2 ref={fogRef} attach="fog" args={['#040D1E', deviceTier.isMobile ? 0.015 : 0.011]} />

      {/* Deep Navy Outer-Space Sky Dome */}
      <mesh position={[0, 1.5, -22]} material={skyMaterial}>
        <sphereGeometry args={[96, 36, 24]} />
      </mesh>

      {/* 3D Star Field across Deep Space Hemisphere */}
      <points geometry={starGeometry}>
        <pointsMaterial
          color="#DCEEFF"
          size={0.28}
          sizeAttenuation
          transparent
          opacity={0.9}
          fog={false}
          depthWrite={false}
        />
      </points>

      {/* Spiral Galaxy in Upper-Left Space Sky (matching Reference Image 1) */}
      <mesh
        position={[-22, 22.5, -76]}
        rotation={[0.42, 0.25, 0.56]}
      >
        <planeGeometry args={[28, 16]} />
        <meshBasicMaterial
          map={spaceTextures.galaxyTex}
          transparent
          opacity={0.95}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          fog={false}
        />
      </mesh>

      {/* Large Textured Moon on Right Side (matching Reference Image 1) */}
      <group position={[22.5, 16.5, -74]}>
        <pointLight position={[-12, 8, 14]} intensity={95} distance={48} decay={1.2} color="#E6F4FF" />
        <mesh>
          <sphereGeometry args={[8.4, 48, 36]} />
          <meshStandardMaterial
            map={spaceTextures.moonTex}
            bumpMap={spaceTextures.moonTex}
            bumpScale={0.14}
            roughness={0.86}
            metalness={0.04}
            emissive="#142C4A"
            emissiveIntensity={0.35}
            fog={false}
          />
        </mesh>
      </group>

      {/* Curved Planet Earth Horizon with Blue Atmospheric Rim Glow */}
      <mesh position={[0, -85.6, -96]} rotation={[0.15, -0.4, 0]} material={earthMaterial}>
        <sphereGeometry args={[92, 64, 32, 0, Math.PI * 2, 0, 0.85]} />
      </mesh>

      {/* Cinematic Blue Space & Studio HDRI Reflections */}
      <Environment resolution={deviceTier.envResolution} frames={1}>
        <group rotation={[-Math.PI / 3, 0, 0.2]}>
          <Lightformer
            form="rect"
            intensity={3.0}
            color="#E8F4FF"
            position={[0, 8, -4]}
            scale={[18, 2.4, 1]}
          />
          <Lightformer
            form="rect"
            intensity={2.6}
            color="#4CB8FF"
            position={[-9, 3.5, 2]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[14, 2.2, 1]}
          />
          <Lightformer
            form="rect"
            intensity={2.5}
            color="#87CEEB"
            position={[9, 4, -2]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[14, 2.0, 1]}
          />
          <Lightformer
            form="ring"
            intensity={1.1}
            color="#194B8A"
            position={[0, -5, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={16}
          />
        </group>
      </Environment>

      {/* Cinematic Blue Rim Light + Crisp Showroom Spotlight */}
      <ambientLight intensity={0.48} color="#8CBCEB" />
      <directionalLight
        ref={rimLightRef}
        position={[-7, 8, -12]}
        intensity={2.4}
        color="#6CC4FF"
      />
      <spotLight
        ref={keyLightRef}
        position={[5, 9.5, 6]}
        angle={0.46}
        penumbra={0.85}
        intensity={185}
        distance={38}
        decay={1.8}
        color="#EEF6FF"
        castShadow={!deviceTier.isMobile}
        shadow-mapSize-width={deviceTier.shadowMapSize}
        shadow-mapSize-height={deviceTier.shadowMapSize}
        shadow-bias={-0.0002}
        shadow-normalBias={0.035}
        shadow-radius={3}
      />

      {/* Reflective Glossy Blue Showroom Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -28]} receiveShadow>
        <planeGeometry args={[90, 130]} />
        {deviceTier.isMobile ? (
          <meshPhysicalMaterial
            color="#10294C"
            metalness={0.58}
            roughness={0.18}
            clearcoat={0.92}
            clearcoatRoughness={0.12}
            aoMap={textures.floorAo}
            aoMapIntensity={0.45}
            envMapIntensity={1.6}
          />
        ) : (
          <MeshReflectorMaterial
            blur={[280, 90]}
            resolution={deviceTier.isTablet ? 512 : 1024}
            mixBlur={0.85}
            mixStrength={1.5}
            roughness={0.22}
            depthScale={1.0}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            color="#132F58"
            metalness={0.62}
            mirror={0.7}
            aoMap={textures.floorAo}
            aoMapIntensity={0.4}
          />
        )}
      </mesh>

      {/* Glowing Circular Floor Ring encircling the Hero Sliding Door */}
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12.8, 12.8]} />
        <meshBasicMaterial
          map={spaceTextures.floorRingTex}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Subtle Glowing Blue Floor Guide Strips */}
      {[-3.4, 3.4].map((x) => (
        <mesh key={x} position={[x, -0.01, -22]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.024, 80]} />
          <meshBasicMaterial color="#68C8FF" transparent opacity={0.42} />
        </mesh>
      ))}

      {/* Tall Illuminated Architectural Pillars on Both Sides */}
      {[-6, -20, -34, -48].map((z) =>
        [-10.5, 10.5].map((x) => (
          <group key={`${x}_${z}`} position={[x, 4.4, z]}>
            <mesh receiveShadow>
              <boxGeometry args={[0.58, 9.0, 1.38]} />
              <meshStandardMaterial
                color="#A6C1DF"
                metalness={0.38}
                roughness={0.28}
                envMapIntensity={1.6}
              />
            </mesh>
            {/* Bright inner-edge vertical light channel */}
            <mesh position={[x < 0 ? 0.295 : -0.295, -0.2, 0]}>
              <boxGeometry args={[0.03, 8.2, 0.14]} />
              <meshBasicMaterial color="#E6F6FF" toneMapped={false} />
            </mesh>
            {/* Warm-cyan illuminated floor base collar */}
            <mesh position={[0, -4.34, 0]}>
              <boxGeometry args={[0.64, 0.16, 1.44]} />
              <meshBasicMaterial color="#DDF2FF" toneMapped={false} />
            </mesh>
          </group>
        ))
      )}

      {!deviceTier.isMobile && (
        <ContactShadows
          position={[0, 0.002, 0]}
          opacity={0.42}
          scale={24}
          blur={2.4}
          far={5}
          resolution={256}
          color="#020816"
        />
      )}

      {/* Floating cosmic dust particles */}
      <points ref={ambientDustRef} geometry={particleGeometry} material={particleMaterial} />
    </>
  );
}
