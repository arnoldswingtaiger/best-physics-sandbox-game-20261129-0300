// Tumbleworks — shared constants and the seeded random source.
//
// Every number the simulation and the screenshots depend on lives here, so a
// staged scene can be replayed exactly: the same seed always builds the same
// tower, drops the same anvil and breaks the same joint.

export const WORLD_WIDTH = 1600;
export const WORLD_HEIGHT = 900;
export const GROUND_Y = 780;
export const GAP_LEFT_X = 640;
export const GAP_RIGHT_X = 960;
export const GAP_WIDTH = GAP_RIGHT_X - GAP_LEFT_X;
export const GRAVITY = 1400;
export const STEP = 1 / 120;
export const MAX_PARTS = 24;
export const GRID = 8;

export const CHALLENGES = {
  bridge: {
    id: 'bridge',
    name: 'Bridge the Gap',
    blurb: 'Span the gap, then hold the anvil for 5 seconds.',
    goalSeconds: 5,
  },
  tower: {
    id: 'tower',
    name: 'Tower Up',
    blurb: 'Stack parts as tall as you can. Survive 10 seconds.',
    goalSeconds: 10,
  },
  rover: {
    id: 'rover',
    name: 'Rover Run',
    blurb: 'Build a wheeled cart and roll it past the far flag.',
    goalDistance: 1180,
  },
};

/** Small deterministic generator (mulberry32) so staged scenes replay. */
export function makeRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Clamp a value into a range. */
export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

/** Round to the build grid so placed parts line up neatly. */
export function snap(value) {
  return Math.round(value / GRID) * GRID;
}
