import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { APPLICATIONS } from '../data/scenes';
import { soundEngine } from '../audio/soundEngine';
import { getProceduralTextures } from './textures';
import { InteractiveBuildingRig } from './InteractiveBuildingRig';
import type { ApplicationSpec } from '../types/scene';
import type { TaitonMaterialSet } from './materials';

interface ApplicationsGalleryProps {
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  selectedApp: ApplicationSpec | null;
  onSelectApp: (app: ApplicationSpec) => void;
  isMobile: boolean;
  isDraggingObjectRef?: React.MutableRefObject<boolean>;
}

interface GalleryMaterials {
  goldFrame: THREE.MeshPhysicalMaterial;
  goldAnodizedExtrusion: THREE.MeshStandardMaterial;
  silverCutEnd: THREE.MeshStandardMaterial;
  satinChrome: THREE.MeshPhysicalMaterial;
  blackFrame: THREE.MeshPhysicalMaterial;
  clearGlass: THREE.MeshPhysicalMaterial;
  smokedGlass: THREE.MeshPhysicalMaterial;
  stoneBase: THREE.MeshStandardMaterial;
}

function createWardrobeProfileGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.34, -0.25);
  shape.lineTo(-0.34, -0.175);
  shape.lineTo(-0.315, -0.175);
  shape.lineTo(-0.315, -0.22);
  shape.lineTo(0.145, -0.28);
  shape.lineTo(0.145, -0.305);
  shape.lineTo(0.185, -0.305);
  shape.lineTo(0.185, -0.015);
  shape.lineTo(0.165, -0.01);
  shape.bezierCurveTo(0.16, 0.21, 0.01, 0.34, -0.33, 0.34);
  shape.lineTo(-0.33, 0.314);
  shape.bezierCurveTo(-0.08, 0.31, -0.01, 0.17, -0.135, 0.085);
  shape.lineTo(-0.325, 0.085);
  shape.lineTo(-0.325, 0.055);
  shape.lineTo(-0.27, 0.055);
  shape.lineTo(-0.255, 0.042);
  shape.lineTo(-0.175, 0.042);
  shape.lineTo(-0.175, -0.228);
  shape.lineTo(-0.34, -0.25);
  shape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-0.138, -0.222);
  hole.lineTo(0.145, -0.256);
  hole.lineTo(0.145, -0.028);
  hole.lineTo(0.115, -0.028);
  hole.lineTo(0.115, -0.004);
  hole.lineTo(0.142, 0.002);
  hole.bezierCurveTo(0.125, 0.16, 0.035, 0.255, -0.095, 0.27);
  hole.bezierCurveTo(-0.02, 0.18, -0.03, 0.085, -0.138, 0.055);
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.35,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.0025,
    bevelSegments: 2,
    curveSegments: 20,
    steps: 1,
  });
  geo.translate(0, 0, -0.675);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Full-scale 4-leaf accordion bi-fold glass wall installed into the Sliding-Folding Villa.
 */
function SlidingFoldingInstallation({ gm }: { gm: GalleryMaterials }) {
  const leafWidth = 0.85;
  const leafHeight = 3.15;
  const foldAngle = 0.62;
  const stepX = leafWidth * Math.cos(foldAngle);

  const leaves = [
    { cx: -1.6 + stepX * 0.5, rotY: -foldAngle },
    { cx: -1.6 + stepX * 1.5, rotY: foldAngle },
    { cx: -1.6 + stepX * 2.5, rotY: -foldAngle },
    { cx: -1.6 + stepX * 3.5, rotY: foldAngle },
  ];

  return (
    <group>
      {/* Top structural track & floor threshold */}
      <mesh position={[0, 3.24, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[4.4, 0.09, 0.14]} />
      </mesh>
      <mesh position={[-2.16, 1.62, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[0.08, 3.24, 0.12]} />
      </mesh>
      <mesh position={[2.16, 1.62, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[0.08, 3.24, 0.12]} />
      </mesh>
      <mesh position={[0, 0.02, 0]} material={gm.blackFrame} receiveShadow>
        <boxGeometry args={[4.4, 0.04, 0.11]} />
      </mesh>

      {leaves.map((leaf, idx) => (
        <group key={idx} position={[leaf.cx, 1.62, 0]} rotation={[0, leaf.rotY, 0]}>
          <mesh position={[0, leafHeight / 2 - 0.03, 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[leafWidth, 0.055, 0.048]} />
          </mesh>
          <mesh position={[0, -(leafHeight / 2 - 0.03), 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[leafWidth, 0.055, 0.048]} />
          </mesh>
          <mesh position={[-(leafWidth / 2 - 0.025), 0, 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[0.05, leafHeight, 0.048]} />
          </mesh>
          <mesh position={[leafWidth / 2 - 0.025, 0, 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[0.05, leafHeight, 0.048]} />
          </mesh>
          <mesh material={gm.clearGlass}>
            <boxGeometry args={[leafWidth - 0.08, leafHeight - 0.09, 0.016]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Full-scale Commercial Acoustic Office Partition Wall + Double Entrance Doors.
 */
function OfficePartitionInstallation({ gm }: { gm: GalleryMaterials }) {
  const doorH = 2.65;
  const totalH = 3.35;

  return (
    <group>
      <mesh position={[-2.2, totalH / 2, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[0.08, totalH, 0.11]} />
      </mesh>
      <mesh position={[2.2, totalH / 2, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[0.08, totalH, 0.11]} />
      </mesh>
      <mesh position={[-1.08, totalH / 2, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[0.06, totalH, 0.11]} />
      </mesh>
      <mesh position={[1.08, totalH / 2, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[0.06, totalH, 0.11]} />
      </mesh>
      <mesh position={[0, doorH + 0.04, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[4.48, 0.08, 0.12]} />
      </mesh>
      <mesh position={[0, totalH, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[4.48, 0.08, 0.12]} />
      </mesh>

      {/* Upper acoustic glass transom + sidelights */}
      <mesh position={[0, 3.02, 0]} material={gm.clearGlass}>
        <boxGeometry args={[4.3, 0.62, 0.024]} />
      </mesh>
      {[-1.64, 1.64].map((sx) => (
        <mesh key={sx} position={[sx, doorH / 2, 0]} material={gm.clearGlass}>
          <boxGeometry args={[1.04, doorH - 0.04, 0.024]} />
        </mesh>
      ))}

      {/* Twin double acoustic entrance leaves */}
      {[-0.51, 0.51].map((dx, idx) => (
        <group key={idx} position={[dx, doorH / 2, 0]}>
          <mesh position={[0, doorH / 2 - 0.04, 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[0.98, 0.08, 0.08]} />
          </mesh>
          <mesh position={[0, -(doorH / 2 - 0.04), 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[0.98, 0.08, 0.08]} />
          </mesh>
          <mesh position={[-0.45, 0, 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[0.08, doorH, 0.08]} />
          </mesh>
          <mesh position={[0.45, 0, 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[0.08, doorH, 0.08]} />
          </mesh>
          <mesh material={gm.clearGlass}>
            <boxGeometry args={[0.82, doorH - 0.16, 0.02]} />
          </mesh>
        </group>
      ))}

      {/* Stainless architectural C-handles */}
      {[-0.1, 0.1].map((hx) => (
        <mesh key={hx} position={[hx, 1.28, 0.08]} material={gm.satinChrome} castShadow>
          <cylinderGeometry args={[0.018, 0.018, 0.72, 14]} />
        </mesh>
      ))}
    </group>
  );
}

function BuildingHotspotTag({
  app,
  position,
  visible,
  isSelected,
  onSelect,
}: {
  app: ApplicationSpec;
  position: [number, number, number];
  visible: boolean;
  isSelected: boolean;
  onSelect: (app: ApplicationSpec) => void;
}) {
  const [hovered, setHovered] = useState(false);

  if (!visible) return null;

  return (
    <Html position={position} center distanceFactor={15}>
      <button
        type="button"
        aria-label={`Inspect ${app.code} ${app.name}`}
        onClick={(e) => {
          e.stopPropagation();
          soundEngine.playSelectCue();
          onSelect(app);
        }}
        onMouseEnter={() => {
          setHovered(true);
          soundEngine.playHoverCue();
        }}
        onMouseLeave={() => setHovered(false)}
        className={`cursor-pointer whitespace-nowrap rounded-sm border px-3 py-1.5 text-center shadow-[0_10px_24px_-6px_rgba(20,54,125,0.2)] backdrop-blur-md transition-all ${
          isSelected || hovered
            ? 'border-[#14367D] bg-[#EAF6FF] -translate-y-0.5'
            : 'border-[#D5E8F5] bg-[#FFFFFF]/95'
        }`}
      >
        <div className="font-mono text-[9px] font-medium tracking-[0.22em] text-[#14367D]">
          {app.code}
        </div>
        <div className="font-sans text-[11px] font-semibold tracking-[0.06em] text-[#172B3A]">
          {app.name}
        </div>
      </button>
    </Html>
  );
}

/**
 * Scene 06: Three Separate Architectural Product Buildings along the TAITON Campus:
 * - [16, 0, -102]  Sliding & Folding Systems Glass Villa (SYS-01)
 * - [-15, 0, -124] Commercial Office Partitions Tower (SYS-03)
 * - [15, 0, -146]  Luxury Bedroom & Wardrobe Residence (SYS-04 & SYS-05)
 */
export function ApplicationsGallery({
  materials,
  scrollProgressRef,
  selectedApp,
  onSelectApp,
  isMobile,
  isDraggingObjectRef,
}: ApplicationsGalleryProps) {
  const galleryRootRef = useRef<THREE.Group>(null);
  const [tagsVisible, setTagsVisible] = useState(false);
  const wardrobeProfileGeo = useMemo(() => createWardrobeProfileGeometry(), []);

  const galleryMaterials = useMemo<GalleryMaterials>(() => {
    const textures = getProceduralTextures();

    const goldFrame = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#D8A952'),
      emissive: new THREE.Color('#3F2C09'),
      emissiveIntensity: 0.22,
      metalness: 0.78,
      roughness: 0.22,
      clearcoat: 0.5,
      envMapIntensity: 2.2,
    });

    const goldAnodizedExtrusion = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E3B864'),
      emissive: new THREE.Color('#5C400D'),
      emissiveIntensity: 0.25,
      roughnessMap: textures.brushedRoughness,
      bumpMap: textures.brushedBump,
      bumpScale: 0.002,
      metalness: 0.72,
      roughness: 0.24,
      envMapIntensity: 2.3,
    });

    const silverCutEnd = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#F2F6FA'),
      metalness: 0.68,
      roughness: 0.22,
      envMapIntensity: 2.2,
    });

    const satinChrome = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#EDF2F7'),
      metalness: 0.72,
      roughness: 0.18,
      clearcoat: 0.65,
      envMapIntensity: 2.3,
    });

    return {
      goldFrame,
      goldAnodizedExtrusion,
      silverCutEnd,
      satinChrome,
      blackFrame: materials.blackChrome,
      clearGlass: materials.clearGlass,
      smokedGlass: materials.smokedGlass,
      stoneBase: materials.architecturalStone,
    };
  }, [materials]);

  const bldgMats = useMemo(
    () => ({
      plaster: new THREE.MeshStandardMaterial({ color: '#F1EDE6', roughness: 0.76 }),
      warmConcrete: new THREE.MeshStandardMaterial({ color: '#D7CFC3', roughness: 0.74 }),
      oak: new THREE.MeshStandardMaterial({ color: '#BA946C', roughness: 0.52 }),
      walnut: new THREE.MeshStandardMaterial({ color: '#583C28', roughness: 0.5 }),
      cedar: new THREE.MeshStandardMaterial({ color: '#8E5B37', roughness: 0.58 }),
      linen: new THREE.MeshStandardMaterial({ color: '#EAE3D8', roughness: 0.9 }),
      charcoalDesk: new THREE.MeshStandardMaterial({ color: '#292F38', roughness: 0.45, metalness: 0.2 }),
      ledGlow: new THREE.MeshBasicMaterial({ color: '#FFE7BD' }),
      coolLed: new THREE.MeshBasicMaterial({ color: '#EFF6FC' }),
    }),
    []
  );

  useEffect(() => {
    return () => {
      wardrobeProfileGeo.dispose();
      galleryMaterials.goldFrame.dispose();
      galleryMaterials.goldAnodizedExtrusion.dispose();
      galleryMaterials.silverCutEnd.dispose();
      galleryMaterials.satinChrome.dispose();
      Object.values(bldgMats).forEach((m) => m.dispose());
    };
  }, [wardrobeProfileGeo, galleryMaterials, bldgMats]);

  useFrame(() => {
    const p = scrollProgressRef.current;
    const isVis = p >= 0.66 && p <= 0.92;
    if (galleryRootRef.current) {
      galleryRootRef.current.visible = isVis;
    }
    const showTags = p >= 0.71 && p <= 0.89;
    if (showTags !== tagsVisible) {
      setTagsVisible(showTags);
    }
  });

  const sysSliding = APPLICATIONS[0];
  const sysOffice = APPLICATIONS[2];
  const sysPtDoor = APPLICATIONS[3];
  const sysWardrobe = APPLICATIONS[4];
  const castShadow = !isMobile;

  return (
    <group ref={galleryRootRef}>
      {/* =====================================================================
          BUILDING 4A: SLIDING & FOLDING SYSTEMS VILLA ([16, 0, -102])
         ===================================================================== */}
      <InteractiveBuildingRig
        position={[16, 0, -102]}
        initialYaw={-0.36}
        isDraggingObjectRef={isDraggingObjectRef}
      >
        <pointLight position={[0, 3.6, 1.5]} intensity={20} distance={14} decay={2} color="#FFF3E0" />
        {/* Stone terrace plinth & oak pavilion floor */}
        <mesh position={[0, 0.05, 0]} receiveShadow material={bldgMats.warmConcrete}>
          <boxGeometry args={[11.6, 0.12, 9.2]} />
        </mesh>
        <mesh position={[0, 0.12, -0.4]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={bldgMats.oak}>
          <planeGeometry args={[10.4, 7.6]} />
        </mesh>
        {/* Cantilevered Roof & Cedar Soffit */}
        <mesh position={[0, 4.05, 0]} castShadow={castShadow} material={bldgMats.plaster}>
          <boxGeometry args={[11.8, 0.36, 9.4]} />
        </mesh>
        <mesh position={[0, 3.84, 0]} material={bldgMats.cedar}>
          <boxGeometry args={[11.2, 0.08, 8.8]} />
        </mesh>
        {/* Side & Rear Architectural Walls */}
        <mesh position={[-5.3, 2.0, -0.4]} material={bldgMats.plaster} receiveShadow>
          <boxGeometry args={[0.35, 3.8, 7.8]} />
        </mesh>
        <mesh position={[5.3, 2.0, -0.4]} material={bldgMats.plaster} receiveShadow>
          <boxGeometry args={[0.35, 3.8, 7.8]} />
        </mesh>
        <mesh position={[0, 2.0, -4.1]} material={bldgMats.warmConcrete} receiveShadow>
          <boxGeometry args={[10.8, 3.8, 0.35]} />
        </mesh>
        {/* Interior Modern Dining Table */}
        <mesh position={[0.4, 0.78, -2.0]} material={bldgMats.walnut} castShadow={castShadow}>
          <boxGeometry args={[2.4, 0.08, 1.15]} />
        </mesh>
        <mesh position={[0.4, 0.4, -2.0]} material={galleryMaterials.blackFrame}>
          <boxGeometry args={[1.4, 0.72, 0.5]} />
        </mesh>

        {/* Full-Scale 4-Leaf Bi-Fold Glass System across Front Pavilion Opening */}
        <group
          position={[0, 0.12, 2.2]}
          onClick={(e) => {
            e.stopPropagation();
            soundEngine.playSelectCue();
            onSelectApp(sysSliding);
          }}
        >
          <SlidingFoldingInstallation gm={galleryMaterials} />
        </group>

        <BuildingHotspotTag
          app={sysSliding}
          position={[0, 4.75, 2.4]}
          visible={tagsVisible}
          isSelected={selectedApp?.id === sysSliding.id}
          onSelect={onSelectApp}
        />
      </InteractiveBuildingRig>

      {/* =====================================================================
          BUILDING 4B: COMMERCIAL OFFICE PARTITIONS TOWER ([-15, 0, -124])
         ===================================================================== */}
      <InteractiveBuildingRig
        position={[-15, 0, -124]}
        initialYaw={0.34}
        isDraggingObjectRef={isDraggingObjectRef}
      >
        <pointLight position={[0, 4.2, 1.5]} intensity={22} distance={15} decay={2} color="#F2F7FC" />
        {/* Commercial Granite Plaza Base & Interior Stone Floor */}
        <mesh position={[0, 0.06, 0]} receiveShadow material={galleryMaterials.stoneBase}>
          <boxGeometry args={[12.6, 0.14, 9.8]} />
        </mesh>
        <mesh position={[0, 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={bldgMats.plaster}>
          <planeGeometry args={[11.6, 8.8]} />
        </mesh>
        {/* Upper Commercial Curtain-Wall Floor & Roof Parapet */}
        <mesh position={[0, 3.85, 0]} material={bldgMats.charcoalDesk} castShadow={castShadow}>
          <boxGeometry args={[12.4, 0.28, 9.6]} />
        </mesh>
        <mesh position={[0, 5.35, 0]} material={bldgMats.plaster} castShadow={castShadow}>
          <boxGeometry args={[12.4, 0.36, 9.6]} />
        </mesh>
        {/* Structural Columns & Rear Executive Wall */}
        {[-5.6, 5.6].map((cx) => (
          <mesh key={cx} position={[cx, 2.7, 4.2]} material={bldgMats.charcoalDesk} castShadow={castShadow}>
            <boxGeometry args={[0.35, 5.2, 0.35]} />
          </mesh>
        ))}
        <mesh position={[-5.7, 2.7, -0.2]} material={bldgMats.plaster}>
          <boxGeometry args={[0.32, 5.1, 8.8]} />
        </mesh>
        <mesh position={[5.7, 2.7, -0.2]} material={bldgMats.plaster}>
          <boxGeometry args={[0.32, 5.1, 8.8]} />
        </mesh>
        <mesh position={[0, 2.7, -4.4]} material={bldgMats.warmConcrete}>
          <boxGeometry args={[11.6, 5.1, 0.32]} />
        </mesh>
        {/* Linear Ceiling Light Strips */}
        <mesh position={[0, 3.68, -1.6]} material={bldgMats.coolLed}>
          <boxGeometry args={[5.4, 0.04, 0.18]} />
        </mesh>
        {/* Executive Conference Table & Chairs inside Office */}
        <mesh position={[0, 0.82, -2.0]} material={bldgMats.walnut} castShadow={castShadow}>
          <boxGeometry args={[3.4, 0.08, 1.35]} />
        </mesh>
        <mesh position={[0, 0.44, -2.0]} material={galleryMaterials.blackFrame}>
          <boxGeometry args={[1.8, 0.72, 0.55]} />
        </mesh>
        {[-1.1, 0, 1.1].map((cx) => (
          <mesh key={cx} position={[cx, 0.55, -2.95]} material={bldgMats.charcoalDesk}>
            <boxGeometry args={[0.52, 0.82, 0.5]} />
          </mesh>
        ))}

        {/* Acoustic Double-Glazed Office Partition System */}
        <group
          position={[0, 0.14, 1.6]}
          onClick={(e) => {
            e.stopPropagation();
            soundEngine.playSelectCue();
            onSelectApp(sysOffice);
          }}
        >
          <OfficePartitionInstallation gm={galleryMaterials} />
        </group>

        <BuildingHotspotTag
          app={sysOffice}
          position={[0, 4.45, 2.2]}
          visible={tagsVisible}
          isSelected={selectedApp?.id === sysOffice.id}
          onSelect={onSelectApp}
        />
      </InteractiveBuildingRig>

      {/* =====================================================================
          BUILDING 4C: LUXURY BEDROOM & WARDROBE RESIDENCE ([15, 0, -146])
         ===================================================================== */}
      <InteractiveBuildingRig
        position={[15, 0, -146]}
        initialYaw={-0.36}
        isDraggingObjectRef={isDraggingObjectRef}
      >
        <pointLight position={[0, 3.5, 1.5]} intensity={22} distance={14} decay={2} color="#FFF0D8" />
        {/* Residence Stone Plinth & Warm Oak Bedroom Floor */}
        <mesh position={[0, 0.05, 0]} receiveShadow material={bldgMats.warmConcrete}>
          <boxGeometry args={[11.8, 0.12, 9.4]} />
        </mesh>
        <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={bldgMats.oak}>
          <planeGeometry args={[10.8, 8.4]} />
        </mesh>
        {/* Architectural Roof & Warm Cedar Ceiling */}
        <mesh position={[0, 4.05, 0]} castShadow={castShadow} material={bldgMats.plaster}>
          <boxGeometry args={[12.0, 0.34, 9.6]} />
        </mesh>
        <mesh position={[0, 3.85, 0]} material={bldgMats.cedar}>
          <boxGeometry args={[11.4, 0.08, 9.0]} />
        </mesh>
        {/* Bedroom Plaster Walls */}
        <mesh position={[-5.4, 2.0, 0]} material={bldgMats.plaster}>
          <boxGeometry args={[0.35, 3.8, 8.6]} />
        </mesh>
        <mesh position={[0, 2.0, -4.2]} material={bldgMats.warmConcrete}>
          <boxGeometry args={[11.0, 3.8, 0.35]} />
        </mesh>

        {/* King Platform Bed & Upholstered Headboard (Left Bedroom Zone) */}
        <group position={[-2.6, 0.12, -1.6]}>
          <mesh position={[0, 0.65, -2.1]} material={bldgMats.walnut} castShadow={castShadow}>
            <boxGeometry args={[3.2, 1.3, 0.16]} />
          </mesh>
          <mesh position={[0, 0.24, -0.7]} material={bldgMats.linen} castShadow={castShadow}>
            <boxGeometry args={[2.25, 0.42, 2.55]} />
          </mesh>
          <mesh position={[0, 0.48, -1.55]} material={bldgMats.plaster}>
            <boxGeometry args={[1.9, 0.18, 0.55]} />
          </mesh>
        </group>

        {/* Full-Height Smoked Glass Wardrobe System with 2700K LED Vertical Stiles (SYS-05) */}
        <group
          position={[2.3, 0.12, -3.3]}
          onClick={(e) => {
            e.stopPropagation();
            soundEngine.playSelectCue();
            onSelectApp(sysWardrobe);
          }}
        >
          {/* Wardrobe carcass */}
          <mesh position={[0, 1.7, -0.36]} material={bldgMats.walnut}>
            <boxGeometry args={[3.8, 3.35, 0.08]} />
          </mesh>
          {[0.8, 1.65, 2.5].map((sy) => (
            <mesh key={sy} position={[0, sy, 0]} material={bldgMats.oak}>
              <boxGeometry args={[3.65, 0.04, 0.65]} />
            </mesh>
          ))}
          {/* 4 Smoked Glass Wardrobe Doors with Illuminated Champagne Frames */}
          {[-1.35, -0.45, 0.45, 1.35].map((wx, idx) => (
            <group key={idx} position={[wx, 1.68, 0.36]}>
              <mesh material={galleryMaterials.smokedGlass}>
                <boxGeometry args={[0.84, 3.25, 0.024]} />
              </mesh>
              <mesh position={[-0.43, 0, 0]} material={galleryMaterials.blackFrame}>
                <boxGeometry args={[0.045, 3.32, 0.045]} />
              </mesh>
              <mesh position={[0.43, 0, 0]} material={galleryMaterials.blackFrame}>
                <boxGeometry args={[0.045, 3.32, 0.045]} />
              </mesh>
              <mesh position={[-0.38, 0, -0.02]} material={bldgMats.ledGlow}>
                <boxGeometry args={[0.018, 3.15, 0.015]} />
              </mesh>
            </group>
          ))}
          {/* Foreground Wardrobe J-Pull Profile Cutaway Sample on Dressing Island */}
          <group position={[0, 0.86, 1.55]} rotation={[-0.08, -0.7, 0.04]} scale={0.7}>
            <mesh
              geometry={wardrobeProfileGeo}
              material={[galleryMaterials.silverCutEnd, galleryMaterials.goldAnodizedExtrusion]}
              castShadow
            />
          </group>
          <mesh position={[0, 0.36, 1.55]} material={bldgMats.warmConcrete} castShadow={castShadow}>
            <boxGeometry args={[1.6, 0.7, 0.9]} />
          </mesh>
        </group>

        {/* PT-DOOR Black-Framed Concealed Pivot Door at Dressing Suite Entrance (SYS-04) */}
        <group
          position={[0.4, 0.12, 1.9]}
          onClick={(e) => {
            e.stopPropagation();
            soundEngine.playSelectCue();
            onSelectApp(sysPtDoor);
          }}
        >
          <mesh position={[-0.78, 1.65, 0]} material={galleryMaterials.blackFrame} castShadow>
            <boxGeometry args={[0.1, 3.3, 0.12]} />
          </mesh>
          <mesh position={[0.78, 1.65, 0]} material={galleryMaterials.blackFrame} castShadow>
            <boxGeometry args={[0.1, 3.3, 0.12]} />
          </mesh>
          <mesh position={[0, 3.25, 0]} material={galleryMaterials.blackFrame} castShadow>
            <boxGeometry args={[1.66, 0.12, 0.12]} />
          </mesh>
          {/* Pivoted glass door leaf */}
          <group position={[0.68, 0, 0]} rotation={[0, 0.95, 0]}>
            <group position={[-0.64, 1.6, 0]}>
              <mesh position={[0, 1.56, 0]} material={galleryMaterials.blackFrame}>
                <boxGeometry args={[1.28, 0.06, 0.06]} />
              </mesh>
              <mesh position={[0, -1.56, 0]} material={galleryMaterials.blackFrame}>
                <boxGeometry args={[1.28, 0.06, 0.06]} />
              </mesh>
              <mesh position={[-0.61, 0, 0]} material={galleryMaterials.blackFrame}>
                <boxGeometry args={[0.06, 3.18, 0.06]} />
              </mesh>
              <mesh position={[0.61, 0, 0]} material={galleryMaterials.blackFrame}>
                <boxGeometry args={[0.06, 3.18, 0.06]} />
              </mesh>
              <mesh material={galleryMaterials.clearGlass}>
                <boxGeometry args={[1.16, 3.06, 0.02]} />
              </mesh>
            </group>
          </group>
        </group>

        <BuildingHotspotTag
          app={sysPtDoor}
          position={[0.2, 4.45, 2.0]}
          visible={tagsVisible}
          isSelected={selectedApp?.id === sysPtDoor.id}
          onSelect={onSelectApp}
        />
        <BuildingHotspotTag
          app={sysWardrobe}
          position={[2.9, 4.45, -1.6]}
          visible={tagsVisible}
          isSelected={selectedApp?.id === sysWardrobe.id}
          onSelect={onSelectApp}
        />
      </InteractiveBuildingRig>
    </group>
  );
}
