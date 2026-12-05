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
 * High-velocity warp rush from deep outer-space perspective tightening FOV smoothly onto the glass hardware assembly.
 */
export function camera01CosmicHyperZoom(origin: [number, number, number], u: number): CameraPose {
  const e = easeOutQuart(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  return {
    position: [
      ox + THREE.MathUtils.lerp(-2.2, 0.35, e),
      oy + THREE.MathUtils.lerp(7.2, 1.18, e),
      oz + THREE.MathUtils.lerp(22.0, 4.75, e),
    ],
    target: [ox, oy + THREE.MathUtils.lerp(2.2, 1.08, e), oz],
    fov: THREE.MathUtils.lerp(68, 42, e),
    roll: THREE.MathUtils.lerp(-0.08, 0, e),
  };
}

/**
 * Scene 02 (2018): Tilt Up
 * Low floor-track grazing shot tilting cleanly upward from bottom sill rail to full twin-track overhead header.
 */
export function camera02TiltUp(origin: [number, number, number], u: number): CameraPose {
  const e = easeInOutCubic(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  return {
    position: [
      ox + THREE.MathUtils.lerp(0.35, 0, e),
      oy + THREE.MathUtils.lerp(0.46, 2.05, e),
      oz + THREE.MathUtils.lerp(6.8, 8.6, e),
    ],
    target: [
      ox,
      oy + THREE.MathUtils.lerp(0.35, 2.48, e),
      oz,
    ],
    fov: THREE.MathUtils.lerp(38, 44, e),
    roll: 0,
  };
}

/**
 * Scene 03 (2019): Fast 360 Orbit
 * Energetic full 360° circular orbit sweeping completely around the RFID & Digital Lock display bay.
 */
export function camera03Fast360Orbit(origin: [number, number, number], u: number): CameraPose {
  const e = easeInOutCubic(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  const radius = 5.4;
  const angle = e * Math.PI * 2;
  return {
    position: [
      ox + Math.sin(angle) * radius,
      oy + 1.58 + Math.sin(angle) * 0.42,
      oz + Math.cos(angle) * radius,
    ],
    target: [ox, oy + 1.45, oz],
    fov: THREE.MathUtils.lerp(44, 41, Math.sin(e * Math.PI)),
    roll: Math.sin(angle) * 0.045,
  };
}

/**
 * Scene 04 (2019): Crane Down
 * High vertical studio crane drop descending smoothly to eye level in front of the MAXIA Luxury Shower Cubicle.
 */
export function camera04CraneDown(origin: [number, number, number], u: number): CameraPose {
  const e = easeInOutSine(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  return {
    position: [
      ox + THREE.MathUtils.lerp(2.1, 1.05, e),
      oy + THREE.MathUtils.lerp(7.4, 1.52, e),
      oz + THREE.MathUtils.lerp(6.6, 5.2, e),
    ],
    target: [ox, oy + THREE.MathUtils.lerp(1.65, 1.32, e), oz],
    fov: THREE.MathUtils.lerp(36, 40, e),
    roll: THREE.MathUtils.lerp(0.03, 0, e),
  };
}

/**
 * Scene 05 (2020): Epic Drone Reveal
 * Sweeping wide left-colonnade aerial approach soaring across the cosmic hall down to a crisp 3/4 extrusion reveal.
 */
export function camera05EpicDroneReveal(origin: [number, number, number], u: number): CameraPose {
  const e = easeOutExpo(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  const arc = Math.sin(e * Math.PI);
  return {
    position: [
      ox + THREE.MathUtils.lerp(-9.2, 1.45, e) - arc * 1.4,
      oy + THREE.MathUtils.lerp(6.4, 1.55, e) + arc * 0.8,
      oz + THREE.MathUtils.lerp(10.5, 4.35, e),
    ],
    target: [ox, oy + 1.38, oz],
    fov: THREE.MathUtils.lerp(54, 36, e),
    roll: -arc * 0.055,
  };
}

/**
 * Scene 06 (2021): FPV Drone Aggressive
 * Controlled high-energy multi-apex FPV drone slalom banking past the exhibition hall before snapping centered.
 */
export function camera06FpvDroneAggressive(origin: [number, number, number], u: number): CameraPose {
  const t = THREE.MathUtils.clamp(u, 0, 1);
  const e = easeInOutCubic(t);
  const [ox, oy, oz] = origin;
  const slalom = Math.sin(t * Math.PI * 2);
  const decay = 1 - easeOutQuart(t);
  return {
    position: [
      ox + slalom * 5.2 * (0.35 + decay * 0.65) + THREE.MathUtils.lerp(-5.8, 0.35, e),
      oy + 1.45 + Math.cos(t * Math.PI * 2) * 1.55 * decay + (1 - e) * 1.4,
      oz + THREE.MathUtils.lerp(9.6, 5.4, e),
    ],
    target: [
      ox + slalom * 0.55 * decay,
      oy + THREE.MathUtils.lerp(1.1, 1.38, e),
      oz,
    ],
    fov: THREE.MathUtils.lerp(56, 44, e),
    roll: slalom * 0.13 * decay,
  };
}

/**
 * Scene 07 (2022): Bullet Time (Frozen Moment)
 * Tight telephoto orbital arc sweeping steadily across a controlled frozen-moment trajectory around the Railing bay.
 */
export function camera07BulletTime(origin: [number, number, number], u: number): CameraPose {
  const e = easeInOutSine(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  const radius = 5.6;
  const angle = THREE.MathUtils.lerp(-1.12, 0.42, e);
  return {
    position: [
      ox + Math.sin(angle) * radius,
      oy + 1.52,
      oz + Math.cos(angle) * radius,
    ],
    target: [ox, oy + 1.45, oz],
    fov: 31,
    roll: 0,
  };
}

/**
 * Scene 08 (2023): Large Scale Drone Orbit
 * Wide high-altitude stadium drone arc orbiting 205° around the external bi-fold folding door facade.
 */
export function camera08LargeScaleDroneOrbit(origin: [number, number, number], u: number): CameraPose {
  const e = easeInOutCubic(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  const radius = THREE.MathUtils.lerp(8.6, 5.8, e);
  const angle = THREE.MathUtils.lerp(-Math.PI * 0.92, 0.22, e);
  return {
    position: [
      ox + Math.sin(angle) * radius,
      oy + THREE.MathUtils.lerp(4.4, 1.52, e),
      oz + Math.cos(angle) * radius,
    ],
    target: [ox, oy + 1.32, oz],
    fov: THREE.MathUtils.lerp(48, 41, e),
    roll: THREE.MathUtils.lerp(-0.04, 0, e),
  };
}

/**
 * Scene 09 (2024): Epic Drone Reveal (Distinct Right-Flank Reverse Environmental Path)
 * Launches high behind the right flank looking inward across the reflective space floor before descending front-left.
 */
export function camera09EpicDroneRevealAlt(origin: [number, number, number], u: number): CameraPose {
  const e = easeOutQuart(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  const sweep = Math.sin(e * Math.PI);
  return {
    position: [
      ox + THREE.MathUtils.lerp(9.6, -1.25, e) + sweep * 1.2,
      oy + THREE.MathUtils.lerp(7.8, 1.55, e),
      oz + THREE.MathUtils.lerp(-6.5, 5.5, e),
    ],
    target: [ox, oy + 1.45, oz],
    fov: THREE.MathUtils.lerp(52, 40, e),
    roll: sweep * 0.05,
  };
}

/**
 * Scene 10 (2024): Crane Up (High Angle Reveal)
 * Begins low at plinth floor edge and climbs cleanly into a dramatic high-angle downward overview.
 */
export function camera10CraneUpHighAngle(origin: [number, number, number], u: number): CameraPose {
  const e = easeInOutCubic(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  return {
    position: [
      ox + THREE.MathUtils.lerp(0.65, 0, e),
      oy + THREE.MathUtils.lerp(0.88, 5.2, e),
      oz + THREE.MathUtils.lerp(5.1, 6.6, e),
    ],
    target: [ox, oy + THREE.MathUtils.lerp(1.4, 1.15, e), oz],
    fov: THREE.MathUtils.lerp(38, 45, e),
    roll: 0,
  };
}

/**
 * Scene 11 (2025): Slow Cinematic Arc
 * Whisper-smooth horizontal anamorphic arc glide keeping tight editorial composition on Kitchen Profiles.
 */
export function camera11SlowCinematicArc(origin: [number, number, number], u: number): CameraPose {
  const e = easeInOutSine(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  const radius = 5.65;
  const angle = THREE.MathUtils.lerp(-0.68, 0.24, e);
  return {
    position: [
      ox + Math.sin(angle) * radius,
      oy + 1.62,
      oz + Math.cos(angle) * radius,
    ],
    target: [ox, oy + 1.45, oz],
    fov: 35,
    roll: 0,
  };
}

/**
 * Scene 12 (2026): Pedestal Down
 * Pure vertical hydraulic pedestal descent keeping all 5 Trillions Doors framed horizontally across the bay.
 */
export function camera12PedestalDown(origin: [number, number, number], u: number): CameraPose {
  const e = easeInOutCubic(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  return {
    position: [
      ox,
      oy + THREE.MathUtils.lerp(4.65, 1.56, e),
      oz + THREE.MathUtils.lerp(7.6, 7.9, e),
    ],
    target: [
      ox,
      oy + THREE.MathUtils.lerp(2.15, 1.42, e),
      oz,
    ],
    fov: 46,
    roll: 0,
  };
}

/**
 * Scene 13 (2027): Slow Dolly Out
 * Intimate macro starting frame pulling smoothly backward to reveal the grand architectural exhibition vista.
 */
export function camera13SlowDollyOut(origin: [number, number, number], u: number): CameraPose {
  const e = easeInOutSine(THREE.MathUtils.clamp(u, 0, 1));
  const [ox, oy, oz] = origin;
  return {
    position: [
      ox,
      oy + THREE.MathUtils.lerp(1.55, 2.05, e),
      oz + THREE.MathUtils.lerp(3.2, 8.2, e),
    ],
    target: [ox, oy + THREE.MathUtils.lerp(1.5, 1.38, e), oz],
    fov: THREE.MathUtils.lerp(34, 48, e),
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
 * Evaluates the active scene's dedicated camera movement and blends smoothly across scene boundaries
 * so scrolling or jumping between any two chronological scenes is C¹ continuous with zero cuts.
 */
export function evaluateJourneyCamera(progress: number, arrivalBoostU = 1): CameraPose {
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

  // Combine scroll progress with arrival showcase progress so both scrolling & timeline jumps show the full move
  const effectiveU = Math.min(1, Math.max(scrollU, arrivalBoostU));
  const origin = getMilestoneOrigin(idx);
  const currentPose = SCENE_CAMERA_EVALUATORS[idx](origin, effectiveU);

  if (idx === 0) {
    return currentPose;
  }

  // Smooth C¹ cross-fade over the first 20% of each scene from the preceding scene's resting frame
  const blendWindow = 0.2;
  if (scrollU < blendWindow) {
    const prevOrigin = getMilestoneOrigin(idx - 1);
    const prevEndPose = SCENE_CAMERA_EVALUATORS[idx - 1](prevOrigin, 1);
    const alpha = easeInOutCubic(scrollU / blendWindow);
    return lerpPose(prevEndPose, currentPose, alpha);
  }

  return currentPose;
}
