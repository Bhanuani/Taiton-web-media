import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

interface LuxuryHouseEnvironmentProps {
  isMobile: boolean;
}

/**
 * Generates lightweight procedural architectural PBR textures for the luxury house:
 * lawn turf variation, honed travertine limestone, warm oak plank flooring, and water ripples.
 */
function createHouseTextures() {
  const makeSeededRand = (initial: number) => {
    let seed = initial;
    return () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
  };

  // 1. Lush natural architectural lawn
  const lawnCanvas = document.createElement('canvas');
  lawnCanvas.width = 512;
  lawnCanvas.height = 512;
  const lCtx = lawnCanvas.getContext('2d')!;
  lCtx.fillStyle = '#4B6B38';
  lCtx.fillRect(0, 0, 512, 512);
  const lawnRand = makeSeededRand(1103);
  for (let i = 0; i < 6500; i++) {
    const x = lawnRand() * 512;
    const y = lawnRand() * 512;
    const shade = Math.floor(lawnRand() * 34) - 17;
    const r = Math.min(255, Math.max(0, 72 + shade));
    const g = Math.min(255, Math.max(0, 108 + shade));
    const b = Math.min(255, Math.max(0, 52 + Math.floor(shade * 0.6)));
    lCtx.fillStyle = `rgba(${r},${g},${b},0.36)`;
    lCtx.fillRect(x, y, 2, 4 + lawnRand() * 5);
  }
  const lawnTex = new THREE.CanvasTexture(lawnCanvas);
  lawnTex.colorSpace = THREE.SRGBColorSpace;
  lawnTex.wrapS = THREE.RepeatWrapping;
  lawnTex.wrapT = THREE.RepeatWrapping;
  lawnTex.repeat.set(16, 16);

  // 2. Honed travertine / architectural limestone slabs
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = 512;
  stoneCanvas.height = 512;
  const sCtx = stoneCanvas.getContext('2d')!;
  sCtx.fillStyle = '#DED7CB';
  sCtx.fillRect(0, 0, 512, 512);
  const stoneRand = makeSeededRand(2907);
  for (let i = 0; i < 480; i++) {
    const y = stoneRand() * 512;
    const h = 1 + stoneRand() * 4;
    const tone = Math.floor(204 + stoneRand() * 28);
    sCtx.fillStyle = `rgba(${tone},${tone - 6},${tone - 16},0.22)`;
    sCtx.fillRect(0, y, 512, h);
  }
  sCtx.strokeStyle = 'rgba(130, 122, 110, 0.35)';
  sCtx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    const pos = (i * 512) / 4;
    sCtx.beginPath();
    sCtx.moveTo(pos, 0);
    sCtx.lineTo(pos, 512);
    sCtx.stroke();
    sCtx.beginPath();
    sCtx.moveTo(0, pos);
    sCtx.lineTo(512, pos);
    sCtx.stroke();
  }
  const travertineTex = new THREE.CanvasTexture(stoneCanvas);
  travertineTex.colorSpace = THREE.SRGBColorSpace;
  travertineTex.wrapS = THREE.RepeatWrapping;
  travertineTex.wrapT = THREE.RepeatWrapping;
  travertineTex.repeat.set(6, 14);

  // 3. Warm architectural wide-plank oak interior floor
  const oakCanvas = document.createElement('canvas');
  oakCanvas.width = 512;
  oakCanvas.height = 512;
  const oCtx = oakCanvas.getContext('2d')!;
  oCtx.fillStyle = '#B7936B';
  oCtx.fillRect(0, 0, 512, 512);
  const oakRand = makeSeededRand(7331);
  const plankW = 64;
  for (let col = 0; col < 8; col++) {
    const x0 = col * plankW;
    const baseShift = Math.floor((oakRand() - 0.5) * 20);
    oCtx.fillStyle = `rgb(${182 + baseShift},${145 + Math.floor(baseShift * 0.8)},${105 + Math.floor(baseShift * 0.6)})`;
    oCtx.fillRect(x0, 0, plankW, 512);

    for (let g = 0; g < 45; g++) {
      const gx = x0 + oakRand() * plankW;
      oCtx.fillStyle = `rgba(110, 76, 42, ${0.08 + oakRand() * 0.14})`;
      oCtx.fillRect(gx, 0, 1.2, 512);
    }
    oCtx.strokeStyle = 'rgba(72, 50, 28, 0.32)';
    oCtx.lineWidth = 1.5;
    oCtx.beginPath();
    oCtx.moveTo(x0, 0);
    oCtx.lineTo(x0, 512);
    oCtx.stroke();
  }
  const oakFloorTex = new THREE.CanvasTexture(oakCanvas);
  oakFloorTex.colorSpace = THREE.SRGBColorSpace;
  oakFloorTex.wrapS = THREE.RepeatWrapping;
  oakFloorTex.wrapT = THREE.RepeatWrapping;
  oakFloorTex.repeat.set(5, 10);

  return {
    lawnTex,
    travertineTex,
    oakFloorTex,
    dispose: () => {
      lawnTex.dispose();
      travertineTex.dispose();
      oakFloorTex.dispose();
    },
  };
}

/**
 * Architectural Mediterranean / Modern Cypress & Olive-inspired tree with multi-cluster canopy.
 */
function ArchitecturalTree({
  position,
  scale = 1,
  variant = 'olive',
  canopyMat,
  altCanopyMat,
  trunkMat,
  castShadow,
}: {
  position: [number, number, number];
  scale?: number;
  variant?: 'olive' | 'cypress';
  canopyMat: THREE.Material;
  altCanopyMat: THREE.Material;
  trunkMat: THREE.Material;
  castShadow: boolean;
}) {
  if (variant === 'cypress') {
    return (
      <group position={position} scale={scale}>
        <mesh position={[0, 1.1, 0]} material={trunkMat} castShadow={castShadow}>
          <cylinderGeometry args={[0.11, 0.16, 2.2, 8]} />
        </mesh>
        <mesh position={[0, 3.2, 0]} material={altCanopyMat} castShadow={castShadow}>
          <coneGeometry args={[0.82, 4.4, 10]} />
        </mesh>
        <mesh position={[0, 4.8, 0]} material={canopyMat} castShadow={castShadow}>
          <coneGeometry args={[0.56, 2.6, 10]} />
        </mesh>
      </group>
    );
  }

  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.05, 0]} material={trunkMat} castShadow={castShadow}>
        <cylinderGeometry args={[0.14, 0.22, 2.1, 10]} />
      </mesh>
      <mesh position={[0, 2.55, 0]} material={canopyMat} castShadow={castShadow}>
        <dodecahedronGeometry args={[1.15, 1]} />
      </mesh>
      <mesh position={[0.72, 2.25, 0.35]} material={altCanopyMat} castShadow={castShadow}>
        <dodecahedronGeometry args={[0.78, 1]} />
      </mesh>
      <mesh position={[-0.68, 2.3, -0.25]} material={canopyMat} castShadow={castShadow}>
        <dodecahedronGeometry args={[0.82, 1]} />
      </mesh>
    </group>
  );
}

/**
 * Full-scale Contemporary Luxury House Architecture & Landscaping:
 * - Exterior: landscaped grounds, reflecting pool, travertine approach, cantilevered white & cedar villa facade
 * - Interior Zone 1 (z = -0.5..-17): Luxury Living Room + Atelier framing Scene 03 Aluminium Profile
 * - Interior Zone 2 (z = -17..-31): Natural Stone Spa Bath framing Scene 04-05 Frameless Shower Enclosure
 * - Interior Zone 3 (z = -31..-45): Timber-Beam Studio Hall framing Scene 06 Five Architectural Systems
 * - Interior Zone 4 (z = -45..-58): Private Door Gallery Foyer framing Scene 07 Five-Door Portal
 */
export function LuxuryHouseEnvironment({ isMobile }: LuxuryHouseEnvironmentProps) {
  const houseTextures = useMemo(() => createHouseTextures(), []);
  const castShadow = !isMobile;

  const mats = useMemo(() => {
    const whiteStucco = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#F5F3EE'),
      roughness: 0.78,
      metalness: 0.03,
      envMapIntensity: 0.65,
    });

    const warmPlaster = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#EBE5DC'),
      roughness: 0.82,
      metalness: 0.02,
      envMapIntensity: 0.55,
    });

    const naturalStone = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#CFC6B8'),
      map: houseTextures.travertineTex,
      roughness: 0.68,
      metalness: 0.05,
      envMapIntensity: 0.6,
    });

    const travertineFloor = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#DCD5C9'),
      map: houseTextures.travertineTex,
      roughness: 0.42,
      metalness: 0.06,
      envMapIntensity: 0.75,
    });

    const oakFloor = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#C8A782'),
      map: houseTextures.oakFloorTex,
      roughness: 0.48,
      metalness: 0.05,
      envMapIntensity: 0.7,
    });

    const cedarSoffit = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#8E5B37'),
      map: houseTextures.oakFloorTex,
      roughness: 0.58,
      metalness: 0.04,
      envMapIntensity: 0.65,
    });

    const darkWalnut = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#573B26'),
      roughness: 0.52,
      metalness: 0.06,
      envMapIntensity: 0.75,
    });

    const bronzeFrame = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#23262B'),
      roughness: 0.28,
      metalness: 0.85,
      envMapIntensity: 1.4,
    });

    const architecturalGlass = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#D4E8F5'),
      metalness: 0.05,
      roughness: 0.05,
      transparent: true,
      opacity: 0.34,
      reflectivity: 0.95,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 2.0,
      side: THREE.DoubleSide,
    });

    const poolWater = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#5AA6C8'),
      roughness: 0.06,
      metalness: 0.12,
      transparent: true,
      opacity: 0.82,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 2.1,
    });

    const lawn = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#64874C'),
      map: houseTextures.lawnTex,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.3,
    });

    const canopyA = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#4B6E3C'),
      roughness: 0.88,
      metalness: 0.0,
    });

    const canopyB = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#3A5A2F'),
      roughness: 0.9,
      metalness: 0.0,
    });

    const bark = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#594637'),
      roughness: 0.92,
    });

    const linenFabric = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E8E1D6'),
      roughness: 0.9,
      metalness: 0.0,
    });

    const rugFabric = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#C9C1B4'),
      roughness: 0.95,
    });

    const warmGlow = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FFE8C2'),
    });

    const mirrorGlass = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#DCE7F0'),
      metalness: 0.92,
      roughness: 0.08,
      envMapIntensity: 2.0,
    });

    return {
      whiteStucco,
      warmPlaster,
      naturalStone,
      travertineFloor,
      oakFloor,
      cedarSoffit,
      darkWalnut,
      bronzeFrame,
      architecturalGlass,
      poolWater,
      lawn,
      canopyA,
      canopyB,
      bark,
      linenFabric,
      rugFabric,
      warmGlow,
      mirrorGlass,
    };
  }, [houseTextures]);

  useEffect(() => {
    return () => {
      houseTextures.dispose();
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [houseTextures, mats]);

  return (
    <group name="LuxuryHouseWorld">
      {/* =====================================================================
          1. EXTERIOR GROUNDS, LANDSCAPED LAWN, REFLECTING POOL & WALKWAY
         ===================================================================== */}
      {/* Expansive landscaped lawn grounds */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, -12]} material={mats.lawn} receiveShadow>
        <planeGeometry args={[180, 180]} />
      </mesh>

      {/* Stepped Travertine Arrival Walkway (from z = +20 up to entrance patio) */}
      <mesh position={[0, -0.01, 13.5]} material={mats.naturalStone} receiveShadow>
        <boxGeometry args={[4.8, 0.05, 13]} />
      </mesh>
      {/* Floating stone stepping pads across entrance lawn */}
      {[18.2, 16.4, 14.6, 12.8, 11.0, 9.2].map((pz) => (
        <mesh key={pz} position={[0, 0.02, pz]} material={mats.travertineFloor} receiveShadow castShadow>
          <boxGeometry args={[3.4, 0.04, 1.25]} />
        </mesh>
      ))}

      {/* Main Exterior Covered Entry Terrace & Plinth Apron */}
      <mesh position={[0, 0.015, 3.6]} material={mats.travertineFloor} receiveShadow>
        <boxGeometry args={[23.5, 0.07, 7.6]} />
      </mesh>

      {/* Architectural Reflecting Pool on Left Courtyard Flank */}
      <group position={[-6.4, 0.01, 6.2]}>
        <mesh position={[0, 0.02, 0]} material={mats.naturalStone} receiveShadow>
          <boxGeometry args={[6.4, 0.08, 7.6]} />
        </mesh>
        <mesh position={[0, 0.055, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.poolWater}>
          <planeGeometry args={[5.8, 7.0]} />
        </mesh>
      </group>

      {/* Sculpted Exterior Hedge Planters & Mediterranean Trees */}
      {[
        [-10.2, 8.6],
        [10.2, 8.6],
        [-10.4, 2.2],
        [10.4, 2.2],
      ].map(([hx, hz], idx) => (
        <group key={idx} position={[hx, 0.25, hz]}>
          <mesh material={mats.naturalStone} castShadow={castShadow} receiveShadow>
            <boxGeometry args={[2.8, 0.5, 1.3]} />
          </mesh>
          <mesh position={[0, 0.45, 0]} material={mats.canopyB} castShadow={castShadow}>
            <boxGeometry args={[2.45, 0.55, 0.95]} />
          </mesh>
        </group>
      ))}

      {/* Exterior Landscape Trees framing the House & visible through Interior Windows */}
      <ArchitecturalTree position={[-12.6, 0, 12.5]} scale={1.15} variant="olive" canopyMat={mats.canopyA} altCanopyMat={mats.canopyB} trunkMat={mats.bark} castShadow={castShadow} />
      <ArchitecturalTree position={[12.8, 0, 11.8]} scale={1.1} variant="olive" canopyMat={mats.canopyA} altCanopyMat={mats.canopyB} trunkMat={mats.bark} castShadow={castShadow} />
      <ArchitecturalTree position={[-14.5, 0, 3.8]} scale={1.25} variant="cypress" canopyMat={mats.canopyA} altCanopyMat={mats.canopyB} trunkMat={mats.bark} castShadow={castShadow} />
      <ArchitecturalTree position={[14.2, 0, 4.2]} scale={1.2} variant="cypress" canopyMat={mats.canopyA} altCanopyMat={mats.canopyB} trunkMat={mats.bark} castShadow={castShadow} />
      <ArchitecturalTree position={[-11.8, 0, -6.5]} scale={1.15} variant="olive" canopyMat={mats.canopyA} altCanopyMat={mats.canopyB} trunkMat={mats.bark} castShadow={castShadow} />
      <ArchitecturalTree position={[-12.4, 0, -14.0]} scale={1.2} variant="cypress" canopyMat={mats.canopyA} altCanopyMat={mats.canopyB} trunkMat={mats.bark} castShadow={castShadow} />
      <ArchitecturalTree position={[13.0, 0, -9.5]} scale={1.15} variant="olive" canopyMat={mats.canopyA} altCanopyMat={mats.canopyB} trunkMat={mats.bark} castShadow={castShadow} />
      <ArchitecturalTree position={[-11.2, 0, -24.0]} scale={1.1} variant="olive" canopyMat={mats.canopyA} altCanopyMat={mats.canopyB} trunkMat={mats.bark} castShadow={castShadow} />
      <ArchitecturalTree position={[-9.6, 0, -49.5]} scale={1.15} variant="olive" canopyMat={mats.canopyA} altCanopyMat={mats.canopyB} trunkMat={mats.bark} castShadow={castShadow} />
      <ArchitecturalTree position={[-9.8, 0, -57.5]} scale={1.2} variant="cypress" canopyMat={mats.canopyA} altCanopyMat={mats.canopyB} trunkMat={mats.bark} castShadow={castShadow} />
      <ArchitecturalTree position={[-3.4, 0, -66.5]} scale={1.25} variant="olive" canopyMat={mats.canopyA} altCanopyMat={mats.canopyB} trunkMat={mats.bark} castShadow={castShadow} />
      <ArchitecturalTree position={[3.6, 0, -67.0]} scale={1.3} variant="cypress" canopyMat={mats.canopyA} altCanopyMat={mats.canopyB} trunkMat={mats.bark} castShadow={castShadow} />

      {/* =====================================================================
          2. CONTEMPORARY 2-STORY LUXURY VILLA EXTERIOR FACADE (z = 0)
             Cleanly frames HeroMonolith (x in [-2.72, 2.72], y in [0, 4.97])
         ===================================================================== */}
      {/* Ground Floor Left & Right Limestone Piers flanking main entrance */}
      <mesh position={[-3.35, 2.6, 0.0]} material={mats.naturalStone} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[1.25, 5.2, 0.72]} />
      </mesh>
      <mesh position={[3.35, 2.6, 0.0]} material={mats.naturalStone} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[1.25, 5.2, 0.72]} />
      </mesh>

      {/* Outer Ground Floor White Architectural Wing Walls */}
      <mesh position={[-10.4, 2.6, 0.0]} material={mats.whiteStucco} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[2.8, 5.2, 0.65]} />
      </mesh>
      <mesh position={[10.4, 2.6, 0.0]} material={mats.whiteStucco} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[2.8, 5.2, 0.65]} />
      </mesh>

      {/* Ground Floor Panoramic Window Bays (Left & Right of Entrance) */}
      {[-6.5, 6.5].map((wx) => (
        <group key={wx} position={[wx, 2.5, 0.0]}>
          {/* Perimeter window frame */}
          <mesh position={[0, 2.45, 0]} material={mats.bronzeFrame} castShadow={castShadow}>
            <boxGeometry args={[5.1, 0.14, 0.24]} />
          </mesh>
          <mesh position={[0, -2.4, 0]} material={mats.bronzeFrame}>
            <boxGeometry args={[5.1, 0.14, 0.24]} />
          </mesh>
          {[-1.65, 0, 1.65].map((mx) => (
            <mesh key={mx} position={[mx, 0, 0]} material={mats.bronzeFrame} castShadow={castShadow}>
              <boxGeometry args={[0.07, 4.85, 0.18]} />
            </mesh>
          ))}
          <mesh material={mats.architecturalGlass}>
            <boxGeometry args={[5.0, 4.75, 0.03]} />
          </mesh>
        </group>
      ))}

      {/* Upper Cantilevered 2nd-Story Architectural Volume & Warm Cedar Soffit */}
      <group position={[0, 5.2, 0]}>
        {/* Main cantilevered horizontal fascia slab extending forward to z = +2.3 */}
        <mesh position={[0, 0.26, -5.8]} material={mats.whiteStucco} castShadow={castShadow} receiveShadow>
          <boxGeometry args={[24.6, 0.54, 16.2]} />
        </mesh>
        {/* Warm Cedar / Teak Wood Soffit underneath front entrance overhang */}
        <mesh position={[0, -0.02, 0.9]} material={mats.cedarSoffit} receiveShadow>
          <boxGeometry args={[24.0, 0.05, 3.0]} />
        </mesh>
        {/* Recessed Warm Architectural Soffit Downlights */}
        {[-6.4, -3.2, 0, 3.2, 6.4].map((lx) => (
          <mesh key={lx} position={[lx, -0.05, 1.4]} material={mats.warmGlow}>
            <cylinderGeometry args={[0.11, 0.11, 0.02, 14]} />
          </mesh>
        ))}

        {/* 2nd Floor Sculptural White Architectural Massing */}
        <mesh position={[-6.8, 1.9, -4.6]} material={mats.whiteStucco} castShadow={castShadow} receiveShadow>
          <boxGeometry args={[10.4, 2.8, 11.4]} />
        </mesh>
        <mesh position={[7.4, 1.8, -5.2]} material={mats.whiteStucco} castShadow={castShadow} receiveShadow>
          <boxGeometry args={[9.2, 2.6, 10.6]} />
        </mesh>
        {/* Upper Center Clerestory Recessed Glazing & Warm Wood Screen */}
        <mesh position={[0.4, 1.8, -3.2]} material={mats.architecturalGlass}>
          <boxGeometry args={[6.4, 2.4, 0.06]} />
        </mesh>
        <mesh position={[0.4, 1.8, -3.28]} material={mats.cedarSoffit}>
          <boxGeometry args={[6.5, 2.45, 0.08]} />
        </mesh>
        {/* Upper Left Panoramic Bedroom Window */}
        <mesh position={[-6.2, 1.85, 1.12]} material={mats.architecturalGlass}>
          <boxGeometry args={[7.2, 1.85, 0.06]} />
        </mesh>
        <mesh position={[-6.2, 1.85, 1.06]} material={mats.darkWalnut}>
          <boxGeometry args={[7.4, 2.0, 0.08]} />
        </mesh>
        {/* Upper Right Cantilevered Glass Terrace Balustrade */}
        <mesh position={[7.2, 1.05, 1.9]} material={mats.architecturalGlass}>
          <boxGeometry args={[8.4, 1.05, 0.04]} />
        </mesh>
        <mesh position={[7.2, 1.58, 1.9]} material={mats.bronzeFrame}>
          <boxGeometry args={[8.44, 0.045, 0.06]} />
        </mesh>
        {/* Architectural Flat Roof Crown & Parapet */}
        <mesh position={[0, 3.35, -5.4]} material={mats.whiteStucco} castShadow={castShadow}>
          <boxGeometry args={[24.4, 0.42, 13.8]} />
        </mesh>
        <mesh position={[0, 3.56, 1.48]} material={mats.bronzeFrame}>
          <boxGeometry args={[24.44, 0.06, 0.08]} />
        </mesh>
      </group>

      {/* =====================================================================
          3. INTERIOR ZONE 1 (z = -0.5..-17): LUXURY LIVING ROOM & HARDWARE ATELIER
             Frames Scene 03 AluminiumProfileShowcase at [0, 0, -12]
         ===================================================================== */}
      {/* Continuous Interior Warm Oak Living Room Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, -8.5]} material={mats.oakFloor} receiveShadow>
        <planeGeometry args={[17.2, 17.5]} />
      </mesh>
      {/* Living Room Architectural Ceiling & Warm Timber Cove Slats */}
      <mesh position={[0, 5.15, -8.5]} material={mats.warmPlaster}>
        <boxGeometry args={[17.4, 0.25, 17.2]} />
      </mesh>
      {[-3.0, -6.5, -10.0, -13.5].map((bz) => (
        <mesh key={bz} position={[0, 4.98, bz]} material={mats.cedarSoffit} castShadow={castShadow}>
          <boxGeometry args={[16.8, 0.14, 0.22]} />
        </mesh>
      ))}

      {/* Left Living Room Wall: Open Garden-View Glazing + Limestone Piers */}
      <mesh position={[-8.4, 2.55, -2.2]} material={mats.naturalStone} receiveShadow>
        <boxGeometry args={[0.5, 5.1, 4.2]} />
      </mesh>
      <mesh position={[-8.4, 2.55, -8.5]} material={mats.architecturalGlass}>
        <boxGeometry args={[0.06, 4.8, 8.4]} />
      </mesh>
      <mesh position={[-8.4, 2.55, -14.8]} material={mats.naturalStone} receiveShadow>
        <boxGeometry args={[0.5, 5.1, 4.2]} />
      </mesh>

      {/* Right Living Room Wall: Warm Plaster + Fluted Walnut Feature Niche */}
      <mesh position={[8.4, 2.55, -8.5]} material={mats.warmPlaster} receiveShadow>
        <boxGeometry args={[0.5, 5.1, 17.0]} />
      </mesh>
      <mesh position={[8.08, 2.55, -6.2]} material={mats.darkWalnut} receiveShadow>
        <boxGeometry args={[0.16, 4.7, 5.8]} />
      </mesh>
      {/* Recessed Linear Warm Fireplace & Credenza on Right Living Wall */}
      <mesh position={[7.65, 0.35, -6.2]} material={mats.naturalStone} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[0.78, 0.55, 5.2]} />
      </mesh>
      <mesh position={[7.98, 0.95, -6.2]} material={mats.warmGlow}>
        <boxGeometry args={[0.08, 0.26, 2.1]} />
      </mesh>

      {/* Luxury Living Room Sofa, Rug & Travertine Coffee Table (Left Flank, clear of camera path) */}
      <group position={[-5.4, 0, -5.6]}>
        <mesh position={[0, 0.015, 0]} material={mats.rugFabric} receiveShadow>
          <boxGeometry args={[4.4, 0.02, 5.2]} />
        </mesh>
        {/* Low-profile modern sofa */}
        <mesh position={[-1.35, 0.24, 0]} material={mats.linenFabric} castShadow={castShadow} receiveShadow>
          <boxGeometry args={[1.05, 0.42, 3.8]} />
        </mesh>
        <mesh position={[-1.76, 0.55, 0]} material={mats.linenFabric} castShadow={castShadow}>
          <boxGeometry args={[0.24, 0.48, 3.8]} />
        </mesh>
        <mesh position={[-0.45, 0.24, 1.38]} material={mats.linenFabric} castShadow={castShadow} receiveShadow>
          <boxGeometry args={[1.95, 0.42, 1.05]} />
        </mesh>
        {/* Sculptural Travertine Coffee Table */}
        <mesh position={[0.15, 0.2, -0.3]} material={mats.naturalStone} castShadow={castShadow} receiveShadow>
          <boxGeometry args={[1.15, 0.32, 1.65]} />
        </mesh>
        <mesh position={[0.15, 0.38, -0.3]} material={mats.travertineFloor} castShadow={castShadow}>
          <boxGeometry args={[1.35, 0.05, 1.85]} />
        </mesh>
      </group>

      {/* Interior Olive Planter near Living Room Entry */}
      <group position={[5.6, 0, -2.6]}>
        <mesh position={[0, 0.32, 0]} material={mats.naturalStone} castShadow={castShadow}>
          <cylinderGeometry args={[0.42, 0.34, 0.64, 18]} />
        </mesh>
        <ArchitecturalTree position={[0, 0.45, 0]} scale={0.72} variant="olive" canopyMat={mats.canopyA} altCanopyMat={mats.canopyB} trunkMat={mats.bark} castShadow={castShadow} />
      </group>

      {/* Architectural Portal Bulkhead dividing Living Room & Spa Bath Suite (z = -17.0) */}
      <mesh position={[-6.8, 2.6, -17.0]} material={mats.warmPlaster} receiveShadow>
        <boxGeometry args={[3.8, 5.2, 0.45]} />
      </mesh>
      <mesh position={[6.8, 2.6, -17.0]} material={mats.warmPlaster} receiveShadow>
        <boxGeometry args={[3.8, 5.2, 0.45]} />
      </mesh>
      <mesh position={[0, 4.75, -17.0]} material={mats.warmPlaster}>
        <boxGeometry args={[10.0, 0.9, 0.45]} />
      </mesh>

      {/* =====================================================================
          4. INTERIOR ZONE 2 (z = -17..-31): LUXURY SPA BATHROOM SUITE
             Frames Scene 04-05 ShowerEnclosureShowcase at [0, 0.05, -24]
         ===================================================================== */}
      {/* Veined Travertine Stone Bathroom Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, -24.0]} material={mats.travertineFloor} receiveShadow>
        <planeGeometry args={[17.2, 14.5]} />
      </mesh>
      {/* Raised Honed Wet-Zone Shower Plinth directly beneath ShowerEnclosureShowcase */}
      <mesh position={[0, 0.025, -24.0]} material={mats.naturalStone} receiveShadow>
        <boxGeometry args={[3.4, 0.05, 2.8]} />
      </mesh>

      {/* Bathroom Side Limestone Walls + Overhead Daylight Skylight Ceiling */}
      <mesh position={[-8.4, 2.6, -24.0]} material={mats.naturalStone} receiveShadow>
        <boxGeometry args={[0.5, 5.2, 14.2]} />
      </mesh>
      <mesh position={[8.4, 2.6, -24.0]} material={mats.naturalStone} receiveShadow>
        <boxGeometry args={[0.5, 5.2, 14.2]} />
      </mesh>
      {/* Ceiling with central frosted daylight skylight aperture over enclosure */}
      <mesh position={[-5.4, 5.2, -24.0]} material={mats.warmPlaster}>
        <boxGeometry args={[6.4, 0.25, 14.2]} />
      </mesh>
      <mesh position={[5.4, 5.2, -24.0]} material={mats.warmPlaster}>
        <boxGeometry args={[6.4, 0.25, 14.2]} />
      </mesh>
      <mesh position={[0, 5.35, -24.0]} material={mats.warmGlow}>
        <planeGeometry args={[4.6, 5.2]} />
      </mesh>

      {/* Floating Travertine Double Vanity & Backlit Mirror on Left Spa Wall */}
      <group position={[-7.65, 0, -24.0]}>
        <mesh position={[0, 0.85, 0]} material={mats.naturalStone} castShadow={castShadow} receiveShadow>
          <boxGeometry args={[0.95, 0.26, 3.6]} />
        </mesh>
        <mesh position={[0, 0.65, 0]} material={mats.darkWalnut} castShadow={castShadow}>
          <boxGeometry args={[0.88, 0.22, 3.45]} />
        </mesh>
        {/* Twin sculpted ceramic vessel basins */}
        {[-0.9, 0.9].map((bz) => (
          <mesh key={bz} position={[0.05, 1.04, bz]} material={mats.whiteStucco} castShadow={castShadow}>
            <cylinderGeometry args={[0.32, 0.26, 0.14, 20]} />
          </mesh>
        ))}
        {/* Backlit Architectural Mirror */}
        <mesh position={[-0.44, 2.05, 0]} material={mats.warmGlow}>
          <boxGeometry args={[0.04, 1.68, 3.28]} />
        </mesh>
        <mesh position={[-0.41, 2.05, 0]} material={mats.mirrorGlass}>
          <boxGeometry args={[0.03, 1.56, 3.16]} />
        </mesh>
      </group>

      {/* Teak Spa Bench & Cedar Fluted Accent Wall on Right Spa Wall */}
      <group position={[7.4, 0, -24.0]}>
        <mesh position={[0.68, 2.5, 0]} material={mats.cedarSoffit} receiveShadow>
          <boxGeometry args={[0.14, 4.8, 5.6]} />
        </mesh>
        <mesh position={[-0.25, 0.44, 0]} material={mats.darkWalnut} castShadow={castShadow}>
          <boxGeometry args={[0.75, 0.08, 2.4]} />
        </mesh>
        <mesh position={[-0.25, 0.22, -0.9]} material={mats.bronzeFrame}>
          <boxGeometry args={[0.65, 0.44, 0.08]} />
        </mesh>
        <mesh position={[-0.25, 0.22, 0.9]} material={mats.bronzeFrame}>
          <boxGeometry args={[0.65, 0.44, 0.08]} />
        </mesh>
      </group>

      {/* Portal Bulkhead into Studio & Systems Gallery (z = -31.0, wide 10.8m opening) */}
      <mesh position={[-7.2, 3.0, -31.0]} material={mats.warmPlaster} receiveShadow>
        <boxGeometry args={[3.6, 6.0, 0.45]} />
      </mesh>
      <mesh position={[7.2, 3.0, -31.0]} material={mats.warmPlaster} receiveShadow>
        <boxGeometry args={[3.6, 6.0, 0.45]} />
      </mesh>
      <mesh position={[0, 5.6, -31.0]} material={mats.warmPlaster}>
        <boxGeometry args={[11.2, 0.85, 0.45]} />
      </mesh>

      {/* =====================================================================
          5. INTERIOR ZONE 3 (z = -31..-45): ARCHITECTURAL STUDIO & SYSTEMS HALL
             Frames Scene 06 ApplicationsGallery (z = -38.4..-40.2)
         ===================================================================== */}
      {/* Warm Oak Architectural Studio Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, -38.0]} material={mats.oakFloor} receiveShadow>
        <planeGeometry args={[18.8, 14.5]} />
      </mesh>
      {/* Double-Height Studio Ceiling with Timber Beams */}
      <mesh position={[0, 6.1, -38.0]} material={mats.warmPlaster}>
        <boxGeometry args={[19.0, 0.25, 14.5]} />
      </mesh>
      {[-33.2, -36.4, -39.6, -42.8].map((sz) => (
        <mesh key={sz} position={[0, 5.9, sz]} material={mats.cedarSoffit} castShadow={castShadow}>
          <boxGeometry args={[18.4, 0.16, 0.24]} />
        </mesh>
      ))}

      {/* Studio Flank Walls with Built-In Walnut Wardrobe / Partition Cabinetry */}
      <mesh position={[-9.2, 3.0, -38.0]} material={mats.warmPlaster} receiveShadow>
        <boxGeometry args={[0.5, 6.0, 14.4]} />
      </mesh>
      <mesh position={[9.2, 3.0, -38.0]} material={mats.warmPlaster} receiveShadow>
        <boxGeometry args={[0.5, 6.0, 14.4]} />
      </mesh>
      {[-8.55, 8.55].map((cx) => (
        <group key={cx} position={[cx, 1.85, -38.2]}>
          <mesh material={mats.darkWalnut} castShadow={castShadow} receiveShadow>
            <boxGeometry args={[0.75, 3.7, 7.6]} />
          </mesh>
          <mesh position={[cx < 0 ? 0.39 : -0.39, 0, 0]} material={mats.architecturalGlass}>
            <boxGeometry args={[0.03, 3.4, 7.2]} />
          </mesh>
        </group>
      ))}

      {/* =====================================================================
          6. INTERIOR ZONE 4 (z = -45..-63): PHOTOREALISTIC LUXURY HOUSE
             DOOR GALLERY HALLWAY & SUNLIT REAR LIVING LOUNGE (Scene 07)
             Frames all 5 doors installed at z = -53.94 with individual wall openings
         ===================================================================== */}
      {/* Architectural Portal Transition from Studio Hall (z = -45) */}
      <mesh position={[-7.6, 3.05, -45.0]} material={mats.warmPlaster} receiveShadow>
        <boxGeometry args={[3.4, 6.1, 0.4]} />
      </mesh>
      <mesh position={[7.6, 3.05, -45.0]} material={mats.warmPlaster} receiveShadow>
        <boxGeometry args={[3.4, 6.1, 0.4]} />
      </mesh>
      <mesh position={[0, 5.1, -45.0]} material={mats.warmPlaster}>
        <boxGeometry args={[12.4, 2.04, 0.4]} />
      </mesh>

      {/* Polished Calacatta / Travertine Marble Hallway & Rear Lounge Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.003, -54.0]} material={mats.travertineFloor} receiveShadow>
        <planeGeometry args={[12.8, 18.6]} />
      </mesh>
      {/* Warm Oak Architectural Floor Inlay Strip framing the 5-door gallery */}
      <mesh position={[0, 0.002, -49.5]} rotation={[-Math.PI / 2, 0, 0]} material={mats.oakFloor} receiveShadow>
        <planeGeometry args={[7.4, 5.8]} />
      </mesh>

      {/* Coffered Hallway & Lounge Ceiling (y = 4.08) with Recessed Cove & Downlights */}
      <mesh position={[0, 4.18, -54.0]} material={mats.whiteStucco}>
        <boxGeometry args={[13.2, 0.22, 18.6]} />
      </mesh>
      {/* Warm cedar architectural ceiling beams */}
      {[-47.5, -50.8, -53.94, -57.2, -60.4].map((cz) => (
        <mesh key={cz} position={[0, 4.02, cz]} material={mats.cedarSoffit} castShadow={castShadow}>
          <boxGeometry args={[12.2, 0.12, 0.22]} />
        </mesh>
      ))}
      {/* Recessed warm ceiling downlights positioned cleanly in front of the 5 doors */}
      {[-2.96, -1.48, 0, 1.48, 2.96].map((dx) => (
        <group key={dx} position={[dx, 4.06, -52.1]}>
          <mesh material={mats.bronzeFrame}>
            <cylinderGeometry args={[0.11, 0.11, 0.03, 16]} />
          </mesh>
          <mesh position={[0, -0.012, 0]} material={mats.warmGlow}>
            <cylinderGeometry args={[0.075, 0.075, 0.015, 16]} />
          </mesh>
        </group>
      ))}

      {/* Left Hallway & Lounge Wall (x = -6.0) with Two Large Daylight Picture Windows */}
      <mesh position={[-6.0, 2.05, -46.1]} material={mats.warmPlaster} receiveShadow>
        <boxGeometry args={[0.35, 4.1, 2.2]} />
      </mesh>
      <mesh position={[-6.0, 2.05, -54.0]} material={mats.warmPlaster} receiveShadow>
        <boxGeometry args={[0.35, 4.1, 2.8]} />
      </mesh>
      <mesh position={[-6.0, 2.05, -61.8]} material={mats.warmPlaster} receiveShadow>
        <boxGeometry args={[0.35, 4.1, 2.4]} />
      </mesh>
      {/* Daylight window bays along left wall */}
      {[-49.9, -58.0].map((wz) => (
        <group key={wz} position={[-6.0, 2.05, wz]}>
          <mesh position={[0, 1.92, 0]} material={mats.bronzeFrame}>
            <boxGeometry args={[0.18, 0.28, 5.4]} />
          </mesh>
          <mesh position={[0, -1.85, 0]} material={mats.bronzeFrame}>
            <boxGeometry args={[0.18, 0.42, 5.4]} />
          </mesh>
          {[-1.7, 0, 1.7].map((mz) => (
            <mesh key={mz} position={[0, 0, mz]} material={mats.bronzeFrame}>
              <boxGeometry args={[0.12, 3.6, 0.07]} />
            </mesh>
          ))}
          <mesh material={mats.architecturalGlass}>
            <boxGeometry args={[0.03, 3.55, 5.3]} />
          </mesh>
        </group>
      ))}

      {/* Right Hallway & Lounge Wall (x = +6.0): Plaster + Walnut Paneling + Console Vignette */}
      <mesh position={[6.0, 2.05, -54.0]} material={mats.warmPlaster} receiveShadow>
        <boxGeometry args={[0.35, 4.1, 18.2]} />
      </mesh>
      <mesh position={[5.76, 2.05, -49.2]} material={mats.darkWalnut} receiveShadow>
        <boxGeometry args={[0.12, 3.85, 4.8]} />
      </mesh>
      {/* Hallway travertine console & sculptural vessel on right flank */}
      <group position={[5.35, 0, -49.2]}>
        <mesh position={[0, 0.42, 0]} material={mats.naturalStone} castShadow={castShadow} receiveShadow>
          <boxGeometry args={[0.62, 0.84, 2.1]} />
        </mesh>
        <mesh position={[0, 1.04, -0.35]} material={mats.whiteStucco} castShadow={castShadow}>
          <cylinderGeometry args={[0.13, 0.17, 0.4, 16]} />
        </mesh>
        <mesh position={[0, 0.96, 0.4]} material={mats.bronzeFrame} castShadow={castShadow}>
          <cylinderGeometry args={[0.1, 0.12, 0.24, 16]} />
        </mesh>
      </group>

      {/* =====================================================================
          5-DOOR ARCHITECTURAL FEATURE WALL (z = -53.94)
          Five punched wall openings matching DOORS[0..4] cleanly with zero floating
         ===================================================================== */}
      {/* Solid architectural piers between & flanking the 5 doorways */}
      {[
        { x: -4.835, w: 2.73 },
        { x: -2.225, w: 0.45 },
        { x: -0.75, w: 0.42 },
        { x: 0.75, w: 0.42 },
        { x: 2.225, w: 0.45 },
        { x: 4.835, w: 2.73 },
      ].map((pier, idx) => (
        <group key={idx} position={[pier.x, 0, -53.94]}>
          <mesh position={[0, 2.05, 0]} material={mats.warmPlaster} castShadow={castShadow} receiveShadow>
            <boxGeometry args={[pier.w, 4.1, 0.22]} />
          </mesh>
          {/* Architectural stone baseboard skirting */}
          <mesh position={[0, 0.055, 0]} material={mats.naturalStone} receiveShadow>
            <boxGeometry args={[pier.w + 0.01, 0.11, 0.25]} />
          </mesh>
        </group>
      ))}

      {/* Custom-height wall lintel headers above each of the 5 door frames */}
      {[
        { x: -2.96, w: 1.02, bottomY: 2.49 },
        { x: -1.48, w: 1.04, bottomY: 2.63 },
        { x: 0.0, w: 1.08, bottomY: 2.77 },
        { x: 1.48, w: 1.04, bottomY: 2.63 },
        { x: 2.96, w: 1.02, bottomY: 2.49 },
      ].map((lintel, idx) => {
        const h = 4.1 - lintel.bottomY;
        return (
          <mesh
            key={idx}
            position={[lintel.x, lintel.bottomY + h / 2, -53.94]}
            material={mats.warmPlaster}
            castShadow={castShadow}
            receiveShadow
          >
            <boxGeometry args={[lintel.w, h, 0.22]} />
          </mesh>
        );
      })}

      {/* =====================================================================
          SUNLIT REAR LIVING LOUNGE BEHIND THE 5 DOORS (z = -54.2..-62.8)
          Visible through Door 1/5 vision glass and when Center Door 3 swings open
         ===================================================================== */}
      {/* Full-width rear garden terrace glass wall (z = -62.6) */}
      <group position={[0, 2.05, -62.6]}>
        <mesh position={[-5.1, 0, 0]} material={mats.naturalStone}>
          <boxGeometry args={[1.8, 4.1, 0.35]} />
        </mesh>
        <mesh position={[5.1, 0, 0]} material={mats.naturalStone}>
          <boxGeometry args={[1.8, 4.1, 0.35]} />
        </mesh>
        <mesh position={[0, 1.9, 0]} material={mats.bronzeFrame}>
          <boxGeometry args={[8.6, 0.3, 0.2]} />
        </mesh>
        <mesh position={[0, -1.96, 0]} material={mats.bronzeFrame}>
          <boxGeometry args={[8.6, 0.18, 0.2]} />
        </mesh>
        {[-2.8, 0, 2.8].map((mx) => (
          <mesh key={mx} position={[mx, 0, 0]} material={mats.bronzeFrame}>
            <boxGeometry args={[0.07, 3.85, 0.14]} />
          </mesh>
        ))}
        <mesh material={mats.architecturalGlass}>
          <boxGeometry args={[8.4, 3.7, 0.03]} />
        </mesh>
      </group>

      {/* Background Lounge Area Rug & Designer Furnishings (clear of center doorway walk path) */}
      <mesh position={[0, 0.008, -59.0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.rugFabric} receiveShadow>
        <planeGeometry args={[6.8, 4.2]} />
      </mesh>
      {/* Left Rear Lounge: Bouclé Armchair & Travertine Side Table */}
      <group position={[-3.3, 0, -58.6]} rotation={[0, 0.45, 0]}>
        <mesh position={[0, 0.26, 0]} material={mats.linenFabric} castShadow={castShadow} receiveShadow>
          <boxGeometry args={[0.92, 0.48, 0.88]} />
        </mesh>
        <mesh position={[0, 0.56, -0.34]} material={mats.linenFabric} castShadow={castShadow}>
          <boxGeometry args={[0.92, 0.52, 0.2]} />
        </mesh>
        <mesh position={[0.95, 0.25, 0.1]} material={mats.naturalStone} castShadow={castShadow}>
          <cylinderGeometry args={[0.32, 0.28, 0.5, 16]} />
        </mesh>
      </group>
      {/* Right Rear Lounge: Walnut Sideboard, Sculptural Vase & Indoor Olive Planter */}
      <group position={[3.5, 0, -58.8]} rotation={[0, -0.35, 0]}>
        <mesh position={[0, 0.38, 0]} material={mats.darkWalnut} castShadow={castShadow} receiveShadow>
          <boxGeometry args={[1.95, 0.74, 0.62]} />
        </mesh>
        <mesh position={[-0.35, 0.94, 0]} material={mats.whiteStucco} castShadow={castShadow}>
          <cylinderGeometry args={[0.14, 0.18, 0.38, 16]} />
        </mesh>
      </group>
      <group position={[2.2, 0, -60.6]}>
        <mesh position={[0, 0.28, 0]} material={mats.naturalStone} castShadow={castShadow}>
          <cylinderGeometry args={[0.32, 0.26, 0.56, 16]} />
        </mesh>
        <ArchitecturalTree position={[0, 0.42, 0]} scale={0.58} variant="olive" canopyMat={mats.canopyA} altCanopyMat={mats.canopyB} trunkMat={mats.bark} castShadow={castShadow} />
      </group>
    </group>
  );
}
