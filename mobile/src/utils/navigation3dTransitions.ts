import type { Transition, Variants } from 'framer-motion';

/**
 * Shared Hybrid 3D Navigation Transition System for TAITON.
 *
 * Strategy mapping:
 * 1. `perspective-slide` (340ms): Primary routes (Home <-> Shop via CTAs/Back, Home/Shop <-> Contact).
 * 2. `cube` (380ms): Selected top-level full-screen routes (Bucket confirmation sheet, Video Theater).
 * 3. `panel-reveal` (300ms): Category navigation (Shop <-> Category Filter, Category Strip switch).
 * 4. `bottom-tab` (260ms): Lightweight directional depth transition for bottom nav tabs.
 *
 * All presets animate strictly GPU-composited `transform` and `opacity` properties inside
 * a shared `perspective: 1200px` host with `#FFFFFF` ground and `prefers-reduced-motion` support.
 */

export type HybridTransitionKind =
  | 'perspective-slide'
  | 'cube'
  | 'panel-reveal'
  | 'bottom-tab';

export type NavDirection = 1 | -1;

export const NAV_3D_PERSPECTIVE_PX = 1200;

export const NAV_3D_EASE: readonly [number, number, number, number] = [0.22, 1, 0.36, 1];

export const NAV_DURATION_MS = {
  bottomTab: 260,
  panelReveal: 300,
  perspectiveSlide: 340,
  cube: 380,
  reduced: 120,
} as const;

export function getHybridTransition(
  kind: HybridTransitionKind,
  shouldReduceMotion: boolean,
): Transition {
  if (shouldReduceMotion) {
    return { duration: NAV_DURATION_MS.reduced / 1000, ease: 'easeOut' };
  }
  const durationSec =
    kind === 'cube'
      ? NAV_DURATION_MS.cube / 1000
      : kind === 'perspective-slide'
        ? NAV_DURATION_MS.perspectiveSlide / 1000
        : kind === 'panel-reveal'
          ? NAV_DURATION_MS.panelReveal / 1000
          : NAV_DURATION_MS.bottomTab / 1000;

  return { duration: durationSec, ease: NAV_3D_EASE };
}

/**
 * Primary 3D Perspective Slide:
 * Forward (+1): incoming glides from right while previous moves slightly backward & left with subtle Y tilt.
 * Reverse (-1): incoming returns from left depth while current exits smoothly toward the right.
 */
export function buildPerspectiveSlideVariants(shouldReduceMotion: boolean): Variants {
  if (shouldReduceMotion) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: 0.12, ease: 'easeOut' } },
      exit: { opacity: 0, transition: { duration: 0.12, ease: 'easeOut' } },
    };
  }
  return {
    initial: (dir: NavDirection = 1) =>
      dir > 0
        ? {
            opacity: 0.92,
            x: '100%',
            z: 0,
            scale: 1,
            rotateY: -4,
          }
        : {
            opacity: 0.65,
            x: '-18%',
            z: -110,
            scale: 0.94,
            rotateY: 7,
          },
    animate: {
      opacity: 1,
      x: '0%',
      z: 0,
      scale: 1,
      rotateY: 0,
      transition: { duration: NAV_DURATION_MS.perspectiveSlide / 1000, ease: NAV_3D_EASE },
    },
    exit: (dir: NavDirection = 1) =>
      dir > 0
        ? {
            opacity: 0.65,
            x: '-18%',
            z: -110,
            scale: 0.94,
            rotateY: 7,
            transition: { duration: NAV_DURATION_MS.perspectiveSlide / 1000, ease: NAV_3D_EASE },
          }
        : {
            opacity: 0.9,
            x: '100%',
            z: 0,
            scale: 0.97,
            rotateY: -5,
            transition: { duration: NAV_DURATION_MS.perspectiveSlide / 1000, ease: NAV_3D_EASE },
          },
  };
}

/**
 * Secondary 3D Cube Hinge variants for selected full-screen destinations
 * (e.g., Bucket Screen confirmation view, Category Video Theater).
 * Uses `backfaceVisibility: hidden` inside `#120C07` stage to eliminate gaps/flashes.
 */
export const CUBE_TRANSITION_VARIANTS = {
  reduced: {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
  },
  forward: {
    initial: {
      opacity: 0.55,
      x: '42%',
      z: -60,
      rotateY: 64,
      scale: 0.92,
    },
    animate: {
      opacity: 1,
      x: '0%',
      z: 0,
      rotateY: 0,
      scale: 1,
    },
    exit: {
      opacity: 0.45,
      x: '46%',
      z: -70,
      rotateY: 68,
      scale: 0.92,
    },
  },
} as const;

/**
 * Category Navigation 3D Panel Reveal (Shop <-> Category Filter, Category <-> Product List).
 * Controlled layered depth + opacity without disorienting full-screen rotation.
 */
export function buildCategoryPanelRevealVariants(shouldReduceMotion: boolean): Variants {
  if (shouldReduceMotion) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: 0.1 } },
      exit: { opacity: 0, transition: { duration: 0.1 } },
    };
  }
  return {
    initial: (dir: 'forward' | 'back' = 'forward') =>
      dir === 'forward'
        ? {
            opacity: 0,
            x: '14%',
            y: 6,
            z: -72,
            scale: 0.955,
            rotateX: 2.5,
          }
        : {
            opacity: 0,
            x: '-14%',
            y: 0,
            z: -56,
            scale: 0.96,
            rotateX: 0,
          },
    animate: {
      opacity: 1,
      x: '0%',
      y: 0,
      z: 0,
      scale: 1,
      rotateX: 0,
      transition: { duration: NAV_DURATION_MS.panelReveal / 1000, ease: NAV_3D_EASE },
    },
    exit: (dir: 'forward' | 'back' = 'forward') =>
      dir === 'forward'
        ? {
            opacity: 0,
            x: '-12%',
            y: 0,
            z: -60,
            scale: 0.955,
            rotateX: 0,
            transition: { duration: NAV_DURATION_MS.panelReveal / 1000, ease: NAV_3D_EASE },
          }
        : {
            opacity: 0,
            x: '14%',
            y: 4,
            z: -48,
            scale: 0.96,
            rotateX: 0,
            transition: { duration: NAV_DURATION_MS.panelReveal / 1000, ease: NAV_3D_EASE },
          },
  };
}

/**
 * Lightweight Bottom Navigation tab content transition (subtle horizontal offset + opacity + depth).
 * Keeps the bottom bar rock-steady and avoids heavy cube rotation.
 */
export function buildBottomTabVariants(shouldReduceMotion: boolean): Variants {
  if (shouldReduceMotion) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: 0.1 } },
      exit: { opacity: 0, transition: { duration: 0.1 } },
    };
  }
  return {
    initial: (dir: NavDirection = 1) => ({
      opacity: 0.35,
      x: dir > 0 ? '18%' : '-18%',
      z: -36,
      scale: 0.975,
    }),
    animate: {
      opacity: 1,
      x: '0%',
      z: 0,
      scale: 1,
      transition: { duration: NAV_DURATION_MS.bottomTab / 1000, ease: NAV_3D_EASE },
    },
    exit: (dir: NavDirection = 1) => ({
      opacity: 0.2,
      x: dir > 0 ? '-14%' : '14%',
      z: -44,
      scale: 0.97,
      transition: { duration: NAV_DURATION_MS.bottomTab / 1000, ease: NAV_3D_EASE },
    }),
  };
}
