import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  computeDoorLayout,
  createGlassMaterial,
  createHardwareMaterial,
  createProfileMaterial,
  type TProDoorGeometrySpec,
} from './tproDoorGeometry';

interface TProAluminiumDoor3DProps {
  spec: TProDoorGeometrySpec;
  isOpen: boolean;
  onToggleOpen: () => void;
}

interface DoorLeafMeshProps {
  leafWidth: number;
  leafHeight: number;
  stileWidth: number;
  leafThickness: number;
  profileStyle: TProDoorGeometrySpec['profileStyle'];
  handleStyle: TProDoorGeometrySpec['handleStyle'];
  handleSide: 'left' | 'right';
  profileMat: THREE.Material;
  glassMat: THREE.Material;
  hardwareMat: THREE.Material;
}

const DoorLeafMesh: React.FC<DoorLeafMeshProps> = ({
  leafWidth,
  leafHeight,
  stileWidth,
  leafThickness,
  profileStyle,
  handleStyle,
  handleSide,
  profileMat,
  glassMat,
  hardwareMat,
}) => {
  const railHeight = stileWidth * 1.15;
  const glassW = Math.max(0.08, leafWidth - stileWidth * 2);
  const glassH = Math.max(0.15, leafHeight - railHeight * 2);
  const glassThick = Math.max(0.008, leafThickness * 0.24);
  const handleSign = handleSide === 'right' ? 1 : -1;
  const handleX = handleSign * (leafWidth / 2 - stileWidth * 0.65);

  return (
    <group>
      {/* Vertical stiles */}
      <mesh
        position={[-leafWidth / 2 + stileWidth / 2, 0, 0]}
        material={profileMat}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[stileWidth, leafHeight, leafThickness]} />
      </mesh>
      <mesh
        position={[leafWidth / 2 - stileWidth / 2, 0, 0]}
        material={profileMat}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[stileWidth, leafHeight, leafThickness]} />
      </mesh>

      {/* Top and bottom rails */}
      <mesh
        position={[0, leafHeight / 2 - railHeight / 2, 0]}
        material={profileMat}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[glassW, railHeight, leafThickness]} />
      </mesh>
      <mesh
        position={[0, -leafHeight / 2 + railHeight * 0.65, 0]}
        material={profileMat}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[glassW, railHeight * 1.3, leafThickness]} />
      </mesh>

      {/* Toughened glass infill */}
      <mesh position={[0, 0, 0]} material={glassMat}>
        <boxGeometry args={[glassW, glassH, glassThick]} />
      </mesh>

      {/* Optional architectural glazing bars */}
      {(profileStyle === 'mid-rail' || profileStyle === 'french-grid') && (
        <mesh position={[0, -leafHeight * 0.08, 0]} material={profileMat} castShadow>
          <boxGeometry args={[glassW, stileWidth * 0.72, leafThickness * 0.84]} />
        </mesh>
      )}
      {profileStyle === 'french-grid' && (
        <>
          <mesh position={[0, leafHeight * 0.24, 0]} material={profileMat}>
            <boxGeometry args={[glassW, stileWidth * 0.42, leafThickness * 0.68]} />
          </mesh>
          <mesh position={[0, -leafHeight * 0.34, 0]} material={profileMat}>
            <boxGeometry args={[glassW, stileWidth * 0.42, leafThickness * 0.68]} />
          </mesh>
        </>
      )}

      {/* Architectural handle hardware (front & back faces) */}
      {handleStyle === 'pull-bar' && (
        <group position={[handleX, -leafHeight * 0.02, 0]}>
          {[-1, 1].map((zDir) => (
            <group key={zDir} position={[0, 0, zDir * (leafThickness / 2 + 0.024)]}>
              <mesh material={hardwareMat} castShadow>
                <cylinderGeometry args={[0.0085, 0.0085, Math.min(0.42, leafHeight * 0.24), 14]} />
              </mesh>
              <mesh
                position={[0, Math.min(0.16, leafHeight * 0.09), -zDir * 0.015]}
                rotation={[Math.PI / 2, 0, 0]}
                material={hardwareMat}
              >
                <cylinderGeometry args={[0.006, 0.006, 0.032, 10]} />
              </mesh>
              <mesh
                position={[0, -Math.min(0.16, leafHeight * 0.09), -zDir * 0.015]}
                rotation={[Math.PI / 2, 0, 0]}
                material={hardwareMat}
              >
                <cylinderGeometry args={[0.006, 0.006, 0.032, 10]} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {handleStyle === 'lever' && (
        <group position={[handleX, -leafHeight * 0.04, 0]}>
          {[-1, 1].map((zDir) => (
            <group key={zDir} position={[0, 0, zDir * (leafThickness / 2 + 0.012)]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} material={hardwareMat}>
                <cylinderGeometry args={[0.014, 0.014, 0.012, 14]} />
              </mesh>
              <mesh
                position={[-handleSign * 0.034, 0, zDir * 0.014]}
                material={hardwareMat}
                castShadow
              >
                <boxGeometry args={[0.072, 0.012, 0.012]} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {handleStyle === 'recessed' && (
        <group position={[handleX, -leafHeight * 0.03, 0]}>
          {[-1, 1].map((zDir) => (
            <mesh
              key={zDir}
              position={[0, 0, zDir * (leafThickness / 2 + 0.004)]}
              material={hardwareMat}
            >
              <boxGeometry args={[0.018, 0.11, 0.008]} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
};

export const TProAluminiumDoor3D: React.FC<TProAluminiumDoor3DProps> = ({
  spec,
  isOpen,
  onToggleOpen,
}) => {
  const layout = useMemo(() => computeDoorLayout(spec), [spec]);

  const profileMat = useMemo(() => createProfileMaterial(spec), [spec]);
  const glassMat = useMemo(() => createGlassMaterial(spec), [spec]);
  const hardwareMat = useMemo(() => createHardwareMaterial(spec), [spec]);

  useEffect(() => {
    return () => {
      profileMat.dispose();
      glassMat.dispose();
      hardwareMat.dispose();
    };
  }, [glassMat, hardwareMat, profileMat]);

  const openProgressRef = useRef(0);
  const leaf1GroupRef = useRef<THREE.Group>(null);
  const leaf2GroupRef = useRef<THREE.Group>(null);
  const foldLeaf2Ref = useRef<THREE.Group>(null);
  const pointerDownRef = useRef<{ id: number; x: number; y: number } | null>(null);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const target = isOpen ? 1 : 0;
    openProgressRef.current = THREE.MathUtils.damp(
      openProgressRef.current,
      target,
      6.5,
      dt
    );
    const p = openProgressRef.current;

    if (spec.mechanism === 'hinged') {
      if (spec.leafCount === 2) {
        const swing = p * layout.maxSwingRadians * 0.92;
        if (leaf1GroupRef.current) leaf1GroupRef.current.rotation.y = swing;
        if (leaf2GroupRef.current) leaf2GroupRef.current.rotation.y = -swing;
      } else {
        const sign = spec.hingeSide === 'left' ? 1 : -1;
        if (leaf1GroupRef.current) {
          leaf1GroupRef.current.rotation.y = sign * p * layout.maxSwingRadians;
        }
      }
    } else if (spec.mechanism === 'sliding') {
      const slideX = p * layout.maxSlideDistance;
      if (leaf1GroupRef.current) {
        const startX = layout.innerWidth * 0.24;
        leaf1GroupRef.current.position.x = startX - slideX;
      }
    } else if (spec.mechanism === 'pivot') {
      if (leaf1GroupRef.current) {
        const sign = spec.hingeSide === 'left' ? 1 : -1;
        leaf1GroupRef.current.rotation.y = sign * p * layout.maxSwingRadians;
      }
    } else if (spec.mechanism === 'folding') {
      const foldAngle = p * 1.42;
      if (leaf1GroupRef.current) {
        leaf1GroupRef.current.rotation.y = foldAngle;
      }
      if (foldLeaf2Ref.current) {
        foldLeaf2Ref.current.rotation.y = -foldAngle * 1.92;
      }
    }
  });

  const handlePointerDown = (e: { nativeEvent: PointerEvent }) => {
    pointerDownRef.current = {
      id: e.nativeEvent.pointerId,
      x: e.nativeEvent.clientX,
      y: e.nativeEvent.clientY,
    };
  };

  const handlePointerUp = (e: { stopPropagation: () => void; nativeEvent: PointerEvent }) => {
    const down = pointerDownRef.current;
    pointerDownRef.current = null;
    if (!down || down.id !== e.nativeEvent.pointerId) return;
    const moved = Math.hypot(
      e.nativeEvent.clientX - down.x,
      e.nativeEvent.clientY - down.y
    );
    if (moved > 7) return;
    e.stopPropagation();
    onToggleOpen();
  };

  const openingCenterY = -layout.headerHeight / 2 + layout.sillHeight / 2;
  const leafH = layout.innerHeight - 0.008;
  const stepDepth = layout.frameDepth * 0.14;

  // Hinge/pivot positions stay on the front face (+Z) so doors never clip wall plane
  const hingePivotZ = layout.frameDepth * 0.34;
  const doubleLeafW = layout.innerWidth / 2 - 0.003;
  const singleLeafW = layout.innerWidth - 0.006;
  const sliderLeafW = layout.innerWidth * 0.52;
  const foldLeafW = layout.innerWidth / 2 - 0.004;

  return (
    <group
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      name="aluminium-door-unit"
    >
      {/* Invisible doorway raycast hit proxy so second tap in open doorway center reliably closes swung-open door */}
      <mesh position={[0, openingCenterY, 0]} name="aluminium-door-tap-proxy">
        <boxGeometry args={[layout.innerWidth, layout.innerHeight, 0.015]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* OUTER STATIONARY ALUMINIUM PERIMETER FRAME */}
      {/* Left jamb + recessed inner thermal step */}
      <mesh
        position={[-layout.outerWidth / 2 + layout.jambWidth / 2, 0, 0]}
        material={profileMat}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[layout.jambWidth, layout.outerHeight, layout.frameDepth]} />
      </mesh>
      <mesh
        position={[-layout.outerWidth / 2 + layout.jambWidth + stepDepth * 0.3, openingCenterY, -stepDepth]}
        material={profileMat}
      >
        <boxGeometry args={[stepDepth, layout.innerHeight, layout.frameDepth * 0.65]} />
      </mesh>

      {/* Right jamb */}
      <mesh
        position={[layout.outerWidth / 2 - layout.jambWidth / 2, 0, 0]}
        material={profileMat}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[layout.jambWidth, layout.outerHeight, layout.frameDepth]} />
      </mesh>
      <mesh
        position={[layout.outerWidth / 2 - layout.jambWidth - stepDepth * 0.3, openingCenterY, -stepDepth]}
        material={profileMat}
      >
        <boxGeometry args={[stepDepth, layout.innerHeight, layout.frameDepth * 0.65]} />
      </mesh>

      {/* Header / sliding track pelmet */}
      <mesh
        position={[0, layout.outerHeight / 2 - layout.headerHeight / 2, 0]}
        material={profileMat}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[layout.innerWidth, layout.headerHeight, layout.frameDepth]} />
      </mesh>

      {/* Threshold saddle resting cleanly on floor line */}
      <mesh
        position={[0, -layout.outerHeight / 2 + layout.sillHeight / 2, 0]}
        material={profileMat}
        receiveShadow
      >
        <boxGeometry args={[layout.innerWidth, layout.sillHeight, layout.frameDepth * 0.92]} />
      </mesh>

      {/* MOVING / MECHANISM-DRIVEN DOOR LEAVES */}
      {spec.mechanism === 'hinged' && spec.leafCount === 1 && (
        <group
          ref={leaf1GroupRef}
          position={[
            spec.hingeSide === 'left'
              ? -layout.innerWidth / 2 + 0.002
              : layout.innerWidth / 2 - 0.002,
            openingCenterY,
            hingePivotZ,
          ]}
        >
          <group
            position={[
              spec.hingeSide === 'left' ? singleLeafW / 2 : -singleLeafW / 2,
              0,
              -hingePivotZ * 0.45,
            ]}
          >
            <DoorLeafMesh
              leafWidth={singleLeafW}
              leafHeight={leafH}
              stileWidth={layout.stileWidth}
              leafThickness={layout.leafThickness}
              profileStyle={spec.profileStyle}
              handleStyle={spec.handleStyle}
              handleSide={spec.hingeSide === 'left' ? 'right' : 'left'}
              profileMat={profileMat}
              glassMat={glassMat}
              hardwareMat={hardwareMat}
            />
          </group>
        </group>
      )}

      {spec.mechanism === 'hinged' && spec.leafCount === 2 && (
        <>
          <group
            ref={leaf1GroupRef}
            position={[-layout.innerWidth / 2 + 0.002, openingCenterY, hingePivotZ]}
          >
            <group position={[doubleLeafW / 2, 0, -hingePivotZ * 0.45]}>
              <DoorLeafMesh
                leafWidth={doubleLeafW}
                leafHeight={leafH}
                stileWidth={layout.stileWidth}
                leafThickness={layout.leafThickness}
                profileStyle={spec.profileStyle}
                handleStyle={spec.handleStyle}
                handleSide="right"
                profileMat={profileMat}
                glassMat={glassMat}
                hardwareMat={hardwareMat}
              />
            </group>
          </group>
          <group
            ref={leaf2GroupRef}
            position={[layout.innerWidth / 2 - 0.002, openingCenterY, hingePivotZ]}
          >
            <group position={[-doubleLeafW / 2, 0, -hingePivotZ * 0.45]}>
              <DoorLeafMesh
                leafWidth={doubleLeafW}
                leafHeight={leafH}
                stileWidth={layout.stileWidth}
                leafThickness={layout.leafThickness}
                profileStyle={spec.profileStyle}
                handleStyle={spec.handleStyle}
                handleSide="left"
                profileMat={profileMat}
                glassMat={glassMat}
                hardwareMat={hardwareMat}
              />
            </group>
          </group>
        </>
      )}

      {spec.mechanism === 'sliding' && (
        <>
          {/* Fixed secondary glass panel on recessed track */}
          <group position={[-layout.innerWidth * 0.24, openingCenterY, -layout.leafThickness * 0.45]}>
            <DoorLeafMesh
              leafWidth={sliderLeafW}
              leafHeight={leafH}
              stileWidth={layout.stileWidth}
              leafThickness={layout.leafThickness * 0.92}
              profileStyle={spec.profileStyle}
              handleStyle="recessed"
              handleSide="left"
              profileMat={profileMat}
              glassMat={glassMat}
              hardwareMat={hardwareMat}
            />
          </group>
          {/* Active gliding leaf on front track */}
          <group
            ref={leaf1GroupRef}
            position={[layout.innerWidth * 0.24, openingCenterY, layout.leafThickness * 0.52]}
          >
            <DoorLeafMesh
              leafWidth={sliderLeafW}
              leafHeight={leafH}
              stileWidth={layout.stileWidth}
              leafThickness={layout.leafThickness * 0.92}
              profileStyle={spec.profileStyle}
              handleStyle={spec.handleStyle}
              handleSide="left"
              profileMat={profileMat}
              glassMat={glassMat}
              hardwareMat={hardwareMat}
            />
          </group>
        </>
      )}

      {spec.mechanism === 'pivot' && (
        <group
          ref={leaf1GroupRef}
          position={[
            spec.hingeSide === 'left'
              ? -layout.innerWidth / 2 + singleLeafW * 0.16
              : layout.innerWidth / 2 - singleLeafW * 0.16,
            openingCenterY,
            hingePivotZ * 0.35,
          ]}
        >
          <group
            position={[
              spec.hingeSide === 'left' ? singleLeafW * 0.34 : -singleLeafW * 0.34,
              0,
              0,
            ]}
          >
            <DoorLeafMesh
              leafWidth={singleLeafW}
              leafHeight={leafH}
              stileWidth={layout.stileWidth}
              leafThickness={layout.leafThickness}
              profileStyle={spec.profileStyle}
              handleStyle={spec.handleStyle}
              handleSide={spec.hingeSide === 'left' ? 'right' : 'left'}
              profileMat={profileMat}
              glassMat={glassMat}
              hardwareMat={hardwareMat}
            />
          </group>
          {/* Offset pivot pins */}
          <mesh position={[0, leafH / 2 + 0.005, 0]} material={hardwareMat}>
            <cylinderGeometry args={[0.012, 0.012, 0.02, 12]} />
          </mesh>
          <mesh position={[0, -leafH / 2 - 0.005, 0]} material={hardwareMat}>
            <cylinderGeometry args={[0.014, 0.014, 0.02, 12]} />
          </mesh>
        </group>
      )}

      {spec.mechanism === 'folding' && (
        <group
          ref={leaf1GroupRef}
          position={[-layout.innerWidth / 2 + 0.002, openingCenterY, hingePivotZ]}
        >
          <group position={[foldLeafW / 2, 0, -hingePivotZ * 0.45]}>
            <DoorLeafMesh
              leafWidth={foldLeafW}
              leafHeight={leafH}
              stileWidth={layout.stileWidth}
              leafThickness={layout.leafThickness * 0.92}
              profileStyle={spec.profileStyle}
              handleStyle="recessed"
              handleSide="right"
              profileMat={profileMat}
              glassMat={glassMat}
              hardwareMat={hardwareMat}
            />
          </group>
          <group ref={foldLeaf2Ref} position={[foldLeafW, 0, 0]}>
            <group position={[foldLeafW / 2, 0, -hingePivotZ * 0.45]}>
              <DoorLeafMesh
                leafWidth={foldLeafW}
                leafHeight={leafH}
                stileWidth={layout.stileWidth}
                leafThickness={layout.leafThickness * 0.92}
                profileStyle={spec.profileStyle}
                handleStyle={spec.handleStyle}
                handleSide="right"
                profileMat={profileMat}
                glassMat={glassMat}
                hardwareMat={hardwareMat}
              />
            </group>
          </group>
        </group>
      )}

      {/* Subtle architectural barrel hinges for hinged configurations */}
      {spec.mechanism === 'hinged' && (
        <group>
          {[-0.36, 0, 0.36].map((yFrac) => (
            <React.Fragment key={yFrac}>
              {(spec.leafCount === 2 || spec.hingeSide === 'left') && (
                <mesh
                  position={[-layout.innerWidth / 2, openingCenterY + leafH * yFrac, hingePivotZ]}
                  material={hardwareMat}
                >
                  <cylinderGeometry args={[0.009, 0.009, 0.055, 10]} />
                </mesh>
              )}
              {(spec.leafCount === 2 || spec.hingeSide === 'right') && (
                <mesh
                  position={[layout.innerWidth / 2, openingCenterY + leafH * yFrac, hingePivotZ]}
                  material={hardwareMat}
                >
                  <cylinderGeometry args={[0.009, 0.009, 0.055, 10]} />
                </mesh>
              )}
            </React.Fragment>
          ))}
        </group>
      )}
    </group>
  );
};
