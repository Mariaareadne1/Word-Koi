import type { Letters, Shapes } from './render';
import type { RGB } from './varieties';
import type { Water } from './water';

export interface Pad { fx: number; fy: number; r: number; a: number; lotus: boolean; seed: number; x: number; y: number; dx: number; dy: number; vx: number; vy: number; spin: number; phrase: string }

export function makePads(wide: boolean): Pad[] {
  const spec: [number, number, number, number, boolean, string][] = wide
    ? [[0.945, 0.15, 0.34, 2.3, true, 'lily pad '], [0.835, 0.045, 0.2, 0.6, false, 'little lily pad '], [0.03, 0.8, 0.31, -0.7, false, 'lily pad '], [0.125, 0.955, 0.19, 1.9, true, 'a smaller lily pad '], [1.0, 0.44, 0.16, 3.6, false, 'lily pad ']]
    : [[0.95, 0.075, 0.36, 2.3, true, 'lily pad '], [0.66, 0.0, 0.2, 0.6, false, 'little lily pad '], [0.02, 0.72, 0.3, -0.7, false, 'lily pad '], [1.0, 0.66, 0.2, 3.6, false, 'lily pad ']];
  return spec.map(([fx, fy, r, a, lotus, phrase], i) => ({ fx, fy, r, a, lotus, phrase, seed: i * 1.7, x: 0, y: 0, dx: 0, dy: 0, vx: 0, vy: 0, spin: 0 }));
}

const LEAF: RGB = [0.165, 0.56, 0.325], LEAF2: RGB = [0.1, 0.43, 0.29], TYPE: RGB = [0.78, 0.96, 0.6], RIM: RGB = [0.92, 0.99, 0.76];
const NOTCH = 0.3;

export function stepPad(p: Pad, dt: number, t: number, w: number, h: number, unit: number, water: Water) {
  const [sx, sy] = water.slope(Math.min(w, Math.max(0, p.x)), Math.min(h, Math.max(0, p.y)));
  p.vx += (-sx * 90 - p.dx * 1.6 - p.vx * 1.4) * dt;
  p.vy += (-sy * 90 - p.dy * 1.6 - p.vy * 1.4) * dt;
  p.dx += p.vx * dt; p.dy += p.vy * dt;
  p.spin += (sx - sy) * dt * 0.8 - p.spin * dt * 0.15;
  p.x = p.fx * w + p.dx + Math.sin(t * 0.23 + p.seed) * unit * 0.012;
  p.y = p.fy * h + p.dy + Math.cos(t * 0.19 + p.seed) * unit * 0.012;
}

export function drawPad(p: Pad, t: number, unit: number, fill: Shapes, type: Letters) {
  const R = p.r * unit, a0 = p.a + p.spin + Math.sin(t * 0.16 + p.seed) * 0.05;
  const seg = 64;
  const edge = (u: number) => R * (1 + 0.012 * Math.sin(u * 9 + p.seed) + 0.01 * Math.sin(u * 5));
  // The notch curls in at its corners like a real leaf.
  const span = 6.2832 - NOTCH;
  for (let i = 0; i < seg; i++) {
    const u0 = NOTCH / 2 + (span * i) / seg, u1 = NOTCH / 2 + (span * (i + 1)) / seg;
    const round = (u: number) => Math.min(1, Math.pow(Math.min(u - NOTCH / 2, 6.2832 - NOTCH / 2 - u) / 0.12 + 0.0001, 0.35) * 0.12 + 0.88);
    const c0 = Math.sin(u0 * 14) > 0 ? LEAF : LEAF2;
    fill.vert(p.x, p.y, LEAF, 0.97, 0);
    fill.vert(p.x + Math.cos(a0 + u0) * edge(u0) * round(u0), p.y + Math.sin(a0 + u0) * edge(u0) * round(u0), c0, 0.97, 1);
    fill.vert(p.x + Math.cos(a0 + u1) * edge(u1) * round(u1), p.y + Math.sin(a0 + u1) * edge(u1) * round(u1), c0, 0.97, 1);
  }
  // Text winds outward in rings, the way veins would.
  const g = Math.max(7, unit * 0.031);
  let i = 0;
  const chars = p.phrase;
  for (let r = R * 0.94 - g * 0.3; r > g * 1.4; r -= g * 1.12) {
    const rim = r > R * 0.88;
    const pad = 0.05 + (g * 0.6) / r;
    let u = NOTCH / 2 + pad;
    const end = 6.2832 - NOTCH / 2 - pad;
    while (u < end) {
      const ch = chars[i++ % chars.length];
      const adv = (type.atlas.advance(ch) * g * 1.04) / r;
      const m = a0 + u + adv / 2;
      if (ch !== ' ') type.add(ch, false, p.x + Math.cos(m) * r, p.y + Math.sin(m) * r, g, m + Math.PI / 2, rim ? RIM : TYPE, rim ? 0.95 : 0.34 + 0.5 * (r / R) ** 2 + 0.1 * Math.sin(m * 14 - a0 * 14));
      u += adv;
    }
  }
  if (p.lotus) drawLotus(p.x + Math.cos(a0 + 2.6) * R * 0.16, p.y + Math.sin(a0 + 2.6) * R * 0.16, R * 0.62, a0, t + p.seed, fill, type);
}

const BASE: RGB = [1, 0.93, 0.95], TIP: RGB = [1, 0.46, 0.68], DEEP: RGB = [0.82, 0.14, 0.42], GOLD: RGB = [1, 0.8, 0.26], SHADE: RGB = [0.05, 0.2, 0.2];

function petal(x: number, y: number, a: number, len: number, wid: number, tip: RGB, fill: Shapes, shadow: boolean) {
  const n = 12, ca = Math.cos(a), sa = Math.sin(a);
  const at = (q: number, v: number) => [x + ca * q * len - sa * v, y + sa * q * len + ca * v] as const;
  const wd = (q: number) => wid * Math.pow(Math.sin(Math.PI * Math.pow(q, 0.72)), 0.85);
  const grow = shadow ? 1.12 : 1;
  for (let i = 0; i < n; i++) {
    const q0 = i / n, q1 = (i + 1) / n;
    const mix = (q: number): RGB => (shadow ? SHADE : (BASE.map((b, k) => b + (tip[k] - b) * Math.pow(q, 1.5)) as RGB));
    const al = shadow ? 0.3 : 1;
    const w0 = wd(q0) * grow, w1 = wd(q1) * grow, o = shadow ? wid * 0.16 : 0;
    const v = (q: number, w: number, e: number) => { const [px, py] = at(q, w); fill.vert(px + o * 0.6, py + o, mix(q), al, e); };
    v(q0, -w0, -1); v(q0, w0, 1); v(q1, w1, 1);
    v(q0, -w0, -1); v(q1, w1, 1); v(q1, -w1, -1);
  }
}

function drawLotus(x: number, y: number, R: number, a: number, t: number, fill: Shapes, type: Letters) {
  const word = 'lotus';
  const breathe = 1 + Math.sin(t * 0.5) * 0.015;
  for (const [n, len, wid, off, size] of [[10, 1, 0.25, 0, 0.19], [10, 0.76, 0.21, 0.314, 0.16], [5, 0.5, 0.18, 0.1, 0.14]] as const) {
    for (let i = 0; i < n; i++) {
      const u = a + off + (i / n) * 6.2832;
      const tip = TIP.map((c, k) => c + (1 - c) * (len < 0.6 ? 0.35 : len < 0.9 ? 0.16 : 0) + (k === 0 ? 0 : Math.sin(i * 2.3) * 0.03)) as RGB;
      petal(x, y, u, R * len * breathe, R * wid, tip, fill, true);
      petal(x, y, u, R * len * breathe, R * wid, tip, fill, false);
      const q = R * len * 0.8;
      type.add(word[i % 5], false, x + Math.cos(u) * q, y + Math.sin(u) * q, R * size, u + Math.PI / 2, DEEP, 0.92);
    }
  }
  for (let i = 0; i < 14; i++) {
    const u = i * 2.4, r = R * 0.036 * Math.sqrt(i) * 1.15;
    type.add('•', false, x + Math.cos(u) * r, y + Math.sin(u) * r, R * 0.15, 0, i % 3 ? GOLD : [0.95, 0.6, 0.15], 1);
  }
}
