import type { Water } from './water';

export const JOINTS = 22; // nose to the tip of the tail fin
export const TAIL = 1.3; // the tail fin ends this many body lengths from the nose
const SEG = TAIL / (JOINTS - 1);

export type Rng = () => number;
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export interface Pellet { x: number; y: number; vx: number; vy: number; age: number; by: Koi | null; gone: boolean }
export interface World { w: number; h: number; top: number; left: number; t: number; fish: Koi[]; food: Pellet[]; water: Water; lure: { x: number; y: number } | null; ripple(x: number, y: number, r: number, a: number): void }

/**
 * One koi. It swims the way koi do: a few tail beats, then a long glide.
 * The nose leads, each joint follows the one before it, and the tail beat is a
 * wave that travels down the body and grows toward the tail.
 */
export class Koi {
  /** Direction each piece of the spine points, nose first. */
  ang = new Float32Array(JOINTS);
  px = new Float32Array(JOINTS);
  py = new Float32Array(JOINTS);
  speed = 0; // body lengths per second
  turn = 0; // radians per second
  effort = 0; // how hard the tail is working, 0 to 1
  phase = 0;
  depth: number; // 0 at the surface, 1 near the bottom
  flare = 0.4; // how far the side fins are open
  gulp = 0;
  target: Pellet | null = null;
  private beat = 0; private beating = false; private wander: number; private notice = -1; private full = 0;
  private fright = 0; private frightDir = 0; private home: number;

  constructor(public x: number, public y: number, public heading: number, public len: number, public coat: number, public seed: number, private r: Rng) {
    this.home = this.depth = 0.15 + 0.75 * r();
    this.wander = r() * 100;
    this.phase = r() * 6.28;
    this.beat = r() * 2;
    this.speed = 0.25;
    this.ang.fill(heading);
    this.pose();
  }

  get size() { return this.len * (1 - 0.16 * this.depth); }

  scare(x: number, y: number) {
    this.frightDir = Math.atan2(this.y - y, this.x - x) + (this.r() - 0.5) * 0.9;
    this.fright = 0.45 + this.r() * 0.35;
    this.drop();
    this.full = Math.max(this.full, 1.2);
  }

  private drop() { if (this.target?.by === this) this.target.by = null; this.target = null; this.notice = -1; }

  private seek(world: World, dt: number) {
    if (this.target && (this.target.gone || this.target.by !== this)) this.drop();
    this.full = Math.max(0, this.full - dt);
    if (this.target || this.full > 0 || this.fright > 0) return;
    let best: Pellet | null = null, score = Infinity;
    for (const p of world.food) {
      if (p.gone || p.by) continue;
      const dx = p.x - this.x, dy = p.y - this.y;
      const d = Math.hypot(dx, dy) / this.len + Math.abs(wrap(Math.atan2(dy, dx) - this.heading)) * 0.5;
      if (d < score) { score = d; best = p; }
    }
    if (!best) { this.notice = -1; return; }
    // Nearer fish notice first. Nobody reacts on the same frame.
    if (this.notice < 0) this.notice = 0.15 + score * 0.22 + this.r() * 0.7;
    this.notice -= dt;
    if (this.notice <= 0) { this.target = best; best.by = this; }
  }

  update(world: World, dt: number) {
    const L = this.len;
    this.seek(world, dt);
    this.wander += dt * 0.23;
    let want = this.heading + Math.sin(this.wander * 2.1 + this.seed) * 0.5 + Math.sin(this.wander * 0.83 + this.seed * 2.7) * 0.55;
    let work: number, deep = this.home + 0.12 * Math.sin(this.wander + this.seed), agile = 1;

    // Glide and beat.
    this.beat -= dt;
    if (this.beat <= 0) {
      this.beating = !this.beating;
      this.beat = this.beating ? 0.7 + this.r() * 1.1 : 1.1 + this.r() * 2.2;
    }
    work = this.beating ? 0.5 : 0.1;

    // Turn back before the edge. The margin is looser than the screen, so fish come and go.
    const ahead = L * 0.9, ax = this.x + Math.cos(this.heading) * ahead, ay = this.y + Math.sin(this.heading) * ahead, m = L * 0.1;
    if (ax < world.left + m || ay < world.top + m || ax > world.w - m || ay > world.h - m) {
      // Turn along the bank toward the emptier side, not at the middle, so they don't bunch up.
      let cx = world.w - this.x * 0.7 - world.w * 0.15, cy = world.h - this.y * 0.7 - world.h * 0.15, n = 1;
      for (const o of world.fish) if (o !== this) { const d = Math.hypot(o.x - this.x, o.y - this.y) / L + 0.3; cx += (this.x + (this.x - o.x)) * 0.4 / d; cy += (this.y + (this.y - o.y)) * 0.4 / d; n += 0.4 / d; }
      cx = clamp(cx / n, world.left + (world.w - world.left) * 0.12, world.left + (world.w - world.left) * 0.88); cy = clamp(cy / n, world.top + (world.h - world.top) * 0.15, world.top + (world.h - world.top) * 0.85);
      want = this.heading + wrap(Math.atan2(cy - this.y, cx - this.x) - this.heading); agile = 1.25; work = Math.max(work, 0.35);
    }

    // Give each other room.
    let shy = 0;
    const midX = this.px[7], midY = this.py[7];
    for (const o of world.fish) {
      if (o === this) continue;
      for (const j of [1, 7, 13]) {
        const dx = this.x - o.px[j], dy = this.y - o.py[j], d = Math.hypot(dx, dy) / L;
        if (d < 0.75) shy += Math.sign(wrap(Math.atan2(dy, dx) - this.heading) || 1) * (0.75 - d) * 1.5;
      }
      const d = Math.hypot(midX - o.px[7], midY - o.py[7]) / L;
      if (d < 0.6) deep += (this.home > o.home || (this.home === o.home && this.seed > o.seed) ? 1 : -1) * (0.6 - d) * 0.9;
    }

    const p = this.target;
    if (p) {
      const nose = Math.hypot(p.x - this.x, p.y - this.y) / L;
      const off = wrap(Math.atan2(p.y - this.y, p.x - this.x) - this.heading);
      want = this.heading + off;
      shy *= clamp(nose - 0.2, 0, 0.6);
      agile = 1.7;
      // Swim over, then stop beating and drift the last stretch with the fins out.
      work = nose > 1.1 ? 0.8 : nose > 0.45 ? 0.32 : 0.14;
      if (Math.abs(off) > 1.1 && nose < 0.7) work = 0.3;
      if (nose < 1.4) deep = 0;
      if (nose < 0.13 && Math.abs(off) < 0.9 && this.depth < 0.28) {
        // Koi don't bite. They open up and pull the water in.
        this.gulp = Math.max(this.gulp, 0.4);
        const k = ease(16, dt);
        p.x += (this.x - p.x) * k; p.y += (this.y - p.y) * k;
        if (nose < 0.045) {
          p.gone = true; this.gulp = 1; this.drop();
          this.full = 0.5 + this.r() * 1.6;
          this.beating = false; this.beat = 0.5 + this.r() * 0.6;
          world.ripple(this.x, this.y, L * 0.055, 0.85);
        }
      }
    } else if (world.lure && this.fright <= 0 && world.fish.filter((o) => o !== this && world.lure && Math.hypot(o.x - world.lure.x, o.y - world.lure.y) < Math.hypot(this.x - world.lure.x, this.y - world.lure.y)).length < 2) {
      // Something moved up there. The two nearest come and look.
      const dx = world.lure.x - this.x, dy = world.lure.y - this.y, d = Math.hypot(dx, dy) / L;
      if (d > 0.3) { want = Math.atan2(dy, dx); work = d > 1 ? 0.55 : 0.3; agile = 1.4; shy *= 0.5; } else work = 0.08;
      deep = 0.1;
    } else if (this.full > 0) deep = Math.max(deep, this.home);

    if (this.fright > 0) {
      this.fright -= dt; want = this.frightDir; work = 1; agile = 3.2; deep = Math.max(deep, 0.75); shy = 0;
    }

    // Tail beats push, water slows. A glide loses about half its speed in a second.
    this.effort += (work - this.effort) * ease(work > this.effort ? 5 : 2.6, dt);
    this.speed += (this.effort * this.effort * 1.9 + this.effort * 0.22 - this.speed * (0.75 + this.flare * 0.35)) * dt;
    // Slow fish can only turn slowly, and turns build up instead of snapping.
    const limit = (0.35 + this.speed * 1.9) * agile;
    const aim = clamp(wrap(want - this.heading) * 1.7 * agile + shy, -limit, limit);
    this.turn += (aim - this.turn) * ease(this.fright > 0 ? 12 : 3.4, dt);
    this.heading = wrap(this.heading + this.turn * dt);
    this.depth += (clamp(deep, 0, 1) - this.depth) * ease(p ? 1.7 : 0.7, dt);
    this.phase += dt * 6.283 * (0.55 + this.effort * 2.3);
    this.flare += (clamp(0.95 - this.effort * 1.5 + Math.abs(this.turn) * 0.25, 0.08, 1) - this.flare) * ease(3, dt);
    this.gulp = Math.max(0, this.gulp - dt * 2.6);

    const step = this.speed * L * dt;
    this.x += Math.cos(this.heading) * step;
    this.y += Math.sin(this.heading) * step;
    this.follow(step, dt);
    this.pose();
    // Fish near the top leave a wake where the tail sweeps.
    if (this.depth < 0.3 && this.effort > 0.3 && this.r() < dt * 14) world.ripple(this.px[17], this.py[17], L * 0.05, 0.1 * this.effort);
  }

  /** Stay in one place, facing one way, with a lazy tail. For showing a single fish. */
  hold(x: number, y: number, facing: number, len: number, keen: number, dt: number) {
    this.x = x; this.y = y; this.len = len; this.heading = facing; this.depth = 0;
    this.effort += (keen - this.effort) * ease(3, dt);
    this.phase += dt * 6.283 * (0.45 + this.effort * 1.5);
    this.flare += (0.32 - this.effort * 0.4 - this.flare) * ease(3, dt);
    const sway = Math.sin(this.phase * 0.21) * 0.16;
    for (let i = 0; i < JOINTS; i++) this.ang[i] = facing + sway * Math.sin((i / JOINTS) * 3);
    this.pose();
  }

  /** Each joint swings toward where the one ahead of it just was. */
  private follow(step: number, dt: number) {
    const a = this.ang, d = SEG * this.len, k = Math.min(1, step / d);
    a[0] = this.heading;
    for (let i = 1; i < JOINTS; i++) {
      let diff = wrap(a[i - 1] - a[i]);
      diff *= 1 - Math.min(1, k + 1.1 * dt); // muscle straightens the body even at rest
      const most = 0.05 + 0.13 * (i / JOINTS);
      a[i] = wrap(a[i - 1] - clamp(diff, -most, most));
    }
  }

  /** Lay out the joints, with the tail beat added on top. */
  private pose() {
    const d = SEG * this.size, amp = 0.1 + this.effort * 0.9;
    let x = this.x, y = this.y;
    for (let i = 0; i < JOINTS; i++) {
      const s = i * SEG;
      const wave = Math.sin(this.phase - s * 5.4) * amp * (0.07 + 0.62 * s * s * (s > 1 ? 1.1 : 1));
      this.px[i] = x; this.py[i] = y;
      const a = this.ang[i] + wave * 0.8;
      x -= Math.cos(a) * d; y -= Math.sin(a) * d;
    }
  }
}
