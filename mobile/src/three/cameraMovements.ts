import * as THREE from 'three';
import { getMilestoneOrigin, SCENES } from '../data/scenes';

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  roll: number;
}

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);

const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

function lerpPose(a: CameraPose, b: CameraPose, alpha: number): CameraPose {
  const t = THREE.MathUtils.clamp(alpha, 0, 1);
  return {
    position: [
      THREE.MathUtils.lerp(a.position[0], b.position[0], t),
      THREE.MathUtils.lerp(a.position[1], b.position[1], t),
      THREE.MathUtils.lerp(a.position[2], b.position[2], t),
    ],
    target: [
      THREE.MathUtils.lerp(a.target[0], b.target[0], t),
      THREE.MathUtils.lerp(a.target[1], b.target[1], t),
      THREE.MathUtils.lerp(a.target[2], b.target[2], t),
    ],
    fov: THREE.MathUtils.lerp(a.fov, b.fov, t),
    roll: THREE.MathUtils.lerp(a.roll, b.roll, t),
  };
}

/**
 * Scene 01 (2017): Cosmic Hyper Zoom
 * High-velocity warp rush from deep outer-space perspective tightening FOV cleanly onto the twin opening glass doors,
 * then holding a clear composed front 3/4 view showing the entire grounded assembly.
 */
export function camera01CosmicHyperZoom(origin: [number, number, number], u: number): CameraPose {
  const e = easeOutQuart(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  return {
    position: [
      ox + THREE.MathUtils.lerp(-1.2, 0.25, e),
      oy + THREE.MathUtils.lerp(3.8, 1.32, e),
      oz + THREE.MathUtils.lerp(12.2, 5.15, e),
    ],
    target: [ox, oy + THREE.MathUtils.lerp(1.45, 1.12, e), oz],
    fov: THREE.MathUtils.lerp(54, 44, e),
    roll: THREE.MathUtils.lerp(-0.055, 0, e),
  };
}

/**
 * Scene 02 (2018): Tilt Up
 * Starts low along the brushed slate threshold track and tilts upward cleanly to frame the full Automatic Door assembly.
 */
export function camera02TiltUp(origin: [number, number, number], u: number): CameraPose {
  const e = easeInOutCubic(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  return {
    position: [
      ox + THREE.MathUtils.lerp(0.3, 0, e),
      oy + THREE.MathUtils.lerp(0.45, 1.65, e),
      oz + THREE.MathUtils.lerp(5.2, 6.45, e),
    ],
    target: [
      ox,
      oy + THREE.MathUtils.lerp(0.32, 1.72, e),
      oz,
    ],
    fov: THREE.MathUtils.lerp(38, 45, e),
    roll: 0,
  };
}

/**
 * Scene 03 (2019): Fast 360 Orbit
 * Full 360° circular orbit sweeping completely around the 4 RFID & Digital Locks, ending with a crisp front gallery hold.
 */
export function camera03Fast360Orbit(origin: [number, number, number], u: number): CameraPose {
  const e = easeInOutCubic(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  const radius = 5.6;
  const angle = e * Math.PI * 2;
  return {
    position: [
      ox + Math.sin(angle) * radius,
      oy + 1.56 + Math.sin(angle) * 0.38,
      oz + Math.cos(angle) * radius,
    ],
    target: [ox, oy + 1.25, oz],
    fov: THREE.MathUtils.lerp(44, 42, Math.sin(e * Math.PI)),
    roll: Math.sin(angle) * 0.04,
  };
}

/**
 * Scene 04 (2019): Crane Down
 * High vertical studio crane drop descending smoothly to hold the MAXIA Luxury Shower Cubicle centered in frame.
 */
export function camera04CraneDown(origin: [number, number, number], u: number): CameraPose {
  const e = easeInOutSine(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  return {
    position: [
      ox + THREE.MathUtils.lerp(2.2, 1.05, e),
      oy + THREE.MathUtils.lerp(7.2, 1.52, e),
      oz + THREE.MathUtils.lerp(6.4, 5.45, e),
    ],
    target: [ox, oy + THREE.MathUtils.lerp(1.6, 1.32, e), oz],
    fov: THREE.MathUtils.lerp(36, 42, e),
    roll: THREE.MathUtils.lerp(0.03, 0, e),
  };
}

/**
 * Scene 05 (2020): Epic Drone Reveal
 * Sweeping wide left aerial approach curving across to hold a crisp 3/4 macro reveal of Wardrobe Profiles.
 */
export function camera05EpicDroneReveal(origin: [number, number, number], u: number): CameraPose {
  const e = easeOutExpo(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  const arc = Math.sin(e * Math.PI);
  return {
    position: [
      ox + THREE.MathUtils.lerp(-8.8, 1.45, e) - arc * 1.2,
      oy + THREE.MathUtils.lerp(6.2, 1.55, e) + arc * 0.7,
      oz + THREE.MathUtils.lerp(9.8, 4.6, e),
    ],
    target: [ox, oy + 1.35, oz],
    fov: THREE.MathUtils.lerp(54, 38, e),
    roll: -arc * 0.05,
  };
}

/**
 * Scene 06 (2021): FPV Drone Aggressive
 * Controlled high-energy multi-apex FPV drone slalom banking past TAVIC Office Partition & Automatic Door bay before holding level.
 */
export function camera06FpvDroneAggressive(origin: [number, number, number], u: number): CameraPose {
  const t = THREE.MathUtils.clamp(u, 0, 1);
  const e = easeInOutCubic(t);
  const [ox, oy, oz] = origin;
  const slalom = Math.sin(t * Math.PI * 2);
  const decay = 1 - easeOutQuart(t);
  return {
    position: [
      ox + slalom * 4.8 * (0.35 + decay * 0.65) + THREE.MathUtils.lerp(-5.4, 0.25, e),
      oy + 1.52 + Math.cos(t * Math.PI * 2) * 1.45 * decay + (1 - e) * 1.3,
      oz + THREE.MathUtils.lerp(9.8, 5.85, e),
    ],
    target: [
      ox + slalom * 0.45 * decay,
      oy + THREE.MathUtils.lerp(1.1, 1.36, e),
      oz,
    ],
    fov: THREE.MathUtils.lerp(56, 44, e),
    roll: slalom * 0.12 * decay,
  };
}

/**
 * Scene 07 (2022): Bullet Time (Frozen Moment)
 * Telephoto lateral sweep carving cleanly around the L-corner Tempered Glass Railing terrace before holding.
 */
export function camera07BulletTime(origin: [number, number, number], u: number): CameraPose {
  const e = easeInOutSine(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  const radius = 6.2;
  const angle = THREE.MathUtils.lerp(-1.08, 0.46, e);
  return {
    position: [
      ox + Math.sin(angle) * radius,
      oy + 1.48,
      oz + Math.cos(angle) * radius,
    ],
    target: [ox, oy + 0.92, oz],
    fov: 33,
    roll: 0,
  };
}

/**
 * Scene 08 (2023): Large Scale Drone Orbit
 * Wide high-altitude stadium drone arc orbiting 205° around the external bi-fold folding door facade, holding full front view.
 */
export function camera08LargeScaleDroneOrbit(origin: [number, number, number], u: number): CameraPose {
  const e = easeInOutCubic(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  const radius = THREE.MathUtils.lerp(8.4, 5.35, e);
  const angle = THREE.MathUtils.lerp(-Math.PI * 0.92, -0.42, e);
  return {
    position: [
      ox + Math.sin(angle) * radius,
      oy + THREE.MathUtils.lerp(4.2, 1.48, e),
      oz + Math.cos(angle) * radius,
    ],
    target: [ox, oy + 1.28, oz],
    fov: THREE.MathUtils.lerp(48, 42, e),
    roll: THREE.MathUtils.lerp(-0.04, 0, e),
  };
}

/**
 * Scene 09 (2024): Epic Drone Reveal (Distinct Right-Flank High Reverse Path vs Scene 05)
 * Launches high behind right flank looking back across reflective glazing floor before holding crisp left 3/4 view.
 */
export function camera09EpicDroneRevealAlt(origin: [number, number, number], u: number): CameraPose {
  const e = easeOutQuart(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  const sweep = Math.sin(e * Math.PI);
  return {
    position: [
      ox + THREE.MathUtils.lerp(9.4, -1.25, e) + sweep * 1.15,
      oy + THREE.MathUtils.lerp(7.8, 1.55, e),
      oz + THREE.MathUtils.lerp(-6.2, 5.65, e),
    ],
    target: [ox, oy + 1.45, oz],
    fov: THREE.MathUtils.lerp(52, 41, e),
    roll: sweep * 0.05,
  };
}

/**
 * Scene 10 (2024): Straight Front-Facing Perpendicular Reveal — 5D Emboss Glass Printing
 * Moves smoothly straight forward along Z at exact center height of the Krishna & Radha glass artwork (y = 1.39m)
 * with zero top-down tilt, framing the complete embossed glass panel cleanly head-on.
 */
export function camera10CraneUpHighAngle(origin: [number, number, number], u: number): CameraPose {
  const e = easeInOutCubic(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  const centerY = oy + 1.39;
  return {
    position: [
      ox,
      centerY,
      oz + THREE.MathUtils.lerp(7.6, 5.15, e),
    ],
    target: [ox, centerY, oz],
    fov: 40,
    roll: 0,
  };
}

/**
 * Scene 11 (2025): Slow Cinematic Arc
 * Smooth horizontal anamorphic arc sweeping across Kitchen Profiles before holding crisp front composition.
 */
export function camera11SlowCinematicArc(origin: [number, number, number], u: number): CameraPose {
  const e = easeInOutSine(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  const radius = 5.75;
  const angle = THREE.MathUtils.lerp(-0.68, 0.22, e);
  return {
    position: [
      ox + Math.sin(angle) * radius,
      oy + 1.62,
      oz + Math.cos(angle) * radius,
    ],
    target: [ox, oy + 1.45, oz],
    fov: 36,
    roll: 0,
  };
}

/**
 * Scene 12 (2026): Pedestal Down
 * Pure vertical hydraulic pedestal descent framing all 5 Trillions Doors edge-to-edge on their marble plinth & holding.
 */
export function camera12PedestalDown(origin: [number, number, number], u: number): CameraPose {
  const e = easeInOutCubic(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  return {
    position: [
      ox,
      oy + THREE.MathUtils.lerp(4.7, 1.6, e),
      oz + THREE.MathUtils.lerp(8.2, 8.65, e),
    ],
    target: [
      ox,
      oy + THREE.MathUtils.lerp(2.2, 1.45, e),
      oz,
    ],
    fov: 46,
    roll: 0,
  };
}

/**
 * Scene 13 (2027): Slow Dolly Out
 * Begins close on the gunmetal Aluminium Window mullions & lower security louvers and dollies cleanly back to frame the full window facade.
 */
export function camera13SlowDollyOut(origin: [number, number, number], u: number): CameraPose {
  const e = easeInOutSine(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  return {
    position: [
      ox + THREE.MathUtils.lerp(0.35, 0, e),
      oy + THREE.MathUtils.lerp(1.42, 1.72, e),
      oz + THREE.MathUtils.lerp(3.8, 7.6, e),
    ],
    target: [ox, oy + THREE.MathUtils.lerp(1.38, 1.32, e), oz],
    fov: THREE.MathUtils.lerp(36, 46, e),
    roll: 0,
  };
}

type SceneCameraEvaluator = (origin: [number, number, number], u: number) => CameraPose;

export const SCENE_CAMERA_EVALUATORS: SceneCameraEvaluator[] = [
  camera01CosmicHyperZoom,
  camera02TiltUp,
  camera03Fast360Orbit,
  camera04CraneDown,
  camera05EpicDroneReveal,
  camera06FpvDroneAggressive,
  camera07BulletTime,
  camera08LargeScaleDroneOrbit,
  camera09EpicDroneRevealAlt,
  camera10CraneUpHighAngle,
  camera11SlowCinematicArc,
  camera12PedestalDown,
  camera13SlowDollyOut,
];

/**
 * Evaluates the active scene's camera pose purely as a deterministic, reversible function
 * of scroll progress `progress ∈ [0, 1]` with C¹ cross-scene transitions.
 * Scrolling down advances forward; scrolling up reverses identically; stopping scroll stops the camera.
 */
export function evaluateJourneyCamera(progress: number): CameraPose {
  const p = THREE.MathUtils.clamp(progress, 0, 1);

  let idx = 0;
  for (let i = 0; i < SCENES.length; i++) {
    if (p >= SCENES[i].range[0]) {
      idx = i;
    }
  }

  const scene = SCENES[idx];
  const [rStart, rEnd] = scene.range;
  const span = Math.max(rEnd - rStart, 0.0001);
  const scrollU = THREE.MathUtils.clamp((p - rStart) / span, 0, 1);
  const origin = getMilestoneOrigin(idx);

  if (idx === 0) {
    return SCENE_CAMERA_EVALUATORS[0](origin, scrollU);
  }

  // First 24% of each scene smoothly bridges from previous scene's end pose to this scene's start pose;
  // Remaining 76% scrubs 1:1 through this scene's dedicated camera movement in both directions.
  const blendWindow = 0.24;
  if (scrollU < blendWindow) {
    const prevOrigin = getMilestoneOrigin(idx - 1);
    const prevEndPose = SCENE_CAMERA_EVALUATORS[idx - 1](prevOrigin, 1);
    const currStartPose = SCENE_CAMERA_EVALUATORS[idx](origin, 0);
    const alpha = easeInOutCubic(scrollU / blendWindow);
    return lerpPose(prevEndPose, currStartPose, alpha);
  }

  const sceneU = THREE.MathUtils.clamp((scrollU - blendWindow) / (1 - blendWindow), 0, 1);
  return SCENE_CAMERA_EVALUATORS[idx](origin, sceneU);
}
