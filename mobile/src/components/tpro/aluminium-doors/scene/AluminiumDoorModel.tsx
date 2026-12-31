import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BLACK_FRAME_HEX } from '../data/aluminiumDoorFinishes';
import {
  buildSurfaceCanvasTexture,
  computeDoorMetricProportions,
  type ReconstructedDoorConfig,
} from '../utils/doorGeometryBuilder';
import { DoorFrameModel } from './DoorFrameModel';
import { DoorHardwareModel } from './DoorHardwareModel';
import { DoorLeafModel } from './DoorLeafModel';

interface AluminiumDoorModelProps {
  config: ReconstructedDoorConfig;
  leftOpen: boolean;
  rightOpen: boolean;
}

const MAX_SWING_RAD = 1.38;

export const AluminiumDoorModel: React.FC<AluminiumDoorModelProps> = ({
  config,
  leftOpen,
  rightOpen,
}) => {
  const proportions = useMemo(() => computeDoorMetricProportions(config), [config]);

  const surfaceTexture = useMemo(() => buildSurfaceCanvasTexture(config.finish), [config.finish]);

  const leafMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: surfaceTexture,
        color: '#F4F1EC',
        roughness: config.finish.isSolidMatte ? 0.62 : 0.52,
        metalness: 0.06,
        envMapIntensity: 0.68,
        side: THREE.DoubleSide,
      }),
    [config.finish.isSolidMatte, surfaceTexture]
  );

  const frameColorHex =
    config.design.frameFinishMode === 'black-fixed' ||
    config.finish.frameRule === 'black-frame-only'
      ? BLACK_FRAME_HEX
      : config.finish.primaryHex;

  const frameMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: frameColorHex,
        metalness: frameColorHex === BLACK_FRAME_HEX ? 0.42 : 0.25,
        roughness: frameColorHex === BLACK_FRAME_HEX ? 0.40 : 0.46,
        envMapIntensity: 0.9,
        side: THREE.DoubleSide,
      }),
    [frameColorHex]
  );

  const clearGlassMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#D4E6F2',
        transparent: true,
        opacity: 0.24,
        roughness: 0.05,
        metalness: 0.05,
        clearcoat: 0.9,
        reflectivity: 0.85,
        envMapIntensity: 1.05,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => {
    return () => {
      surfaceTexture.dispose();
      leafMaterial.dispose();
      frameMaterial.dispose();
      clearGlassMat.dispose();
    };
  }, [clearGlassMat, frameMaterial, leafMaterial, surfaceTexture]);

  const leftLeafRef = useRef<THREE.Group>(null);
  const rightLeafRef = useRef<THREE.Group>(null);
  const leftProgRef = useRef(0);
  const rightProgRef = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    leftProgRef.current = THREE.MathUtils.damp(leftProgRef.current, leftOpen ? 1 : 0, 7, dt);
    rightProgRef.current = THREE.MathUtils.damp(rightProgRef.current, rightOpen ? 1 : 0, 7, dt);

    const openSign = config.openingDirection === 'inside' ? 1 : -1;

    if (!config.design.isDoubleDoor) {
      // Three.js +Y rotation: left-hinge (+X leaf) needs negative Y angle to swing into +Z (inside room)
      const hingeSign = config.hingeSide === 'left' ? -1 : 1;
      const angle = hingeSign * openSign * leftProgRef.current * MAX_SWING_RAD;
      if (leftLeafRef.current) leftLeafRef.current.rotation.y = angle;
    } else {
      // Double door: left shutter swings toward +Z with -Y rotation, right shutter with +Y rotation
      if (leftLeafRef.current) {
        leftLeafRef.current.rotation.y = -openSign * leftProgRef.current * MAX_SWING_RAD;
      }
      if (rightLeafRef.current) {
        rightLeafRef.current.rotation.y = openSign * rightProgRef.current * MAX_SWING_RAD;
      }
    }
  });

  const {
    outerHeight,
    frameDepth,
    innerOpeningWidth,
    innerOpeningHeight,
    leafWidth,
    leafHeight,
    leafThickness,
  } = proportions;

  // Vertical position of shutters (aligned to bottom sill/floor line below transom if any)
  const leafCenterY = -outerHeight / 2 + innerOpeningHeight / 2;
  const pivotZ =
    config.openingDirection === 'inside'
      ? frameDepth * 0.2
      : -frameDepth * 0.2;

  const singleHingeX =
    config.hingeSide === 'left'
      ? -innerOpeningWidth / 2 + 0.002
      : innerOpeningWidth / 2 - 0.002;
  const singleOffset =
    config.hingeSide === 'left' ? leafWidth / 2 : -leafWidth / 2;

  return (
    <group name="trillions-aluminium-door-assembly">
      <DoorFrameModel
        proportions={proportions}
        profile={config.profile}
        frameMaterial={frameMaterial}
        hasOverheadTransom={config.design.hasOverheadTransom}
        openingDirection={config.openingDirection}
        glassMaterial={clearGlassMat}
      />

      {!config.design.isDoubleDoor ? (
        <>
          {/* Invisible inner opening tap proxy so second tap in open doorway center reliably closes swung-open door */}
          <mesh
            position={[0, leafCenterY, 0]}
            name="trillions-single-open-proxy"
            userData={{ doorLeafSide: 'single' }}
          >
            <boxGeometry args={[innerOpeningWidth, innerOpeningHeight, 0.014]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>

          <group
            ref={leftLeafRef}
            position={[singleHingeX, leafCenterY, pivotZ]}
            userData={{ doorLeafSide: 'single' }}
          >
            <group position={[singleOffset, 0, -pivotZ * 0.35]}>
              <DoorLeafModel
                design={config.design}
                leafWidth={leafWidth}
                leafHeight={leafHeight}
                leafThickness={leafThickness}
                leafMaterial={leafMaterial}
                frameMaterial={frameMaterial}
                finish={config.finish}
                glassMaterial={clearGlassMat}
                hingeSide={config.hingeSide}
                isPassiveLeaf={false}
              />
              <DoorHardwareModel
                leafWidth={leafWidth}
                leafHeight={leafHeight}
                leafThickness={leafThickness}
                hingeSide={config.hingeSide}
                handleSku={config.handleSku}
                handleFinishHex={config.handleFinishHex}
                hingeSku={config.hingeSku}
                hingeFinishHex={config.hingeFinishHex}
                hingeCount={config.design.hingeCountPerLeaf}
                isPassiveDoubleLeaf={false}
                hasDropDownSeal={config.profile.dropDownSeal}
              />
            </group>
          </group>
        </>
      ) : (
        <>
          {/* Split invisible left/right tap proxies for open-doorway closing of individual double leaves */}
          <mesh
            position={[-innerOpeningWidth / 4, leafCenterY, 0]}
            name="trillions-double-left-proxy"
            userData={{ doorLeafSide: 'left' }}
          >
            <boxGeometry args={[innerOpeningWidth / 2, innerOpeningHeight, 0.014]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          <mesh
            position={[innerOpeningWidth / 4, leafCenterY, 0]}
            name="trillions-double-right-proxy"
            userData={{ doorLeafSide: 'right' }}
          >
            <boxGeometry args={[innerOpeningWidth / 2, innerOpeningHeight, 0.014]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>

          {/* Left Shutter (Passive / Left-Hinged) */}
          <group
            ref={leftLeafRef}
            position={[-innerOpeningWidth / 2 + 0.002, leafCenterY, pivotZ]}
            userData={{ doorLeafSide: 'left' }}
          >
            <group position={[leafWidth / 2, 0, -pivotZ * 0.35]}>
              <DoorLeafModel
                design={config.design}
                leafWidth={leafWidth}
                leafHeight={leafHeight}
                leafThickness={leafThickness}
                leafMaterial={leafMaterial}
                frameMaterial={frameMaterial}
                finish={config.finish}
                glassMaterial={clearGlassMat}
                hingeSide="left"
                isPassiveLeaf={true}
              />
              <DoorHardwareModel
                leafWidth={leafWidth}
                leafHeight={leafHeight}
                leafThickness={leafThickness}
                hingeSide="left"
                handleSku={config.handleSku}
                handleFinishHex={config.handleFinishHex}
                hingeSku={config.hingeSku}
                hingeFinishHex={config.hingeFinishHex}
                hingeCount={config.design.hingeCountPerLeaf}
                isPassiveDoubleLeaf={true}
                hasDropDownSeal={config.profile.dropDownSeal}
              />
            </group>
          </group>

          {/* Right Shutter (Active / Right-Hinged with Lever Handle) */}
          <group
            ref={rightLeafRef}
            position={[innerOpeningWidth / 2 - 0.002, leafCenterY, pivotZ]}
            userData={{ doorLeafSide: 'right' }}
          >
            <group position={[-leafWidth / 2, 0, -pivotZ * 0.35]}>
              <DoorLeafModel
                design={config.design}
                leafWidth={leafWidth}
                leafHeight={leafHeight}
                leafThickness={leafThickness}
                leafMaterial={leafMaterial}
                frameMaterial={frameMaterial}
                finish={config.finish}
                glassMaterial={clearGlassMat}
                hingeSide="right"
                isPassiveLeaf={false}
              />
              <DoorHardwareModel
                leafWidth={leafWidth}
                leafHeight={leafHeight}
                leafThickness={leafThickness}
                hingeSide="right"
                handleSku={config.handleSku}
                handleFinishHex={config.handleFinishHex}
                hingeSku={config.hingeSku}
                hingeFinishHex={config.hingeFinishHex}
                hingeCount={config.design.hingeCountPerLeaf}
                isPassiveDoubleLeaf={false}
                hasDropDownSeal={config.profile.dropDownSeal}
              />
            </group>
          </group>
        </>
      )}
    </group>
  );
};
