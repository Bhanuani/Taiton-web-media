import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { buildFlutedGlassTexture } from '../../aluminium-doors/utils/doorGeometryBuilder';
import {
  getTelescopicFinishSwatch,
  getTelescopicGlassSpec,
  getTelescopicHandleSpec,
} from '../data/tavicTelescopicCatalog';
import type {
  TelescopicConfigId,
  TelescopicDutyGrade,
  TelescopicFinishCode,
  TelescopicGlassTypeId,
  TelescopicHandleSide,
  TelescopicHandleSku,
} from '../data/tavicTelescopicTypes';
import {
  computeTelescopicAssemblyLayout,
  type TelescopicAssemblyLayout,
} from '../engine/telescopicKinematics';

export interface TelescopicSlidingModelProps {
  configId: TelescopicConfigId;
  duty: TelescopicDutyGrade;
  finishCode: TelescopicFinishCode;
  handleSku: TelescopicHandleSku;
  handleFinishCode: TelescopicFinishCode;
  glassTypeId: TelescopicGlassTypeId;
  handleSide: TelescopicHandleSide;
  includeLock: boolean;
  openingWidthWorld: number;
  openingHeightWorld: number;
  openingWidthMm: number;
  openingHeightMm: number;
  openProgressRef: React.MutableRefObject<number>;
}

const TelescopicHandleMesh: React.FC<{
  handleSku: TelescopicHandleSku;
  material: THREE.Material;
  accentMaterial: THREE.Material;
  panelHeight: number;
  panelDepthZ: number;
  sideX: number;
  handleSide: TelescopicHandleSide;
}> = ({
  handleSku,
  material,
  accentMaterial,
  panelHeight,
  panelDepthZ,
  sideX,
  handleSide,
}) => {
  const spec = getTelescopicHandleSpec(handleSku);
  const handleY = -panelHeight * 0.04;
  const outwardSign = handleSide === 'right' ? 1 : -1;

  if (spec.visualType === 'stick-bar') {
    const barH = Math.min(0.42, Math.max(0.24, panelHeight * 0.18));
    const standOffZ = panelDepthZ / 2 + 0.011;
    return (
      <group position={[sideX - outwardSign * 0.008, handleY, 0]}>
        {[-1, 1].map((zDir) => (
          <group key={zDir}>
            <mesh
              position={[0, 0, zDir * standOffZ]}
              material={material}
              castShadow
            >
              <cylinderGeometry args={[0.0045, 0.0045, barH, 12]} />
            </mesh>
            {[-barH * 0.34, barH * 0.34].map((ly) => (
              <mesh
                key={ly}
                position={[0, ly, zDir * (panelDepthZ / 2 + 0.0055)]}
                rotation={[Math.PI / 2, 0, 0]}
                material={material}
              >
                <cylinderGeometry args={[0.0035, 0.0035, 0.011, 10]} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    );
  }

  if (spec.visualType === 'flush-pocket') {
    const h = Math.min(0.22, Math.max(0.14, panelHeight * 0.095));
    const w = 0.022;
    return (
      <group position={[sideX - outwardSign * 0.01, handleY, 0]}>
        {[-1, 1].map((zDir) => (
          <group key={zDir} position={[0, 0, zDir * (panelDepthZ / 2 + 0.002)]}>
            <mesh material={material}>
              <boxGeometry args={[w, h, 0.0035]} />
            </mesh>
            <mesh position={[0, 0, zDir * 0.0012]} material={accentMaterial}>
              <boxGeometry args={[w * 0.56, h * 0.78, 0.0024]} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  // Default: TAV-HL-35 profile-mounted rectangular latch pull handle (PDF p.9)
  const h = Math.min(0.2, Math.max(0.13, panelHeight * 0.088));
  const loopThick = 0.0065;
  const loopDepth = 0.018;
  const w = 0.024;
  return (
    <group position={[sideX - outwardSign * 0.006, handleY, 0]}>
      {[-1, 1].map((zDir) => (
        <group
          key={zDir}
          position={[0, 0, zDir * (panelDepthZ / 2 + loopDepth / 2)]}
        >
          {/* Outer vertical grip bar */}
          <mesh
            position={[outwardSign * (w / 2 - loopThick / 2), 0, zDir * 0.004]}
            material={material}
            castShadow
          >
            <boxGeometry args={[loopThick, h, loopThick]} />
          </mesh>
          {/* Top & bottom legs to stile */}
          <mesh
            position={[0, h / 2 - loopThick / 2, 0]}
            material={material}
          >
            <boxGeometry args={[w, loopThick, loopDepth]} />
          </mesh>
          <mesh
            position={[0, -h / 2 + loopThick / 2, 0]}
            material={material}
          >
            <boxGeometry args={[w, loopThick, loopDepth]} />
          </mesh>
          {/* Back plate & central latch trigger */}
          <mesh
            position={[-outwardSign * (w / 2 - 0.002), 0, -zDir * (loopDepth / 2 - 0.002)]}
            material={material}
          >
            <boxGeometry args={[0.005, h, 0.004]} />
          </mesh>
          <mesh position={[outwardSign * 0.002, 0, 0]} material={accentMaterial}>
            <boxGeometry args={[0.008, 0.018, 0.006]} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

export const TelescopicSlidingModel: React.FC<TelescopicSlidingModelProps> = ({
  configId,
  duty,
  finishCode,
  handleSku,
  handleFinishCode,
  glassTypeId,
  handleSide,
  includeLock,
  openingWidthWorld,
  openingHeightWorld,
  openingHeightMm,
  openProgressRef,
}) => {
  const frameSwatch = getTelescopicFinishSwatch(finishCode);
  const handleSwatch = getTelescopicFinishSwatch(handleFinishCode);
  const glassSpec = getTelescopicGlassSpec(glassTypeId);

  const staticLayout: TelescopicAssemblyLayout = useMemo(
    () =>
      computeTelescopicAssemblyLayout({
        configId,
        duty,
        openingWidthWorld,
        openingHeightWorld,
        openingHeightMm,
        handleSide,
        openProgress: 0,
      }),
    [configId, duty, handleSide, openingHeightMm, openingHeightWorld, openingWidthWorld]
  );

  const panelGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const smoothedProgressRef = useRef(0);

  // Sync smooth position along tracks every animation frame with ZERO React re-renders
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    smoothedProgressRef.current = THREE.MathUtils.damp(
      smoothedProgressRef.current,
      openProgressRef.current,
      16,
      dt
    );
    const liveLayout = computeTelescopicAssemblyLayout({
      configId,
      duty,
      openingWidthWorld,
      openingHeightWorld,
      openingHeightMm,
      handleSide,
      openProgress: smoothedProgressRef.current,
    });
    for (const p of liveLayout.panels) {
      const grp = panelGroupRefs.current[p.panelIndex];
      if (grp) {
        grp.position.x = p.centerX;
        grp.position.z = p.centerZ;
      }
    }
  });

  const flutedTex = useMemo(
    () => (glassSpec.isFluted ? buildFlutedGlassTexture() : null),
    [glassSpec.isFluted]
  );

  const profileMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: frameSwatch.primaryHex,
        metalness: frameSwatch.metalness,
        roughness: frameSwatch.roughness,
        side: THREE.DoubleSide,
      }),
    [frameSwatch.metalness, frameSwatch.primaryHex, frameSwatch.roughness]
  );

  const trackInnerMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#222428',
        metalness: 0.65,
        roughness: 0.42,
        side: THREE.DoubleSide,
      }),
    []
  );

  const handleMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: handleSwatch.primaryHex,
        metalness: handleSwatch.metalness,
        roughness: handleSwatch.roughness,
        side: THREE.DoubleSide,
      }),
    [handleSwatch.metalness, handleSwatch.primaryHex, handleSwatch.roughness]
  );

  const handleAccentMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#16181C',
        metalness: 0.55,
        roughness: 0.42,
        side: THREE.DoubleSide,
      }),
    []
  );

  const glassMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: glassSpec.tintHex,
        map: flutedTex ?? null,
        transparent: true,
        opacity: glassSpec.opacity,
        roughness: glassSpec.isFluted ? 0.24 : 0.08,
        metalness: 0.08,
        clearcoat: 0.9,
        reflectivity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    [flutedTex, glassSpec.isFluted, glassSpec.opacity, glassSpec.tintHex]
  );

  useEffect(() => {
    return () => {
      flutedTex?.dispose();
      profileMaterial.dispose();
      trackInnerMaterial.dispose();
      handleMaterial.dispose();
      handleAccentMat.dispose();
      glassMaterial.dispose();
    };
  }, [
    flutedTex,
    glassMaterial,
    handleAccentMat,
    handleMaterial,
    profileMaterial,
    trackInnerMaterial,
  ]);

  const totalTrackDepth = staticLayout.trackLaneCount * staticLayout.trackDepthPerLane;
  const fasciaZ = totalTrackDepth + 0.008;
  const stileW = staticLayout.profileFaceW;
  const stileD = staticLayout.profileDepthZ;
  const hdpH = stileW * 0.92;
  const hdpD = Math.max(stileD, staticLayout.profileDepthZ * 1.45);
  const handleOutSign = handleSide === 'right' ? 1 : -1;

  return (
    <group name="tavic-telescopic-sliding-assembly">
      {/* OVERHEAD PARALLEL TRACKS (TAV-TT 35x35 / TAV-HD-TT 38x46) & COVER FASCIA (19x70) */}
      <group position={[staticLayout.trackCenterX, staticLayout.trackY, 0]} name="tavic-overhead-tracks">
        {Array.from({ length: staticLayout.trackLaneCount }).map((_, laneIdx) => {
          const laneZ = staticLayout.trackDepthPerLane * (laneIdx + 0.5);
          return (
            <group key={`track-lane-${laneIdx}`} position={[0, 0, laneZ]}>
              {/* Main extruded overhead track channel */}
              <mesh material={profileMaterial} castShadow receiveShadow>
                <boxGeometry
                  args={[
                    staticLayout.totalTrackWidth,
                    staticLayout.trackHeight,
                    staticLayout.trackDepthPerLane * 0.88,
                  ]}
                />
              </mesh>
              {/* Dark recessed roller channel underneath */}
              <mesh
                position={[0, -staticLayout.trackHeight * 0.44, 0]}
                material={trackInnerMaterial}
              >
                <boxGeometry
                  args={[
                    staticLayout.totalTrackWidth * 0.996,
                    0.004,
                    staticLayout.trackDepthPerLane * 0.42,
                  ]}
                />
              </mesh>
            </group>
          );
        })}

        {/* Front Track Cover Fascia (TAV-TT-COVER / TAV-HD-TT-COVER 19x70mm) */}
        <mesh position={[0, -staticLayout.trackHeight * 0.14, fasciaZ]} material={profileMaterial} castShadow>
          <boxGeometry
            args={[
              staticLayout.totalTrackWidth + 0.006,
              staticLayout.trackHeight * 1.28,
              0.008,
            ]}
          />
        </mesh>
      </group>

      {/* PANELS ON PARALLEL STEPPED TRACK LANES */}
      {staticLayout.panels.map((panel) => {
        const glassW = Math.max(0.08, panel.panelWidth - stileW * 2);
        const glassH = Math.max(0.2, panel.panelHeight - hdpH * 2);
        const hangerHeight = staticLayout.trackHeight * 0.35;
        const outerHandleStileX = handleOutSign * (panel.panelWidth / 2 - stileW * 0.55);

        return (
          <group
            key={`panel-${panel.panelIndex}`}
            ref={(el) => {
              panelGroupRefs.current[panel.panelIndex] = el;
            }}
            position={[panel.centerX, staticLayout.doorCenterY, panel.centerZ]}
            name={`tavic-panel-${panel.panelIndex}-${panel.role}`}
            userData={{
              telescopicRole: panel.role,
              panelIndex: panel.panelIndex,
              isLeadHandlePanel: panel.isLeadHandlePanel,
            }}
          >
            {/* Invisible hit proxy covering full glass + frame area for effortless touch dragging */}
            <mesh
              userData={{
                telescopicRole: panel.role,
                panelIndex: panel.panelIndex,
                isLeadHandlePanel: panel.isLeadHandlePanel,
              }}
            >
              <boxGeometry args={[panel.panelWidth, panel.panelHeight, Math.max(stileD, 0.024)]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            {/* Left vertical extruded stile (TAV-VDP-35) */}
            <mesh
              position={[-panel.panelWidth / 2 + stileW / 2, 0, 0]}
              material={profileMaterial}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[stileW, panel.panelHeight, stileD]} />
            </mesh>

            {/* Right vertical extruded stile (TAV-VDP-35) */}
            <mesh
              position={[panel.panelWidth / 2 - stileW / 2, 0, 0]}
              material={profileMaterial}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[stileW, panel.panelHeight, stileD]} />
            </mesh>

            {/* Interlock vertical hook fin (TAV-VDP-35-HK 4.85mm hook catch on rear panels) */}
            {panel.panelIndex < staticLayout.totalPanels - 1 && (
              <mesh
                position={[
                  handleOutSign * (panel.panelWidth / 2 - staticLayout.hookLipW / 2),
                  0,
                  stileD * 0.65,
                ]}
                material={profileMaterial}
              >
                <boxGeometry args={[staticLayout.hookLipW, panel.panelHeight, 0.005]} />
              </mesh>
            )}

            {/* Top horizontal rail (TAV-HDP-35 35x30mm) */}
            <mesh
              position={[0, panel.panelHeight / 2 - hdpH / 2, 0]}
              material={profileMaterial}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[panel.panelWidth, hdpH, hdpD]} />
            </mesh>

            {/* Bottom horizontal rail (TAV-HDP-35 35x30mm) */}
            <mesh
              position={[0, -panel.panelHeight / 2 + hdpH / 2, 0]}
              material={profileMaterial}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[panel.panelWidth, hdpH, hdpD]} />
            </mesh>

            {/* Corner L-connector subtle joint plates (TAV-35-L-CNTR) */}
            {panel.role === 'fixed' && (
              <>
                <mesh
                  position={[-panel.panelWidth / 2 + stileW * 0.45, -panel.panelHeight / 2 + 0.015, 0]}
                  material={trackInnerMaterial}
                >
                  <boxGeometry args={[0.018, 0.028, hdpD + 0.004]} />
                </mesh>
                <mesh
                  position={[panel.panelWidth / 2 - stileW * 0.45, -panel.panelHeight / 2 + 0.015, 0]}
                  material={trackInnerMaterial}
                >
                  <boxGeometry args={[0.018, 0.028, hdpD + 0.004]} />
                </mesh>
              </>
            )}

            {/* Sliding Carriage Hangers up into track lane (sliding panels) or TAV-AL-FH fixed shoe */}
            {[-panel.panelWidth * 0.34, panel.panelWidth * 0.34].map((hx, idx) => (
              <mesh
                key={`hanger-${idx}`}
                position={[hx, panel.panelHeight / 2 + hangerHeight * 0.5, 0]}
                material={trackInnerMaterial}
              >
                <boxGeometry args={[0.022, hangerHeight, stileD * 0.82]} />
              </mesh>
            ))}

            {/* 5mm–10mm Architectural Glazing Infill */}
            <mesh material={glassMaterial} receiveShadow>
              <boxGeometry args={[glassW, glassH, 0.007]} />
            </mesh>

            {/* Lead Sliding Panel Handle (TAV-HL-35 / TAV-H-35 / TAV-STH) + Optional Lock (TAV-SDL-35-S) */}
            {panel.isLeadHandlePanel && (
              <>
                <TelescopicHandleMesh
                  handleSku={handleSku}
                  material={handleMaterial}
                  accentMaterial={handleAccentMat}
                  panelHeight={panel.panelHeight}
                  panelDepthZ={hdpD}
                  sideX={outerHandleStileX}
                  handleSide={handleSide}
                />

                {includeLock && (
                  <mesh
                    position={[
                      outerHandleStileX - handleOutSign * 0.004,
                      -panel.panelHeight * 0.04 - 0.145,
                      0,
                    ]}
                    material={handleMaterial}
                  >
                    <boxGeometry args={[0.016, 0.044, hdpD + 0.006]} />
                  </mesh>
                )}
              </>
            )}
          </group>
        );
      })}
    </group>
  );
};
