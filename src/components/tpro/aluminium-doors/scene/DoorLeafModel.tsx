import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type {
  TrillionsDoorDesignRecord,
  TrillionsFinishSwatch,
  TrillionsHingeSide,
} from '../data/aluminiumDoorTypes';
import {
  buildExtrudedLeafGeometry,
  buildFlutedGlassTexture,
  buildInlaySegments,
  computeLeafCutoutRect,
} from '../utils/doorGeometryBuilder';

interface DoorLeafModelProps {
  design: TrillionsDoorDesignRecord;
  leafWidth: number;
  leafHeight: number;
  leafThickness: number;
  leafMaterial: THREE.Material;
  frameMaterial: THREE.Material;
  finish: TrillionsFinishSwatch;
  glassMaterial: THREE.Material;
  hingeSide: TrillionsHingeSide;
  isPassiveLeaf: boolean;
}

export const DoorLeafModel: React.FC<DoorLeafModelProps> = ({
  design,
  leafWidth,
  leafHeight,
  leafThickness,
  leafMaterial,
  frameMaterial,
  finish,
  glassMaterial,
  hingeSide,
  isPassiveLeaf,
}) => {
  const cutout = useMemo(
    () =>
      computeLeafCutoutRect(
        design.glassSpec.apertureType,
        leafWidth,
        leafHeight,
        design.productId === 'tr-p16-dbl-02',
        isPassiveLeaf,
        hingeSide
      ),
    [design.glassSpec.apertureType, design.productId, hingeSide, isPassiveLeaf, leafHeight, leafWidth]
  );

  const leafGeom = useMemo(
    () => buildExtrudedLeafGeometry(leafWidth, leafHeight, leafThickness, cutout),
    [cutout, leafHeight, leafThickness, leafWidth]
  );

  useEffect(() => {
    return () => {
      leafGeom.dispose();
    };
  }, [leafGeom]);

  const inlayMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#181A1F',
        metalness: 0.45,
        roughness: 0.35,
        side: THREE.DoubleSide,
      }),
    []
  );

  const mouldingMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: finish.grainDarkHex,
        metalness: 0.14,
        roughness: 0.56,
        side: THREE.DoubleSide,
      }),
    [finish.grainDarkHex]
  );

  const silverBeadMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#CFD5DC',
        metalness: 0.85,
        roughness: 0.25,
        side: THREE.DoubleSide,
      }),
    []
  );

  const blackBeadMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#1A1C21',
        metalness: 0.5,
        roughness: 0.38,
        side: THREE.DoubleSide,
      }),
    []
  );

  const flutedTex = useMemo(
    () => (design.glassSpec.glassStyle === 'fluted' ? buildFlutedGlassTexture() : null),
    [design.glassSpec.glassStyle]
  );

  const flutedGlassMat = useMemo(() => {
    if (!flutedTex) return null;
    return new THREE.MeshPhysicalMaterial({
      map: flutedTex,
      color: '#EAF2F8',
      transparent: true,
      opacity: 0.72,
      roughness: 0.22,
      metalness: 0.06,
      clearcoat: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
  }, [flutedTex]);

  useEffect(() => {
    return () => {
      inlayMaterial.dispose();
      mouldingMaterial.dispose();
      silverBeadMat.dispose();
      blackBeadMat.dispose();
      flutedTex?.dispose();
      flutedGlassMat?.dispose();
    };
  }, [blackBeadMat, flutedGlassMat, flutedTex, inlayMaterial, mouldingMaterial, silverBeadMat]);

  const inlaySegments = useMemo(
    () =>
      buildInlaySegments(
        design.inlayPattern,
        leafWidth,
        leafHeight,
        !isPassiveLeaf,
        hingeSide
      ),
    [design.inlayPattern, hingeSide, isPassiveLeaf, leafHeight, leafWidth]
  );

  const beadMaterial =
    design.glassSpec.beadFinish === 'silver'
      ? silverBeadMat
      : design.glassSpec.beadFinish === 'black'
      ? blackBeadMat
      : frameMaterial;

  const beadBarW = cutout ? Math.max(0.012, leafWidth * 0.028) : 0;
  const beadDepth = leafThickness + 0.012;

  return (
    <group name="trillions-door-leaf">
      {/* Main Extruded Aluminium-Honeycomb + Skin Leaf Body */}
      <mesh geometry={leafGeom} material={leafMaterial} castShadow receiveShadow />

      {/* Decorative Metallic / Anodized Inlay Strips on Front & Back Faces */}
      {inlaySegments.map((seg, idx) => (
        <React.Fragment key={idx}>
          {[-1, 1].map((zDir) => (
            <mesh
              key={zDir}
              position={[seg.x, seg.y, zDir * (leafThickness / 2 + 0.0012)]}
              rotation={[0, 0, seg.rotationZ ?? 0]}
              material={inlayMaterial}
            >
              <boxGeometry args={[seg.width, seg.height, 0.0018]} />
            </mesh>
          ))}
        </React.Fragment>
      ))}

      {/* Raised Panel Mouldings (Single Door-4 lower panel & p.15 #3 arch panel) */}
      {(design.inlayPattern === 'raised-moulding-panels' ||
        design.inlayPattern === 'arched-moulding-panels') && (
        <group>
          {[-1, 1].map((zDir) => (
            <group key={zDir} position={[0, 0, zDir * (leafThickness / 2 + 0.003)]}>
              {/* Lower raised moulding border */}
              <mesh position={[0, -leafHeight * 0.255, 0]} material={mouldingMaterial}>
                <boxGeometry args={[leafWidth * 0.56, leafHeight * 0.22, 0.005]} />
              </mesh>
              <mesh position={[0, -leafHeight * 0.255, zDir * 0.002]} material={leafMaterial}>
                <boxGeometry args={[leafWidth * 0.48, leafHeight * 0.17, 0.006]} />
              </mesh>

              {/* Upper solid arched panel frame when no glass cutout */}
              {design.inlayPattern === 'arched-moulding-panels' && (
                <>
                  <mesh position={[0, leafHeight * 0.145, 0]} material={mouldingMaterial}>
                    <boxGeometry args={[leafWidth * 0.58, leafHeight * 0.44, 0.005]} />
                  </mesh>
                  <mesh position={[0, leafHeight * 0.145, zDir * 0.002]} material={leafMaterial}>
                    <boxGeometry args={[leafWidth * 0.5, leafHeight * 0.39, 0.006]} />
                  </mesh>
                </>
              )}
            </group>
          ))}
        </group>
      )}

      {/* Through-Cut Glazed Aperture + Stepped Trim Bead */}
      {cutout && (
        <group position={[cutout.centerX, cutout.centerY, 0]}>
          {/* Glass infill pane */}
          <mesh material={flutedGlassMat ?? glassMaterial}>
            <boxGeometry
              args={[
                Math.max(0.03, cutout.width - 0.004),
                Math.max(0.05, cutout.height - 0.004),
                Math.max(0.008, leafThickness * 0.22),
              ]}
            />
          </mesh>

          {/* 4-sided raised glazing bead trim surrounding aperture */}
          <mesh position={[-cutout.width / 2, 0, 0]} material={beadMaterial}>
            <boxGeometry args={[beadBarW, cutout.height + beadBarW, beadDepth]} />
          </mesh>
          <mesh position={[cutout.width / 2, 0, 0]} material={beadMaterial}>
            <boxGeometry args={[beadBarW, cutout.height + beadBarW, beadDepth]} />
          </mesh>
          <mesh position={[0, cutout.height / 2, 0]} material={beadMaterial}>
            <boxGeometry args={[cutout.width + beadBarW, beadBarW, beadDepth]} />
          </mesh>
          <mesh position={[0, -cutout.height / 2, 0]} material={beadMaterial}>
            <boxGeometry args={[cutout.width + beadBarW, beadBarW, beadDepth]} />
          </mesh>
        </group>
      )}
    </group>
  );
};
