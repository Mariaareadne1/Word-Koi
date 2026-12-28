import { describe, expect, it } from 'vitest';
import { halfWidth, Koi, layout, type World } from '../src/koi';
import { clean, fromHash, graphemes, toHash, words } from '../src/text';
import { coat, VARIETIES } from '../src/varieties';
import { Water } from '../src/water';

const adv = () => 0.55;

describe('text', () => {
  it('round trips links, including dashes, accents and emoji', () => {
    for (const t of ['say something nice', 'well-known fish', 'olá maria', '🍓 🐟', '100% koi & co'])
      expect(fromHash('#' + toHash(t))).toBe(t);
  });
  it('survives a broken link', () => expect(fromHash('#%E0%A4%A')).toBe(''));
  it('counts an emoji family as one letter', () => expect(graphemes('👩‍👩‍👧a')).toHaveLength(2));
  it('limits length and words', () => {
    expect(clean('a'.repeat(200))).toHaveLength(48);
    expect(words('a b c d e f g h i j')).toHaveLength(8);
  });
});

describe('koi', () => {
  it('gives the same word the same fish', () => {
    const a = layout('maria', coat('maria', 'kohaku'), adv), b = layout('maria', coat('maria', 'kohaku'), adv);
    expect(a.map((g) => [g.ch, g.s, g.color])).toEqual(b.map((g) => [g.ch, g.s, g.color]));
  });
  it('keeps body letters inside the outline', () => {
    for (const g of layout('hello', coat('hello', 'showa'), adv)) if (g.part === 'body') expect(Math.abs(g.v)).toBeLessThanOrEqual(halfWidth(g.s) + 1e-6);
  });
  it('is only made of the word it was given', () => {
    const set = new Set(layout('koi', coat('koi', 'ogon'), adv).filter((g) => g.part !== 'eye').map((g) => g.ch));
    expect([...set].sort()).toEqual(['i', 'k', 'o', '·']);
  });
  it('stays in the pond and never goes NaN, for every variety, while being chased', () => {
    const world: World = { w: 900, h: 600, t: 0, calm: 1, bottom: 60, food: [], fish: [], ripple() {} };
    world.fish = VARIETIES.map((v, i) => { const k = new Koi('hello', v, 240, adv, i); k.place(450, 300, i); return k; });
    for (let i = 0; i < 6000; i++) {
      world.t += 1 / 60;
      if (i % 97 === 0) world.fish.forEach((f) => f.scare(f.x + 5, f.y + 5, 1));
      if (i % 211 === 0) world.food.push({ x: (i * 37) % 900, y: (i * 53) % 540, ch: ',', age: 1, gone: false });
      for (const f of world.fish) {
        f.step(1 / 60, world);
        expect(Number.isFinite(f.x + f.y + f.a)).toBe(true);
        expect(f.x).toBeGreaterThan(-260); expect(f.x).toBeLessThan(1160);
        expect(f.y).toBeGreaterThan(-260); expect(f.y).toBeLessThan(860);
      }
    }
    expect(world.food.filter((f) => f.gone).length).toBeGreaterThan(5);
  });
});

it('water settles', () => {
  const w = new Water();
  w.resize(800, 600);
  w.poke(400, 300, 20, -2);
  for (let i = 0; i < 1200; i++) w.step();
  expect(Math.max(...w.a.map(Math.abs))).toBeLessThan(0.02);
});
