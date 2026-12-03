import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { bindTaitonPbrMaterials, loadTaitonGLTF } from './gltfLoaderConfig';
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

/**
 * Scene 07 Finale:
 * Extruded 3D black-chrome & titanium TAITON architectural emblem
 * framed by a scroll-converging GPU particle constellation.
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
      </group>
      <points geometry={geometry} material={shaderMat} />
    </group>
  );
}
