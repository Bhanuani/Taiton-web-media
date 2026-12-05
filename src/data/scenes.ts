import type { ApplicationSpec, CameraKeyframe, SceneMetadata } from '../types/scene';

/**
 * Staircase spatial metrics shared across all 13 chronological scenes (2017 -> 2027).
 * Each milestone ascends cleanly along -Z and +Y like an architectural promenade.
 */
export const JOURNEY_STEP_Z = 12;
export const JOURNEY_STEP_Y = 0.65;

export function getMilestoneOrigin(zeroBasedIndex: number): [number, number, number] {
  return [0, zeroBasedIndex * JOURNEY_STEP_Y, -zeroBasedIndex * JOURNEY_STEP_Z];
}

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
    cameraAngleLabel: 'ESTABLISHING · 2017',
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
    cameraAngleLabel: 'APPROACH · 2018',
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
    cameraAngleLabel: 'STEP 03 · 2019',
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
    cameraAngleLabel: 'ENCLOSURE · 2019',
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
    cameraAngleLabel: 'MACRO · 2020',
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
    cameraAngleLabel: 'PARTITIONS · 2021',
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
    cameraAngleLabel: 'STEP 07 · 2022',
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
    cameraAngleLabel: 'FACADE · 2023',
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
    cameraAngleLabel: 'STEP 09 · 2024',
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
    cameraAngleLabel: 'STEP 10 · 2024',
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
    cameraAngleLabel: 'STEP 11 · 2025',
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
    cameraAngleLabel: 'COLLECTION · 2026',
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
    cameraAngleLabel: 'ZENITH · 2027',
    accentHex: '#14367D',
    isPlaceholder: true,
  },
];

/**
 * Continuous ascending staircase spline keyframes across [0..1] for Scenes 01..13 (2017..2027).
 * Camera rises smoothly step-by-step from y = 0 (z = 0) up to y = 7.8 (z = -144).
 */
export const CAMERA_KEYFRAMES: CameraKeyframe[] = [
  // Scene 01 (2017): Glass & Door Controller Hardware at [0, 0.0, 0]
  { progress: 0.0, position: [0, 2.35, 9.6], target: [0, 1.3, 0], fov: 44, roll: 0 },
  { progress: 0.055, position: [2.25, 1.48, 3.65], target: [0, 1.25, 0], fov: 38, roll: -0.012 },

  // Scene 02 (2018): Introducing Automatic Doors at [0, 0.65, -12]
  { progress: 0.095, position: [1.65, 2.25, -4.4], target: [0, 2.75, -12], fov: 41, roll: 0.01 },
  { progress: 0.14, position: [-1.45, 2.55, -7.1], target: [0, 2.75, -12], fov: 38, roll: 0 },

  // Scene 03 (2019): RFID, Digital Locks & Lockers at [0, 1.30, -24]
  { progress: 0.17, position: [-1.6, 2.95, -17.5], target: [0, 2.75, -24], fov: 40, roll: 0.01 },
  { progress: 0.215, position: [1.45, 2.9, -18.8], target: [0, 2.75, -24], fov: 37, roll: -0.008 },

  // Scene 04 (2019): MAXIA Luxury Shower Cubicles at [0, 1.95, -36]
  { progress: 0.245, position: [2.1, 3.65, -29.6], target: [0, 3.35, -36], fov: 39, roll: -0.01 },
  { progress: 0.29, position: [-1.85, 3.55, -31.2], target: [0, 3.35, -36], fov: 36, roll: 0.008 },

  // Scene 05 (2020): Wardrobe Profiles at [0, 2.60, -48]
  { progress: 0.32, position: [1.95, 4.15, -45.0], target: [0, 4.0, -48], fov: 34, roll: -0.014 },
  { progress: 0.365, position: [-1.35, 4.25, -46.1], target: [0, 4.0, -48], fov: 32, roll: 0.01 },

  // Scene 06 (2021): TAVIC Office Partition & Telescopic Sliding Doors at [0, 3.25, -60]
  { progress: 0.395, position: [-1.95, 4.85, -53.6], target: [0, 4.65, -60], fov: 39, roll: 0.01 },
  { progress: 0.44, position: [1.65, 4.75, -55.0], target: [0, 4.65, -60], fov: 37, roll: -0.008 },

  // Scene 07 (2022): Railing at [0, 3.90, -72]
  { progress: 0.47, position: [1.55, 5.5, -65.5], target: [0, 5.35, -72], fov: 40, roll: -0.008 },
  { progress: 0.515, position: [-1.45, 5.45, -66.8], target: [0, 5.35, -72], fov: 37, roll: 0.008 },

  // Scene 08 (2023): External Sliding Folding Doors at [0, 4.55, -84]
  { progress: 0.545, position: [-2.05, 6.2, -77.6], target: [0, 5.95, -84], fov: 39, roll: 0.01 },
  { progress: 0.59, position: [1.85, 6.1, -79.0], target: [0, 5.95, -84], fov: 36, roll: -0.008 },

  // Scene 09 (2024): Times Glass Glass Industries at [0, 5.20, -96]
  { progress: 0.62, position: [1.6, 6.8, -89.5], target: [0, 6.65, -96], fov: 40, roll: -0.008 },
  { progress: 0.665, position: [-1.45, 6.75, -90.8], target: [0, 6.65, -96], fov: 37, roll: 0.008 },

  // Scene 10 (2024): 5D Emboss Glass at [0, 5.85, -108]
  { progress: 0.695, position: [-1.6, 7.45, -101.5], target: [0, 7.3, -108], fov: 40, roll: 0.008 },
  { progress: 0.74, position: [1.45, 7.4, -102.8], target: [0, 7.3, -108], fov: 37, roll: -0.008 },

  // Scene 11 (2025): Kitchen Profiles at [0, 6.50, -120]
  { progress: 0.77, position: [1.6, 8.1, -113.5], target: [0, 7.95, -120], fov: 40, roll: -0.008 },
  { progress: 0.815, position: [-1.45, 8.05, -114.8], target: [0, 7.95, -120], fov: 37, roll: 0.008 },

  // Scene 12 (2026): Trillions Doors at [0, 7.15, -132]
  { progress: 0.845, position: [0, 8.95, -124.2], target: [0, 8.45, -132], fov: 42, roll: 0 },
  { progress: 0.895, position: [0, 8.75, -126.4], target: [0, 8.45, -132], fov: 40, roll: 0 },

  // Scene 13 (2027): Trillions Windows at [0, 7.80, -144] (rise smoothly over doors to summit)
  { progress: 0.935, position: [1.35, 10.0, -137.4], target: [0, 9.25, -144], fov: 40, roll: -0.006 },
  { progress: 1.0, position: [0, 9.45, -138.6], target: [0, 9.25, -144], fov: 38, roll: 0 },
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
