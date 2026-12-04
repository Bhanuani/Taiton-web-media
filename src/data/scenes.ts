import type { ApplicationSpec, CameraKeyframe, SceneMetadata } from '../types/scene';

export const SCENES: SceneMetadata[] = [
  {
    index: 1,
    code: '01',
    id: 'monolith',
    title: 'SYNCHRO 2+2',
    subtitle: 'ARCHITECTURAL HARDWARE',
    caption: '',
    range: [0.0, 0.14],
    cameraAngleLabel: 'WIDE ESTABLISHING',
    accentHex: '#14367D',
  },
  {
    index: 2,
    code: '02',
    id: 'approach',
    title: 'STRUCTURAL CORE',
    subtitle: 'KINETIC THRESHOLD',
    caption: 'Synchronized multi-track glazing parting along concealed anodized architectural channels.',
    range: [0.14, 0.28],
    cameraAngleLabel: 'LOW-ANGLE CRANE',
    accentHex: '#87CEEB',
  },
  {
    index: 3,
    code: '03',
    id: 'profiles',
    title: 'ALUMINIUM PROFILE',
    subtitle: 'SERIES T-45 / T-80',
    caption: '',
    range: [0.28, 0.44],
    cameraAngleLabel: 'MACRO EXTRUSION',
    accentHex: '#14367D',
  },
  {
    index: 4,
    code: '04',
    id: 'enclosure',
    title: 'PATCH FITTINGS',
    subtitle: 'FRAMELESS PIVOT SYSTEM',
    caption: '',
    range: [0.44, 0.58],
    cameraAngleLabel: 'LATERAL REVEAL',
    accentHex: '#14367D',
  },
  {
    index: 5,
    code: '05',
    id: 'inspection',
    title: 'PATCH FITTING HARDWARE',
    subtitle: 'MACHINED TOLERANCE',
    caption: '',
    range: [0.58, 0.72],
    cameraAngleLabel: 'ORBITAL INSPECTION',
    accentHex: '#87CEEB',
  },
  {
    index: 6,
    code: '06',
    id: 'applications',
    title: 'ARCHITECTURAL SYSTEMS',
    subtitle: 'FIVE CORE APPLICATIONS',
    caption: 'Select any structural assembly in space to inspect engineering tolerances and material grades.',
    range: [0.72, 0.88],
    cameraAngleLabel: 'ELEVATED GALLERY',
    accentHex: '#14367D',
  },
  {
    index: 7,
    code: '07',
    id: 'finale',
    title: 'TAITON',
    subtitle: 'PRECISION IN EVERY LINE',
    caption: 'Architectural hardware engineered for residences, towers, and bespoke interiors worldwide.',
    range: [0.88, 1.0],
    cameraAngleLabel: 'ZENITH FINALE',
    accentHex: '#14367D',
  },
];

export const FINALE_ROOT_Z = -180;
export const FINALE_DOORWAY_Z = FINALE_ROOT_Z + 0.16; // -179.84

/**
 * Continuous architectural campus spline keyframes mapped across normalized scroll progress [0..1].
 * Starts outside the 5-story TAITON HQ (Reference Image 1), enters its ground showroom,
 * and journeys smoothly between separate product buildings before finishing inside the
 * Modern Residential Door House.
 */
export const CAMERA_KEYFRAMES: CameraKeyframe[] = [
  // Scene 01: Dramatic 3/4 street-level exterior establishing shot of TAITON Building (Reference Image 1)
  { progress: 0.0, position: [-9.6, 3.6, 22.8], target: [0.6, 6.2, -3.0], fov: 46, roll: 0 },
  { progress: 0.08, position: [-2.4, 2.2, 13.5], target: [-0.85, 2.5, -1.0], fov: 44, roll: 0 },
  // Scene 02: Approach ground showroom steps & enter through bi-parting HeroMonolith entrance doors
  { progress: 0.16, position: [-0.85, 1.85, 6.2], target: [-0.85, 1.85, -1.5], fov: 42, roll: 0 },
  { progress: 0.25, position: [-0.85, 1.85, -2.5], target: [2.5, 1.85, -12.0], fov: 44, roll: 0 },
  // Scene 03: Transition to Extrusion & Glazing Engineering Pavilion at [18, 0, -34]
  { progress: 0.30, position: [13.5, 2.5, -19.5], target: [18, 1.8, -34], fov: 42, roll: 0 },
  { progress: 0.36, position: [19.4, 1.48, -31.8], target: [18, 1.4, -34], fov: 34, roll: 0.01 },
  { progress: 0.42, position: [16.2, 1.85, -32.2], target: [18, 1.4, -34], fov: 36, roll: 0 },
  // Scene 04: Glide to Limestone & Cedar Spa Bath Villa at [-16, 0, -68]
  { progress: 0.47, position: [-10.5, 2.5, -54.5], target: [-16, 1.8, -68], fov: 42, roll: 0 },
  { progress: 0.54, position: [-13.2, 1.7, -64.4], target: [-16, 1.65, -68], fov: 38, roll: -0.01 },
  // Scene 05: 360° orbital inspection inside Spa Bath Villa around Shower Enclosure
  { progress: 0.61, position: [-12.2, 1.25, -68.2], target: [-16, 1.65, -68], fov: 36, roll: 0.015 },
  { progress: 0.66, position: [-14.8, 3.3, -71.6], target: [-16, 1.55, -68], fov: 38, roll: 0 },
  { progress: 0.70, position: [-19.6, 1.85, -70.0], target: [-16, 1.65, -68], fov: 40, roll: -0.01 },
  // Scene 06: Journey across 3 separate product buildings (Sliding-Folding Villa -> Office Tower -> Bedroom Residence)
  { progress: 0.75, position: [10.5, 2.3, -91.0], target: [16, 1.6, -102], fov: 43, roll: 0 },
  { progress: 0.80, position: [-9.5, 2.3, -112.5], target: [-15, 1.6, -124], fov: 43, roll: 0 },
  { progress: 0.85, position: [9.5, 2.2, -135.0], target: [15, 1.5, -146], fov: 43, roll: 0 },
  // Scene 07: Enter Modern Residential Door House at [0, 0, -180] -> 5 installed doors -> pass through center door
  { progress: 0.885, position: [0, 2.1, -166.5], target: [0, 1.6, -179.84], fov: 42, roll: 0 },
  { progress: 0.905, position: [0, 1.62, -171.9], target: [0, 1.38, -179.84], fov: 40, roll: 0 },
  { progress: 0.935, position: [0, 1.5, -175.5], target: [0, 1.38, -179.84], fov: 40, roll: 0 },
  { progress: 0.962, position: [0, 1.44, -178.35], target: [0, 1.38, -181.3], fov: 44, roll: 0 },
  { progress: 0.985, position: [0, 1.4, -179.84], target: [0, 1.38, -182.7], fov: 50, roll: 0 },
  { progress: 1.0, position: [0, 1.38, -181.05], target: [0, 1.38, -184.1], fov: 56, roll: 0 },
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
