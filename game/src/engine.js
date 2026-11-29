// Tumbleworks — a small hand-written 2D rigid-body engine.
//
// Circles and rectangles only, gravity, friction, restitution and two kinds
// of link: a pin (a bolt that holds two parts together at a point) and a rope
// (a link that only pulls, never pushes, and snaps when overstretched).
// Fixed timestep, no allocation in the hot loop beyond a few scratch objects.

import { GRAVITY } from './config.js';

const ITERATIONS = 12;
const SLOP = 0.5;
const CORRECTION = 0.6;

let nextBodyId = 1;
let nextJointId = 1;

/** A physical thing: a box or a circle with a material name for the renderer. */
export class Body {
  constructor(shape, options) {
    this.id = nextBodyId++;
    this.shape = shape; // 'box' | 'circle'
    this.x = options.x;
    this.y = options.y;
    this.vx = 0;
    this.vy = 0;
    this.angle = options.angle || 0;
    this.angVel = 0;
    this.material = options.material || 'wood';
    this.fixed = !!options.fixed;
    this.label = options.label || '';
    if (shape === 'box') {
      this.w = options.w;
      this.h = options.h;
      this.r = Math.hypot(this.w, this.h) / 2;
    } else {
      this.r = options.r;
      this.w = options.r * 2;
      this.h = options.r * 2;
    }
    const density = options.density || 1;
    this.mass = this.fixed ? 0 : density * (shape === 'box' ? this.w * this.h : Math.PI * this.r * this.r) / 1000;
    this.invMass = this.fixed || this.mass === 0 ? 0 : 1 / this.mass;
    const inertia = shape === 'box'
      ? this.mass * (this.w * this.w + this.h * this.h) / 12
      : this.mass * this.r * this.r / 2;
    this.invInertia = this.fixed || inertia === 0 ? 0 : 1 / inertia;
    this.restitution = options.restitution ?? 0.08;
    this.friction = options.friction ?? 0.55;
    this.broken = false;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  /** The four corners of a box in world space. */
  corners() {
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    const hw = this.w / 2;
    const hh = this.h / 2;
    return [
      { x: this.x - hw * c + hh * s, y: this.y - hw * s - hh * c },
      { x: this.x + hw * c + hh * s, y: this.y + hw * s - hh * c },
      { x: this.x + hw * c - hh * s, y: this.y + hw * s + hh * c },
      { x: this.x - hw * c - hh * s, y: this.y - hw * s + hh * c },
    ];
  }

  /** Move a point fixed on this body (local offset) to world space. */
  pointAt(lx, ly) {
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    return { x: this.x + lx * c - ly * s, y: this.y + lx * s + ly * c };
  }

  /** Velocity of a world point on this body, including rotation. */
  pointVelocity(px, py) {
    const rx = px - this.x;
    const ry = py - this.y;
    return { x: this.vx - this.angVel * ry, y: this.vy + this.angVel * rx };
  }
}

/** A link between two bodies at local anchor points. */
export class Joint {
  constructor(kind, a, b, ax, ay, bx, by, options = {}) {
    this.id = nextJointId++;
    this.kind = kind; // 'pin' | 'rope'
    this.a = a;
    this.b = b;
    this.ax = ax;
    this.ay = ay;
    this.bx = bx;
    this.by = by;
    this.restLength = options.restLength ?? 0;
    this.breakForce = options.breakForce ?? Infinity;
    this.broken = false;
    this.strain = 0;
  }

  /** Current distance between the two anchor points. */
  currentLength() {
    const pa = this.a.pointAt(this.ax, this.ay);
    const pb = this.b.pointAt(this.bx, this.by);
    return Math.hypot(pb.x - pa.x, pb.y - pa.y);
  }
}

/** The world: bodies, joints, gravity, collision and the solver. */
export class Engine {
  constructor() {
    this.bodies = [];
    this.joints = [];
    this.impacts = []; // {x, y, strength} filled each step for dust and sound
    this.breaks = []; // joints that snapped this step
  }

  addBody(body) {
    this.bodies.push(body);
    return body;
  }

  addJoint(joint) {
    this.joints.push(joint);
    return joint;
  }

  removeBody(body) {
    this.bodies = this.bodies.filter((b) => b !== body);
    this.joints = this.joints.filter((j) => j.a !== body && j.b !== body);
  }

  clearDynamic() {
    this.bodies = this.bodies.filter((b) => b.fixed);
    this.joints = this.joints.filter((j) => j.a.fixed && j.b.fixed);
  }

  /** One fixed step: gravity, joints, collisions, integration. */
  step(dt) {
    this.impacts.length = 0;
    this.breaks.length = 0;
    for (const body of this.bodies) {
      if (body.fixed) continue;
      body.vy += GRAVITY * dt;
    }
    for (let i = 0; i < ITERATIONS; i++) this.solveJoints();
    // Several collision passes per step: a stack's load only travels one
    // body per pass, so a single pass lets the bottom crate sink under
    // the weight of the crates above it.
    for (let i = 0; i < 6; i++) this.solveCollisions(dt);
    for (const body of this.bodies) {
      if (body.fixed) continue;
      body.x += body.vx * dt;
      body.y += body.vy * dt;
      body.angle += body.angVel * dt;
      body.vx *= 0.9995;
      body.angVel *= 0.995;
    }
  }

  solveJoints() {
    for (const joint of this.joints) {
      if (joint.broken) continue;
      const pa = joint.a.pointAt(joint.ax, joint.ay);
      const pb = joint.b.pointAt(joint.bx, joint.by);
      let dx = pb.x - pa.x;
      let dy = pb.y - pa.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      if (joint.kind === 'rope' && dist <= joint.restLength) continue;
      const error = joint.kind === 'rope' ? dist - joint.restLength : dist - joint.restLength;
      const nx = dx / dist;
      const ny = dy / dist;
      const a = joint.a;
      const b = joint.b;
      const ra = { x: pa.x - a.x, y: pa.y - a.y };
      const rb = { x: pb.x - b.x, y: pb.y - b.y };
      const massSum = a.invMass + b.invMass
        + a.invInertia * Math.pow(ra.x * ny - ra.y * nx, 2)
        + b.invInertia * Math.pow(rb.x * ny - rb.y * nx, 2);
      if (massSum === 0) continue;
      const lambda = -error / massSum;
      joint.strain = Math.max(joint.strain * 0.9, Math.abs(lambda));
      if (Math.abs(lambda) > joint.breakForce) {
        joint.broken = true;
        this.breaks.push({ joint, x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 });
        continue;
      }
      const impulse = lambda * CORRECTION;
      this.applyImpulse(a, pa, -nx * impulse, -ny * impulse);
      this.applyImpulse(b, pb, nx * impulse, ny * impulse);
    }
    this.joints = this.joints.filter((j) => !j.broken);
  }

  applyImpulse(body, point, ix, iy) {
    if (body.invMass === 0) return;
    body.vx += ix * body.invMass;
    body.vy += iy * body.invMass;
    const rx = point.x - body.x;
    const ry = point.y - body.y;
    body.angVel += body.invInertia * (rx * iy - ry * ix);
  }

  solveCollisions(dt) {
    const list = this.bodies;
    for (let i = 0; i < list.length; i++) {
      for (let k = i + 1; k < list.length; k++) {
        const a = list[i];
        const b = list[k];
        if (a.invMass === 0 && b.invMass === 0) continue;
        if (Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r + 4) continue;
        this.collide(a, b, dt);
      }
    }
  }

  collide(a, b, dt) {
    let normal;
    let depth;
    let contacts;
    if (a.shape === 'circle' && b.shape === 'circle') {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      depth = a.r + b.r - dist;
      if (depth <= 0) return;
      normal = { x: dx / dist, y: dy / dist };
      contacts = [{ x: a.x + normal.x * a.r, y: a.y + normal.y * a.r }];
    } else if (a.shape === 'circle' || b.shape === 'circle') {
      const circle = a.shape === 'circle' ? a : b;
      const box = a.shape === 'circle' ? b : a;
      const flip = a.shape === 'circle';
      const hit = circleBoxHit(circle, box);
      if (!hit) return;
      normal = flip ? { x: -hit.nx, y: -hit.ny } : { x: hit.nx, y: hit.ny };
      depth = hit.depth;
      contacts = [hit.point];
    } else {
      const hit = boxBoxHit(a, b);
      if (!hit) return;
      normal = hit.normal;
      depth = hit.depth;
      contacts = hit.points;
    }
    this.separate(a, b, normal, depth);
    for (const contact of contacts) {
      this.impulse(a, b, normal, contact, dt);
    }
  }

  separate(a, b, normal, depth) {
    const totalInv = a.invMass + b.invMass;
    if (totalInv === 0) return;
    const push = Math.max(depth - SLOP, 0) * CORRECTION / totalInv;
    a.x -= normal.x * push * a.invMass;
    a.y -= normal.y * push * a.invMass;
    b.x += normal.x * push * b.invMass;
    b.y += normal.y * push * b.invMass;
  }

  impulse(a, b, normal, contact, dt) {
    const va = a.pointVelocity(contact.x, contact.y);
    const vb = b.pointVelocity(contact.x, contact.y);
    const rvx = vb.x - va.x;
    const rvy = vb.y - va.y;
    const along = rvx * normal.x + rvy * normal.y;
    if (along > 0) return;
    const restitution = Math.min(a.restitution, b.restitution);
    const ra = { x: contact.x - a.x, y: contact.y - a.y };
    const rb = { x: contact.x - b.x, y: contact.y - b.y };
    const raCross = ra.x * normal.y - ra.y * normal.x;
    const rbCross = rb.x * normal.y - rb.y * normal.x;
    const massSum = a.invMass + b.invMass
      + a.invInertia * raCross * raCross + b.invInertia * rbCross * rbCross;
    if (massSum === 0) return;
    const j = -(1 + restitution) * along / massSum;
    const ix = normal.x * j;
    const iy = normal.y * j;
    this.applyImpulse(a, contact, -ix, -iy);
    this.applyImpulse(b, contact, ix, iy);
    // Friction along the tangent.
    const tx = -normal.y;
    const ty = normal.x;
    const tang = rvx * tx + rvy * ty;
    const mu = Math.sqrt(a.friction * b.friction);
    const jt = -tang / massSum;
    const clamped = Math.max(-mu * j, Math.min(mu * j, jt));
    this.applyImpulse(a, contact, -tx * clamped, -ty * clamped);
    this.applyImpulse(b, contact, tx * clamped, ty * clamped);
    const strength = -along;
    if (strength > 90) {
      this.impacts.push({ x: contact.x, y: contact.y, strength });
    }
    void dt;
  }
}

/** Circle against a box: normal points from the box toward the circle. */
function circleBoxHit(circle, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const hw = box.w / 2;
  const hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  let nx = lx - cx;
  let ny = ly - cy;
  let dist = Math.hypot(nx, ny);
  let depth;
  if (dist > 0.0001) {
    depth = circle.r - dist;
    if (depth <= 0) return null;
    nx /= dist;
    ny /= dist;
  } else {
    // Centre inside the box: push out along the smallest penetration axis.
    const px = hw - Math.abs(lx);
    const py = hh - Math.abs(ly);
    if (px < py) {
      nx = lx >= 0 ? 1 : -1;
      ny = 0;
      depth = circle.r + px;
    } else {
      nx = 0;
      ny = ly >= 0 ? 1 : -1;
      depth = circle.r + py;
    }
  }
  const wc = Math.cos(box.angle);
  const ws = Math.sin(box.angle);
  const worldNx = nx * wc - ny * ws;
  const worldNy = nx * ws + ny * wc;
  const px = box.x + (cx * wc - cy * ws);
  const py = box.y + (cx * ws + cy * wc);
  return { nx: worldNx, ny: worldNy, depth, point: { x: px, y: py } };
}

/** Box against box with the separating axis theorem. */
function boxBoxHit(a, b) {
  const axes = boxAxes(a).concat(boxAxes(b));
  let bestDepth = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectBox(a, axis);
    const pb = projectBox(b, axis);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < bestDepth) {
      bestDepth = overlap;
      bestAxis = axis;
    }
  }
  // Face the normal from A toward B.
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * bestAxis.x + dy * bestAxis.y < 0) {
    bestAxis = { x: -bestAxis.x, y: -bestAxis.y };
  }
  // Contacts: the corners of each box that lie inside the other. Keep the
  // two farthest apart as the contact pair: a plank resting on a cliff
  // touches at both ends of its bearing face, and a single averaged point
  // in the middle cannot resist the turning moment, so the deck would fold.
  const points = [];
  for (const corner of a.corners()) {
    if (pointInBox(corner, b)) points.push(corner);
  }
  for (const corner of b.corners()) {
    if (pointInBox(corner, a)) points.push(corner);
  }
  let contactPoints;
  if (points.length === 0) {
    // Faces cross with no corner inside (a long plank over a box):
    // meet halfway between the centres.
    contactPoints = [{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }];
  } else if (points.length === 1) {
    contactPoints = points;
  } else {
    let first = points[0];
    let second = points[1];
    let best = -1;
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const d = (points[i].x - points[j].x) ** 2 + (points[i].y - points[j].y) ** 2;
        if (d > best) {
          best = d;
          first = points[i];
          second = points[j];
        }
      }
    }
    contactPoints = [first, second];
  }
  return { normal: bestAxis, depth: bestDepth, points: contactPoints };
}

/** Is a world point inside a (possibly rotated) box? */
function pointInBox(p, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const lx = (p.x - box.x) * c - (p.y - box.y) * s;
  const ly = (p.x - box.x) * s + (p.y - box.y) * c;
  return Math.abs(lx) <= box.w / 2 + 0.5 && Math.abs(ly) <= box.h / 2 + 0.5;
}

function boxAxes(box) {
  const c = Math.cos(box.angle);
  const s = Math.sin(box.angle);
  return [
    { x: c, y: s },
    { x: -s, y: c },
  ];
}

function projectBox(box, axis) {
  let min = Infinity;
  let max = -Infinity;
  for (const corner of box.corners()) {
    const d = corner.x * axis.x + corner.y * axis.y;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}
