import type { ApplicationSpec, CameraKeyframe, SceneMetadata } from '../types/scene';

/**
 * Architectural Pavilion coordinates across all 13 chronological scenes (2017 -> 2027).
 * Each scene sits in its own isolated, spacious architectural exhibition environment
 * rather than on one continuous narrow platform or staircase.
 */
export const PAVILION_ORIGINS: [number, number, number][] = [
  [0, 0, 0],       // 01 · 2017: Glass & Door Controller Atrium
  [18, 0, -28],    // 02 · 2018: Automatic Doors Entrance Vestibule
  [-16, 0, -56],   // 03 · 2019: RFID & Digital Locks Gallery
  [16, 0, -84],    // 04 · 2019: MAXIA Luxury Shower Suite
  [-18, 0, -112],  // 05 · 2020: Wardrobe Profiles Dressing Atelier
  [18, 0, -140],   // 06 · 2021: TAVIC Office Partition & Automatic Door Suite
  [-16, 0, -168],  // 07 · 2022: Sunset Sky-Deck Railing Terrace
  [18, 0, -196],   // 08 · 2023: External Sliding Folding Patio Pavilion
  [-16, 0, -224],  // 09 · 2024: Times Glass Architectural Studio
  [16, 0, -252],   // 10 · 2024: 5D Emboss Glass Lounge
  [-18, 0, -280],  // 11 · 2025: Kitchen Profiles Culinary Island
  [0, 0, -310],    // 12 · 2026: Trillions Doors Grand Hall
  [0, 0, -342],    // 13 · 2027: Trillions Aluminium Windows Pavilion
];

export const JOURNEY_STEP_Z = 28;
export const JOURNEY_STEP_Y = 0;

export function getMilestoneOrigin(zeroBasedIndex: number): [number, number, number] {
  return PAVILION_ORIGINS[zeroBasedIndex] ?? [0, 0, -zeroBasedIndex * JOURNEY_STEP_Z];
}

export type CameraMovementType =
  | 'cosmic-hyper-zoom'
  | 'tilt-up'
  | 'fast-360-orbit'
  | 'crane-down'
  | 'epic-drone-reveal'
  | 'fpv-drone-aggressive'
  | 'bullet-time'
  | 'large-scale-drone-orbit'
  | 'epic-drone-reveal-alt'
  | 'crane-up-high-angle'
  | 'slow-cinematic-arc'
  | 'pedestal-down'
  | 'slow-dolly-out';

export const SCENES: SceneMetadata[] = [
  {
    index: 1,
    code: '01',
    year: 2017,
    id: 'glass-controller-2017',
    title: 'Company Starts with Glass & Door Controller Hardware',
    subtitle: '2017 · FOUNDATION MILESTONE',
    caption: 'Frameless tempered glass patch fittings, transom bars, and hydraulic floor door controllers.',
    range: [0.0, 0.08],
    cameraAngleLabel: 'COSMIC HYPER ZOOM · 2017',
    accentHex: '#14367D',
  },
  {
    index: 2,
    code: '02',
    year: 2018,
    id: 'automatic-doors-2018',
    title: 'Introducing Automatic Doors',
    subtitle: '2018 · KINETIC ENTRANCE',
    caption: 'Synchronized bi-parting automatic sliding door systems gliding along concealed overhead tracks.',
    range: [0.08, 0.155],
    cameraAngleLabel: 'TILT UP · 2018',
    accentHex: '#87CEEB',
  },
  {
    index: 3,
    code: '03',
    year: 2019,
    id: 'rfid-digital-locks-2019',
    title: 'RFID, Digital Locks & Lockers',
    subtitle: '2019 · SMART ACCESS SYSTEMS',
    caption: 'Keyless RFID hospitality cards, biometric architectural digital locks, and smart locker controls.',
    range: [0.155, 0.23],
    cameraAngleLabel: 'FAST 360 ORBIT · 2019',
    accentHex: '#14367D',
    isPlaceholder: true,
  },
  {
    index: 4,
    code: '04',
    year: 2019,
    id: 'maxia-shower-cubicles-2019',
    title: 'MAXIA Luxury Shower Cubicles',
    subtitle: '2019 · WET-ZONE ARCHITECTURE',
    caption: 'Brushed gold 316L marine steel enclosures pairing low-iron glass with precision pivot hardware.',
    range: [0.23, 0.305],
    cameraAngleLabel: 'CRANE DOWN · 2019',
    accentHex: '#87CEEB',
  },
  {
    index: 5,
    code: '05',
    year: 2020,
    id: 'wardrobe-profiles-2020',
    title: 'Wardrobe Profiles',
    subtitle: '2020 · EXTRUSION ENGINEERING',
    caption: 'Precision multi-chamber anodized champagne and black wardrobe frame extrusions.',
    range: [0.305, 0.38],
    cameraAngleLabel: 'EPIC DRONE REVEAL · 2020',
    accentHex: '#14367D',
  },
  {
    index: 6,
    code: '06',
    year: 2021,
    id: 'tavic-partitions-2021',
    title: 'TAVIC Office Partition & Telescopic Sliding Doors',
    subtitle: '2021 · ACOUSTIC WORKSPACES',
    caption: 'Slimline modular demountable office glass partitions and synchronized telescopic portals.',
    range: [0.38, 0.455],
    cameraAngleLabel: 'FPV DRONE AGGRESSIVE · 2021',
    accentHex: '#87CEEB',
  },
  {
    index: 7,
    code: '07',
    year: 2022,
    id: 'railing-2022',
    title: 'Railing',
    subtitle: '2022 · ARCHITECTURAL BALUSTRADES',
    caption: 'Frameless structural glass railing channels and brushed stainless handrail systems.',
    range: [0.455, 0.53],
    cameraAngleLabel: 'BULLET TIME · 2022',
    accentHex: '#14367D',
    isPlaceholder: true,
  },
  {
    index: 8,
    code: '08',
    year: 2023,
    id: 'sliding-folding-doors-2023',
    title: 'External Sliding Folding Doors',
    subtitle: '2023 · WEATHER-SEALED FACADES',
    caption: 'Heavy-duty external bi-fold accordion glass door systems engineered for wide architectural spans.',
    range: [0.53, 0.605],
    cameraAngleLabel: 'LARGE SCALE DRONE ORBIT · 2023',
    accentHex: '#87CEEB',
  },
  {
    index: 9,
    code: '09',
    year: 2024,
    id: 'times-glass-2024',
    title: 'Times Glass Glass Industries',
    subtitle: '2024 · GLASS MANUFACTURING',
    caption: 'Integrated architectural glazing, tempering, and laminated safety glass production.',
    range: [0.605, 0.68],
    cameraAngleLabel: 'EPIC DRONE REVEAL · 2024',
    accentHex: '#14367D',
    isPlaceholder: true,
  },
  {
    index: 10,
    code: '10',
    year: 2024,
    id: 'emboss-glass-5d-2024',
    title: '5D Emboss Glass',
    subtitle: '2024 · TEXTURED GLAZING INNOVATION',
    caption: 'Deep tactile architectural 5D embossed decorative glass surfaces for signature interiors.',
    range: [0.68, 0.755],
    cameraAngleLabel: 'CRANE UP · 2024',
    accentHex: '#87CEEB',
    isPlaceholder: true,
  },
  {
    index: 11,
    code: '11',
    year: 2025,
    id: 'kitchen-profiles-2025',
    title: 'Kitchen Profiles',
    subtitle: '2025 · CULINARY EXTRUSION SYSTEMS',
    caption: 'Integrated handleless G-profile, shadow-gap trims, and anodized glass kitchen shutter frames.',
    range: [0.755, 0.83],
    cameraAngleLabel: 'SLOW CINEMATIC ARC · 2025',
    accentHex: '#14367D',
    isPlaceholder: true,
  },
  {
    index: 12,
    code: '12',
    year: 2026,
    id: 'trillions-doors-2026',
    title: 'Trillions Doors',
    subtitle: '2026 · ARCHITECTURAL DOOR COLLECTION',
    caption: 'Signature Trillions full-height timber, satin, and vision-glass interior architectural doors.',
    range: [0.83, 0.915],
    cameraAngleLabel: 'PEDESTAL DOWN · 2026',
    accentHex: '#87CEEB',
  },
  {
    index: 13,
    code: '13',
    year: 2027,
    id: 'trillions-windows-2027',
    title: 'Trillions Windows',
    subtitle: '2027 · NEXT-GENERATION FENESTRATION',
    caption: 'Precision thermal-break aluminium architectural windows completing the 2017–2027 journey.',
    range: [0.915, 1.0],
    cameraAngleLabel: 'SLOW DOLLY OUT · 2027',
    accentHex: '#14367D',
    isPlaceholder: true,
  },
];

/**
 * Level architectural exhibition keyframes (legacy fallback & overview reference) across [0..1] for Scenes 01..13.
 * Primary per-scene choreography is evaluated by 13 dedicated camera functions in src/three/cameraMovements.ts.
 */
export const CAMERA_KEYFRAMES: CameraKeyframe[] = [
  { progress: 0.0, position: [0, 1.25, 4.8], target: [0, 1.15, 0], fov: 44, roll: 0 },
  { progress: 0.08, position: [0, 1.95, -9.8], target: [0, 2.35, -18], fov: 45, roll: 0 },
  { progress: 0.16, position: [0, 1.65, -30.2], target: [0, 1.45, -36], fov: 42, roll: 0 },
  { progress: 0.24, position: [1.15, 1.55, -48.6], target: [0, 1.25, -54], fov: 40, roll: 0 },
  { progress: 0.32, position: [1.5, 1.65, -67.6], target: [0, 1.38, -72], fov: 36, roll: 0 },
  { progress: 0.4, position: [-0.4, 1.55, -84.6], target: [0, 1.38, -90], fov: 44, roll: 0 },
  { progress: 0.48, position: [0.9, 1.55, -102.6], target: [0, 1.45, -108], fov: 32, roll: 0 },
  { progress: 0.56, position: [-1.2, 1.55, -120.2], target: [0, 1.35, -126], fov: 42, roll: 0 },
  { progress: 0.64, position: [-1.4, 1.6, -138.4], target: [0, 1.45, -144], fov: 40, roll: 0 },
  { progress: 0.72, position: [0, 5.2, -155.4], target: [0, 1.35, -162], fov: 44, roll: 0 },
  { progress: 0.8, position: [1.2, 1.62, -174.4], target: [0, 1.45, -180], fov: 35, roll: 0 },
  { progress: 0.88, position: [0, 1.58, -190.2], target: [0, 1.42, -198], fov: 46, roll: 0 },
  { progress: 1.0, position: [0, 2.05, -207.8], target: [0, 1.55, -216], fov: 48, roll: 0 },
];

export const APPLICATIONS: ApplicationSpec[] = [
  {
    id: 'sliding-folding',
    code: 'SYS-01',
    name: 'Sliding Folding Systems',
    category: 'Kinetic Facade & Interior',
    alloy: 'EN AW-6060 T66 + 316SS Rollers',
    finish: 'Obsidian Anodized 25 µm',
    glassSpec: '10–12 mm Laminated Tempered',
    loadRating: '160 kg / leaf',
    summary:
      'Concealed top-hung bi-fold suspension with dual-bearing precision carriages and zero floor-obstruction thresholds.',
    highlights: [
      'Synchronized soft-close hydraulic end damping',
      '4-axis micro-leveling carriage adjustment',
      'Tested to 100,000 continuous articulation cycles',
    ],
    position: [-4.1, 1.15, -38.4],
  },
  {
    id: 'shower-enclosures',
    code: 'SYS-02',
    name: 'Shower Enclosures',
    category: 'Architectural Bath Hardware',
    alloy: 'AISI 316L Marine Stainless Steel',
    finish: 'PVD Brushed Gunmetal / Black Chrome',
    glassSpec: '10 mm Low-Iron Clear Tempered',
    loadRating: '65 kg / pivot panel',
    summary:
      'Frameless architectural wet-zone enclosures featuring flush wall U-profiles, rising cam pivot hinges, and hydro-seal thresholds.',
    highlights: [
      'Zero-sag dual-spring internal cam alignment',
      '3 mm concealed perimeter silicone gasket groove',
      'Anti-corrosion PVD vapor deposition coating',
    ],
    position: [-2.05, 1.35, -39.5],
  },
  {
    id: 'office-partitions',
    code: 'SYS-03',
    name: 'Office Partitions',
    category: 'Acoustic Demountable Walls',
    alloy: '6063-T6 Slimline Structural Extrusion',
    finish: 'Matte Graphite Powder / Brushed Chrome',
    glassSpec: 'Double-Glazed Acoustic 44 dB',
    loadRating: 'STC 44 Acoustic Isolation',
    summary:
      'Ultra-narrow 28 mm sightline modular partition framing engineered for executive towers and collaborative studios.',
    highlights: [
      'Integrated concealed cable & smart-film routing',
      'Snap-fit magnetic acoustic perimeter seals',
      'Tool-free telescopic ceiling deflection head',
    ],
    position: [0, 1.48, -40.2],
  },
  {
    id: 'wardrobe-systems',
    code: 'SYS-04',
    name: 'PT-DOOR',
    category: 'Bespoke Dressing Architecture',
    alloy: 'High-Density Extruded Aluminium',
    finish: 'Smoked Titanium & Black Anodized',
    glassSpec: '6 mm Fluted / Smoked Bronze Tempered',
    loadRating: '80 kg / full-height leaf',
    summary:
      'Floor-to-ceiling perimeter aluminium stiles paired with concealed pivot hinges, linear LED recesses, and soft-glide tracks.',
    highlights: [
      '3,200 mm maximum uninterrupted door span',
      '2700K diffused channel integrated in vertical stile',
      'Whisper-quiet magnetic latch & dampened close',
    ],
    position: [2.05, 1.35, -39.5],
  },
  {
    id: 'aluminium-profiles',
    code: 'SYS-05',
    name: 'Wardrobe Profile',
    category: 'Custom Architectural Extrusions',
    alloy: 'Billet 6063-T5 / 6060-T66',
    finish: 'Deep Matte Black / Champagne Brushed',
    glassSpec: '8 mm – 24 mm Glazing Channels',
    loadRating: '±0.05 mm CNC Miter Tolerance',
    summary:
      'Multi-chamber architectural profiles with polyamide thermal breaks, internal corner-cleat channels, and micro-beveled reveals.',
    highlights: [
      '24 mm PA66 GF25 thermal break core option',
      'Precision 45° hydraulic crimp & pin corner joints',
      'Custom die tooling for bespoke facade projects',
    ],
    position: [4.1, 1.15, -38.4],
  },
];
