import { coat, type Coat, type RGB, type Variety } from './varieties';
import { graphemes, hash, isEmoji, rng } from './text';

export interface Glyph {
  ch: string;
  emoji: boolean;
  part: 'body' | 'tail' | 'fin' | 'eye';
  s: number; // along the body, 0 nose to 1 tail root
  v: number; // sideways, in body lengths
  k: number; // strand (-1..1) for tail and fins
  q: number; // 0..1 along a strand
  side: number;
  size: number; // in body lengths
  color: RGB;
  alpha: number;
  gap: boolean; // a separator that food can replace
  // live state
  ox: number; oy: number; vx: number; vy: number; or: number; vr: number;
  x: number; y: number;
  // place in the big written word
  tx: number; ty: number; ts: number; ta: number; delay: number;
}

const NB = 20;
const NT = 9;
const N = NB + NT;
export const BODY = 0.74; // share of the length that is body, the rest is tail

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Half width of a koi seen from above, in body lengths. */
export function halfWidth(s: number): number {
  const W = 0.112;
  if (s <= 0) return 0;
  if (s < 0.33) return W * Math.pow(1 - Math.pow(1 - s / 0.33, 2.3), 0.62);
  const x = (s - 0.33) / 0.67;
  return W * (0.17 + 0.83 * (0.5 + 0.5 * Math.cos(Math.PI * Math.pow(x, 1.06))));
}

export type Advance = (ch: string) => number;

function blank(): Pick<Glyph, 'ox' | 'oy' | 'vx' | 'vy' | 'or' | 'vr' | 'x' | 'y' | 'tx' | 'ty' | 'ts' | 'ta' | 'delay'> {
  return { ox: 0, oy: 0, vx: 0, vy: 0, or: 0, vr: 0, x: NaN, y: NaN, tx: 0, ty: 0, ts: 1, ta: 0, delay: 0 };
}

/** Sets the word as running text along the back, then down every fin. */
export function layout(word: string, c: Coat, advance: Advance): Glyph[] {
  const letters = graphemes(word);
  const out: Glyph[] = [];
  const g = 0.0365;
  const dy = g * 1.0;
  const rnd = rng(hash(word) ^ 77);
  const add = (p: Partial<Glyph> & Pick<Glyph, 'ch' | 'part' | 'size' | 'color' | 'alpha'>) =>
    out.push({ emoji: isEmoji(p.ch), s: 0, v: 0, k: 0, q: 0, side: 0, gap: false, ...blank(), ...p });

  // Rows of type. Row 0 is the dorsal line.
  for (let r = -3; r <= 3; r++) {
    const v = r * dy;
    let i = r === 0 ? 0 : Math.floor(rnd() * letters.length);
    let s = 0.03;
    while (s < 1) {
      const gap = i === letters.length;
      const ch = gap ? '·' : letters[i];
      const adv = (advance(ch) * g * 1.02) / BODY;
      const mid = s + adv / 2;
      if (halfWidth(mid) > Math.abs(v) + g * 0.36 && mid < 0.985) {
        const t = v / halfWidth(mid);
        const ridge = r === 0 && mid > 0.36 && mid < 0.72 ? 1.12 : 1;
        add({ ch, part: 'body', s: mid, v, size: g * ridge, color: c.color(mid, t), alpha: 1, gap });
      }
      s += adv;
      i = gap ? 0 : i + 1;
    }
  }
  // Small type following the silhouette gives a clean edge.
  for (const side of [-1, 1]) {
    let s = 0.022;
    let i = 0;
    while (s < 0.985) {
      const ch = letters[i % letters.length];
      const size = g * 0.56;
      // Step by arc length, so letters do not pile up around the nose.
      const slope = (halfWidth(s + 0.004) - halfWidth(s)) / (0.004 * BODY);
      const adv = (advance(ch) * size) / BODY / Math.hypot(1, slope);
      const m = s + adv / 2;
      add({ ch, part: 'body', s: m, v: side * halfWidth(m) * 0.985, size, color: c.color(m, side), alpha: 0.95, k: side * Math.atan(slope) });
      s += adv;
      i++;
    }
  }
  // Tail.
  const strands = 9;
  for (let j = 0; j < strands; j++) {
    const k = (j / (strands - 1)) * 2 - 1;
    const reach = 0.62 + 0.38 * Math.pow(Math.abs(k), 1.3);
    let d = 0.0;
    let i = j;
    while (d < reach) {
      const ch = letters[i++ % letters.length];
      const size = g * (0.74 - 0.2 * d);
      const adv = Math.max(0.045, (advance(ch) * size) / (1 - BODY));
      add({ ch, part: 'tail', k, q: d + adv / 2, size, color: d < 0.12 ? c.color(0.97, k) : c.fin, alpha: 0.96 - 0.62 * Math.pow(d / reach, 1.4) });
      d += adv;
    }
  }
  // Pectoral fins, then the small pelvic pair.
  for (const [at, n, len] of [[0.27, 6, 0.135], [0.6, 4, 0.07]] as const)
    for (const side of [-1, 1])
      for (let j = 0; j < n; j++) {
        const k = j / (n - 1);
        const L = len * (1 - 0.42 * k * k);
        let d = 0.012;
        let i = j;
        while (d < L) {
          const ch = letters[i++ % letters.length];
          const size = g * 0.54;
          add({ ch, part: 'fin', side, s: at, k, q: d, size, color: c.fin, alpha: 0.92 - 0.6 * (d / len) });
          d += advance(ch) * size;
        }
      }
  const eye: RGB = [0.05, 0.07, 0.1];
  for (const side of [-1, 1]) add({ ch: '•', part: 'eye', s: 0.105, v: side * halfWidth(0.105) * 0.78, size: g * 1.35, color: eye, alpha: 1 });
  return out;
}

export interface World {
  w: number; h: number; t: number; calm: number;
  food: { x: number; y: number; ch: string; age: number; gone: boolean }[];
  fish: Koi[];
  bottom: number; // height taken by the controls
  ripple(x: number, y: number, r: number, a: number): void;
}

export class Koi {
  coat: Coat;
  glyphs: Glyph[];
  L: number;
  base: number;
  x = 0; y = 0; a = 0; speed = 0;
  px = new Float32Array(N); py = new Float32Array(N);
  ex = new Float32Array(N); ey = new Float32Array(N); ea = new Float32Array(N);
  phase: number;
  beat = 0.4;
  fright = 0;
  full = 0;
  loose = 0;
  gulps: { at: number; ch: string }[] = [];
  /** 1 while the letters are gathered into the written word. */
  home = 0;
  /** Middle of its word on screen, and the word's width. */
  anchor: [number, number, number] = [0, 0, 0];
  letters: { ch: string; x: number; y: number; size: number }[] = [];
  wander: number;
  rnd: () => number;

  constructor(public word: string, variety: Variety, length: number, advance: Advance, seed: number) {
    this.coat = coat(word, variety);
    this.glyphs = layout(word, this.coat, advance);
    this.rnd = rng(hash(word) + seed * 7919);
    this.base = this.L = length * (0.88 + 0.24 * this.rnd());
    this.phase = this.rnd() * 6.28;
    this.wander = this.rnd() * 100;
  }

  place(x: number, y: number, a: number) {
    this.x = x + Math.cos(a) * this.L * 0.42;
    this.y = y + Math.sin(a) * this.L * 0.42;
    this.a = a;
    const seg = this.seg();
    for (let i = 0; i < N; i++) {
      this.px[i] = this.x - Math.cos(a) * seg * i;
      this.py[i] = this.y - Math.sin(a) * seg * i;
    }
    this.pose();
  }

  private seg() { return (this.L * BODY) / (NB - 1); }

  scare(x: number, y: number, amount: number) {
    const d = Math.hypot(this.x - x, this.y - y);
    if (d > this.L * 1.5) return;
    this.fright = Math.min(1, Math.max(this.fright, amount * (1 - d / (this.L * 1.6))));
    this.fleeFrom = [x, y];
  }
  private fleeFrom: [number, number] = [0, 0];

  step(dt: number, w: World) {
    const { L } = this;
    this.L += (this.base * (1 + 0.3 * this.full) - this.L) * Math.min(1, dt * 2);
    let dx = 0, dy = 0;
    let want = L * (0.2 + 0.09 * Math.sin(w.t * 0.45 + this.wander));
    let turn = 1.15;

    // Curious drift.
    const drift = this.a + Math.sin(w.t * 0.37 + this.wander) * 0.7 + Math.sin(w.t * 0.83 + this.wander * 2.1) * 0.45;
    dx += Math.cos(drift); dy += Math.sin(drift);

    // Soft shore. Fish may slip half out of view, never fully.
    const mx = Math.min(w.w * 0.22, L * 0.7), my = Math.min((w.h - w.bottom) * 0.24, L * 0.62), H = w.h - w.bottom;
    const push = (d: number, m: number) => Math.pow(clamp((m - d) / m, 0, 1.6), 1.5) * 2.6;
    const wall = [push(this.x, mx) - push(w.w - this.x, mx), push(this.y, my) - push(H - this.y, my)];
    dx += wall[0]; dy += wall[1];
    turn += Math.hypot(wall[0], wall[1]) * 0.7;

    for (const o of w.fish) {
      if (o === this) continue;
      // Keep the front half of this fish clear of the middle of others.
      const ox = o.px[7], oy = o.py[7];
      const ddx = this.x - ox, ddy = this.y - oy, d = Math.hypot(ddx, ddy) + 1;
      const r = (L + o.L) * 0.42;
      if (d < r) { const f = ((1 - d / r) * 1.7) / d; dx += ddx * f; dy += ddy * f; }
    }

    // Food.
    let best: World['food'][number] | null = null, bd = L * 3.2;
    for (const f of w.food) {
      if (f.gone || f.age < 0.25) continue;
      const d = Math.hypot(f.x - this.x, f.y - this.y);
      if (d < bd) { bd = d; best = f; }
    }
    this.mouth = 0;
    if (best && this.fright < 0.2 && this.home === 0) {
      const f = 3.4;
      dx = dx * 0.35 + ((best.x - this.x) / bd) * f;
      dy = dy * 0.35 + ((best.y - this.y) / bd) * f;
      const off = Math.abs(wrap(Math.atan2(best.y - this.y, best.x - this.x) - this.a));
      want = L * (off > 1 ? 0.3 : 0.72) * smooth(-L * 0.12, L * 0.4, bd);
      turn = 3;
      this.mouth = smooth(L * 0.3, L * 0.05, bd);
      if (bd < L * 0.055 + 3) this.eat(best, w);
    }

    if (this.fright > 0.02) {
      const fx = this.x - this.fleeFrom[0], fy = this.y - this.fleeFrom[1], d = Math.hypot(fx, fy) + 1;
      dx += (fx / d) * 5 * this.fright; dy += (fy / d) * 5 * this.fright;
      want += L * 2.1 * this.fright;
      turn += 6 * this.fright;
      this.fright *= Math.exp(-dt * 1.5);
    } else this.fright = 0;

    want *= w.calm;
    this.speed += (want - this.speed) * Math.min(1, dt * (want > this.speed ? 3.2 : 1.3));
    const da = wrap(Math.atan2(dy, dx) - this.a);
    // A fish cannot pivot in place: turning is tied to how fast it swims.
    const grip = clamp(this.speed / (L * 0.2), 0.25, 1);
    this.a += clamp(da * 1.8, -turn, turn) * grip * dt;
    this.x += Math.cos(this.a) * this.speed * dt;
    this.y += Math.sin(this.a) * this.speed * dt;

    // Beat, then glide.
    const effort = clamp(this.speed / L, 0.05, 2) * 0.55 + Math.abs(da) * 0.1 + 0.07;
    this.beat += (clamp(effort * (0.8 + 0.4 * Math.sin(w.t * 0.8 + this.wander)), 0.12, 0.85) - this.beat) * Math.min(1, dt * 3);
    this.phase += dt * (1.9 + 5.8 * this.speed / L) * (0.5 + 0.5 * w.calm);

    this.follow();
    this.pose();
    for (const g of this.gulps) g.at += dt * 0.75;
    while (this.gulps.length && this.gulps[0].at > 1.1) this.gulps.shift();
    if (this.speed > L * 0.55) w.ripple(this.x, this.y, L * 0.05, -0.05 * (this.speed / L));
  }

  mouth = 0;

  private eat(f: World['food'][number], w: World) {
    f.gone = true;
    this.full = Math.min(1, this.full + 0.09);
    this.gulps.push({ at: 0.04, ch: f.ch });
    // What it ate becomes part of what it says.
    const gaps = this.glyphs.filter((g) => g.gap && g.ch === '·');
    if (gaps.length) {
      const g = gaps[Math.floor(this.rnd() * gaps.length)];
      g.ch = f.ch;
    }
    w.ripple(f.x, f.y, 10, -0.9);
  }

  /** The body follows the path of the head, with a limit on how hard it can bend. */
  private follow() {
    const seg = this.seg();
    this.px[0] = this.x; this.py[0] = this.y;
    let prev = this.a;
    for (let i = 1; i < N; i++) {
      const max = i < NB ? 0.085 : 0.16;
      let a = Math.atan2(this.py[i - 1] - this.py[i], this.px[i - 1] - this.px[i]);
      a = prev + clamp(wrap(a - prev), -max, max);
      this.px[i] = this.px[i - 1] - Math.cos(a) * seg;
      this.py[i] = this.py[i - 1] - Math.sin(a) * seg;
      prev = a;
    }
  }

  /** Adds the swimming wave on top of the followed path. */
  private pose() {
    for (let i = 0; i < N; i++) {
      const s = i / (NB - 1);
      const j = Math.min(N - 1, i + 1), h = Math.max(0, i - 1);
      const a = Math.atan2(this.py[h] - this.py[j], this.px[h] - this.px[j]);
      const amp = this.L * 0.105 * this.beat * (0.1 + 0.16 * s + 0.74 * s * s);
      const o = Math.sin(this.phase - s * 4.4) * amp;
      this.ex[i] = this.px[i] - Math.sin(a) * o;
      this.ey[i] = this.py[i] + Math.cos(a) * o;
    }
    for (let i = 0; i < N; i++) {
      const j = Math.min(N - 1, i + 1), h = Math.max(0, i - 1);
      this.ea[i] = Math.atan2(this.ey[h] - this.ey[j], this.ex[h] - this.ex[j]);
    }
  }

  /** Point on the living body: s along (can run past 1 into the tail), v sideways. */
  at(s: number, v: number, out: number[]) {
    const f = clamp(s * (NB - 1), -0.6, N - 1.001);
    const i = Math.max(0, Math.floor(f)), u = f - i;
    const a = this.ea[i] + wrap(this.ea[i + 1] - this.ea[i]) * u;
    out[0] = this.ex[i] + (this.ex[i + 1] - this.ex[i]) * u - Math.sin(a) * v;
    out[1] = this.ey[i] + (this.ey[i + 1] - this.ey[i]) * u + Math.cos(a) * v;
    out[2] = a;
    return out;
  }

  private tmp = [0, 0, 0];
  /** Where a letter wants to be on the fish. out = x, y, angle, scale */
  target(g: Glyph, out: number[]) {
    const { L, tmp } = this;
    let scale = 1;
    if (g.part === 'tail') {
      const s = 1 + (g.q * (1 - BODY)) / BODY - 0.02;
      const open = 0.02 + 0.115 * Math.pow(g.q, 0.75) * (1.12 - 0.35 * clamp(this.speed / L, 0, 1));
      const flutter = Math.sin(this.phase * 1.0 - 5.2 - g.q * 2.6 + g.k * 0.9) * 0.02 * g.q;
      this.at(s, (g.k * open + flutter) * L, tmp);
      out[0] = tmp[0]; out[1] = tmp[1];
      out[2] = tmp[2] + Math.PI - g.k * 0.32 * (1 - g.q * 0.5);
    } else if (g.part === 'fin') {
      const big = g.s < 0.4;
      this.at(g.s, g.side * halfWidth(g.s) * L * 0.9, tmp);
      const scull = Math.sin(this.phase * 0.55 + (big ? 0 : 1.4) + g.side * 0.5) * 0.2;
      const tuck = clamp(this.speed / L, 0, 1.4) * 0.45;
      const fan = (big ? 1.18 : 0.8) - tuck + scull - g.k * (0.92 - tuck * 0.35);
      const bend = g.q * (big ? 2.6 : 3); // tips trail behind
      const dir = tmp[2] + Math.PI - g.side * (fan - bend * 0.5);
      out[0] = tmp[0] + Math.cos(dir) * g.q * L;
      out[1] = tmp[1] + Math.sin(dir) * g.q * L;
      out[2] = dir;
    } else {
      this.at(g.s, g.v * L, tmp);
      out[0] = tmp[0]; out[1] = tmp[1];
      // Type starts at the nose, so a koi heading left reads the right way up.
      out[2] = tmp[2] + Math.PI - g.k;
      if (g.s < 0.09 && this.mouth) {
        out[0] += Math.cos(tmp[2]) * this.mouth * L * 0.012 * (1 - g.s / 0.09);
        out[1] += Math.sin(tmp[2]) * this.mouth * L * 0.012 * (1 - g.s / 0.09);
      }
      for (const m of this.gulps) { const d = (g.s - m.at) / 0.075; scale += 0.75 * Math.exp(-d * d); }
    }
    out[3] = scale;
    return out;
  }
}
