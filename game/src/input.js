// KAMPUNG KICKOFF — input.js
// One job: the keyboard and the mouse. It turns key presses and clicks into
// a small queue of actions the game loop drains — start, pass, shoot,
// pause, mute, restart — and keeps the movement keys and the shot charge
// the loop reads every frame.

import { TUNING } from './config.js';

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.queue = [];
    this.mouse = { x: 640, y: 360, usedAt: -10 };
    this.time = 0;
    this.charging = false;
    this.chargeTime = 0;
    this.sprintKey = false;

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
    canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
    canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  onKeyDown(e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    this.keys.add(e.code);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.sprintKey = true;
    if (e.code === 'Enter') this.queue.push({ type: 'start' });
    if (e.code === 'KeyR') this.queue.push({ type: 'restart' });
    if (e.code === 'KeyP') this.queue.push({ type: 'pause' });
    if (e.code === 'KeyM') this.queue.push({ type: 'mute' });
    if (e.code === 'KeyX') this.queue.push({ type: 'pass', x: null, y: null });
    if (e.code === 'Space') {
      this.charging = true;
      this.chargeTime = 0;
    }
  }

  onKeyUp(e) {
    this.keys.delete(e.code);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.sprintKey = false;
    if (e.code === 'Space' && this.charging) {
      this.charging = false;
      const power = Math.min(1, 0.35 + (this.chargeTime / TUNING.shotChargeSeconds) * 0.65);
      this.queue.push({ type: 'shoot', power, aimY: this.aimY() });
      this.chargeTime = 0;
    }
  }

  onMouseMove(e) {
    const pos = this.toGameCoords(e.clientX, e.clientY);
    this.mouse.x = pos.x;
    this.mouse.y = pos.y;
    this.mouse.usedAt = this.time;
  }

  onMouseDown(e) {
    const pos = this.toGameCoords(e.clientX, e.clientY);
    this.mouse.x = pos.x;
    this.mouse.y = pos.y;
    this.mouse.usedAt = this.time;
    if (e.button === 0) {
      this.queue.push({ type: 'click', x: pos.x, y: pos.y });
    } else if (e.button === 2) {
      this.queue.push({ type: 'shoot', power: 0.8, aimY: pos.y });
    }
  }

  /** Map a browser pixel to the 1280x720 game canvas. */
  toGameCoords(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  /** Where a shot is aimed: the mouse when it was used lately, else none. */
  aimY() {
    return this.time - this.mouse.usedAt < 3 ? this.mouse.y : undefined;
  }

  /** The movement direction from the held keys, normalised. */
  moveVector() {
    let x = 0;
    let y = 0;
    for (const code of this.keys) {
      const dir = MOVE_KEYS[code];
      if (dir) {
        x += dir[0];
        y += dir[1];
      }
    }
    const len = Math.hypot(x, y);
    if (len === 0) return { x: 0, y: 0 };
    return { x: x / len, y: y / len };
  }

  /** Advance the shot charge; call once a frame with the frame time. */
  tick(dt) {
    this.time += dt;
    if (this.charging) {
      this.chargeTime = Math.min(TUNING.shotChargeSeconds, this.chargeTime + dt);
    }
  }

  /** How charged a held shot is, 0..1 — the render loop draws the bar. */
  shotCharge() {
    if (!this.charging) return 0;
    return Math.min(1, this.chargeTime / TUNING.shotChargeSeconds);
  }

  /** Take every queued action; the loop handles each one once. */
  drain() {
    const actions = this.queue;
    this.queue = [];
    return actions;
  }
}
