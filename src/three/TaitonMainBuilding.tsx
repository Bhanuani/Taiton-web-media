import { useEffect, useMemo } from 'react';
import { InteractiveBuildingRig } from './InteractiveBuildingRig';
import { HeroMonolith } from './HeroMonolith';
import * as THREE from 'three';
import type { TaitonMaterialSet } from './materials';

interface TaitonMainBuildingProps {
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  isMobile: boolean;
  isDraggingObjectRef: React.MutableRefObject<boolean>;
  autoCenterActive: boolean;
}

/**
 * Generates high-detail architectural canvas textures specifically matching Reference Image 1:
 * - Sage-grey/olive staggered stone tile cladding for the right tower
 * - Veined dark black granite/marble for the right ground plinth
 * - Warm horizontal cedar wood planks for upper balcony soffits/spandrels
 * - Frosted glass balustrade panel with repeated TAITON triangle logo & wordmark
 * - Front-right beige facade TAITON 3D signage texture
 * - Ground-left vertical column hardware profile diagram texture
 */
function createMainBuildingTextures() {
  const randFactory = (seed0: number) => {
    let s = seed0;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  };

  // 1. Sage-grey / olive architectural stone tiles (right tower)
  const tileCanvas = document.createElement('canvas');
  tileCanvas.width = 512;
  tileCanvas.height = 1024;
  const tCtx = tileCanvas.getContext('2d')!;
  tCtx.fillStyle = '#7B8778';
  tCtx.fillRect(0, 0, 512, 1024);
  const tRand = randFactory(3101);
  const cols = 4;
  const rows = 14;
  const cw = 512 / cols;
  const ch = 1024 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const delta = Math.floor((tRand() - 0.5) * 26);
      const R = 118 + delta;
      const G = 130 + delta;
      const B = 114 + Math.floor(delta * 0.85);
      tCtx.fillStyle = `rgb(${R},${G},${B})`;
      tCtx.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
      // Subtle mineral mottling
      for (let k = 0; k < 18; k++) {
        tCtx.fillStyle = `rgba(50,58,48,${0.05 + tRand() * 0.09})`;
        tCtx.fillRect(
          c * cw + 4 + tRand() * (cw - 14),
          r * ch + 4 + tRand() * (ch - 10),
          6 + tRand() * 14,
          3 + tRand() * 6
        );
      }
    }
  }
  const sageTileTex = new THREE.CanvasTexture(tileCanvas);
  sageTileTex.colorSpace = THREE.SRGBColorSpace;
  sageTileTex.wrapS = THREE.RepeatWrapping;
  sageTileTex.wrapT = THREE.RepeatWrapping;

  // 2. Dark veined black marble / granite plinth
  const marbleCanvas = document.createElement('canvas');
  marbleCanvas.width = 512;
  marbleCanvas.height = 512;
  const mCtx = marbleCanvas.getContext('2d')!;
  mCtx.fillStyle = '#1E2126';
  mCtx.fillRect(0, 0, 512, 512);
  const mRand = randFactory(5521);
  for (let i = 0; i < 42; i++) {
    mCtx.strokeStyle = i % 3 === 0 ? 'rgba(186,168,142,0.22)' : 'rgba(130,136,144,0.16)';
    mCtx.lineWidth = 0.8 + mRand() * 1.8;
    mCtx.beginPath();
    let x = mRand() * 512;
    let y = mRand() * 512;
    mCtx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (mRand() - 0.35) * 90;
      y += (mRand() - 0.5) * 75;
      mCtx.lineTo(x, y);
    }
    mCtx.stroke();
  }
  const blackMarbleTex = new THREE.CanvasTexture(marbleCanvas);
  blackMarbleTex.colorSpace = THREE.SRGBColorSpace;

  // 3. Warm horizontal cedar plank spandrel & soffit texture
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 512;
  woodCanvas.height = 256;
  const wCtx = woodCanvas.getContext('2d')!;
  wCtx.fillStyle = '#8F5A34';
  wCtx.fillRect(0, 0, 512, 256);
  const wRand = randFactory(8821);
  for (let row = 0; row < 12; row++) {
    const y0 = (row * 256) / 12;
    const h = 256 / 12;
    const shift = Math.floor((wRand() - 0.5) * 26);
    wCtx.fillStyle = `rgb(${142 + shift},${88 + Math.floor(shift * 0.7)},${52 + Math.floor(shift * 0.5)})`;
    wCtx.fillRect(0, y0, 512, h - 1.5);
    wCtx.fillStyle = 'rgba(42,22,10,0.45)';
    wCtx.fillRect(0, y0 + h - 1.5, 512, 1.5);
  }
  const cedarTex = new THREE.CanvasTexture(woodCanvas);
  cedarTex.colorSpace = THREE.SRGBColorSpace;
  cedarTex.wrapS = THREE.RepeatWrapping;
  cedarTex.wrapT = THREE.RepeatWrapping;

  // 4. TAITON glass balcony balustrade texture (4 repeated frosted emblem panels)
  const railCanvas = document.createElement('canvas');
  railCanvas.width = 1024;
  railCanvas.height = 192;
  const rCtx = railCanvas.getContext('2d')!;
  rCtx.fillStyle = 'rgba(220, 234, 245, 0.58)';
  rCtx.fillRect(0, 0, 1024, 192);
  const panels = 4;
  const pw = 1024 / panels;
  for (let i = 0; i < panels; i++) {
    const px = i * pw;
    // Vertical glass seam
    rCtx.strokeStyle = 'rgba(40, 55, 70, 0.45)';
    rCtx.lineWidth = 4;
    rCtx.strokeRect(px + 2, 2, pw - 4, 188);

    // Subtle triangle-T emblem + TAITON wordmark
    const cx = px + 54;
    const cy = 96;
    rCtx.strokeStyle = '#14367D';
    rCtx.lineWidth = 4;
    rCtx.beginPath();
    rCtx.moveTo(cx, cy - 26);
    rCtx.lineTo(cx - 24, cy + 20);
    rCtx.lineTo(cx + 24, cy + 20);
    rCtx.closePath();
    rCtx.stroke();

    rCtx.fillStyle = '#14367D';
    rCtx.font = 'bold 34px Syne, Inter, sans-serif';
    rCtx.fillText('TAITON', px + 88, 102);
    rCtx.fillStyle = '#172B3A';
    rCtx.font = '600 11px Inter, sans-serif';
    rCtx.fillText('ARCHITECTURAL HARDWARE', px + 90, 122);
  }
  const railingTex = new THREE.CanvasTexture(railCanvas);
  railingTex.colorSpace = THREE.SRGBColorSpace;

  // 5. Front-right fascia TAITON royal-blue signage plaque texture
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 1024;
  signCanvas.height = 384;
  const sCtx = signCanvas.getContext('2d')!;
  sCtx.fillStyle = '#DFC7A7';
  sCtx.fillRect(0, 0, 1024, 384);
  // Subtle stone finish lines
  sCtx.strokeStyle = 'rgba(140, 118, 92, 0.22)';
  sCtx.lineWidth = 2;
  sCtx.strokeRect(4, 4, 1016, 376);
  // Raised triangle-T architectural mark
  sCtx.fillStyle = '#14367D';
  sCtx.beginPath();
  sCtx.moveTo(116, 124);
  sCtx.lineTo(66, 224);
  sCtx.lineTo(166, 224);
  sCtx.closePath();
  sCtx.fill();
  sCtx.fillStyle = '#DFC7A7';
  sCtx.fillRect(102, 162, 28, 8);
  sCtx.fillRect(112, 162, 8, 52);
  // Bold TAITON wordmark
  sCtx.fillStyle = '#14367D';
  sCtx.font = 'bold 142px Syne, Inter, sans-serif';
  sCtx.fillText('TAITON', 194, 226);
  // Corner address detail
  sCtx.fillStyle = '#2B3642';
  sCtx.font = '600 18px JetBrains Mono, monospace';
  sCtx.fillText('ARCHITECTURAL HARDWARE · SHOWROOM HQ', 198, 280);
  const fasciaSignTex = new THREE.CanvasTexture(signCanvas);
  fasciaSignTex.colorSpace = THREE.SRGBColorSpace;

  // 6. Ground-left display pillar architectural profile chart
  const pillarCanvas = document.createElement('canvas');
  pillarCanvas.width = 256;
  pillarCanvas.height = 768;
  const pCtx = pillarCanvas.getContext('2d')!;
  pCtx.fillStyle = '#E8E3DA';
  pCtx.fillRect(0, 0, 256, 768);
  pCtx.fillStyle = '#14367D';
  pCtx.fillRect(16, 24, 224, 58);
  pCtx.fillStyle = '#FFFFFF';
  pCtx.font = 'bold 26px Inter, sans-serif';
  pCtx.fillText('TAITON', 72, 62);
  // Technical profile cross-section icons
  pCtx.strokeStyle = '#172B3A';
  pCtx.lineWidth = 5;
  for (let row = 0; row < 5; row++) {
    const y = 135 + row * 120;
    pCtx.strokeRect(44, y, 56, 72);
    pCtx.strokeRect(148, y + 10, 62, 54);
    pCtx.beginPath();
    pCtx.moveTo(72, y + 12);
    pCtx.lineTo(72, y + 60);
    pCtx.moveTo(156, y + 36);
    pCtx.lineTo(202, y + 36);
    pCtx.stroke();
  }
  const pillarChartTex = new THREE.CanvasTexture(pillarCanvas);
  pillarChartTex.colorSpace = THREE.SRGBColorSpace;

  return {
    sageTileTex,
    blackMarbleTex,
    cedarTex,
    railingTex,
    fasciaSignTex,
    pillarChartTex,
    dispose: () => {
      sageTileTex.dispose();
      blackMarbleTex.dispose();
      cedarTex.dispose();
      railingTex.dispose();
      fasciaSignTex.dispose();
      pillarChartTex.dispose();
    },
  };
}

/**
 * Recreates the 5-story TAITON Architectural Hardware HQ building from Reference Image 1,
 * integrating the bi-parting HeroMonolith glass entrance at ground level (Reference Image 2).
 */
export function TaitonMainBuilding({
  materials,
  scrollProgressRef,
  isMobile,
  isDraggingObjectRef,
  autoCenterActive,
}: TaitonMainBuildingProps) {
  const tex = useMemo(() => createMainBuildingTextures(), []);
  const castShadow = !isMobile;

  const mats = useMemo(() => {
    const beigeStone = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#DFC7A7'),
      roughness: 0.65,
      metalness: 0.05,
      envMapIntensity: 0.65,
    });

    const whiteFrame = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#F2EFE8'),
      roughness: 0.7,
      metalness: 0.03,
      envMapIntensity: 0.6,
    });

    const warmStucco = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#D5C4AD'),
      roughness: 0.78,
      metalness: 0.02,
      envMapIntensity: 0.5,
    });

    const sageStoneTile = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FFFFFF'),
      map: tex.sageTileTex,
      roughness: 0.72,
      metalness: 0.06,
      envMapIntensity: 0.55,
    });

    const blackMarble = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FFFFFF'),
      map: tex.blackMarbleTex,
      roughness: 0.24,
      metalness: 0.14,
      envMapIntensity: 1.1,
    });

    const cedarSoffit = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FFFFFF'),
      map: tex.cedarTex,
      roughness: 0.56,
      metalness: 0.04,
      envMapIntensity: 0.65,
    });

    const railingGlass = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#FFFFFF'),
      map: tex.railingTex,
      transparent: true,
      opacity: 0.88,
      roughness: 0.08,
      metalness: 0.08,
      clearcoat: 0.9,
      envMapIntensity: 1.6,
      side: THREE.DoubleSide,
    });

    const fasciaSign = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FFFFFF'),
      map: tex.fasciaSignTex,
      roughness: 0.55,
      metalness: 0.06,
    });

    const pillarChart = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FFFFFF'),
      map: tex.pillarChartTex,
      roughness: 0.62,
    });

    const darkFrame = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1E2228'),
      roughness: 0.3,
      metalness: 0.85,
      envMapIntensity: 1.35,
    });

    const showroomGlass = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#CBE2F0'),
      transparent: true,
      opacity: 0.36,
      roughness: 0.05,
      metalness: 0.06,
      clearcoat: 1.0,
      reflectivity: 0.96,
      envMapIntensity: 2.1,
      side: THREE.DoubleSide,
    });

    const warmInterior = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E8DCCB'),
      emissive: new THREE.Color('#FFE0B2'),
      emissiveIntensity: 0.18,
      roughness: 0.78,
    });

    const darkInterior = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#232930'),
      roughness: 0.82,
    });

    const graniteStep = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#343940'),
      roughness: 0.55,
      metalness: 0.12,
    });

    return {
      beigeStone,
      whiteFrame,
      warmStucco,
      sageStoneTile,
      blackMarble,
      cedarSoffit,
      railingGlass,
      fasciaSign,
      pillarChart,
      darkFrame,
      showroomGlass,
      warmInterior,
      darkInterior,
      graniteStep,
    };
  }, [tex]);

  useEffect(() => {
    return () => {
      tex.dispose();
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [tex, mats]);

  return (
    <InteractiveBuildingRig
      position={[0, 0, -4.5]}
      initialYaw={0}
      autoCenterActive={autoCenterActive}
      isDraggingObjectRef={isDraggingObjectRef}
    >
      {/* =====================================================================
          GROUND FLOOR BASE, STEPS, BLACK GRANITE RIGHT PLINTH & ENTRANCE LOBBY
         ===================================================================== */}
      {/* Wide granite entrance steps along front facade */}
      <mesh position={[0, 0.08, 5.1]} material={mats.graniteStep} receiveShadow castShadow={castShadow}>
        <boxGeometry args={[12.8, 0.16, 1.6]} />
      </mesh>
      <mesh position={[0, 0.2, 4.75]} material={mats.graniteStep} receiveShadow castShadow={castShadow}>
        <boxGeometry args={[12.4, 0.12, 1.0]} />
      </mesh>

      {/* Right Black Veined Marble Base Tower Plinth (x = +2.6..+6.2) */}
      <mesh position={[4.4, 1.9, 2.2]} material={mats.blackMarble} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[3.6, 3.8, 5.2]} />
      </mesh>

      {/* Main Ground Showroom Interior Lobby Floor & Ceiling (y = 0.26..3.8) */}
      <mesh position={[-1.9, 0.26, -0.4]} material={mats.warmInterior} receiveShadow>
        <boxGeometry args={[9.2, 0.06, 9.6]} />
      </mesh>
      <mesh position={[-1.9, 3.72, -0.4]} material={mats.darkInterior}>
        <boxGeometry args={[9.2, 0.14, 9.6]} />
      </mesh>
      {/* Left side ground showroom wall with architectural glass window strip */}
      <mesh position={[-6.25, 2.0, -0.4]} material={mats.warmStucco} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[0.35, 3.55, 9.8]} />
      </mesh>
      {/* Rear lobby wall with clear architectural glass exit looking out onto the landscaped campus */}
      <mesh position={[-1.9, 2.0, -5.1]} material={mats.showroomGlass}>
        <boxGeometry args={[8.8, 3.35, 0.05]} />
      </mesh>
      <mesh position={[-1.9, 3.62, -5.1]} material={mats.darkFrame}>
        <boxGeometry args={[9.0, 0.24, 0.22]} />
      </mesh>
      {[-5.6, -2.8, 0.0, 2.2].map((mx) => (
        <mesh key={mx} position={[mx, 2.0, -5.1]} material={mats.darkFrame}>
          <boxGeometry args={[0.12, 3.4, 0.18]} />
        </mesh>
      ))}
      {/* Interior Reception Desk inside Ground Showroom */}
      <mesh position={[1.45, 0.78, 1.2]} material={mats.beigeStone} castShadow={castShadow}>
        <boxGeometry args={[2.1, 1.05, 0.65]} />
      </mesh>
      <pointLight position={[-1.2, 3.1, 1.4]} color="#FFE7C2" intensity={18} distance={10} decay={2} />

      {/* Front-Left Display Column with TAITON Profile Diagrams (exact Reference Image 1 detail) */}
      <group position={[-5.45, 1.98, 4.3]}>
        <mesh material={mats.whiteFrame} castShadow={castShadow} receiveShadow>
          <boxGeometry args={[0.72, 3.55, 0.72]} />
        </mesh>
        <mesh position={[0, 0, 0.37]} material={mats.pillarChart}>
          <planeGeometry args={[0.64, 3.1]} />
        </mesh>
        <mesh position={[-0.37, 0, 0]} rotation={[0, -Math.PI / 2, 0]} material={mats.pillarChart}>
          <planeGeometry args={[0.64, 3.1]} />
        </mesh>
      </group>

      {/* Bi-Parting Glass Sliding Entrance Doors (HeroMonolith / Reference Image 2) */}
      <group position={[-0.85, 0.28, 4.25]} scale={[0.76, 0.68, 0.76]}>
        <HeroMonolith
          materials={materials}
          scrollProgressRef={scrollProgressRef}
          isMobile={isMobile}
        />
      </group>

      {/* Flanking ground showroom glass window panels beside HeroMonolith */}
      <mesh position={[-4.05, 2.0, 4.25]} material={mats.showroomGlass}>
        <boxGeometry args={[2.1, 3.3, 0.04]} />
      </mesh>
      <mesh position={[1.85, 2.0, 4.25]} material={mats.showroomGlass}>
        <boxGeometry args={[1.5, 3.3, 0.04]} />
      </mesh>

      {/* =====================================================================
          RIGHT VERTICAL SAGE-GREY STONE TOWER (y = 3.8..17.4)
         ===================================================================== */}
      <group position={[4.45, 10.6, 0.0]}>
        {/* Outer beige stone border frame of the vertical tower */}
        <mesh material={mats.beigeStone} castShadow={castShadow} receiveShadow>
          <boxGeometry args={[3.55, 13.6, 9.6]} />
        </mesh>
        {/* Recessed sage-grey tiled stone face */}
        <mesh position={[0, 0, 0.14]} material={mats.sageStoneTile}>
          <boxGeometry args={[2.75, 12.8, 9.48]} />
        </mesh>
      </group>

      {/* =====================================================================
          1ST FLOOR CANTILEVERED WARM BEIGE BOX + TAITON SIGNAGE + BALCONY (y = 3.8..6.85)
         ===================================================================== */}
      {/* Floor slab & fascia */}
      <mesh position={[-1.75, 3.92, 0.35]} material={mats.beigeStone} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[9.4, 0.48, 10.5]} />
      </mesh>
      {/* Solid Front-Right Beige Fascia Block holding raised TAITON Logo (x = +2.3..+6.2) */}
      <mesh position={[4.25, 5.3, 4.82]} material={mats.beigeStone} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[3.95, 2.95, 1.55]} />
      </mesh>
      {/* Crisp TAITON Royal Blue Signage Plaque on Front-Right Beige Fascia */}
      <mesh position={[4.25, 5.45, 5.61]} material={mats.fasciaSign}>
        <planeGeometry args={[3.72, 1.38]} />
      </mesh>

      {/* 1st Floor Balcony Interior & Glass Doors */}
      <mesh position={[-1.75, 5.35, -0.5]} material={mats.darkInterior} castShadow={castShadow}>
        <boxGeometry args={[8.8, 2.6, 7.8]} />
      </mesh>
      <mesh position={[-1.75, 5.35, 3.44]} material={mats.showroomGlass}>
        <boxGeometry args={[8.2, 2.45, 0.04]} />
      </mesh>
      {/* 1st Floor Left Frame Pier & Beige Top Beam */}
      <mesh position={[-6.05, 5.35, 0.35]} material={mats.beigeStone} castShadow={castShadow}>
        <boxGeometry args={[0.75, 2.95, 10.5]} />
      </mesh>
      <mesh position={[-1.75, 6.72, 0.35]} material={mats.beigeStone} castShadow={castShadow}>
        <boxGeometry args={[9.4, 0.34, 10.5]} />
      </mesh>
      {/* 1st Floor TAITON Glass Balustrade Railing */}
      <mesh position={[-1.75, 4.72, 5.42]} material={mats.railingGlass}>
        <boxGeometry args={[7.9, 1.12, 0.04]} />
      </mesh>
      <mesh position={[-1.75, 5.29, 5.42]} material={mats.darkFrame}>
        <boxGeometry args={[7.95, 0.045, 0.07]} />
      </mesh>

      {/* =====================================================================
          2ND & 3RD FLOORS WHITE ARCHITECTURAL FRAME + CEDAR SOFFITS (y = 6.85..14.1)
         ===================================================================== */}
      {/* Outer White Box Frame Perimeter */}
      <mesh position={[-6.0, 10.45, 0.15]} material={mats.whiteFrame} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[0.72, 7.2, 9.9]} />
      </mesh>
      <mesh position={[2.45, 10.45, 0.15]} material={mats.whiteFrame} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[0.62, 7.2, 9.9]} />
      </mesh>
      <mesh position={[-1.78, 13.85, 0.15]} material={mats.whiteFrame} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[9.15, 0.45, 9.9]} />
      </mesh>
      <mesh position={[-1.78, 7.05, 0.15]} material={mats.whiteFrame} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[9.15, 0.38, 9.9]} />
      </mesh>

      {/* 2nd Floor Recessed Balcony & Warm Cedar Soffit (y = 7.2..10.1) */}
      <mesh position={[-1.78, 8.6, -0.5]} material={mats.darkInterior}>
        <boxGeometry args={[7.8, 2.75, 7.8]} />
      </mesh>
      <mesh position={[-1.78, 8.6, 3.44]} material={mats.showroomGlass}>
        <boxGeometry args={[7.6, 2.55, 0.04]} />
      </mesh>
      <mesh position={[-1.78, 9.92, 4.15]} material={mats.cedarSoffit}>
        <boxGeometry args={[7.85, 0.1, 1.85]} />
      </mesh>
      {/* 2nd Floor TAITON Glass Balustrade */}
      <mesh position={[-1.78, 7.8, 4.92]} material={mats.railingGlass}>
        <boxGeometry args={[7.8, 1.12, 0.04]} />
      </mesh>
      <mesh position={[-1.78, 8.37, 4.92]} material={mats.darkFrame}>
        <boxGeometry args={[7.85, 0.045, 0.07]} />
      </mesh>

      {/* Warm Cedar Wood Horizontal Spandrel Separating 2nd & 3rd Floors (y = 10.25) */}
      <mesh position={[-1.78, 10.28, 4.35]} material={mats.cedarSoffit} castShadow={castShadow}>
        <boxGeometry args={[7.85, 0.56, 1.55]} />
      </mesh>

      {/* 3rd Floor Recessed Balcony & Warm Cedar Soffit (y = 10.6..13.6) */}
      <mesh position={[-1.78, 12.1, -0.5]} material={mats.darkInterior}>
        <boxGeometry args={[7.8, 2.8, 7.8]} />
      </mesh>
      <mesh position={[-1.78, 12.1, 3.44]} material={mats.showroomGlass}>
        <boxGeometry args={[7.6, 2.6, 0.04]} />
      </mesh>
      <mesh position={[-1.78, 13.56, 4.15]} material={mats.cedarSoffit}>
        <boxGeometry args={[7.85, 0.1, 1.85]} />
      </mesh>
      {/* 3rd Floor TAITON Glass Balustrade */}
      <mesh position={[-1.78, 11.15, 4.92]} material={mats.railingGlass}>
        <boxGeometry args={[7.8, 1.12, 0.04]} />
      </mesh>
      <mesh position={[-1.78, 11.72, 4.92]} material={mats.darkFrame}>
        <boxGeometry args={[7.85, 0.045, 0.07]} />
      </mesh>

      {/* =====================================================================
          4TH FLOOR ROOFTOP ARCHITECTURAL LOUVER PERGOLA (y = 14.1..16.3)
         ===================================================================== */}
      <mesh position={[-1.78, 15.15, -1.6]} material={mats.darkInterior}>
        <boxGeometry args={[7.8, 2.1, 5.8]} />
      </mesh>
      <mesh position={[-6.0, 15.15, 0.15]} material={mats.whiteFrame} castShadow={castShadow}>
        <boxGeometry args={[0.55, 2.15, 9.6]} />
      </mesh>
      <mesh position={[2.45, 15.15, 0.15]} material={mats.whiteFrame} castShadow={castShadow}>
        <boxGeometry args={[0.55, 2.15, 9.6]} />
      </mesh>
      <mesh position={[-1.78, 16.25, 0.15]} material={mats.whiteFrame} castShadow={castShadow}>
        <boxGeometry args={[9.05, 0.32, 9.6]} />
      </mesh>
      {/* 16 vertical white architectural louver blades across rooftop bay */}
      {Array.from({ length: 16 }).map((_, idx) => {
        const lx = -5.4 + idx * 0.48;
        return (
          <mesh key={idx} position={[lx, 15.15, 4.75]} material={mats.whiteFrame} castShadow={castShadow}>
            <boxGeometry args={[0.1, 2.05, 0.24]} />
          </mesh>
        );
      })}

      {/* =====================================================================
          LEFT SIDE ELEVATION WINDOWS & SUNSHADE HOODS (seen in 3/4 view)
         ===================================================================== */}
      {/* Upper horizontal side window ribbons */}
      {[8.6, 12.1].map((wy) => (
        <mesh key={wy} position={[-6.37, wy, 2.1]} material={mats.showroomGlass}>
          <boxGeometry args={[0.04, 2.1, 4.2]} />
        </mesh>
      ))}
      {/* Recessed side windows with projecting sunshade hoods toward rear-left */}
      {[5.3, 8.6, 12.1].map((wy) =>
        [-1.8, -3.8].map((wz) => (
          <group key={`${wy}_${wz}`} position={[-6.38, wy, wz]}>
            <mesh material={mats.darkFrame}>
              <boxGeometry args={[0.08, 1.35, 1.15]} />
            </mesh>
            <mesh position={[-0.03, 0, 0]} material={mats.showroomGlass}>
              <boxGeometry args={[0.04, 1.2, 1.0]} />
            </mesh>
            <mesh position={[-0.22, 0.68, 0]} material={mats.beigeStone} castShadow={castShadow}>
              <boxGeometry args={[0.42, 0.1, 1.32]} />
            </mesh>
          </group>
        ))
      )}
    </InteractiveBuildingRig>
  );
}
