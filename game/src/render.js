// Tumbleworks — everything the player sees, drawn on one canvas.
//
// The yard first (sky, hills, cliffs, flags), then every body with its
// material's texture, then ropes and pins, dust, and finally the interface:
// the top bar, the challenge tabs, the goal line and the build toolbar.
// The toolbar is part of the canvas so a screenshot always shows it.

import {
  GAP_LEFT_X, GAP_RIGHT_X, GAP_WIDTH, GROUND_Y, WORLD_HEIGHT, WORLD_WIDTH,
} from './config.js';
import { MATERIALS, PARTS } from './parts.js';
import { PHASE_BUILD, PHASE_RUN } from './world.js';

export const TOOLBAR_Y = WORLD_HEIGHT - 96;
export const TOOLBAR_HEIGHT = 96;

const CHALLENGE_TABS = [
  { id: 'bridge', label: '1 · Bridge' },
  { id: 'tower', label: '2 · Tower' },
  { id: 'rover', label: '3 · Rover' },
];

/** Where each toolbar part's button sits, in world coordinates. */
export function toolbarSlots() {
  const slots = [];
  const width = 128;
  const startX = 24;
  for (let i = 0; i < PARTS.length; i++) {
    slots.push({
      part: PARTS[i],
      x: startX + i * (width + 10),
      y: TOOLBAR_Y + 12,
      w: width,
      h: 58,
    });
  }
  return slots;
}

export function challengeTabRects() {
  return CHALLENGE_TABS.map((tab, i) => ({
    id: tab.id,
    label: tab.label,
    x: 24 + i * 150,
    y: 64,
    w: 138,
    h: 34,
  }));
}

export function runButtonRect() {
  return { x: WORLD_WIDTH - 340, y: 14, w: 150, h: 44 };
}

export function clearButtonRect() {
  return { x: WORLD_WIDTH - 178, y: 14, w: 154, h: 44 };
}

export function drawWorld(ctx, world, view) {
  ctx.save();
  if (world.shake > 0.5) {
    const s = world.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawSky(ctx, world.time);
  drawHills(ctx);
  drawCliffs(ctx);
  drawFlag(ctx, 1180, GROUND_Y);
  drawRopesAndPins(ctx, world);
  for (const body of world.engine.bodies) drawBody(ctx, body);
  drawParticles(ctx, world);
  ctx.restore();
  drawTopBar(ctx, world);
  drawGoalLine(ctx, world);
  drawToolbar(ctx, world, view);
  drawBanner(ctx, world);
  drawHint(ctx, world);
}

function drawSky(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  sky.addColorStop(0, '#7ec3ee');
  sky.addColorStop(0.55, '#bfe3f7');
  sky.addColorStop(1, '#f7e8c8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  // Sun with a soft halo.
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(1380, 110, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
  ctx.beginPath();
  ctx.arc(1380, 110, 70, 0, Math.PI * 2);
  ctx.fill();
  // Slow clouds.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 430 + time * 12) % (WORLD_WIDTH + 300)) - 150;
    const cy = 70 + i * 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 70, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44, cy + 6, 48, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHills(ctx) {
  ctx.fillStyle = '#a8d18d';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(300, GROUND_Y - 130, 640, GROUND_Y);
  ctx.quadraticCurveTo(1000, GROUND_Y - 90, 1600, GROUND_Y - 40);
  ctx.lineTo(WORLD_WIDTH, GROUND_Y + 4);
  ctx.lineTo(0, GROUND_Y + 4);
  ctx.fill();
  ctx.fillStyle = '#8fbf74';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(500, GROUND_Y - 60, 1000, GROUND_Y - 10);
  ctx.quadraticCurveTo(1300, GROUND_Y - 50, 1600, GROUND_Y);
  ctx.lineTo(WORLD_WIDTH, GROUND_Y + 4);
  ctx.lineTo(0, GROUND_Y + 4);
  ctx.fill();
}

function drawCliffs(ctx) {
  // Left meadow.
  drawMeadow(ctx, 0, GAP_LEFT_X);
  // Right meadow.
  drawMeadow(ctx, GAP_RIGHT_X, WORLD_WIDTH);
  // Pit walls and floor.
  ctx.fillStyle = '#7a5c38';
  ctx.fillRect(GAP_LEFT_X, GROUND_Y, 26, 260);
  ctx.fillRect(GAP_RIGHT_X - 26, GROUND_Y, 26, 260);
  ctx.fillStyle = '#6b4e2e';
  ctx.fillRect(GAP_LEFT_X, GROUND_Y + 240, GAP_WIDTH, 60);
  ctx.fillStyle = '#8a6a42';
  for (let x = GAP_LEFT_X + 10; x < GAP_RIGHT_X - 10; x += 46) {
    ctx.fillRect(x, GROUND_Y + 8, 18, 10);
    ctx.fillRect(x + 20, GROUND_Y + 40, 14, 8);
  }
  // Grass lips on the cliff edges.
  ctx.fillStyle = '#5da24a';
  ctx.fillRect(GAP_LEFT_X - 6, GROUND_Y - 8, 32, 10);
  ctx.fillRect(GAP_RIGHT_X - 26, GROUND_Y - 8, 32, 10);
}

function drawMeadow(ctx, x0, x1) {
  ctx.fillStyle = '#7fb069';
  ctx.fillRect(x0, GROUND_Y, x1 - x0, 130);
  ctx.fillStyle = '#6a9c58';
  ctx.fillRect(x0, GROUND_Y + 60, x1 - x0, 70);
  ctx.fillStyle = '#5da24a';
  ctx.fillRect(x0, GROUND_Y - 4, x1 - x0, 8);
  // Tufts of grass.
  ctx.strokeStyle = '#4e8a3e';
  ctx.lineWidth = 2;
  for (let x = x0 + 18; x < x1 - 10; x += 74) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y - 4);
    ctx.lineTo(x - 4, GROUND_Y - 14);
    ctx.moveTo(x + 6, GROUND_Y - 4);
    ctx.lineTo(x + 8, GROUND_Y - 13);
    ctx.stroke();
  }
}

function drawFlag(ctx, x, y) {
  ctx.strokeStyle = '#5d4630';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 90);
  ctx.stroke();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(x, y - 90);
  ctx.lineTo(x + 52, y - 78);
  ctx.lineTo(x, y - 64);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('FLAG', x + 6, y - 70);
}

function drawBody(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  const mat = MATERIALS[body.material] || MATERIALS.wood;
  if (body.shape === 'circle') {
    drawCircleBody(ctx, body, mat);
  } else if (body.label === 'ground') {
    ctx.restore();
    return;
  } else {
    drawBoxBody(ctx, body, mat);
  }
  ctx.restore();
}

function drawBoxBody(ctx, body, mat) {
  const w = body.w;
  const h = body.h;
  ctx.fillStyle = mat.fill;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 2;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  if (body.material === 'wood') {
    ctx.strokeStyle = 'rgba(90, 55, 20, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 6, 0);
    ctx.lineTo(w / 2 - 6, 0);
    ctx.moveTo(-w / 2 + 10, -h / 4);
    ctx.lineTo(w / 2 - 14, -h / 4);
    ctx.moveTo(-w / 2 + 14, h / 4);
    ctx.lineTo(w / 2 - 10, h / 4);
    ctx.stroke();
    // End bolts.
    ctx.fillStyle = mat.dark;
    ctx.beginPath();
    ctx.arc(-w / 2 + 9, 0, 3, 0, Math.PI * 2);
    ctx.arc(w / 2 - 9, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (body.material === 'metal') {
    ctx.fillStyle = mat.light;
    ctx.fillRect(-w / 2, -h / 2, w, 3);
    ctx.fillStyle = mat.dark;
    for (let x = -w / 2 + 12; x < w / 2 - 6; x += 22) {
      ctx.beginPath();
      ctx.arc(x, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (body.material === 'stone') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let i = 0; i < 5; i++) {
      const px = -w / 2 + 8 + ((i * 37) % (w - 16));
      const py = -h / 2 + 8 + ((i * 23) % (h - 16));
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (body.material === 'iron') {
    // Anvil silhouette: a heavier top bar over a waist.
    ctx.fillStyle = mat.dark;
    ctx.fillRect(-w / 2, -h / 2, w, h * 0.35);
    ctx.fillStyle = mat.light;
    ctx.fillRect(-w / 2 + 4, -h / 2 + 3, w - 8, 3);
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.round(h * 0.42)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚒', 0, h * 0.18);
  }
  if (body.label === 'ramp') {
    ctx.strokeStyle = 'rgba(90, 55, 20, 0.6)';
    ctx.lineWidth = 2;
    for (let x = -w / 2 + 12; x < w / 2; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, -h / 2);
      ctx.lineTo(x, h / 2);
      ctx.stroke();
    }
  }
}

function drawCircleBody(ctx, body, mat) {
  ctx.fillStyle = mat.fill;
  ctx.beginPath();
  ctx.arc(0, 0, body.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (body.material === 'rubber') {
    // Wheel hub or ball shine.
    ctx.fillStyle = mat.light;
    ctx.beginPath();
    ctx.arc(0, 0, body.r * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mat.dark;
    ctx.beginPath();
    ctx.arc(0, 0, body.r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    // Spokes so rotation reads.
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * body.r * 0.4, Math.sin(a) * body.r * 0.4);
      ctx.lineTo(Math.cos(a) * body.r * 0.85, Math.sin(a) * body.r * 0.85);
      ctx.stroke();
    }
  }
}

function drawRopesAndPins(ctx, world) {
  for (const joint of world.engine.joints) {
    const pa = joint.a.pointAt(joint.ax, joint.ay);
    const pb = joint.b.pointAt(joint.bx, joint.by);
    if (joint.kind === 'rope') {
      // A sagging rope: quadratic dip between the anchors.
      const midX = (pa.x + pb.x) / 2;
      const midY = (pa.y + pb.y) / 2 + Math.max(6, Math.hypot(pb.x - pa.x, pb.y - pa.y) * 0.08);
      ctx.strokeStyle = '#a5854c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.quadraticCurveTo(midX, midY, pb.x, pb.y);
      ctx.stroke();
    } else {
      // A steel pin: a bright bolt head at each anchor.
      ctx.fillStyle = '#e8c96a';
      ctx.strokeStyle = '#7a5c14';
      ctx.lineWidth = 1.5;
      for (const p of [pa, pb]) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(122, 92, 20, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTopBar(ctx, world) {
  ctx.fillStyle = 'rgba(20, 32, 48, 0.82)';
  ctx.fillRect(0, 0, WORLD_WIDTH, 56);
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚙ TUMBLEWORKS', 24, 30);
  ctx.fillStyle = '#cfe3f5';
  ctx.font = '15px sans-serif';
  ctx.fillText('Build it. Break it. Build it better.', 310, 31);
  // Challenge tabs: dark enough to read against sky and clouds.
  for (const tab of challengeTabRects()) {
    const active = world.challengeId === tab.id;
    ctx.fillStyle = active ? '#ffd94d' : 'rgba(20, 32, 48, 0.65)';
    roundRect(ctx, tab.x, tab.y, tab.w, tab.h, 8);
    ctx.fill();
    ctx.fillStyle = active ? '#20242c' : '#e8eef5';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tab.label, tab.x + tab.w / 2, tab.y + tab.h / 2 + 1);
  }
  // Run / pause and clear buttons.
  const run = runButtonRect();
  const running = world.phase === PHASE_RUN;
  ctx.fillStyle = running ? '#e4572e' : '#5da24a';
  roundRect(ctx, run.x, run.y, run.w, run.h, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(running ? '❚❚ PAUSE' : '▶ RUN  [Space]', run.x + run.w / 2, run.y + run.h / 2 + 1);
  const clear = clearButtonRect();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, clear.x, clear.y, clear.w, clear.h, 8);
  ctx.fill();
  ctx.fillStyle = '#e8eef5';
  ctx.fillText('✕ CLEAR  [C]', clear.x + clear.w / 2, clear.y + clear.h / 2 + 1);
  // Part budget and phase, clear of the sun.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(`Parts ${world.partCount} / 24`, WORLD_WIDTH - 24, 168);
  ctx.textAlign = 'left';
}

function drawGoalLine(ctx, world) {
  ctx.fillStyle = 'rgba(20, 32, 48, 0.88)';
  roundRect(ctx, 24, 108, 560, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${world.challenge.name}: ${world.resultLine()}`, 38, 126);
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(world.phase === PHASE_BUILD ? 'BUILD MODE — click a part, then click the yard' : world.phase === PHASE_RUN ? 'RUNNING…' : 'DONE — press C to rebuild', WORLD_WIDTH - 24, 194);
  ctx.textAlign = 'left';
}

function drawToolbar(ctx, world, view) {
  ctx.fillStyle = 'rgba(20, 32, 48, 0.88)';
  ctx.fillRect(0, TOOLBAR_Y, WORLD_WIDTH, TOOLBAR_HEIGHT);
  ctx.fillStyle = '#8fa8c0';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BUILD TOOLBAR — pick a part, click the yard to place it · R rotate · P pin parts together · drag to move', 24, TOOLBAR_Y + 10);
  for (const slot of toolbarSlots()) {
    const selected = world.selectedPart === slot.part.id;
    ctx.fillStyle = selected ? '#ffd94d' : 'rgba(255,255,255,0.10)';
    roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#20242c' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 3 : 1;
    roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 8);
    ctx.stroke();
    // Miniature of the part.
    drawToolbarIcon(ctx, slot);
    ctx.fillStyle = selected ? '#20242c' : '#e8eef5';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(slot.part.name, slot.x + slot.w / 2, slot.y + slot.h - 8);
  }
  // Ghost preview follows the mouse in build mode.
  if (view && view.ghost && world.phase === PHASE_BUILD) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    const part = view.ghost;
    const mat = MATERIALS[part.material];
    ctx.translate(view.ghostX, view.ghostY);
    ctx.rotate(view.ghostAngle);
    ctx.fillStyle = mat.fill;
    if (part.kind === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, part.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-part.w / 2, -part.h / 2, part.w, part.h);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

function drawToolbarIcon(ctx, slot) {
  const part = slot.part;
  const mat = MATERIALS[part.material];
  const cx = slot.x + slot.w / 2;
  const cy = slot.y + 24;
  ctx.fillStyle = mat.fill;
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 1.5;
  if (part.kind === 'circle') {
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = mat.light;
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (part.id === 'rope') {
    ctx.strokeStyle = mat.fill;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 34, cy - 8);
    ctx.quadraticCurveTo(cx, cy + 12, cx + 34, cy - 8);
    ctx.stroke();
  } else {
    const w = Math.min(64, part.w * 0.5);
    const h = Math.max(8, part.h * 0.55);
    ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
    ctx.strokeRect(cx - w / 2, cy - h / 2, w, h);
  }
}

function drawBanner(ctx, world) {
  if (!world.goalBanner || world.time > world.goalBannerUntil) return;
  ctx.fillStyle = 'rgba(20, 32, 48, 0.85)';
  const w = 760;
  roundRect(ctx, (WORLD_WIDTH - w) / 2, 300, w, 64, 12);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.goalBanner, WORLD_WIDTH / 2, 333);
  ctx.textAlign = 'left';
}

function drawHint(ctx, world) {
  if (!world.message || world.time > world.messageUntil) return;
  ctx.fillStyle = 'rgba(20, 32, 48, 0.75)';
  const w = Math.min(900, 40 + world.message.length * 8.4);
  roundRect(ctx, (WORLD_WIDTH - w) / 2, TOOLBAR_Y - 44, w, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '14px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.message, WORLD_WIDTH / 2, TOOLBAR_Y - 27);
  ctx.textAlign = 'left';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
