// Tumbleworks — the game state: challenges, goals, scoring and particles.
//
// The world owns the engine, the parts the player placed, the challenge that
// is running and the visible result of it: seconds a bridge held the anvil,
// metres a rover travelled, how tall a tower still stands. It also owns the
// dust and splinters the renderer draws, and the staged scenes the
// screenshot tool asks for.

import { Engine } from './engine.js';
import {
  buildScenery, makePartBody, partById, pinBodies, spawnAnvil,
} from './parts.js';
import {
  CHALLENGES, GAP_LEFT_X, GAP_RIGHT_X, GROUND_Y, MAX_PARTS,
  WORLD_HEIGHT, WORLD_WIDTH, makeRandom,
} from './config.js';

export const PHASE_BUILD = 'build';
export const PHASE_RUN = 'run';
export const PHASE_DONE = 'done';

/** One puff of dust or burst of splinters. */
class Particle {
  constructor(x, y, vx, vy, life, size, color) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.life = life;
    this.maxLife = life;
    this.size = size;
    this.color = color;
  }
}

export class World {
  constructor(seed = 7) {
    this.seed = seed;
    this.random = makeRandom(seed);
    this.engine = new Engine();
    this.scenery = buildScenery(this.engine);
    this.challengeId = 'bridge';
    this.phase = PHASE_BUILD;
    this.partsPlaced = 0;
    this.selectedPart = 'plank';
    this.placedBodies = [];
    this.particles = [];
    this.anvil = null;
    this.anvilTimer = 0;
    this.anvilHeld = false;
    this.runTime = 0;
    this.bestHeight = 0;
    this.roverDistance = 0;
    this.roverStartX = 0;
    this.message = '';
    this.messageUntil = 0;
    this.shake = 0;
    this.time = 0;
    this.goalBanner = '';
    this.goalBannerUntil = 0;
  }

  get challenge() {
    return CHALLENGES[this.challengeId];
  }

  get partCount() {
    return this.placedBodies.length;
  }

  get partsLeft() {
    return MAX_PARTS - this.placedBodies.length;
  }

  /** Switch challenge and clear the yard back to a fresh build. */
  setChallenge(id) {
    if (!CHALLENGES[id]) return;
    this.challengeId = id;
    this.clearYard();
    this.phase = PHASE_BUILD;
    this.say(`${CHALLENGES[id].name} — ${CHALLENGES[id].blurb}`);
  }

  /** Place a part from the toolbar at a world position. */
  placePart(partId, x, y, angle = 0) {
    if (this.partsLeft <= 0) {
      this.say('Out of parts — clear some to keep building.');
      return null;
    }
    const part = partById(partId);
    const body = makePartBody(part, x, y, angle);
    this.engine.addBody(body);
    this.placedBodies.push(body);
    this.partsPlaced++;
    this.puff(x, y, 6, '#c9b18a');
    return body;
  }

  /** Remove a placed body (and any joint holding it). */
  removeBody(body) {
    this.engine.removeBody(body);
    this.placedBodies = this.placedBodies.filter((b) => b !== body);
    this.puff(body.x, body.y, 8, '#c9b18a');
  }

  /** Bolt the two nearest overlapping parts at a world point. */
  pinAt(x, y) {
    const near = this.bodiesNear(x, y, 26);
    if (near.length < 2) {
      this.say('Pin needs two parts touching — drag them together first.');
      return null;
    }
    const joint = pinBodies(this.engine, near[0], near[1], x, y);
    this.puff(x, y, 5, '#e8c96a');
    return joint;
  }

  bodiesNear(x, y, radius) {
    return this.placedBodies.filter((b) => Math.hypot(b.x - x, b.y - y) < b.r + radius);
  }

  /** Start the simulation: drop the test weight, start the clock. */
  startRun() {
    if (this.phase === PHASE_RUN) return;
    if (this.placedBodies.length === 0) {
      this.say('Build something first — pick a part below and click to place it.');
      return;
    }
    this.phase = PHASE_RUN;
    this.runTime = 0;
    this.anvilTimer = 0;
    this.anvilHeld = false;
    this.goalBanner = '';
    if (this.challengeId === 'bridge') {
      this.anvil = spawnAnvil(this.engine, (GAP_LEFT_X + GAP_RIGHT_X) / 2);
    }
    if (this.challengeId === 'rover') {
      const rightmost = Math.max(...this.placedBodies.map((b) => b.x));
      this.roverStartX = rightmost;
      this.roverDistance = 0;
    }
    this.say('Running! Watch it hold — or watch it fall.');
  }

  /** Back to build mode: freeze everything where it landed. */
  stopRun() {
    this.phase = PHASE_BUILD;
    for (const body of this.engine.bodies) {
      if (body.fixed) continue;
      body.vx = 0;
      body.vy = 0;
      body.angVel = 0;
    }
    if (this.anvil) {
      this.engine.removeBody(this.anvil);
      this.anvil = null;
    }
  }

  /** Clear every placed part and start the challenge over. */
  clearYard() {
    this.engine.clearDynamic();
    if (this.anvil) this.anvil = null;
    this.placedBodies = [];
    this.particles = [];
    this.phase = PHASE_BUILD;
    this.runTime = 0;
    this.anvilTimer = 0;
    this.anvilHeld = false;
    this.bestHeight = 0;
    this.roverDistance = 0;
    this.goalBanner = '';
  }

  /** A short-lived message line above the toolbar. */
  say(text, seconds = 4) {
    this.message = text;
    this.messageUntil = this.time + seconds;
  }

  /** A big centre-screen banner for a goal result. */
  banner(text, seconds = 5) {
    this.goalBanner = text;
    this.goalBannerUntil = this.time + seconds;
  }

  puff(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const a = this.random() * Math.PI * 2;
      const speed = 20 + this.random() * 70;
      this.particles.push(new Particle(
        x, y,
        Math.cos(a) * speed, Math.sin(a) * speed - 30,
        0.5 + this.random() * 0.5, 2 + this.random() * 4, color,
      ));
    }
  }

  splinters(x, y, color) {
    for (let i = 0; i < 14; i++) {
      const a = this.random() * Math.PI * 2;
      const speed = 60 + this.random() * 160;
      this.particles.push(new Particle(
        x, y,
        Math.cos(a) * speed, Math.sin(a) * speed - 60,
        0.6 + this.random() * 0.6, 2 + this.random() * 3, color,
      ));
    }
  }

  /** Advance the simulation and the goals by one frame. */
  update(dt) {
    this.time += dt;
    if (this.phase === PHASE_RUN) {
      this.runTime += dt;
      this.engine.step(dt);
      this.readImpacts();
      this.readBreaks();
      this.updateGoals(dt);
    }
    for (const particle of this.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 500 * dt;
      particle.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    this.shake = Math.max(0, this.shake - dt * 30);
  }

  readImpacts() {
    for (const hit of this.engine.impacts) {
      this.puff(hit.x, hit.y, Math.min(10, 2 + Math.floor(hit.strength / 60)), '#cbbf9a');
      if (hit.strength > 320) this.shake = Math.min(10, hit.strength / 60);
    }
  }

  readBreaks() {
    for (const snap of this.engine.breaks) {
      this.splinters(snap.x, snap.y, '#8a5a26');
      this.shake = Math.min(12, this.shake + 4);
    }
  }

  updateGoals(dt) {
    if (this.challengeId === 'bridge' && this.anvil) {
      const held = this.anvil.y > GROUND_Y - 260 && this.anvil.speed < 60;
      const onBridge = this.anvil.x > GAP_LEFT_X - 40 && this.anvil.x < GAP_RIGHT_X + 40;
      if (held && onBridge) {
        this.anvilTimer += dt;
        if (this.anvilTimer >= this.challenge.goalSeconds && !this.anvilHeld) {
          this.anvilHeld = true;
          this.phase = PHASE_DONE;
          this.banner('BRIDGE HOLDS! The anvil stayed put for 5 seconds.');
        }
      } else {
        this.anvilTimer = Math.max(0, this.anvilTimer - dt * 2);
      }
      if (this.anvil.y > GROUND_Y + 120 && this.phase === PHASE_RUN) {
        this.phase = PHASE_DONE;
        this.banner('The anvil fell through — strengthen the middle!');
      }
    }
    if (this.challengeId === 'tower') {
      const tops = this.placedBodies.filter((b) => b.y < GROUND_Y + 40 && b.speed < 40);
      const height = tops.length === 0 ? 0 : Math.max(0, GROUND_Y - Math.min(...tops.map((b) => b.y - b.h / 2)));
      this.bestHeight = Math.max(this.bestHeight, height);
      if (this.runTime >= this.challenge.goalSeconds && this.phase === PHASE_RUN) {
        this.phase = PHASE_DONE;
        const standing = tops.length;
        this.banner(`TOWER STOOD! ${standing} parts still up, ${Math.round(this.bestHeight)} px tall.`);
      }
    }
    if (this.challengeId === 'rover') {
      const rightmost = Math.max(...this.placedBodies.map((b) => b.x), this.roverStartX);
      this.roverDistance = Math.max(0, rightmost - this.roverStartX);
      if (rightmost >= this.challenge.goalDistance && this.phase === PHASE_RUN) {
        this.phase = PHASE_DONE;
        this.banner('ROVER MADE IT! Past the far flag — nice build.');
      }
      if (this.runTime > 25 && this.phase === PHASE_RUN) {
        this.phase = PHASE_DONE;
        this.banner(`The rover stopped at ${Math.round(this.roverDistance)} px. Tweak it and try again!`);
      }
    }
  }

  /** Result line the HUD shows while a run is going. */
  resultLine() {
    if (this.challengeId === 'bridge') {
      if (this.anvilHeld) return 'Goal met — bridge held the anvil!';
      if (this.anvil) return `Anvil held: ${this.anvilTimer.toFixed(1)}s / ${this.challenge.goalSeconds}s`;
      return 'Press RUN to drop the anvil on your bridge.';
    }
    if (this.challengeId === 'tower') {
      return `Tallest so far: ${Math.round(this.bestHeight)} px — hold ${this.challenge.goalSeconds}s`;
    }
    return `Rover travelled: ${Math.round(this.roverDistance)} px — flag at ${this.challenge.goalDistance} px`;
  }

  // ---- staged scenes for the screenshot tool (deterministic) ----

  /** A tall crate-and-plank tower, already wobbling, for the cover shot. */
  stageCollapse(seed = 11) {
    this.setChallenge('tower');
    const rnd = makeRandom(seed);
    // Six crates stacked square on the meadow, a plank cap, two beams
    // leaning like a roof and a ball perched on top: it stands for a
    // breath, then the roof slides and the whole tower leans over.
    let y = GROUND_Y - 26;
    for (let row = 0; row < 6; row++) {
      const wobble = (rnd() - 0.5) * 6;
      this.placePart('crate', 380 + wobble, y, (rnd() - 0.5) * 0.04);
      y -= 52;
    }
    this.placePart('plank', 380, y + 18, 0.03);
    this.placePart('beam', 332, y - 16, 0.45);
    this.placePart('beam', 428, y - 16, -0.45);
    this.placePart('ball', 470, y - 30, 0);
    this.placePart('crate', 380, y - 44, 0.08);
    this.phase = PHASE_RUN;
    this.runTime = 0;
  }

  /** A wheeled cart sailing over the gap, dust behind it. */
  stageRoverFlight(seed = 23) {
    this.setChallenge('rover');
    void seed;
    const cart = this.placePart('beam', 700, GROUND_Y - 90, 0);
    const wheelA = this.placePart('wheel', 660, GROUND_Y - 40, 0);
    const wheelB = this.placePart('wheel', 745, GROUND_Y - 40, 0);
    const crate = this.placePart('crate', 700, GROUND_Y - 130, 0.05);
    if (cart && wheelA) pinBodies(this.engine, cart, wheelA, 668, GROUND_Y - 62);
    if (cart && wheelB) pinBodies(this.engine, cart, wheelB, 738, GROUND_Y - 62);
    if (cart && crate) pinBodies(this.engine, cart, crate, 700, GROUND_Y - 104);
    for (const body of [cart, wheelA, wheelB, crate]) {
      if (!body) continue;
      body.vx = 520;
      body.vy = -260;
      body.x += 60;
    }
    this.roverStartX = 700;
    this.phase = PHASE_RUN;
    this.runTime = 0;
    // No message bubble: the rover must be unobstructed.
    this.message = '';
    this.messageUntil = 0;
  }

  /** A plank bridge across the gap with the anvil resting on it. */
  stageBridgeHold(seed = 5) {
    this.setChallenge('bridge');
    void seed;
    // Deck: four planks end to end, the outer two reaching 80 px onto
    // the cliffs so the deck bears on a face, not a point. Each joint
    // gets TWO pins — one at the top edge, one at the bottom — so the
    // joint cannot hinge: a single pin lets the deck fold like a chain,
    // two make it a stiff beam. And a pier of four stone blocks rises
    // from the pit floor to carry the middle joint: the anvil's weight
    // goes straight down the pier instead of bending the deck.
    const p1 = this.placePart('plank', 620, GROUND_Y - 12, 0);
    const p2 = this.placePart('plank', 740, GROUND_Y - 12, 0);
    const p3 = this.placePart('plank', 860, GROUND_Y - 12, 0);
    const p4 = this.placePart('plank', 980, GROUND_Y - 12, 0);
    const joints = [[p1, p2, 680], [p2, p3, 800], [p3, p4, 920]];
    for (const [a, b, x] of joints) {
      if (!a || !b) continue;
      pinBodies(this.engine, a, b, x, GROUND_Y - 20);
      pinBodies(this.engine, a, b, x, GROUND_Y - 4);
    }
    for (let i = 0; i < 4; i++) {
      this.placePart('block', 800, GROUND_Y + 192 - i * 56, 0);
    }
    this.anvil = spawnAnvil(this.engine, 800);
    this.anvil.y = GROUND_Y - 110;
    this.anvil.vy = 30;
    this.phase = PHASE_RUN;
    this.runTime = 0;
    // No message bubble: the deck and the anvil must be unobstructed.
    this.message = '';
    this.messageUntil = 0;
  }

  /** A half-built bridge with the toolbar front and centre. */
  stageHalfBuilt() {
    this.setChallenge('bridge');
    // A crate stack on the left cliff, a deck reaching halfway across the
    // gap, a leaning beam and a ball waiting to be placed: clearly a build
    // in progress, with the toolbar right below it.
    this.placePart('crate', 600, GROUND_Y - 26, 0);
    this.placePart('crate', 600, GROUND_Y - 78, 0.06);
    this.placePart('plank', GAP_LEFT_X + 60, GROUND_Y - 12, 0);
    this.placePart('plank', 800, GROUND_Y - 12, 0.03);
    this.placePart('beam', 700, GROUND_Y - 50, 0.4);
    this.placePart('ball', 600, GROUND_Y - 130, 0);
    this.selectedPart = 'plank';
    this.phase = PHASE_BUILD;
    // No message bubble: the structure and the toolbar must be unobstructed.
    this.message = '';
    this.messageUntil = 0;
  }
}
