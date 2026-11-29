// Tumbleworks — the parts a player can place, and the static scenery.
//
// Each part is a small recipe: shape, size, material and weight. The toolbar
// shows them in this order, and the world asks this file whenever it needs a
// fresh body — a plank from the toolbar, a wheel for a cart, the anvil for a
// challenge. Nothing here knows about the mouse or the screen.

import { Body, Joint } from './engine.js';
import { GAP_LEFT_X, GAP_RIGHT_X, GROUND_Y, WORLD_WIDTH } from './config.js';

export const MATERIALS = {
  wood: { fill: '#b07a3e', dark: '#8a5a26', light: '#d9a35f', weight: 1.0 },
  metal: { fill: '#8d99a8', dark: '#5d6875', light: '#c3cedb', weight: 1.9 },
  stone: { fill: '#9a938a', dark: '#6f6862', light: '#c4bdb4', weight: 2.6 },
  rope: { fill: '#c9a86a', dark: '#a5854c', light: '#e2c491', weight: 0.2 },
  rubber: { fill: '#33302e', dark: '#1d1b1a', light: '#5a5552', weight: 1.1 },
  iron: { fill: '#4a4f57', dark: '#2e3238', light: '#767e8a', weight: 3.4 },
};

/** The build toolbar, in the order it is drawn. */
export const PARTS = [
  { id: 'plank', name: 'Plank', kind: 'box', w: 120, h: 16, material: 'wood', hint: 'Long light beam — bridge decks love it' },
  { id: 'beam', name: 'Beam', kind: 'box', w: 84, h: 20, material: 'wood', hint: 'Short sturdy beam for frames' },
  { id: 'bar', name: 'Steel bar', kind: 'box', w: 100, h: 12, material: 'metal', hint: 'Heavy and stiff — holds a lot, weighs a lot' },
  { id: 'block', name: 'Stone block', kind: 'box', w: 56, h: 56, material: 'stone', hint: 'A heavy anchor or a counterweight' },
  { id: 'crate', name: 'Crate', kind: 'box', w: 52, h: 52, material: 'wood', hint: 'Light box — stack it, stand on it' },
  { id: 'ball', name: 'Ball', kind: 'circle', r: 26, material: 'rubber', hint: 'Bounces and rolls — knock things over' },
  { id: 'wheel', name: 'Wheel', kind: 'circle', r: 30, material: 'rubber', hint: 'Bolt it to a frame with a pin and roll' },
  { id: 'rope', name: 'Rope', kind: 'rope', length: 110, material: 'rope', hint: 'Tie two parts together — pulls, never pushes' },
  { id: 'anvil', name: 'Anvil', kind: 'box', w: 64, h: 40, material: 'iron', hint: 'The test weight: 3× heavier than stone' },
];

/** Look a part up by its toolbar id. */
export function partById(id) {
  return PARTS.find((p) => p.id === id) || PARTS[0];
}

/** Build a fresh dynamic body for a part at a position and angle. */
export function makePartBody(part, x, y, angle = 0) {
  const material = MATERIALS[part.material];
  if (part.kind === 'circle') {
    return new Body('circle', {
      x, y, r: part.r, angle, material: part.material,
      density: material.weight, restitution: part.id === 'ball' ? 0.55 : 0.15,
      friction: part.id === 'wheel' ? 0.9 : 0.55,
    });
  }
  return new Body('box', {
    x, y, w: part.w, h: part.h, angle, material: part.material,
    density: material.weight,
    friction: part.id === 'anvil' ? 0.8 : 0.55,
  });
}

/**
 * Bolt two bodies together at a world point: a pin through both parts.
 * Returns the joint, or null when the point misses both bodies.
 */
export function pinBodies(engine, a, b, wx, wy) {
  const pa = toLocal(a, wx, wy);
  const pb = toLocal(b, wx, wy);
  const joint = new Joint('pin', a, b, pa.x, pa.y, pb.x, pb.y, {
    restLength: 0,
    breakForce: 200,
  });
  return engine.addJoint(joint);
}

/** Tie two bodies with a rope of the given length, anchored at world points. */
export function ropeBodies(engine, a, b, ax, ay, bx, by) {
  const pa = toLocal(a, ax, ay);
  const pb = toLocal(b, bx, by);
  const length = Math.hypot(bx - ax, by - ay);
  const joint = new Joint('rope', a, b, pa.x, pa.y, pb.x, pb.y, {
    restLength: length,
    breakForce: 120,
  });
  return engine.addJoint(joint);
}

function toLocal(body, wx, wy) {
  const c = Math.cos(-body.angle);
  const s = Math.sin(-body.angle);
  const dx = wx - body.x;
  const dy = wy - body.y;
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}

/** The ground and the two cliffs with the gap between them. */
export function buildScenery(engine) {
  const ground = (x, y, w, h) => engine.addBody(new Body('box', {
    x, y, w, h, material: 'stone', fixed: true, label: 'ground',
  }));
  // Left meadow, right meadow, and the pit floor far below the gap.
  ground(GAP_LEFT_X / 2, GROUND_Y + 60, GAP_LEFT_X, 120);
  ground(GAP_RIGHT_X + (WORLD_WIDTH - GAP_RIGHT_X) / 2, GROUND_Y + 60, WORLD_WIDTH - GAP_RIGHT_X, 120);
  ground(WORLD_WIDTH / 2, GROUND_Y + 260, WORLD_WIDTH, 80);
  // A wooden launch ramp on the left cliff for the rover challenge:
  // its low end touches the meadow, its high end overlooks the gap.
  const ramp = engine.addBody(new Body('box', {
    x: GAP_LEFT_X - 130, y: GROUND_Y - 22, w: 210, h: 18,
    angle: -0.22, material: 'wood', fixed: true, label: 'ramp',
  }));
  return { ramp };
}

/** A fresh anvil, dropped above the gap for the bridge test. */
export function spawnAnvil(engine, x) {
  const part = partById('anvil');
  const body = makePartBody(part, x, GROUND_Y - 200, 0);
  body.label = 'anvil';
  return engine.addBody(body);
}
