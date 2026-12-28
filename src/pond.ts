import { Koi, rng, type Pellet, type World } from './koi';
import { Water } from './water';

export interface Pad { x: number; y: number; r: number; rot: number; hx: number; hy: number; vx: number; vy: number; spin: number }
export const MAX_FOOD = 24;
export const MAX_PADS = 9;

/** 0 kohaku (white with red), 1 tancho (white, one red spot), 2 plain white, 3 mostly red. */
const COATS = [0, 3, 0, 1, 0, 2, 0, 3];

export class Pond implements World {
  w = 1; h = 1; t = 0;
  /** Fish turn back here instead of at the top edge. */
  top = 0;
  left = 0;
  water = new Water();
  fish: Koi[] = [];
  /** Fish held still for showing, drawn over everything the page has quieted. */
  shown: Koi[] = [];
  food: Pellet[] = [];
  pads: Pad[] = [];
  /** A spot the fish are curious about, such as a link under the pointer. */
  lure: { x: number; y: number } | null = null;
  private r = rng(20261228);
  private acc = 0;

  constructor(public calm = false, private corners: 'two' | 'one' | 'shore' | 'none' = 'two') {}

  resize(w: number, h: number) {
    const ow = this.w, oh = this.h;
    this.w = w; this.h = h;
    this.water.resize(w, h);
    const len = Math.min(420, Math.max(170, Math.sqrt(w * h) * 0.335));
    if (!this.fish.length) {
      const n = w * h < 420000 ? 5 : 6;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.28 + 0.6, k = 0.62 + 0.38 * this.r();
        this.fish.push(new Koi(this.left + (w - this.left) * (0.5 + 0.34 * Math.cos(a) * k), this.top + (h - this.top) * (0.5 + 0.34 * Math.sin(a) * k), a + 1.9 + this.r() * 0.8,
          len * (0.8 + 0.35 * this.r()), COATS[i], 3.1 + i * 7.7, rng(77 + i * 991)));
      }
    } else for (const f of this.fish) { f.x *= w / ow; f.y *= h / oh; f.len *= len / this.unit; }
    for (const p of this.food) { p.x *= w / ow; p.y *= h / oh; }
    this.unit = len;
    const L = len;
    // Pads keep to two corners so the water stays open.
    const spots = [[w + L * 0.02, L * 0.12, 0.44], [w - L * 0.5, -L * 0.02, 0.31], [w - L * 0.08, L * 0.68, 0.24], [w - L * 0.62, L * 0.42, 0.17],
      [L * 0.05, h - L * 0.1, 0.4], [L * 0.52, h + L * 0.03, 0.27], [L * 0.1, h - L * 0.66, 0.2]];
    if (this.corners === 'one') spots.splice(4, 3, ...(w > 700 ? [[w - L * 0.12, h + L * 0.02, 0.22]] : []));
    if (this.corners === 'shore') {
      const y = this.shore;
spots.splice(0, spots.length, [w * 0.07, y - L * 0.5, 0.2], [w * 0.33, y - L * 0.2, 0.17], [w * 0.72, y - L * 0.55, 0.24], [w * 0.95, y - L * 0.3, 0.16], [w * 0.05, y + L * 0.42, 0.21], [w * 0.15, y + L * 0.62, 0.12], [w * 0.93, y + L * 0.4, 0.24], [w * 0.82, y + L * 0.56, 0.11], [-L * 0.02, h - L * 0.2, 0.34]);
    }
    if (this.corners === 'none') spots.length = 0;
    this.pads = [...spots, ...this.extra.map(([x, y, r]) => [x * w, y * h, r])].map(([x, y, r], i) => ({ x, y, r: r * L, rot: i * 2.4 + 0.5, hx: x, hy: y, vx: 0, vy: 0, spin: 0 }));
  }
  /** More pads, placed as fractions of the pond. */
  extra: [number, number, number][] = [];
  unit = 200;
  /** Height of the waterline, for the page that has one. */
  shore = 0;

  ripple(x: number, y: number, r: number, a: number) { this.water.poke(x, y, r, this.calm ? a * 0.4 : a); }

  /** A pinch of food, a little scattered. */
  feed(x: number, y: number, n = 4) {
    for (let i = 0; i < n && this.food.length < MAX_FOOD; i++) {
      const a = this.r() * 6.28, d = i ? this.unit * (0.12 + 0.24 * this.r()) : 0;
      const p = { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(a) * 8, vy: Math.sin(a) * 8, age: -i * 0.07, by: null, gone: false };
      p.x = Math.min(this.w - 8, Math.max(8, p.x)); p.y = Math.min(this.h - 8, Math.max(8, p.y));
      this.food.push(p);
    }
  }

  /** Move a hand through the water. Fast hands scare fish. */
  stir(x: number, y: number, dx: number, dy: number, dt: number, pressed: boolean) {
    const v = Math.hypot(dx, dy) / Math.max(dt, 0.008);
    this.ripple(x, y, this.unit * (pressed ? 0.09 : 0.05), Math.min(1, v / 1800) * (pressed ? 0.7 : 0.22));
    if (pressed && v > 350) for (const f of this.fish) if (Math.hypot(f.x - x, f.y - y) < this.unit * 0.7) f.scare(x, y);
  }

  update(dt: number) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    for (this.acc += dt; this.acc >= 1 / 60; this.acc -= 1 / 60) this.water.step();
    for (const p of this.food) {
      const was = p.age; p.age += dt;
      if (was < 0.05 && p.age >= 0.05) this.ripple(p.x, p.y, this.unit * 0.04, 0.6);
      const [sx, sy] = this.water.slope(p.x, p.y);
      p.vx += (-sx * 60 - p.vx * 1.4) * dt; p.vy += (-sy * 60 - p.vy * 1.4) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < 0 || p.y < 0 || p.x > this.w || p.y > this.h) p.gone = true;
    }
    this.food = this.food.filter((p) => !p.gone);
    const k = this.calm ? 0.6 : 1;
    for (const f of this.fish) f.update(this, dt * k);
    for (const p of this.pads) {
      const [sx, sy] = this.water.slope(p.x, p.y);
      p.vx += (-sx * 40 + (p.hx - p.x) * 1.2 - p.vx * 1.1) * dt; p.vy += (-sy * 40 + (p.hy - p.y) * 1.2 - p.vy * 1.1) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.spin += (p.vx * 0.0006 - p.spin) * dt; p.rot += p.spin * dt + Math.sin(this.t * 0.3 + p.hx) * 0.008 * dt;
    }
  }
}
