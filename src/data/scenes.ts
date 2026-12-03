import type { ApplicationSpec, CameraKeyframe, SceneMetadata } from '../types/scene';

export const SCENES: SceneMetadata[] = [
  {
    index: 1,
    code: '01',
    id: 'monolith',
    title: 'MONOLITHIC ATRIUM',
    subtitle: 'ARCHITECTURAL HARDWARE',
    caption: 'Precision-engineered structural systems in black chrome, brushed 316 steel, and low-iron glass.',
    range: [0.0, 0.14],
    cameraAngleLabel: 'WIDE ESTABLISHING',
    accentHex: '#C6A46A',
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
    accentHex: '#AEB8C2',
  },
  {
    index: 3,
    code: '03',
    id: 'profiles',
    title: 'ANODIZED PROFILES',
    subtitle: 'SERIES T-45 / T-80',
    caption: 'Multi-chamber thermal-break black aluminium extrusions milled to ±0.05 mm tolerance.',
    range: [0.28, 0.44],
    cameraAngleLabel: 'MACRO EXTRUSION',
    accentHex: '#C6A46A',
  },
  {
    index: 4,
    code: '04',
    id: 'enclosure',
    title: 'HYDRO-GLASS ENCLOSURE',
    subtitle: 'FRAMELESS PIVOT SYSTEM',
    caption: '10 mm ultra-clear tempered glass suspended by flush-milled 316 marine stainless pivot hardware.',
    range: [0.44, 0.58],
    cameraAngleLabel: 'LATERAL REVEAL',
    accentHex: '#347EAE',
  },
  {
    index: 5,
    code: '05',
    id: 'inspection',
    title: '360° HARDWARE DETAIL',
    subtitle: 'MACHINED TOLERANCE',
    caption: 'Concealed hydraulic soft-close hinges, knurled tubular pulls, and magnetic acoustic seals.',
    range: [0.58, 0.72],
    cameraAngleLabel: 'ORBITAL INSPECTION',
    accentHex: '#AEB8C2',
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
    accentHex: '#C6A46A',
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
    accentHex: '#C6A46A',
  },
];

/**
 * Continuous spline keyframes mapped across normalized scroll progress [0..1].
 * Crafted so camera motion flows smoothly across wide, low-angle, macro,
 * orbital, elevated top-angle, and zenith shots without abrupt cuts.
 */
export const CAMERA_KEYFRAMES: CameraKeyframe[] = [
  // Scene 01: Wide establishing atrium shot revealing front & subtle depth of 3D partition
  { progress: 0.0, position: [0, 2.75, 14.2], target: [0, 2.2, 0], fov: 44, roll: 0 },
  { progress: 0.08, position: [3.8, 2.35, 11.6], target: [0, 2.2, 0], fov: 42, roll: -0.015 },
  // Scene 02: Low-angle approach toward bi-parting 3D sliding doors & track hardware
  { progress: 0.16, position: [1.7, 1.15, 7.6], target: [0, 2.3, 0], fov: 40, roll: 0.01 },
  { progress: 0.25, position: [-2.15, 1.9, 4.9], target: [0, 2.1, -0.4], fov: 38, roll: 0 },
  // Scene 03: Extreme close-up of gold anodized aluminium profile at z = -12
  { progress: 0.31, position: [2.4, 1.5, -9.2], target: [0, 1.4, -12], fov: 34, roll: -0.02 },
  { progress: 0.38, position: [1.35, 1.42, -10.55], target: [0, 1.4, -12], fov: 30, roll: 0.015 },
  { progress: 0.43, position: [-1.8, 1.85, -10.4], target: [0, 1.4, -12], fov: 34, roll: 0 },
  // Scene 04: Glide into glass shower enclosure at [0, 0, -24]
  { progress: 0.48, position: [-4.2, 1.95, -20.5], target: [0, 1.65, -24], fov: 39, roll: 0.01 },
  { progress: 0.55, position: [2.9, 1.7, -20.2], target: [0, 1.65, -24], fov: 38, roll: -0.01 },
  // Scene 05: 360 orbital detail inspection around enclosure (low angle -> top angle -> rear)
  { progress: 0.61, position: [4.1, 1.1, -24.2], target: [0, 1.65, -24], fov: 36, roll: 0.02 },
  { progress: 0.66, position: [1.2, 3.6, -27.9], target: [0, 1.55, -24], fov: 38, roll: 0 },
  { progress: 0.71, position: [-3.8, 1.8, -26.2], target: [0, 1.65, -24], fov: 40, roll: -0.015 },
  // Scene 06: Pull back to elevated gallery of 5 applications centered at z = -39
  { progress: 0.76, position: [0, 4.6, -27.2], target: [0, 1.2, -39.2], fov: 48, roll: 0 },
  { progress: 0.83, position: [0.6, 3.6, -27.6], target: [0, 1.2, -39.2], fov: 48, roll: 0 },
  { progress: 0.87, position: [-0.5, 3.2, -28.0], target: [0, 1.2, -39.2], fov: 47, roll: 0 },
  // Scene 07: Full-screen 3D 5-door gallery -> approach -> close-range red door open -> pass through doorway to other side
  { progress: 0.905, position: [0, 1.62, -46.0], target: [0, 1.38, -53.94], fov: 40, roll: 0 },
  { progress: 0.935, position: [0, 1.5, -49.6], target: [0, 1.38, -53.94], fov: 40, roll: 0 },
  { progress: 0.962, position: [0, 1.44, -52.45], target: [0, 1.38, -55.4], fov: 44, roll: 0 },
  { progress: 0.985, position: [0, 1.4, -53.94], target: [0, 1.38, -56.8], fov: 50, roll: 0 },
  { progress: 1.0, position: [0, 1.38, -55.15], target: [0, 1.38, -58.2], fov: 56, roll: 0 },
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
