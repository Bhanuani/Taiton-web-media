import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import {
  getTelescopicConfigSpec,
  getTelescopicFinishSwatch,
  getTelescopicGlassSpec,
} from '../data/tavicTelescopicCatalog';
import type {
  TelescopicFinishCode,
  TelescopicHandleSku,
  TelescopicSystemState,
} from '../data/tavicTelescopicTypes';
import type {
  TelescopicAssemblyLayout,
  TelescopicPanelComputedState,
} from '../engine/telescopicKinematics';
import {
  buildFlutedGlassNormalMap,
  buildFlutedGlassTexture,
} from '../../aluminium-doors/utils/doorGeometryBuilder';
import {
  buildBrushedMetalTexture,
  buildGlassReflectionSheenTexture,
} from '../../utils/studioEnvironment';

export interface TelescopicSlidingModelProps {
  layout: TelescopicAssemblyLayout;
  state: TelescopicSystemState;
  lightingTone: 'warm' | 'cool' | 'neutral';
  /** Enables a soft downward sill contact shadow beneath the parked panels */
  showFloorContactShadow?: boolean;
  onPanelPointerDown?: (
    e: ThreeEvent<PointerEvent>,
    panelIndex: number,
    role: 'fixed' | 'sliding'
  ) => void;
}

const FINISH_EDGE_HIGHLIGHT: Record<TelescopicFinishCode, string> = {
  BM: '#5B6472',
  BG: '#E6C67A',
  RG: '#E4AC9A',
  GRY: '#87919E',
  CHM: '#DED4BE',
};

/**
 * Architectural TAITON TAVIC handle geometry:
 * - Centered accurately on the outer stile (TAV-VDP-35) with proud camera-facing (+Z) relief
 *   plus matching rear grip (-Z) for 360-degree product inspection.
 * - Distinct machined bevel contrast so dark finishes (BM) read sharply against black profiles.
 */
const TelescopicHandleMesh: React.FC<{
  handleSku: TelescopicHandleSku;
  handleFinishCode: TelescopicFinishCode;
  panelHeight: number;
  panelDepth: number;
  profileFaceW: number;
  edgeX: number;
  sideDir: 1 | -1;
}> = ({
  handleSku,
  handleFinishCode,
  panelHeight,
  panelDepth,
  profileFaceW,
  edgeX,
  sideDir,
}) => {
  const finishSwatch = getTelescopicFinishSwatch(handleFinishCode);
  const edgeTint = FINISH_EDGE_HIGHLIGHT[handleFinishCode] ?? '#58606A';

  const handleMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: finishSwatch.primaryHex,
        metalness: Math.max(0.58, finishSwatch.metalness),
        roughness: Math.min(0.32, finishSwatch.roughness),
        envMapIntensity: 1.45,
        side: THREE.DoubleSide,
      }),
    [finishSwatch.metalness, finishSwatch.primaryHex, finishSwatch.roughness]
  );

  const highlightMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: edgeTint,
        metalness: 0.78,
        roughness: 0.22,
        envMapIntensity: 1.55,
        side: THREE.DoubleSide,
      }),
    [edgeTint]
  );

  const recessMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#0D0F13',
        metalness: 0.22,
        roughness: 0.72,
        side: THREE.DoubleSide,
      }),
    []
  );

  useEffect(() => {
    return () => {
      handleMat.dispose();
      highlightMat.dispose();
      recessMat.dispose();
    };
  }, [handleMat, highlightMat, recessMat]);

  const handleHeight = Math.min(panelHeight * 0.25, Math.max(0.18, panelHeight * 0.16));
  const plateW = Math.max(profileFaceW * 1.18, 0.022);
  const handleY = -panelHeight * 0.02;

  // Dual-sided hardware (+1 camera-facing front, -1 rear for 360° product inspect)
  return (
    <group position={[edgeX, handleY, 0]} name="tavic-door-handle">
      {([-1, 1] as const).map((zDir) => {
        const frontFaceZ = zDir * (panelDepth / 2 + 0.0018);

        if (handleSku === 'TAV-H-35') {
          // Recessed Rectangular Flush Pocket Pull mounted on camera-facing stile surface
          return (
            <group key={zDir} position={[0, 0, frontFaceZ]}>
              <mesh material={highlightMat} castShadow>
                <boxGeometry args={[plateW * 1.08, handleHeight * 0.82, 0.005]} />
              </mesh>
              <mesh position={[0, 0, zDir * 0.002]} material={handleMat}>
                <boxGeometry args={[plateW * 0.92, handleHeight * 0.76, 0.005]} />
              </mesh>
              <mesh position={[-sideDir * plateW * 0.08, 0, zDir * 0.0038]} material={recessMat}>
                <boxGeometry args={[plateW * 0.56, handleHeight * 0.58, 0.0032]} />
              </mesh>
            </group>
          );
        }

        if (handleSku === 'TAV-STH') {
          // 300mm Tubular Stick Pull Bar with precision cylindrical standoff collars
          const barLen = Math.max(handleHeight * 1.24, 0.24);
          const standoffZ = zDir * 0.022;
          const postRadius = Math.max(0.0042, plateW * 0.23);
          const barRadius = Math.max(0.0052, plateW * 0.30);
          return (
            <group key={zDir} position={[0, 0, frontFaceZ]}>
              {/* Top & bottom circular rosette collars */}
              <mesh position={[0, barLen * 0.34, zDir * 0.003]} rotation={[Math.PI / 2, 0, 0]} material={highlightMat}>
                <cylinderGeometry args={[postRadius * 1.45, postRadius * 1.45, 0.004, 16]} />
              </mesh>
              <mesh position={[0, -barLen * 0.34, zDir * 0.003]} rotation={[Math.PI / 2, 0, 0]} material={highlightMat}>
                <cylinderGeometry args={[postRadius * 1.45, postRadius * 1.45, 0.004, 16]} />
              </mesh>
              {/* Standoffs */}
              <mesh position={[0, barLen * 0.34, standoffZ * 0.5]} rotation={[Math.PI / 2, 0, 0]} material={handleMat} castShadow>
                <cylinderGeometry args={[postRadius, postRadius, 0.022, 16]} />
              </mesh>
              <mesh position={[0, -barLen * 0.34, standoffZ * 0.5]} rotation={[Math.PI / 2, 0, 0]} material={handleMat} castShadow>
                <cylinderGeometry args={[postRadius, postRadius, 0.022, 16]} />
              </mesh>
              {/* Main vertical tubular grip + chamfered caps */}
              <mesh position={[0, 0, standoffZ]} material={highlightMat} castShadow>
                <cylinderGeometry args={[barRadius, barRadius, barLen, 20]} />
              </mesh>
              <mesh position={[0, 0, standoffZ - zDir * 0.001]} material={handleMat}>
                <cylinderGeometry args={[barRadius * 0.88, barRadius * 0.88, barLen - 0.004, 20]} />
              </mesh>
            </group>
          );
        }

        // Default: TAV-HL-35 Architectural Latch Handle with beveled escutcheon & lever bar
        return (
          <group key={zDir} position={[0, 0, frontFaceZ]}>
            <mesh material={highlightMat} castShadow>
              <boxGeometry args={[plateW * 1.06, handleHeight, 0.0045]} />
            </mesh>
            <mesh position={[0, 0, zDir * 0.002]} material={handleMat}>
              <boxGeometry args={[plateW * 0.90, handleHeight * 0.92, 0.0045]} />
            </mesh>
            <mesh position={[0, 0, zDir * 0.0042]} material={recessMat}>
              <boxGeometry args={[plateW * 0.54, handleHeight * 0.64, 0.003]} />
            </mesh>
            {/* Ergonomic trigger grip barproud on camera-facing side */}
            <mesh position={[sideDir * plateW * 0.14, 0, zDir * 0.011]} material={highlightMat} castShadow>
              <boxGeometry args={[plateW * 0.34, handleHeight * 0.72, 0.014]} />
            </mesh>
            {/* Satin thumbturn indicator at lower plate */}
            <mesh position={[0, -handleHeight * 0.34, zDir * 0.006]} material={highlightMat}>
              <cylinderGeometry args={[plateW * 0.18, plateW * 0.18, 0.006, 12]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

export const TelescopicSlidingModel: React.FC<TelescopicSlidingModelProps> = ({
  layout,
  state,
  lightingTone,
  showFloorContactShadow = false,
  onPanelPointerDown,
}) => {
  const cfg = getTelescopicConfigSpec(state.configId);
  const finishSwatch = getTelescopicFinishSwatch(state.finishCode);
  const glassSpec = getTelescopicGlassSpec(state.glassTypeId);

  const brushedTex = useMemo(() => buildBrushedMetalTexture(false), []);
  const brushedVertTex = useMemo(() => buildBrushedMetalTexture(true), []);
  const reflectionSheenTex = useMemo(() => buildGlassReflectionSheenTexture(), []);
  const flutedTex = useMemo(
    () => (glassSpec.isFluted ? buildFlutedGlassTexture() : null),
    [glassSpec.isFluted]
  );
  const flutedNormalMap = useMemo(
    () => (glassSpec.isFluted ? buildFlutedGlassNormalMap(18) : null),
    [glassSpec.isFluted]
  );

  useEffect(() => {
    if (flutedTex) {
      flutedTex.repeat.set(1.25, 1);
      flutedTex.needsUpdate = true;
    }
    if (flutedNormalMap) {
      flutedNormalMap.repeat.set(1.25, 1);
      flutedNormalMap.needsUpdate = true;
    }
  }, [flutedNormalMap, flutedTex]);

  useEffect(() => {
    return () => {
      brushedTex.dispose();
      brushedVertTex.dispose();
      reflectionSheenTex.dispose();
      flutedTex?.dispose();
      flutedNormalMap?.dispose();
    };
  }, [brushedTex, brushedVertTex, flutedNormalMap, flutedTex, reflectionSheenTex]);

  const frameColorHex = useMemo(() => {
    const base = new THREE.Color(finishSwatch.primaryHex);
    if (lightingTone === 'warm') base.lerp(new THREE.Color('#FFFAF0'), 0.05);
    if (lightingTone === 'cool') base.lerp(new THREE.Color('#EDF6FF'), 0.05);
    return `#${base.getHexString()}`;
  }, [finishSwatch.primaryHex, lightingTone]);

  // Primary horizontal extrusion (rails + header cover) with anisotropic grain
  const frameRailMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: frameColorHex,
        map: brushedTex,
        metalness: finishSwatch.metalness,
        roughness: Math.min(0.45, finishSwatch.roughness),
        envMapIntensity: 1.32,
        side: THREE.DoubleSide,
      }),
    [brushedTex, finishSwatch.metalness, finishSwatch.roughness, frameColorHex]
  );

  // Vertical stile extrusion material with vertical brushed texture
  const frameStileMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: frameColorHex,
        map: brushedVertTex,
        metalness: finishSwatch.metalness,
        roughness: Math.min(0.44, finishSwatch.roughness),
        envMapIntensity: 1.34,
        side: THREE.DoubleSide,
      }),
    [brushedVertTex, finishSwatch.metalness, finishSwatch.roughness, frameColorHex]
  );

  // Stepped bevel / corner gusset / carriage accent material
  const bevelAccentMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: FINISH_EDGE_HIGHLIGHT[state.finishCode] ?? '#58606A',
        metalness: Math.min(0.92, finishSwatch.metalness + 0.08),
        roughness: Math.max(0.16, finishSwatch.roughness - 0.08),
        envMapIntensity: 1.45,
        side: THREE.DoubleSide,
      }),
    [finishSwatch.metalness, finishSwatch.roughness, state.finishCode]
  );

  const trackRecessMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#181B20',
        metalness: 0.45,
        roughness: 0.55,
        side: THREE.DoubleSide,
      }),
    []
  );

  // EPDM dark architectural glazing gasket liner along glass channel
  const gasketMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#14171B',
        metalness: 0.08,
        roughness: 0.85,
        side: THREE.DoubleSide,
      }),
    []
  );

  // True optical alpha-blended PBR glass (zero solid white panels — room behind remains clear)
  const glassMaterial = useMemo(() => {
    const isFluted = Boolean(glassSpec.isFluted && flutedTex);
    return new THREE.MeshPhysicalMaterial({
      color: glassSpec.tintHex,
      map: isFluted ? flutedTex : null,
      normalMap: isFluted ? flutedNormalMap : null,
      normalScale: isFluted ? new THREE.Vector2(1.75, 0.14) : new THREE.Vector2(0, 0),
      transparent: true,
      opacity: glassSpec.opacity,
      roughness: isFluted ? 0.15 : 0.04,
      metalness: state.glassTypeId === 'smoked' ? 0.12 : 0.05,
      reflectivity: 0.94,
      clearcoat: 1.0,
      clearcoatRoughness: isFluted ? 0.14 : 0.04,
      envMapIntensity: isFluted ? 1.55 : 1.38,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }, [flutedNormalMap, flutedTex, glassSpec.isFluted, glassSpec.opacity, glassSpec.tintHex, state.glassTypeId]);

  // Subtle diagonal window sheen reflection layer over glass
  const reflectionSheenMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: reflectionSheenTex,
        transparent: true,
        opacity: state.glassTypeId === 'clear' ? 0.48 : 0.34,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [reflectionSheenTex, state.glassTypeId]
  );

  // Subtle toughened-glass green-aqua cut edge rim (makes clear glass authentically legible)
  const glassEdgeRimMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color:
          state.glassTypeId === 'smoked'
            ? '#3F4752'
            : state.glassTypeId === 'aqua-tint'
            ? '#47B2C0'
            : '#6AB8C8',
        transparent: true,
        opacity: state.glassTypeId === 'clear' ? 0.42 : 0.34,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [state.glassTypeId]
  );

  const lockMetalMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#D2D8E0',
        metalness: 0.88,
        roughness: 0.22,
        envMapIntensity: 1.4,
        side: THREE.DoubleSide,
      }),
    []
  );

  useEffect(() => {
    return () => {
      frameRailMaterial.dispose();
      frameStileMaterial.dispose();
      bevelAccentMaterial.dispose();
      trackRecessMaterial.dispose();
      gasketMaterial.dispose();
      glassMaterial.dispose();
      reflectionSheenMaterial.dispose();
      glassEdgeRimMaterial.dispose();
      lockMetalMaterial.dispose();
    };
  }, [
    bevelAccentMaterial,
    frameRailMaterial,
    frameStileMaterial,
    gasketMaterial,
    glassEdgeRimMaterial,
    glassMaterial,
    lockMetalMaterial,
    reflectionSheenMaterial,
    trackRecessMaterial,
  ]);

  const totalTrackDepthZ =
    Math.max(1, layout.trackLaneCount) * layout.trackDepthPerLane + 0.012;
  const frontFasciaZ = totalTrackDepthZ / 2 + 0.005;
  const trackHousingHeight = layout.trackHeight;
  const railHeight = layout.profileFaceW * 0.94;
  const stileW = layout.profileFaceW;
  const bevelW = Math.max(0.003, stileW * 0.22);
  const gasketW = Math.max(0.002, stileW * 0.09);

  // Determine where TAV-BG floor guide sits (stationary leading edge of trailing fixed/stack side)
  const guideDir = layout.slidingDirection === 'left' ? -1 : 1;
  const floorGuideX = layout.trackCenterX + guideDir * (layout.totalTrackWidth * 0.12);

  return (
    <group name={`tavic-assembly-${state.configId}`}>
      {/* TAVIC HEADER TRACK ASSEMBLY (TAV-TT 35mm / TAV-HD-TT 46mm + Stepped Front Cover TAV-19x70) */}
      <group position={[layout.trackCenterX, layout.trackY, 0]} name="tavic-overhead-track">
        {/* Main structural track body */}
        <mesh material={frameRailMaterial} castShadow receiveShadow>
          <boxGeometry args={[layout.totalTrackWidth, trackHousingHeight, totalTrackDepthZ]} />
        </mesh>

        {/* Precision stepped top chamfer cap */}
        <mesh
          position={[0, trackHousingHeight * 0.5 + 0.002, 0]}
          material={bevelAccentMaterial}
        >
          <boxGeometry args={[layout.totalTrackWidth + 0.008, 0.005, totalTrackDepthZ + 0.006]} />
        </mesh>

        {/* Underside dark stepped running channels for each parallel track lane */}
        {Array.from({ length: layout.trackLaneCount }).map((_, laneIdx) => {
          const zOffset =
            ((layout.trackLaneCount - 1) * 0.5 - laneIdx) * layout.trackDepthPerLane;
          return (
            <mesh
              key={laneIdx}
              position={[0, -trackHousingHeight * 0.44, zOffset]}
              material={trackRecessMaterial}
            >
              <boxGeometry
                args={[layout.totalTrackWidth - 0.012, 0.006, layout.trackDepthPerLane * 0.52]}
              />
            </mesh>
          );
        })}

        {/* TAV-TT-COVER / TAV-19x70 Front Cover Fascia + shadow reveal groove */}
        <mesh
          position={[0, 0, frontFasciaZ]}
          material={frameRailMaterial}
          castShadow
        >
          <boxGeometry
            args={[layout.totalTrackWidth + 0.010, trackHousingHeight * 1.18, 0.007]}
          />
        </mesh>
        <mesh position={[0, trackHousingHeight * 0.36, frontFasciaZ + 0.0038]} material={bevelAccentMaterial}>
          <boxGeometry args={[layout.totalTrackWidth + 0.010, 0.004, 0.002]} />
        </mesh>
        <mesh position={[0, -trackHousingHeight * 0.38, frontFasciaZ + 0.0038]} material={trackRecessMaterial}>
          <boxGeometry args={[layout.totalTrackWidth + 0.008, 0.003, 0.002]} />
        </mesh>

        {/* End-cap plates sealing track left & right ends */}
        {([-1, 1] as const).map((endDir) => (
          <mesh
            key={endDir}
            position={[endDir * (layout.totalTrackWidth / 2 + 0.002), 0, 0]}
            material={bevelAccentMaterial}
          >
            <boxGeometry args={[0.004, trackHousingHeight * 1.18, totalTrackDepthZ + 0.012]} />
          </mesh>
        ))}

        {/* Wall-mounting track hanger brackets along exposed header span (structural TAV-TT support) */}
        {([-0.42, 0, 0.42] as const).map((fracX) => (
          <mesh
            key={`track-cleat-${fracX}`}
            position={[
              layout.totalTrackWidth * fracX,
              trackHousingHeight * 0.25,
              -(totalTrackDepthZ * 0.5 + 0.004),
            ]}
            material={bevelAccentMaterial}
          >
            <boxGeometry args={[0.018, trackHousingHeight * 0.55, 0.008]} />
          </mesh>
        ))}

        {/* Rear fascia cover so 360-degree rear inspection looks engineered, never hollow */}
        <mesh position={[0, 0, -frontFasciaZ]} material={frameRailMaterial}>
          <boxGeometry
            args={[layout.totalTrackWidth + 0.010, trackHousingHeight * 1.14, 0.006]}
          />
        </mesh>
      </group>

      {/* Strike / Closing Jamb Aluminium Receiver Channel (TAV-HDP-35) */}
      {(() => {
        const leadPanel = layout.panels.find((p) => p.isLeadHandlePanel);
        if (!leadPanel) return null;
        const sideSign = layout.handleSide === 'right' ? 1 : -1;
        const openingOuterX = leadPanel.closedCenterX + sideSign * (leadPanel.panelWidth * 0.5);
        return (
          <>
            <mesh
              position={[
                openingOuterX + sideSign * (stileW * 0.28),
                layout.doorCenterY,
                leadPanel.centerZ,
              ]}
              material={frameStileMaterial}
              castShadow
            >
              <boxGeometry
                args={[stileW * 0.52, layout.panelHeight, layout.profileDepthZ * 1.18]}
              />
            </mesh>
            <mesh
              position={[
                openingOuterX + sideSign * (stileW * 0.04),
                layout.doorCenterY,
                leadPanel.centerZ,
              ]}
              material={gasketMaterial}
            >
              <boxGeometry
                args={[stileW * 0.14, layout.panelHeight * 0.99, layout.profileDepthZ * 0.72]}
              />
            </mesh>
          </>
        );
      })()}

      {/* PANELS: Parallel track Z-lanes + stepped TAV-VDP-35 + TAV-VDP-35-HK + Optical Glass */}
      {layout.panels.map((panel: TelescopicPanelComputedState) => {
        const glassW = Math.max(0.06, panel.panelWidth - stileW * 2);
        const glassH = Math.max(0.12, panel.panelHeight - railHeight * 2);
        const glassDepth = Math.max(0.005, layout.profileDepthZ * 0.42);
        const panelDepth = layout.profileDepthZ;
        const innerFaceZ = panelDepth * 0.5 + 0.0012;
        const isFixed = panel.role === 'fixed';

        const handleSideDir: 1 | -1 = layout.handleSide === 'right' ? 1 : -1;
        const handleEdgeX = handleSideDir * (panel.panelWidth / 2 - stileW * 0.5);

        // Dual TAV-VDP-35-HK interlock hook fin positioned cleanly on meeting stile
        const interlockSideDir =
          panel.panelIndex > 0 ? -handleSideDir : handleSideDir;
        const interlockX = interlockSideDir * (panel.panelWidth * 0.5 - stileW * 0.06);

        return (
          <group
            key={panel.panelIndex}
            position={[panel.centerX, layout.doorCenterY, panel.centerZ]}
            name={`tavic-panel-${panel.panelIndex}-${panel.role}`}
            userData={{ telescopicRole: panel.role, panelIndex: panel.panelIndex }}
          >
            {/* Optical Architectural Glass Pane (Clear / Aqua Tint / Fluted / Smoked) */}
            <mesh
              material={glassMaterial}
              userData={{ telescopicRole: panel.role, panelIndex: panel.panelIndex }}
            >
              <boxGeometry args={[glassW, glassH, glassDepth]} />
            </mesh>

            {/* Front & rear diagonal specular reflection sheen layers (transparent overlay) */}
            <mesh
              position={[0, 0, glassDepth * 0.5 + 0.0012]}
              material={reflectionSheenMaterial}
              userData={{ telescopicRole: panel.role, panelIndex: panel.panelIndex }}
            >
              <planeGeometry args={[glassW, glassH]} />
            </mesh>
            <mesh
              position={[0, 0, -(glassDepth * 0.5 + 0.0012)]}
              rotation={[0, Math.PI, 0]}
              material={reflectionSheenMaterial}
              userData={{ telescopicRole: panel.role, panelIndex: panel.panelIndex }}
            >
              <planeGeometry args={[glassW, glassH]} />
            </mesh>

            {/* Crisp toughened-glass green/tinted edge border framing the glass sheet inside the gasket */}
            {([-1, 1] as const).map((s) => (
              <React.Fragment key={`gedge-${s}`}>
                <mesh
                  position={[s * (glassW * 0.5 - 0.002), 0, 0]}
                  material={glassEdgeRimMaterial}
                >
                  <boxGeometry args={[0.004, glassH, glassDepth + 0.001]} />
                </mesh>
                <mesh
                  position={[0, s * (glassH * 0.5 - 0.002), 0]}
                  material={glassEdgeRimMaterial}
                >
                  <boxGeometry args={[glassW, 0.004, glassDepth + 0.001]} />
                </mesh>
              </React.Fragment>
            ))}

            {/* Dark EPDM Perimeter Glazing Gasket */}
            <mesh position={[-(glassW * 0.5 + gasketW * 0.5), 0, 0]} material={gasketMaterial}>
              <boxGeometry args={[gasketW, glassH + gasketW * 2, glassDepth + 0.004]} />
            </mesh>
            <mesh position={[glassW * 0.5 + gasketW * 0.5, 0, 0]} material={gasketMaterial}>
              <boxGeometry args={[gasketW, glassH + gasketW * 2, glassDepth + 0.004]} />
            </mesh>
            <mesh position={[0, glassH * 0.5 + gasketW * 0.5, 0]} material={gasketMaterial}>
              <boxGeometry args={[glassW, gasketW, glassDepth + 0.004]} />
            </mesh>
            <mesh position={[0, -(glassH * 0.5 + gasketW * 0.5), 0]} material={gasketMaterial}>
              <boxGeometry args={[glassW, gasketW, glassDepth + 0.004]} />
            </mesh>

            {/* Left Stile TAV-VDP-35 + Chamfer Bevel Strip */}
            <mesh
              position={[-(panel.panelWidth / 2 - stileW / 2), 0, 0]}
              material={frameStileMaterial}
              userData={{ telescopicRole: panel.role, panelIndex: panel.panelIndex }}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[stileW, panel.panelHeight, panelDepth]} />
            </mesh>
            <mesh
              position={[-(panel.panelWidth / 2 - stileW + bevelW * 0.5), 0, 0]}
              material={bevelAccentMaterial}
            >
              <boxGeometry args={[bevelW, panel.panelHeight - bevelW * 0.2, panelDepth + 0.002]} />
            </mesh>

            {/* Right Stile TAV-VDP-35 + Chamfer Bevel Strip */}
            <mesh
              position={[panel.panelWidth / 2 - stileW / 2, 0, 0]}
              material={frameStileMaterial}
              userData={{ telescopicRole: panel.role, panelIndex: panel.panelIndex }}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[stileW, panel.panelHeight, panelDepth]} />
            </mesh>
            <mesh
              position={[panel.panelWidth / 2 - stileW + bevelW * 0.5, 0, 0]}
              material={bevelAccentMaterial}
            >
              <boxGeometry args={[bevelW, panel.panelHeight - bevelW * 0.2, panelDepth + 0.002]} />
            </mesh>

            {/* Top Rail TAV-VDP-35 + Overhead Roller Hanger Carriage (sliding panels) */}
            <mesh
              position={[0, panel.panelHeight / 2 - railHeight / 2, 0]}
              material={frameRailMaterial}
              userData={{ telescopicRole: panel.role, panelIndex: panel.panelIndex }}
              castShadow
            >
              <boxGeometry args={[panel.panelWidth - stileW * 2, railHeight, panelDepth]} />
            </mesh>
            {!isFixed && (
              <>
                {([-0.32, 0.32] as const).map((rx) => (
                  <group
                    key={rx}
                    position={[panel.panelWidth * rx, panel.panelHeight * 0.5 + 0.009, 0]}
                  >
                    <mesh material={bevelAccentMaterial}>
                      <boxGeometry args={[stileW * 1.45, 0.015, panelDepth * 0.76]} />
                    </mesh>
                    {/* Twin stainless track runner wheels inside upper channel */}
                    {([-0.42, 0.42] as const).map((wx) => (
                      <mesh
                        key={wx}
                        position={[stileW * wx, 0.011, 0]}
                        rotation={[Math.PI / 2, 0, 0]}
                        material={lockMetalMaterial}
                      >
                        <cylinderGeometry args={[0.009, 0.009, panelDepth * 0.42, 14]} />
                      </mesh>
                    ))}
                  </group>
                ))}
              </>
            )}

            {/* Bottom Rail TAV-VDP-35 + TAV-35-L-CNTR Mitre Corner Gusset Joints (front & back) */}
            <mesh
              position={[0, -(panel.panelHeight / 2 - railHeight / 2), 0]}
              material={frameRailMaterial}
              userData={{ telescopicRole: panel.role, panelIndex: panel.panelIndex }}
              castShadow
            >
              <boxGeometry args={[panel.panelWidth - stileW * 2, railHeight, panelDepth]} />
            </mesh>
            {([-1, 1] as const).map((zSide) =>
              ([-1, 1] as const).map((cx) =>
                ([-1, 1] as const).map((cy) => (
                  <mesh
                    key={`corner-${zSide}-${cx}-${cy}`}
                    position={[
                      cx * (panel.panelWidth * 0.5 - stileW * 0.5),
                      cy * (panel.panelHeight * 0.5 - railHeight * 0.5),
                      zSide * innerFaceZ,
                    ]}
                    rotation={[0, 0, cx * cy * (Math.PI / 4)]}
                    material={bevelAccentMaterial}
                  >
                    <boxGeometry args={[stileW * 0.92, 0.0022, 0.0022]} />
                  </mesh>
                ))
              )
            )}

            {/* Interlock Extrusion Fin TAV-VDP-35-HK (4.85mm hook profile between lanes) */}
            {layout.totalPanels > 1 && (
              <mesh
                position={[
                  interlockX,
                  0,
                  (panel.panelIndex % 2 === 0 ? -1 : 1) * (panelDepth * 0.42),
                ]}
                material={bevelAccentMaterial}
              >
                <boxGeometry args={[layout.hookLipW * 1.15, panel.panelHeight * 0.96, panelDepth * 0.55]} />
              </mesh>
            )}

            {/* Fixed-panel Wall Anchoring Jamb Fin & Head Anchor */}
            {isFixed && cfg.fixedPanelCount === 1 && (
              <mesh
                position={[
                  (layout.slidingDirection === 'left' ? -1 : 1) *
                    (panel.panelWidth / 2 + stileW * 0.22),
                  0,
                  0,
                ]}
                material={bevelAccentMaterial}
              >
                <boxGeometry args={[stileW * 0.42, panel.panelHeight, panelDepth * 0.92]} />
              </mesh>
            )}

            {/* Primary Architectural Handle on Lead Panel (Camera-Facing + Rear for 360°) */}
            {panel.isLeadHandlePanel && (
              <TelescopicHandleMesh
                handleSku={state.handleSku}
                handleFinishCode={state.handleFinishCode}
                panelHeight={panel.panelHeight}
                panelDepth={panelDepth}
                profileFaceW={stileW}
                edgeX={handleEdgeX}
                sideDir={handleSideDir}
              />
            )}

            {/* Optional TAV-D-LOCK Bottom Rail Cylinder Lock */}
            {panel.isLeadHandlePanel && state.includeLock && (
              <group position={[handleEdgeX, -panel.panelHeight * 0.5 + railHeight * 1.35, 0]}>
                {([-1, 1] as const).map((zDir) => (
                  <mesh
                    key={zDir}
                    position={[0, 0, zDir * (panelDepth / 2 + 0.004)]}
                    material={lockMetalMaterial}
                  >
                    <boxGeometry args={[stileW * 0.62, railHeight * 1.05, 0.007]} />
                  </mesh>
                ))}
              </group>
            )}

            {/* Invisible broad pointer raycast plane covering panel opening so dragging anywhere on glass/frame works smoothly */}
            <mesh
              position={[0, 0, 0]}
              userData={{ telescopicRole: panel.role, panelIndex: panel.panelIndex }}
              onPointerDown={(e) => {
                e.stopPropagation();
                onPanelPointerDown?.(e, panel.panelIndex, panel.role);
              }}
            >
              <planeGeometry args={[panel.panelWidth, panel.panelHeight]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
        );
      })}

      {/* TAV-BG Compact Concealed Floor Guide */}
      <mesh
        position={[floorGuideX, layout.doorCenterY - layout.panelHeight * 0.5 + 0.006, 0]}
        material={trackRecessMaterial}
      >
        <boxGeometry args={[layout.profileFaceW * 1.25, 0.012, layout.profileDepthZ * 1.4]} />
      </mesh>

      {/* Subtle Bottom Threshold Contact Shadow ONLY when requested */}
      {showFloorContactShadow && (
        <mesh
          position={[0, layout.doorCenterY - layout.panelHeight * 0.5 - 0.004, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[layout.totalTrackWidth * 1.08, Math.max(0.24, totalTrackDepthZ * 2.8)]} />
          <meshBasicMaterial
            color="#0B1117"
            transparent
            opacity={0.14}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
};
