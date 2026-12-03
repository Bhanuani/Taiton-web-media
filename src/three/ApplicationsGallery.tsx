import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { APPLICATIONS } from '../data/scenes';
import { soundEngine } from '../audio/soundEngine';
import { getProceduralTextures } from './textures';
import type { ApplicationSpec } from '../types/scene';
import type { TaitonMaterialSet } from './materials';

interface ApplicationsGalleryProps {
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  selectedApp: ApplicationSpec | null;
  onSelectApp: (app: ApplicationSpec) => void;
  isMobile: boolean;
}

interface GalleryMaterials {
  goldFrame: THREE.MeshPhysicalMaterial;
  goldAnodizedExtrusion: THREE.MeshStandardMaterial;
  silverCutEnd: THREE.MeshStandardMaterial;
  satinChrome: THREE.MeshPhysicalMaterial;
  blackFrame: THREE.MeshPhysicalMaterial;
  clearGlass: THREE.MeshPhysicalMaterial;
  stoneBase: THREE.MeshStandardMaterial;
}

function createWardrobeProfileGeometry(): THREE.ExtrudeGeometry {
  // Custom J-pull curved gold wardrobe handle profile cross-section matching Reference Image 5
  const shape = new THREE.Shape();

  // Outer perimeter (counter-clockwise)
  shape.moveTo(-0.34, -0.25);
  shape.lineTo(-0.34, -0.175);
  shape.lineTo(-0.315, -0.175);
  shape.lineTo(-0.315, -0.22);
  shape.lineTo(0.145, -0.28);
  shape.lineTo(0.145, -0.305);
  shape.lineTo(0.185, -0.305);

  // Outer right vertical flank + internal step rib transition -> sweeping curved hood
  shape.lineTo(0.185, -0.015);
  shape.lineTo(0.165, -0.01);
  // Generous convex quarter-arch curve sweeping from bottom-right up to top-left overhang
  shape.bezierCurveTo(0.16, 0.21, 0.01, 0.34, -0.33, 0.34);

  // Curved overhanging finger-pull lip tip
  shape.lineTo(-0.33, 0.314);
  // Inner concave sweep beneath top lip back toward central web
  shape.bezierCurveTo(-0.08, 0.31, -0.01, 0.17, -0.135, 0.085);

  // Middle horizontal finger-grip shelf with slim ridge under-lip
  shape.lineTo(-0.325, 0.085);
  shape.lineTo(-0.325, 0.055);
  shape.lineTo(-0.27, 0.055);
  shape.lineTo(-0.255, 0.042);
  shape.lineTo(-0.175, 0.042);

  // Drop down vertical interior left rib to base floor
  shape.lineTo(-0.175, -0.228);
  shape.lineTo(-0.34, -0.25);
  shape.closePath();

  // Enclosed hollow internal trapezoidal/curved chamber (clockwise winding)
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
 * SYS-01: Black aluminium bi-fold / sliding-folding glass doors (Reference Image 1)
 */
function SlidingFoldingModel({ gm }: { gm: GalleryMaterials }) {
  const leafWidth = 0.255;
  const leafHeight = 1.66;
  const foldAngle = 0.72; // ~41° concertina accordion fold along left opening
  const stepX = leafWidth * Math.cos(foldAngle);

  const leaves = [
    { cx: -0.66 + stepX * 0.5, cz: 0, rotY: -foldAngle },
    { cx: -0.66 + stepX * 1.5, cz: 0, rotY: foldAngle },
    { cx: -0.66 + stepX * 2.5, cz: 0, rotY: -foldAngle },
    { cx: -0.66 + stepX * 3.5, cz: 0, rotY: foldAngle },
  ];

  return (
    <group>
      {/* Top horizontal track header */}
      <mesh position={[0, 1.72, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[1.44, 0.044, 0.085]} />
      </mesh>
      {/* Left & Right slim perimeter jambs */}
      <mesh position={[-0.695, 0.86, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[0.04, 1.7, 0.075]} />
      </mesh>
      <mesh position={[0.695, 0.86, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[0.04, 1.7, 0.075]} />
      </mesh>
      {/* Low-profile bottom threshold sill track */}
      <mesh position={[0, 0.012, 0]} material={gm.blackFrame} receiveShadow>
        <boxGeometry args={[1.44, 0.02, 0.07]} />
      </mesh>

      {/* 4 Accordion-Folded Black-Framed Glass Door Leaves */}
      {leaves.map((leaf, idx) => (
        <group key={idx} position={[leaf.cx, 0.86, leaf.cz]} rotation={[0, leaf.rotY, 0]}>
          {/* Top & bottom leaf rails */}
          <mesh position={[0, leafHeight / 2 - 0.015, 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[leafWidth, 0.028, 0.024]} />
          </mesh>
          <mesh position={[0, -(leafHeight / 2 - 0.015), 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[leafWidth, 0.028, 0.024]} />
          </mesh>
          {/* Left & right slim vertical leaf stiles */}
          <mesh position={[-(leafWidth / 2 - 0.012), 0, 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[0.024, leafHeight, 0.024]} />
          </mesh>
          <mesh position={[leafWidth / 2 - 0.012, 0, 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[0.024, leafHeight, 0.024]} />
          </mesh>
          {/* Clear tempered glass pane */}
          <mesh material={gm.clearGlass}>
            <boxGeometry args={[leafWidth - 0.036, leafHeight - 0.042, 0.008]} />
          </mesh>
          {/* Slim vertical folding hinge knuckles along seam */}
          {[0.58, -0.58].map((hy) => (
            <mesh key={hy} position={[leafWidth / 2, hy, 0]} material={gm.blackFrame}>
              <cylinderGeometry args={[0.007, 0.007, 0.045, 10]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/**
 * SYS-02: Brushed gold-framed corner glass shower enclosure (Reference Image 2)
 */
function ShowerEnclosureModel({ gm }: { gm: GalleryMaterials }) {
  const W = 1.24;
  const D = 0.84;
  const H = 1.74;

  return (
    <group>
      {/* Honed dark marble shower tray plinth */}
      <mesh position={[0, 0.028, 0]} material={gm.stoneBase} receiveShadow castShadow>
        <boxGeometry args={[W + 0.04, 0.056, D + 0.04]} />
      </mesh>

      {/* Gold bottom perimeter curb rails */}
      <mesh position={[0, 0.064, D / 2]} material={gm.goldFrame} castShadow>
        <boxGeometry args={[W + 0.02, 0.026, 0.032]} />
      </mesh>
      <mesh position={[W / 2, 0.064, 0]} material={gm.goldFrame} castShadow>
        <boxGeometry args={[0.032, 0.026, D + 0.02]} />
      </mesh>

      {/* Brushed Gold Vertical Corner & Perimeter Channels */}
      {[
        [-W / 2, D / 2],
        [W / 2, D / 2],
        [W / 2, -D / 2],
      ].map(([cx, cz], idx) => (
        <mesh key={idx} position={[cx, H / 2 + 0.04, cz]} material={gm.goldFrame} castShadow>
          <boxGeometry args={[0.038, H, 0.038]} />
        </mesh>
      ))}

      {/* Prominent Brushed Gold Upper Header Track Beam (front + right) */}
      <mesh position={[0, H + 0.035, D / 2]} material={gm.goldFrame} castShadow>
        <boxGeometry args={[W + 0.05, 0.062, 0.052]} />
      </mesh>
      <mesh position={[W / 2, H + 0.035, 0]} material={gm.goldFrame} castShadow>
        <boxGeometry args={[0.052, 0.062, D + 0.05]} />
      </mesh>

      {/* Gold Top Support Clamp Blocks */}
      {[-0.24, W / 2 - 0.02].map((bx) => (
        <mesh key={bx} position={[bx, H + 0.025, D / 2 + 0.008]} material={gm.goldFrame} castShadow>
          <boxGeometry args={[0.075, 0.095, 0.065]} />
        </mesh>
      ))}

      {/* Clear Tempered Front Fixed + Door Panels + Right Return Panel */}
      <mesh position={[-0.41, H / 2 + 0.04, D / 2]} material={gm.clearGlass}>
        <boxGeometry args={[0.38, H - 0.06, 0.012]} />
      </mesh>
      <mesh position={[0.21, H / 2 + 0.04, D / 2]} material={gm.clearGlass}>
        <boxGeometry args={[0.8, H - 0.06, 0.012]} />
      </mesh>
      <mesh position={[W / 2, H / 2 + 0.04, 0]} material={gm.clearGlass}>
        <boxGeometry args={[0.012, H - 0.06, D - 0.04]} />
      </mesh>

      {/* Two Square Brushed Gold Pivot Hinges on Front Glass Door Seam */}
      {[0.44, 1.38].map((hy) => (
        <mesh key={hy} position={[-0.21, hy, D / 2]} material={gm.goldFrame} castShadow>
          <boxGeometry args={[0.13, 0.062, 0.036]} />
        </mesh>
      ))}

      {/* Vertical Gold Pull Handle on Front Door */}
      <group position={[0.52, 0.88, D / 2]}>
        <mesh position={[0, 0, 0.042]} material={gm.goldFrame} castShadow>
          <boxGeometry args={[0.026, 0.34, 0.022]} />
        </mesh>
        <mesh position={[0, 0, -0.042]} material={gm.goldFrame} castShadow>
          <boxGeometry args={[0.026, 0.34, 0.022]} />
        </mesh>
        {[0.12, -0.12].map((oy) => (
          <mesh key={oy} position={[0, oy, 0]} material={gm.goldFrame}>
            <boxGeometry args={[0.022, 0.022, 0.088]} />
          </mesh>
        ))}
      </group>

      {/* Overhead Square Brushed Gold Rain Showerhead inside Enclosure */}
      <mesh position={[0.06, H - 0.14, -0.04]} material={gm.goldFrame} castShadow>
        <boxGeometry args={[0.24, 0.02, 0.24]} />
      </mesh>
      <mesh position={[0.06, H - 0.05, -0.04]} material={gm.goldFrame}>
        <cylinderGeometry args={[0.014, 0.014, 0.18, 12]} />
      </mesh>
    </group>
  );
}

/**
 * SYS-03: TAITON Showroom Double Entrance Architectural Glass Door (Reference Image 3)
 */
function OfficePartitionModel({ gm }: { gm: GalleryMaterials }) {
  const doorH = 1.48;
  const totalH = 1.82;

  return (
    <group>
      {/* Subtle architectural floor threshold plinth */}
      <mesh position={[0, 0.012, 0]} material={gm.stoneBase} receiveShadow>
        <boxGeometry args={[1.44, 0.024, 0.2]} />
      </mesh>

      {/* Outer Black Anodized Perimeter Jambs & Transom Bar */}
      <mesh position={[-0.68, totalH / 2 + 0.02, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[0.048, totalH, 0.07]} />
      </mesh>
      <mesh position={[0.68, totalH / 2 + 0.02, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[0.048, totalH, 0.07]} />
      </mesh>
      {/* Inner sidelight mullions separating double door bay */}
      <mesh position={[-0.53, totalH / 2 + 0.02, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[0.042, totalH, 0.07]} />
      </mesh>
      <mesh position={[0.53, totalH / 2 + 0.02, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[0.042, totalH, 0.07]} />
      </mesh>
      {/* Horizontal transom bar above doors & top header */}
      <mesh position={[0, doorH + 0.03, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[1.4, 0.045, 0.075]} />
      </mesh>
      <mesh position={[0, totalH + 0.01, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[1.4, 0.045, 0.075]} />
      </mesh>

      {/* Upper Glass Transom & Left/Right Sidelights */}
      <mesh position={[0, 1.66, 0]} material={gm.clearGlass}>
        <boxGeometry args={[1.3, 0.27, 0.014]} />
      </mesh>
      {[-0.605, 0.605].map((sx) => (
        <mesh key={sx} position={[sx, doorH / 2 + 0.02, 0]} material={gm.clearGlass}>
          <boxGeometry args={[0.1, doorH - 0.02, 0.014]} />
        </mesh>
      ))}

      {/* Silver Overhead Closer / Sensor Header Unit above Center Door Pair */}
      <mesh position={[0, totalH - 0.045, 0.025]} material={gm.satinChrome} castShadow>
        <boxGeometry args={[0.2, 0.042, 0.045]} />
      </mesh>

      {/* Symmetrical Twin Double Glass Entrance Door Leaves */}
      {[-0.255, 0.255].map((dx, idx) => (
        <group key={idx} position={[dx, doorH / 2 + 0.025, 0]}>
          {/* Top & bottom rails */}
          <mesh position={[0, doorH / 2 - 0.024, 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[0.48, 0.05, 0.048]} />
          </mesh>
          <mesh position={[0, -(doorH / 2 - 0.024), 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[0.48, 0.05, 0.048]} />
          </mesh>
          {/* Left & right door stiles */}
          <mesh position={[-0.215, 0, 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[0.05, doorH, 0.048]} />
          </mesh>
          <mesh position={[0.215, 0, 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[0.05, doorH, 0.048]} />
          </mesh>
          {/* Clear glass panel */}
          <mesh material={gm.clearGlass}>
            <boxGeometry args={[0.38, doorH - 0.1, 0.014]} />
          </mesh>
        </group>
      ))}

      {/* Symmetrical Tall Satin Stainless Steel C-Handles at Center Stile Pair */}
      {[-0.048, 0.048].map((hx, idx) => {
        const dir = idx === 0 ? -1 : 1;
        return (
          <group key={idx} position={[hx, 0.72, 0]}>
            <mesh position={[0, 0, 0.058]} material={gm.satinChrome} castShadow>
              <cylinderGeometry args={[0.012, 0.012, 0.42, 16]} />
            </mesh>
            <mesh position={[0, 0, -0.058]} material={gm.satinChrome} castShadow>
              <cylinderGeometry args={[0.012, 0.012, 0.42, 16]} />
            </mesh>
            {[0.17, -0.17].map((sy) => (
              <mesh
                key={sy}
                position={[dir * 0.028, sy, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                material={gm.satinChrome}
              >
                <cylinderGeometry args={[0.01, 0.01, 0.12, 12]} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

/**
 * SYS-04: PT-DOOR Black-Framed Pivot & Slide Architectural Door (Reference Image 4)
 */
function PtDoorModel({ gm }: { gm: GalleryMaterials }) {
  const portalW = 1.38;
  const portalH = 1.72;
  const leafW = 0.68;
  const leafH = 1.56;

  return (
    <group>
      {/* Wide Matte-Black Architectural Portal Surround */}
      <mesh position={[-(portalW / 2 - 0.042), portalH / 2, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[0.085, portalH, 0.088]} />
      </mesh>
      <mesh position={[portalW / 2 - 0.042, portalH / 2, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[0.085, portalH, 0.088]} />
      </mesh>
      {/* Portal Top Header Lintel + Stepped Upper Slide Rail */}
      <mesh position={[0, portalH - 0.05, 0]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[portalW, 0.1, 0.095]} />
      </mesh>
      <mesh position={[-0.08, portalH - 0.115, 0.015]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[portalW - 0.24, 0.045, 0.075]} />
      </mesh>

      {/* Prominent Top-Right Black Pivot / Slider Housing Block */}
      <mesh position={[portalW / 2 - 0.11, portalH - 0.045, 0.045]} material={gm.blackFrame} castShadow>
        <boxGeometry args={[0.11, 0.12, 0.14]} />
      </mesh>

      {/* Open Single Black-Framed Clear Glass PT-Door Leaf Pivoted Forward on Right */}
      <group position={[portalW / 2 - 0.09, 0.02, 0.02]} rotation={[0, 1.18, 0]}>
        {/* Hinged right vertical edge at local x = 0, swinging forward (+Z) as leaf extends -X */}
        <group position={[-leafW / 2, leafH / 2, 0]}>
          <mesh position={[0, leafH / 2 - 0.022, 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[leafW, 0.046, 0.044]} />
          </mesh>
          <mesh position={[0, -(leafH / 2 - 0.022), 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[leafW, 0.046, 0.044]} />
          </mesh>
          <mesh position={[-(leafW / 2 - 0.022), 0, 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[0.046, leafH, 0.044]} />
          </mesh>
          <mesh position={[leafW / 2 - 0.022, 0, 0]} material={gm.blackFrame} castShadow>
            <boxGeometry args={[0.046, leafH, 0.044]} />
          </mesh>
          <mesh material={gm.clearGlass}>
            <boxGeometry args={[leafW - 0.075, leafH - 0.075, 0.012]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/**
 * SYS-05: Wardrobe Profile Curved J-Pull Gold Extrusion (Reference Image 5)
 */
function WardrobeProfileModel({
  geometry,
  gm,
}: {
  geometry: THREE.ExtrudeGeometry;
  gm: GalleryMaterials;
}) {
  const matPair = useMemo(
    () => [gm.silverCutEnd, gm.goldAnodizedExtrusion],
    [gm.silverCutEnd, gm.goldAnodizedExtrusion]
  );

  return (
    <group position={[0.02, 0.42, 0]} rotation={[0.14, -0.58, 0.04]} scale={1.18}>
      <mesh geometry={geometry} material={matPair} castShadow receiveShadow />
    </group>
  );
}

interface ApplicationStationProps {
  app: ApplicationSpec;
  materials: TaitonMaterialSet;
  galleryMaterials: GalleryMaterials;
  wardrobeProfileGeo: THREE.ExtrudeGeometry;
  isSelected: boolean;
  onSelect: (app: ApplicationSpec) => void;
  scrollProgressRef: React.MutableRefObject<number>;
}

function ApplicationStation({
  app,
  materials,
  galleryMaterials,
  wardrobeProfileGeo,
  isSelected,
  onSelect,
  scrollProgressRef,
}: ApplicationStationProps) {
  const [hovered, setHovered] = useState(false);
  const itemRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const labelButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = scrollProgressRef.current;
    const galleryActive =
      THREE.MathUtils.smoothstep(p, 0.7, 0.76) * (1 - THREE.MathUtils.smoothstep(p, 0.87, 0.92));
    const labelsVisible = p >= 0.7 && p <= 0.89;

    if (labelButtonRef.current) {
      labelButtonRef.current.style.opacity = labelsVisible ? (hovered || isSelected ? '1' : '0.84') : '0';
      labelButtonRef.current.style.visibility = labelsVisible ? 'visible' : 'hidden';
      labelButtonRef.current.style.pointerEvents = labelsVisible ? 'auto' : 'none';
    }

    if (itemRef.current) {
      const targetScale = (hovered || isSelected ? 1.09 : 1.0) * galleryActive;
      const s = THREE.MathUtils.damp(itemRef.current.scale.x, Math.max(targetScale, 0.001), 6, dt);
      itemRef.current.scale.setScalar(s);
      itemRef.current.rotation.y =
        Math.sin(state.clock.elapsedTime * 0.45 + app.position[0]) * 0.16 +
        (hovered || isSelected ? 0.35 : 0);
    }

    if (ringRef.current) {
      const mat = ringRef.current.material as THREE.MeshBasicMaterial;
      mat.color.set(hovered || isSelected ? '#347EAE' : '#C6A46A');
      mat.opacity = THREE.MathUtils.damp(mat.opacity, hovered || isSelected ? 0.95 : 0.45, 8, dt);
    }
  });

  const renderStationProduct = () => {
    switch (app.id) {
      case 'sliding-folding':
        return <SlidingFoldingModel gm={galleryMaterials} />;
      case 'shower-enclosures':
        return <ShowerEnclosureModel gm={galleryMaterials} />;
      case 'office-partitions':
        return <OfficePartitionModel gm={galleryMaterials} />;
      case 'wardrobe-systems':
        return <PtDoorModel gm={galleryMaterials} />;
      case 'aluminium-profiles':
        return <WardrobeProfileModel geometry={wardrobeProfileGeo} gm={galleryMaterials} />;
      default:
        return null;
    }
  };

  return (
    <group position={app.position}>
      {/* Dark Architectural Slate & Steel Pedestal slab */}
      <mesh position={[0, -1.08, 0]} receiveShadow material={materials.anodizedAluminium}>
        <cylinderGeometry args={[0.92, 1.02, 0.12, 32]} />
      </mesh>
      <mesh ref={ringRef} position={[0, -1.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.85, 0.89, 48]} />
        <meshBasicMaterial color="#C6A46A" transparent opacity={0.45} side={THREE.DoubleSide} />
      </mesh>

      <group
        ref={itemRef}
        position={[0, -0.98, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          soundEngine.playHoverCue();
        }}
        onPointerOut={() => setHovered(false)}
        onClick={(e) => {
          e.stopPropagation();
          soundEngine.playSelectCue();
          onSelect(app);
        }}
      >
        {renderStationProduct()}

        {/* Interactive floating index label visible during Scene 06 */}
        <Html
          position={[0, 2.15, 0]}
          center
          distanceFactor={10}
          style={{ pointerEvents: 'none' }}
        >
          <button
            ref={labelButtonRef}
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
            style={{
              opacity: 0,
              visibility: 'hidden',
              pointerEvents: 'none',
              transition:
                'opacity 250ms ease, border-color 250ms ease, background-color 250ms ease, transform 250ms ease',
            }}
            className="cursor-pointer whitespace-nowrap rounded-sm border border-[#AEB8C2]/25 bg-[#222A32]/95 px-3 py-1.5 text-center shadow-[0_10px_24px_-6px_rgba(0,0,0,0.65)] backdrop-blur-md hover:-translate-y-0.5 hover:border-[#347EAE] hover:bg-[#15191E]"
          >
            <div className="font-mono text-[9px] font-medium tracking-[0.22em] text-[#C6A46A]">
              {app.code}
            </div>
            <div className="font-sans text-[11px] font-semibold tracking-[0.06em] text-[#F4F1EB]">
              {app.name}
            </div>
          </button>
        </Html>
      </group>
    </group>
  );
}

/**
 * Scene 06: Five Architectural Hardware Applications arranged along an atmospheric curved gallery.
 */
export function ApplicationsGallery({
  materials,
  scrollProgressRef,
  selectedApp,
  onSelectApp,
}: ApplicationsGalleryProps) {
  const galleryRootRef = useRef<THREE.Group>(null);
  const wardrobeProfileGeo = useMemo(() => createWardrobeProfileGeometry(), []);

  const galleryMaterials = useMemo<GalleryMaterials>(() => {
    const textures = getProceduralTextures();

    const brushedAnodizedColor = textures.brushedRoughness.clone();
    brushedAnodizedColor.needsUpdate = true;
    brushedAnodizedColor.wrapS = THREE.RepeatWrapping;
    brushedAnodizedColor.wrapT = THREE.RepeatWrapping;
    brushedAnodizedColor.repeat.set(3, 1);

    const goldFrame = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#D8A952'),
      emissive: new THREE.Color('#3F2C09'),
      emissiveIntensity: 0.24,
      metalness: 0.78,
      roughness: 0.22,
      clearcoat: 0.5,
      clearcoatRoughness: 0.14,
      envMapIntensity: 2.35,
    });

    const goldAnodizedExtrusion = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#CFA04B'),
      emissive: new THREE.Color('#302106'),
      emissiveIntensity: 0.18,
      map: brushedAnodizedColor,
      roughnessMap: textures.brushedRoughness,
      bumpMap: textures.brushedBump,
      bumpScale: 0.002,
      metalness: 0.84,
      roughness: 0.24,
      envMapIntensity: 2.15,
    });

    const silverCutEnd = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E3EAEF'),
      emissive: new THREE.Color('#2D343D'),
      emissiveIntensity: 0.18,
      metalness: 0.75,
      roughness: 0.22,
      envMapIntensity: 2.25,
    });

    const satinChrome = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#EDF2F7'),
      emissive: new THREE.Color('#38414C'),
      emissiveIntensity: 0.22,
      metalness: 0.7,
      roughness: 0.18,
      clearcoat: 0.65,
      envMapIntensity: 2.4,
    });

    return {
      goldFrame,
      goldAnodizedExtrusion,
      silverCutEnd,
      satinChrome,
      blackFrame: materials.blackChrome,
      clearGlass: materials.clearGlass,
      stoneBase: materials.architecturalStone,
    };
  }, [materials]);

  // Cleanup GPU allocations on unmount
  useEffect(() => {
    return () => {
      wardrobeProfileGeo.dispose();
      galleryMaterials.goldAnodizedExtrusion.map?.dispose();
      galleryMaterials.goldFrame.dispose();
      galleryMaterials.goldAnodizedExtrusion.dispose();
      galleryMaterials.silverCutEnd.dispose();
      galleryMaterials.satinChrome.dispose();
    };
  }, [wardrobeProfileGeo, galleryMaterials]);

  useFrame(() => {
    const p = scrollProgressRef.current;
    if (galleryRootRef.current) {
      galleryRootRef.current.visible = p >= 0.69 && p <= 0.91;
    }
  });

  return (
    <group ref={galleryRootRef}>
      {APPLICATIONS.map((app) => (
        <ApplicationStation
          key={app.id}
          app={app}
          materials={materials}
          galleryMaterials={galleryMaterials}
          wardrobeProfileGeo={wardrobeProfileGeo}
          isSelected={selectedApp?.id === app.id}
          onSelect={onSelectApp}
          scrollProgressRef={scrollProgressRef}
        />
      ))}
    </group>
  );
}
