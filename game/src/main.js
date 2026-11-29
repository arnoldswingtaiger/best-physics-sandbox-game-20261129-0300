// Tumbleworks — bootstrap and the fixed-timestep game loop.
//
// The canvas is a fixed 1600×900 world scaled to the window. The loop runs
// the simulation in 1/120 s steps so a scene plays the same on any machine,
// draws every frame, and plays a thud for the frame's hardest impact. With
// ?shot=<name> in the URL the game stages a screenshot scene instead of
// opening the title yard, and sets window.__shotReady when the frame is set.

import { STEP, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { World } from './world.js';
import { drawWorld } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('yard');
const ctx = canvas.getContext('2d');
canvas.width = WORLD_WIDTH;
canvas.height = WORLD_HEIGHT;

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : 7;
const shotName = params.get('shot');

const world = new World(seed);
const audio = new SoundBank();
const input = new Input(canvas, world, audio);

world.say('Bridge the Gap — build across, then press RUN to drop the anvil.');

let staged = false;
if (shotName) {
  staged = stageShot(world, shotName);
  if (staged) {
    drawWorld(ctx, world, input.ghostView());
    window.__shotReady = true;
  }
}

let lastTime = performance.now();
let accumulator = 0;

function frame(now) {
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += elapsed;
  let steps = 0;
  while (accumulator >= STEP && steps < 10) {
    world.update(STEP);
    accumulator -= STEP;
    steps++;
  }
  if (steps === 10) accumulator = 0;
  audio.playImpacts(world.engine.impacts);
  drawWorld(ctx, world, input.ghostView());
  requestAnimationFrame(frame);
}

if (!staged) requestAnimationFrame(frame);
