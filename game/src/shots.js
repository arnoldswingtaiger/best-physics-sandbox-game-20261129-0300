// Tumbleworks — the staged scenes behind ?shot=cover|vehicle|bridge|toolbar.
//
// Each scene builds a real setup with the world's own placement calls, runs
// the real simulation forward a fixed number of steps, and then tells the
// screenshot tool the frame is ready. The same seed always gives the same
// frame, so a re-take matches the first one.

import { STEP } from './config.js';

/** Scene lengths in simulation seconds before the frame is taken. */
const SCENE_RUN = {
  cover: 0.7,
  vehicle: 0.3,
  bridge: 1.6,
  toolbar: 0,
};

/**
 * Stage a scene on the world and run it forward. Returns true when the
 * scene is ready to capture; the caller sets window.__shotReady.
 */
export function stageShot(world, name) {
  const runSeconds = SCENE_RUN[name] ?? 0;
  if (name === 'cover') world.stageCollapse(11);
  else if (name === 'vehicle') world.stageRoverFlight(23);
  else if (name === 'bridge') world.stageBridgeHold(5);
  else if (name === 'toolbar') world.stageHalfBuilt();
  else return false;
  const steps = Math.round(runSeconds / STEP);
  for (let i = 0; i < steps; i++) world.update(STEP);
  // Let one more rendered frame settle before the capture.
  world.update(STEP);
  return true;
}
