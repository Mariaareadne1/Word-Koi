import { hash, rng } from './text';

export type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;

export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const SHIRO = hex('#fff7ef'); // white ground
const HI = hex('#ff4a2e'); // red-orange markings
const SUMI = hex('#1d2330'); // ink black
const GOLD = hex('#ffc23d');
const CREAM = hex('#ffe9a8');
const PINK = hex('#ff8fb8');
const BLUSH = hex('#ffd9e6');
const SLATE = hex('#7fa6c9');

/** Real koi varieties, named the way breeders name them. */
export const VARIETIES = ['kohaku', 'sakura', 'sanke', 'ogon', 'tancho', 'showa', 'asagi'] as const;
export type Variety = (typeof VARIETIES)[number];

function noise2(seed: number) {
  const r = rng(seed);
  const N = 32;
  const g = Float32Array.from({ length: N * N }, () => r());
  const at = (x: number, y: number) => g[((y % N) + N) % N * N + (((x % N) + N) % N)];
  return (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    let u = x - xi, v = y - yi;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v;
  };
}

export interface Coat {
  variety: Variety;
  /** s runs nose (0) to tail root (1), t runs -1 to 1 across the back. */
  color(s: number, t: number): RGB;
  fin: RGB;
}

const patch = (n: number, edge: number, soft = 0.035) => Math.min(1, Math.max(0, (n - edge) / soft + 0.5));

export function coat(word: string, variety: Variety): Coat {
  const seed = hash(word.toLowerCase());
  const n = noise2(seed);
  const m = noise2(seed ^ 0x9e3779b9);
  // Stretched along the body so markings read as saddles, not confetti.
  const hi = (s: number, t: number) => n(s * 4.6 + 0.5, t * 1.05 + 3) * 0.78 + n(s * 11, t * 2.6 + 9) * 0.22;
  const ink = (s: number, t: number) => m(s * 7.5, t * 2.1 + 5) * 0.75 + m(s * 17, t * 4 + 2) * 0.25;
  const cheek = (s: number) => Math.min(1, Math.max(0, (s - 0.05) / 0.04));

  switch (variety) {
    case 'kohaku':
      return { variety, fin: SHIRO, color: (s, t) => mix(SHIRO, HI, patch(hi(s, t) + (s > 0.1 && s < 0.26 ? 0.14 : 0), 0.5) * cheek(s)) };
    case 'sakura':
      return { variety, fin: BLUSH, color: (s, t) => mix(BLUSH, PINK, patch(hi(s, t) + (s > 0.12 && s < 0.3 ? 0.12 : 0), 0.46) * cheek(s)) };
    case 'sanke':
      return {
        variety, fin: SHIRO,
        color: (s, t) => mix(mix(SHIRO, HI, patch(hi(s, t) + 0.03, 0.5) * cheek(s)), SUMI, s > 0.26 ? patch(ink(s, t), 0.665) : 0),
      };
    case 'ogon':
      return { variety, fin: CREAM, color: (s, t) => mix(GOLD, CREAM, 0.15 + 0.75 * Math.abs(t) ** 2.2 + (hi(s, t) - 0.5) * 0.4) };
    case 'tancho': {
      return {
        variety, fin: SHIRO,
        color: (s, t) => mix(SHIRO, HI, patch(1 - Math.hypot((s - 0.17) / 0.095, t / 0.72), 0.12, 0.12)),
      };
    }
    case 'showa':
      return {
        variety, fin: mix(SHIRO, SLATE, 0.25),
        color: (s, t) => mix(mix(SHIRO, HI, patch(hi(s, t) + 0.05, 0.47)), SUMI, patch(ink(s, t), 0.53)),
      };
    case 'asagi':
      return { variety, fin: mix(HI, GOLD, 0.45), color: (s, t) => mix(mix(SLATE, SHIRO, 0.12 + 0.35 * n(s * 22, t * 5)), mix(HI, GOLD, 0.35), patch(Math.abs(t), 0.7, 0.2)) };
  }
}
