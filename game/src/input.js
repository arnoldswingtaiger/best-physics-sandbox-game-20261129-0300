// Tumbleworks — mouse and keyboard: pick parts, place them, pin them,
// drag them around, and run the simulation.
//
// The canvas is scaled to the window; every pointer position is mapped back
// into world coordinates before anything else sees it. Clicking the toolbar
// picks a part, clicking the yard places it, dragging a placed part moves it,
// and P drops a pin where two parts touch.

import { partById, ropeBodies } from './parts.js';
import { snap } from './config.js';
import {
  TOOLBAR_Y, challengeTabRects, clearButtonRect, runButtonRect, toolbarSlots,
} from './render.js';
import { PHASE_BUILD, PHASE_RUN } from './world.js';

export class Input {
  constructor(canvas, world, audio) {
    this.canvas = canvas;
    this.world = world;
    this.audio = audio;
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseIn = false;
    this.dragBody = null;
    this.dragOffsetX = 0;
    this.dragOffsetY = 0;
    this.ghostAngle = 0;
    this.placingRopeFrom = null;
    canvas.addEventListener('mousemove', (e) => this.onMove(e));
    canvas.addEventListener('mousedown', (e) => this.onDown(e));
    canvas.addEventListener('mouseup', () => this.onUp());
    canvas.addEventListener('mouseleave', () => { this.mouseIn = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  /** Canvas pixels back into world coordinates. */
  toWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  onMove(event) {
    const p = this.toWorld(event.clientX, event.clientY);
    this.mouseX = p.x;
    this.mouseY = p.y;
    this.mouseIn = true;
    if (this.dragBody) {
      this.dragBody.x = snap(p.x + this.dragOffsetX);
      this.dragBody.y = snap(p.y + this.dragOffsetY);
      this.dragBody.vx = 0;
      this.dragBody.vy = 0;
      this.dragBody.angVel = 0;
    }
  }

  onDown(event) {
    const p = this.toWorld(event.clientX, event.clientY);
    this.mouseX = p.x;
    this.mouseY = p.y;
    const world = this.world;
    // Toolbar buttons first.
    for (const slot of toolbarSlots()) {
      if (this.inside(p, slot)) {
        world.selectedPart = slot.part.id;
        this.audio.blip(660);
        return;
      }
    }
    for (const tab of challengeTabRects()) {
      if (this.inside(p, tab)) {
        world.setChallenge(tab.id);
        this.audio.blip(520);
        return;
      }
    }
    if (this.inside(p, runButtonRect())) {
      this.toggleRun();
      return;
    }
    if (this.inside(p, clearButtonRect())) {
      world.clearYard();
      this.audio.blip(300);
      return;
    }
    if (p.y > TOOLBAR_Y) return;
    if (world.phase !== PHASE_BUILD) return;
    // Drag a placed part, or place the selected one.
    const body = this.bodyAt(p.x, p.y);
    if (body) {
      this.dragBody = body;
      this.dragOffsetX = body.x - p.x;
      this.dragOffsetY = body.y - p.y;
      return;
    }
    const part = partById(world.selectedPart);
    if (part.id === 'rope') {
      this.startRope(p.x, p.y);
      return;
    }
    const placed = world.placePart(part.id, snap(p.x), snap(p.y), this.ghostAngle);
    if (placed) this.audio.thud(0.3);
  }

  onUp() {
    if (this.placingRopeFrom) {
      const p = { x: this.mouseX, y: this.mouseY };
      this.finishRope(p.x, p.y);
    }
    this.dragBody = null;
  }

  onKey(event) {
    const world = this.world;
    const key = event.key.toLowerCase();
    if (key === ' ') {
      event.preventDefault();
      this.toggleRun();
    } else if (key === 'c') {
      world.clearYard();
      this.audio.blip(300);
    } else if (key === 'r') {
      this.ghostAngle += Math.PI / 12;
      if (this.dragBody) this.dragBody.angle = this.ghostAngle;
    } else if (key === 'p') {
      world.pinAt(this.mouseX, this.mouseY);
      this.audio.blip(760);
    } else if (key === 'm') {
      this.audio.toggleMute();
    } else if (key === '1' || key === '2' || key === '3') {
      const ids = ['bridge', 'tower', 'rover'];
      world.setChallenge(ids[Number(key) - 1]);
    } else if (key === 'delete' || key === 'backspace') {
      const body = this.bodyAt(this.mouseX, this.mouseY);
      if (body && world.phase === PHASE_BUILD) world.removeBody(body);
    } else if (key === 'g') {
      // Drop a test ball while running, to knock things over.
      if (world.phase === PHASE_RUN) {
        world.placePart('ball', snap(this.mouseX), snap(this.mouseY), 0);
        this.audio.thud(0.4);
      }
    }
  }

  toggleRun() {
    const world = this.world;
    if (world.phase === PHASE_RUN) {
      world.stopRun();
      this.audio.blip(420);
    } else {
      world.startRun();
      this.audio.blip(880);
    }
  }

  bodyAt(x, y) {
    const bodies = this.world.placedBodies;
    for (let i = bodies.length - 1; i >= 0; i--) {
      const b = bodies[i];
      if (b.shape === 'circle') {
        if (Math.hypot(b.x - x, b.y - y) <= b.r + 4) return b;
      } else {
        const c = Math.cos(-b.angle);
        const s = Math.sin(-b.angle);
        const lx = (x - b.x) * c - (y - b.y) * s;
        const ly = (x - b.x) * s + (y - b.y) * c;
        if (Math.abs(lx) <= b.w / 2 + 4 && Math.abs(ly) <= b.h / 2 + 4) return b;
      }
    }
    return null;
  }

  inside(p, rect) {
    return p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h;
  }

  /** A rope starts on one part and ends where the mouse is released. */
  startRope(x, y) {
    const body = this.bodyAt(x, y);
    if (!body) {
      this.world.say('Rope starts on a part — click a part first.');
      return;
    }
    this.placingRopeFrom = { body, x, y };
    this.world.say('Rope started — release on another part to tie it.');
  }

  finishRope(x, y) {
    const from = this.placingRopeFrom;
    this.placingRopeFrom = null;
    if (!from) return;
    const to = this.bodyAt(x, y);
    if (!to || to === from.body) {
      this.world.say('Rope needs a second part to tie to.');
      return;
    }
    ropeBodies(this.world.engine, from.body, to, from.x, from.y, x, y);
    this.audio.blip(560);
  }

  /** What the renderer needs to draw the placement ghost. */
  ghostView() {
    if (!this.mouseIn || this.world.phase !== PHASE_BUILD) return null;
    if (this.mouseY > TOOLBAR_Y) return null;
    return {
      ghost: partById(this.world.selectedPart),
      ghostX: snap(this.mouseX),
      ghostY: snap(this.mouseY),
      ghostAngle: this.ghostAngle,
    };
  }
}
