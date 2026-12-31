import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { TrillionsOpeningDirection, TrillionsProfileSpec } from '../data/aluminiumDoorTypes';
import type { DoorMetricProportions } from '../utils/doorGeometryBuilder';

interface DoorFrameModelProps {
  proportions: DoorMetricProportions;
  profile: TrillionsProfileSpec;
  frameMaterial: THREE.Material;
  hasOverheadTransom: boolean;
  openingDirection: TrillionsOpeningDirection;
  glassMaterial: THREE.Material;
}

export const DoorFrameModel: React.FC<DoorFrameModelProps> = ({
  proportions,
  profile,
  frameMaterial,
  hasOverheadTransom,
  openingDirection,
  glassMaterial,
}) => {
  const sealMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#17191D',
        roughness: 0.72,
        metalness: 0.12,
        side: THREE.DoubleSide,
      }),
    []
  );

  useEffect(() => {
    return () => {
      sealMaterial.dispose();
    };
  }, [sealMaterial]);

  const {
    outerWidth,
    outerHeight,
    frameFaceWidth,
    frameDepth,
    transomHeight,
    innerOpeningWidth,
    innerOpeningHeight,
  } = proportions;

  const stopDepth = frameDepth * 0.22;
  const stopWidth = Math.max(0.009, frameFaceWidth * 0.28);
  const stopZ =
    openingDirection === 'inside' ? -frameDepth * 0.22 : frameDepth * 0.22;

  const isCapFrame = profile.frameTypeLabel.toLowerCase().includes('outside frame with cap');
  const capFlange = isCapFrame ? frameFaceWidth * 0.26 : 0;
  const jambTotalW = frameFaceWidth + capFlange;
  const headerBarW = innerOpeningWidth;

  const transomBarThick = frameFaceWidth * 0.9;
  const doorHeaderY =
    -outerHeight / 2 + innerOpeningHeight + transomBarThick / 2;

  return (
    <group name="trillions-door-frame">
      {/* Left main vertical jamb extrusion */}
      <mesh
        position={[-outerWidth / 2 + frameFaceWidth / 2, 0, 0]}
        material={frameMaterial}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[jambTotalW, outerHeight, frameDepth]} />
      </mesh>
      {/* Left acoustic rabbet stop & dark mute-bar seal (p.4 detail) */}
      <mesh
        position={[-innerOpeningWidth / 2 + stopWidth / 2, 0, stopZ]}
        material={frameMaterial}
      >
        <boxGeometry args={[stopWidth, outerHeight - frameFaceWidth, stopDepth]} />
      </mesh>
      <mesh
        position={[-innerOpeningWidth / 2 + stopWidth * 0.75, 0, stopZ * 0.55]}
        material={sealMaterial}
      >
        <boxGeometry args={[0.004, outerHeight - frameFaceWidth, 0.005]} />
      </mesh>

      {/* Right main vertical jamb extrusion */}
      <mesh
        position={[outerWidth / 2 - frameFaceWidth / 2, 0, 0]}
        material={frameMaterial}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[jambTotalW, outerHeight, frameDepth]} />
      </mesh>
      {/* Right acoustic rabbet stop & mute-bar seal */}
      <mesh
        position={[innerOpeningWidth / 2 - stopWidth / 2, 0, stopZ]}
        material={frameMaterial}
      >
        <boxGeometry args={[stopWidth, outerHeight - frameFaceWidth, stopDepth]} />
      </mesh>
      <mesh
        position={[innerOpeningWidth / 2 - stopWidth * 0.75, 0, stopZ * 0.55]}
        material={sealMaterial}
      >
        <boxGeometry args={[0.004, outerHeight - frameFaceWidth, 0.005]} />
      </mesh>

      {/* Top outer head jamb extrusion */}
      <mesh
        position={[0, outerHeight / 2 - frameFaceWidth / 2, 0]}
        material={frameMaterial}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[outerWidth, frameFaceWidth, frameDepth]} />
      </mesh>

      {/* Fixed overhead glazed transom assembly (Double Door-3 p.16 #3) */}
      {hasOverheadTransom ? (
        <group>
          {/* Intermediate transom divider bar */}
          <mesh
            position={[0, doorHeaderY, 0]}
            material={frameMaterial}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[headerBarW, transomBarThick, frameDepth * 0.94]} />
          </mesh>
          {/* Glazed fixed transom window */}
          <mesh
            position={[
              0,
              outerHeight / 2 - frameFaceWidth - transomHeight / 2,
              0,
            ]}
            material={glassMaterial}
          >
            <boxGeometry
              args={[
                Math.max(0.15, innerOpeningWidth - 0.006),
                Math.max(0.08, transomHeight - 0.006),
                0.01,
              ]}
            />
          </mesh>
          {/* Continuous oak sill plate matching Double Door-3 reference */}
          <mesh
            position={[0, -outerHeight / 2 + 0.011, 0]}
            material={frameMaterial}
            receiveShadow
          >
            <boxGeometry args={[innerOpeningWidth, 0.022, frameDepth * 0.92]} />
          </mesh>
        </group>
      ) : (
        <mesh
          position={[0, outerHeight / 2 - frameFaceWidth - stopWidth * 0.35, stopZ]}
          material={sealMaterial}
        >
          <boxGeometry args={[innerOpeningWidth, 0.005, 0.005]} />
        </mesh>
      )}
    </group>
  );
};
