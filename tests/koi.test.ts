import { describe, expect, it } from 'vitest';
import { JOINTS, wrap } from '../src/koi';
import { Pond } from '../src/pond';

const run = (p: Pond, s: number, each?: () => void) => { for (let i = 0; i < s * 60; i++) { p.update(1 / 60); each?.(); } };
const make = (w = 1280, h = 720) => { const p = new Pond(); p.resize(w, h); return p; };

describe('swimming', () => {
  it.each([[1280, 720], [390, 844], [2560, 1300]])('stays around the pond at %ix%i', (w, h) => {
    const p = make(w, h);
    let out = 0;
    run(p, 180, () => { for (const f of p.fish) if (!(f.x > -f.len && f.x < w + f.len && f.y > -f.len && f.y < h + f.len)) out++; });
    expect(out).toBe(0);
  });
  it('glides more than it beats, at a koi pace', () => {
    const p = make(); let sum = 0, n = 0, slow = 0;
    run(p, 120, () => { for (const f of p.fish) { sum += f.speed; n++; if (f.effort < 0.3) slow++; } });
    expect(sum / n).toBeGreaterThan(0.12); expect(sum / n).toBeLessThan(0.6);
    expect(slow / n).toBeGreaterThan(0.4);
  });
  it('never snaps its heading or kinks its spine', () => {
    const p = make(); let was = p.fish.map((f) => f.heading), snap = 0, kink = 0;
    p.feed(640, 360, 8);
    run(p, 60, () => { p.fish.forEach((f, i) => {
      snap = Math.max(snap, Math.abs(wrap(f.heading - was[i])));
      for (let j = 1; j < JOINTS; j++) kink = Math.max(kink, Math.abs(wrap(f.ang[j] - f.ang[j - 1])));
    }); was = p.fish.map((f) => f.heading); });
    expect(snap).toBeLessThan(0.13); expect(kink).toBeLessThan(0.2);
  });
  it('keeps the fish from bunching up', () => {
    const p = make(); let close = 0, n = 0;
    run(p, 120, () => { for (const a of p.fish) for (const b of p.fish) if (a.seed < b.seed) { n++; if (Math.hypot(a.px[7] - b.px[7], a.py[7] - b.py[7]) < a.len * 0.3) close++; } });
    expect(close / n).toBeLessThan(0.05);
  });
});

describe('feeding', () => {
  it('gets eaten, one fish to a pellet, and not all at once', () => {
    const p = make(); run(p, 3); p.feed(640, 360, 6);
    const times: number[] = []; let left = p.food.length, t = 0;
    run(p, 40, () => {
      t += 1 / 60;
      const held = p.fish.map((f) => f.target).filter(Boolean); expect(new Set(held).size).toBe(held.length);
      while (p.food.length < left) { times.push(t); left--; }
    });
    console.log('eaten at', times.map((x) => x.toFixed(1)).join(' '));
    expect(left).toBe(0); expect(times[0]).toBeGreaterThan(0.6); expect(times[5] - times[0]).toBeGreaterThan(1);
  });
  it('scared fish leave and calm down', () => {
    const p = make(); run(p, 2); const f = p.fish[0], x = f.x, y = f.y; f.scare(x + 5, y);
    run(p, 1); expect(Math.hypot(f.x - x, f.y - y)).toBeGreaterThan(f.len * 0.5);
    run(p, 6); expect(f.speed).toBeLessThan(0.8);
  });
});
