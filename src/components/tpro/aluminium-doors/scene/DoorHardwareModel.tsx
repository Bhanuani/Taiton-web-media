import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import {
  getHardwareFinishHex,
  resolveHandleVariant,
  TRILLIONS_HANDLES,
  TRILLIONS_HINGES,
} from '../data/aluminiumDoorHardware';
import type { TrillionsHingeSide } from '../data/aluminiumDoorTypes';

interface DoorHardwareModelProps {
  leafWidth: number;
  leafHeight: number;
  leafThickness: number;
  hingeSide: TrillionsHingeSide;
  handleSku: string;
  handleFinishHex: string;
  hingeSku: string;
  hingeFinishHex: string;
  hingeCount: 2 | 3;
  isPassiveDoubleLeaf: boolean;
  hasDropDownSeal: boolean;
}

function buildHandleWalnutTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#7D4B28';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? '#502C14' : '#965F38';
      ctx.globalAlpha = 0.22;
      ctx.fillRect(0, y, 128, 1.5);
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates clean 3D extruded rounded pill / chamfered lever shape matching TR-L5-51 & TR-L5-76 silhouettes.
 */
function buildRoundedPillGeometry(len: number, height: number, depth: number): THREE.ExtrudeGeometry {
  const hw = len / 2;
  const hh = height / 2;
  const r = hh;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.absarc(hw - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(-hw + r, hh);
  shape.absarc(-hw + r, 0, r, Math.PI / 2, Math.PI * 1.5, false);

  const bevel = Math.min(0.0022, depth * 0.16);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.004, depth - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds chamfered minimalist rectangular bezel geometry matching TR-M09-ST reference images.
 */
function buildChamferedBlockGeometry(w: number, h: number, d: number, radius: number): THREE.ExtrudeGeometry {
  const hw = w / 2;
  const hh = h / 2;
  const r = Math.min(radius, hw * 0.45, hh * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const bevel = Math.min(0.002, d * 0.12);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.004, d - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

export const DoorHardwareModel: React.FC<DoorHardwareModelProps> = ({
  leafWidth,
  leafHeight,
  leafThickness,
  hingeSide,
  handleSku,
  handleFinishHex,
  hingeSku,
  hingeFinishHex,
  hingeCount,
  isPassiveDoubleLeaf,
  hasDropDownSeal,
}) => {
  const handleSpec = useMemo(
    () => TRILLIONS_HANDLES.find((h) => h.sku === handleSku) ?? TRILLIONS_HANDLES[1],
    [handleSku]
  );

  // Match explicit finish properties if handleFinishHex matches one of the SKU's supplied variants
  const matchedVariant = useMemo(() => {
    const byHex = handleSpec.variants?.find(
      (v) => v.hex.toLowerCase() === (handleFinishHex || '').toLowerCase()
    );
    return byHex ?? resolveHandleVariant(handleSku, handleFinishHex || 'Black');
  }, [handleFinishHex, handleSku, handleSpec.variants]);

  const hingeSpec = useMemo(
    () =>
      TRILLIONS_HINGES.find(
        (h) => h.sku === hingeSku || h.aliasSkus?.includes(hingeSku)
      ) ?? TRILLIONS_HINGES[0],
    [hingeSku]
  );

  const walnutTex = useMemo(
    () => (matchedVariant.isWoodFinish ? buildHandleWalnutTexture() : null),
    [matchedVariant.isWoodFinish]
  );

  const gripMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: matchedVariant.isWoodFinish
          ? '#FFFFFF'
          : handleFinishHex || matchedVariant.hex || getHardwareFinishHex('Black'),
        map: walnutTex ?? null,
        metalness: matchedVariant.metalness ?? 0.72,
        roughness: matchedVariant.roughness ?? 0.3,
        side: THREE.DoubleSide,
      }),
    [handleFinishHex, matchedVariant.hex, matchedVariant.isWoodFinish, matchedVariant.metalness, matchedVariant.roughness, walnutTex]
  );

  const collarMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: matchedVariant.collarHex || handleFinishHex || matchedVariant.hex,
        metalness: matchedVariant.collarHex ? 0.38 : matchedVariant.metalness,
        roughness: matchedVariant.collarHex ? 0.46 : matchedVariant.roughness,
        side: THREE.DoubleSide,
      }),
    [handleFinishHex, matchedVariant.collarHex, matchedVariant.hex, matchedVariant.metalness, matchedVariant.roughness]
  );

  const trimLineMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#111216',
        metalness: 0.45,
        roughness: 0.5,
        side: THREE.DoubleSide,
      }),
    []
  );

  const hingeMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: hingeFinishHex || getHardwareFinishHex('SILVER'),
        metalness: 0.8,
        roughness: 0.26,
        side: THREE.DoubleSide,
      }),
    [hingeFinishHex]
  );

  const sealDarkMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#191B1F',
        roughness: 0.65,
        metalness: 0.3,
        side: THREE.DoubleSide,
      }),
    []
  );

  const handleLen = Math.max(0.095, Math.min(0.145, leafWidth * 0.17));
  const pillBladeGeom = useMemo(
    () => buildRoundedPillGeometry(handleLen, 0.019, 0.012),
    [handleLen]
  );
  const blockHouseGeom = useMemo(
    () => buildChamferedBlockGeometry(0.036, 0.036, 0.028, 0.005),
    []
  );
  const blockLeverGeom = useMemo(
    () => buildChamferedBlockGeometry(handleLen, 0.022, 0.015, 0.004),
    [handleLen]
  );
  const blockBezelGeom = useMemo(
    () => buildChamferedBlockGeometry(handleLen * 0.88, 0.015, 0.003, 0.002),
    [handleLen]
  );

  useEffect(() => {
    return () => {
      walnutTex?.dispose();
      gripMaterial.dispose();
      collarMaterial.dispose();
      trimLineMaterial.dispose();
      hingeMaterial.dispose();
      sealDarkMat.dispose();
      pillBladeGeom.dispose();
      blockHouseGeom.dispose();
      blockLeverGeom.dispose();
      blockBezelGeom.dispose();
    };
  }, [
    blockBezelGeom,
    blockHouseGeom,
    blockLeverGeom,
    collarMaterial,
    gripMaterial,
    hingeMaterial,
    pillBladeGeom,
    sealDarkMat,
    trimLineMaterial,
    walnutTex,
  ]);

  const lockSideSign = hingeSide === 'left' ? 1 : -1;
  const lockX = lockSideSign * (leafWidth / 2 - Math.max(0.038, leafWidth * 0.08));
  const handleY = -leafHeight * 0.065;
  const keyRosetteY = handleY - Math.max(0.044, leafHeight * 0.034);
  const leverDirSign = hingeSide === 'left' ? -1 : 1;

  const hingeX = -lockSideSign * (leafWidth / 2);
  const hingeYPositions =
    hingeCount === 2 ? [leafHeight * 0.35, -leafHeight * 0.35] : [leafHeight * 0.38, 0, -leafHeight * 0.38];

  const visualModel = handleSpec.handleVisualModel ?? 'tapered-tubular-rosette';

  return (
    <group name="trillions-leaf-hardware">
      {/* ACTIVE LEAF HANDLE & LOCKSET (mounted cleanly flush on BOTH front and back faces) */}
      {!isPassiveDoubleLeaf && (
        <>
          {[-1, 1].map((zDir) => (
            <group key={zDir} position={[lockX, handleY, zDir * (leafThickness / 2 + 0.002)]}>
              {/* TR-M09-ST: Minimalist roseteless concealed rectangular block housing + bevel lever */}
              {visualModel === 'rosetteless-block' && (
                <>
                  <mesh
                    position={[0, 0, zDir * 0.012]}
                    geometry={blockHouseGeom}
                    material={gripMaterial}
                    castShadow
                  />
                  <mesh
                    position={[leverDirSign * (handleLen * 0.44), 0, zDir * 0.022]}
                    geometry={blockLeverGeom}
                    material={gripMaterial}
                    castShadow
                  />
                  <mesh
                    position={[leverDirSign * (handleLen * 0.44), 0, zDir * 0.029]}
                    geometry={blockBezelGeom}
                    material={gripMaterial}
                  />
                  {/* Minimalist square lower keyhole escutcheon */}
                  <mesh position={[0, keyRosetteY - handleY, zDir * 0.003]} material={gripMaterial}>
                    <boxGeometry args={[0.022, 0.022, 0.006]} />
                  </mesh>
                </>
              )}

              {/* TR-M08-ST: Round matte rosette + deep projecting hub with grooved cap + stepped collar + flared grip barrel */}
              {visualModel === 'flared-collar-barrel' && (
                <>
                  {/* Round rosette base */}
                  <mesh rotation={[Math.PI / 2, 0, 0]} material={collarMaterial} castShadow>
                    <cylinderGeometry args={[0.021, 0.021, 0.008, 20]} />
                  </mesh>
                  {/* Projecting cylinder body & grooved end hub */}
                  <mesh
                    position={[0, 0, zDir * 0.02]}
                    rotation={[Math.PI / 2, 0, 0]}
                    material={collarMaterial}
                    castShadow
                  >
                    <cylinderGeometry args={[0.011, 0.011, 0.036, 16]} />
                  </mesh>
                  <mesh
                    position={[0, 0, zDir * 0.04]}
                    rotation={[Math.PI / 2, 0, 0]}
                    material={collarMaterial}
                  >
                    <cylinderGeometry args={[0.0125, 0.0125, 0.014, 16]} />
                  </mesh>
                  {/* Collar connector ring */}
                  <mesh
                    position={[leverDirSign * 0.022, 0, zDir * 0.024]}
                    rotation={[0, 0, Math.PI / 2]}
                    material={collarMaterial}
                  >
                    <cylinderGeometry args={[0.0095, 0.0095, 0.026, 16]} />
                  </mesh>
                  {/* Flared cylindrical barrel grip (Black Matt / Gold / Wood Finish) */}
                  <mesh
                    position={[leverDirSign * (0.024 + handleLen * 0.44), 0, zDir * 0.024]}
                    rotation={[0, 0, (leverDirSign * Math.PI) / 2]}
                    material={gripMaterial}
                    castShadow
                  >
                    <cylinderGeometry args={[0.0108, 0.0074, handleLen * 0.86, 18]} />
                  </mesh>
                  {/* Matte black barrel end cap */}
                  <mesh
                    position={[leverDirSign * (0.024 + handleLen * 0.88), 0, zDir * 0.024]}
                    rotation={[0, 0, Math.PI / 2]}
                    material={collarMaterial}
                  >
                    <cylinderGeometry args={[0.0102, 0.0102, 0.006, 16]} />
                  </mesh>
                  {/* Lower keyhole rosette */}
                  <mesh
                    position={[0, keyRosetteY - handleY, zDir * 0.002]}
                    rotation={[Math.PI / 2, 0, 0]}
                    material={collarMaterial}
                  >
                    <cylinderGeometry args={[0.015, 0.015, 0.006, 16]} />
                  </mesh>
                </>
              )}

              {/* TR-L5-51: Round rosette + cylindrical stem + flat chamfered rounded pill blade */}
              {visualModel === 'flat-pill-rosette' && (
                <>
                  <mesh rotation={[Math.PI / 2, 0, 0]} material={gripMaterial} castShadow>
                    <cylinderGeometry args={[0.021, 0.021, 0.008, 20]} />
                  </mesh>
                  <mesh
                    position={[0, 0, zDir * 0.015]}
                    rotation={[Math.PI / 2, 0, 0]}
                    material={gripMaterial}
                  >
                    <cylinderGeometry args={[0.0085, 0.0085, 0.026, 14]} />
                  </mesh>
                  <mesh
                    position={[leverDirSign * (handleLen * 0.45), 0, zDir * 0.026]}
                    geometry={pillBladeGeom}
                    material={gripMaterial}
                    castShadow
                  />
                  <mesh
                    position={[0, keyRosetteY - handleY, zDir * 0.002]}
                    rotation={[Math.PI / 2, 0, 0]}
                    material={gripMaterial}
                  >
                    <cylinderGeometry args={[0.0145, 0.0145, 0.006, 16]} />
                  </mesh>
                </>
              )}

              {/* TR-L5-76: Round rosette + sleek curved neck + contoured tubular lever blade */}
              {visualModel === 'tapered-tubular-rosette' && (
                <>
                  <mesh rotation={[Math.PI / 2, 0, 0]} material={gripMaterial} castShadow>
                    <cylinderGeometry args={[0.021, 0.021, 0.008, 20]} />
                  </mesh>
                  <mesh
                    position={[0, 0, zDir * 0.014]}
                    rotation={[Math.PI / 2, 0, 0]}
                    material={gripMaterial}
                  >
                    <cylinderGeometry args={[0.008, 0.0095, 0.024, 16]} />
                  </mesh>
                  <mesh
                    position={[leverDirSign * (handleLen * 0.44), 0, zDir * 0.025]}
                    rotation={[0, 0, Math.PI / 2]}
                    material={gripMaterial}
                    castShadow
                  >
                    <capsuleGeometry args={[0.0072, handleLen * 0.84, 8, 16]} />
                  </mesh>
                  <mesh
                    position={[0, keyRosetteY - handleY, zDir * 0.002]}
                    rotation={[Math.PI / 2, 0, 0]}
                    material={gripMaterial}
                  >
                    <cylinderGeometry args={[0.0145, 0.0145, 0.006, 16]} />
                  </mesh>
                </>
              )}

              {/* Subtle keyhole slot contrast center dot */}
              <mesh position={[0, keyRosetteY - handleY, zDir * 0.0056]} material={trimLineMaterial}>
                <boxGeometry args={[0.003, 0.007, 0.002]} />
              </mesh>
            </group>
          ))}

          {/* Mortise lock edge faceplate along lock jamb */}
          <mesh
            position={[lockSideSign * (leafWidth / 2 + 0.001), handleY - 0.015, 0]}
            material={collarMaterial}
          >
            <boxGeometry args={[0.004, Math.min(0.16, leafHeight * 0.085), leafThickness * 0.42]} />
          </mesh>
        </>
      )}

      {/* PASSIVE DOUBLE LEAF CONCEALED FLUSH BOLT DETAIL (TA-CFB-300, p.19) */}
      {isPassiveDoubleLeaf && (
        <mesh
          position={[lockSideSign * (leafWidth / 2 - 0.001), leafHeight * 0.39, 0]}
          material={hingeMaterial}
        >
          <boxGeometry args={[0.005, 0.14, leafThickness * 0.38]} />
        </mesh>
      )}

      {/* CATALOGUE HINGES attached cleanly to hinged edge */}
      {hingeYPositions.map((hy, idx) => {
        const isConcealed =
          hingeSpec.hingeVisualStyle === 'concealed-3d' ||
          hingeSpec.hingeVisualStyle === 'concealed-2d';
        if (isConcealed) {
          return (
            <mesh key={idx} position={[hingeX, hy, 0]} material={hingeMaterial}>
              <boxGeometry args={[0.014, 0.072, leafThickness * 0.56]} />
            </mesh>
          );
        }
        return (
          <group key={idx} position={[hingeX, hy, leafThickness * 0.45]}>
            <mesh material={hingeMaterial} castShadow>
              <cylinderGeometry args={[0.0075, 0.0075, 0.06, 12]} />
            </mesh>
            <mesh position={[-lockSideSign * 0.004, 0, -0.008]} material={hingeMaterial}>
              <boxGeometry args={[0.018, 0.052, 0.007]} />
            </mesh>
          </group>
        );
      })}

      {/* DROP-DOWN ACOUSTIC SEAL BAR ON BOTTOM RAIL WHEN ENABLED BY PROFILE */}
      {hasDropDownSeal && (
        <mesh position={[0, -leafHeight / 2 + 0.006, 0]} material={sealDarkMat}>
          <boxGeometry args={[leafWidth * 0.96, 0.012, leafThickness * 0.56]} />
        </mesh>
      )}
    </group>
  );
};
