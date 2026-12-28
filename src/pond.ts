import { halfWidth, Koi, type Glyph, type World } from './koi';
import { drawPad, makePads, stepPad, type Pad } from './pads';
import { type Atlas, type Frame, FAMILY, Letters, Shapes } from './render';
import { graphemes, hash, isEmoji, rng, words } from './text';
import { VARIETIES, type RGB } from './varieties';
import { Water } from './water';

const CRUMBS = [',', ',', '!', '?', ',', '&', ';', ',', '*', '.'];
const CRUMB_COLORS: RGB[] = [[1, 0.98, 0.92], [1, 0.82, 0.35], [1, 0.68, 0.8]];
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export class Pond implements World {
  w = 1; h = 1; t = 0; calm = 1; bottom = 0; unit = 300;
  food: World['food'] = [];
  fish: Koi[] = [];
  text = '';
  home = false;
  water = new Water();
  private pads: Pad[] = [];
  private frame: Frame;
  private rnd = rng(11);
  private acc = 0;
  private stir = { x: 0, y: 0, vx: 0, vy: 0, on: 0 };

  constructor(public atlas: Atlas, public reduced: boolean) {
    this.calm = reduced ? 0.35 : 1;
    this.frame = {
      w: 1, h: 1, t: 0, calm: this.calm, unit: 300, water: this.water, undershadow: 0.55, ranges: [],
      fishShade: new Shapes(), fishFill: new Shapes(), padFill: new Shapes(), under: new Letters(atlas), over: new Letters(atlas),
    };
  }

  resize(w: number, h: number, bottom: number) {
    const kx = w / this.w, ky = h / this.h, first = this.w === 1;
    const was = this.length();
    this.w = w; this.h = h; this.bottom = bottom;
    this.unit = Math.min(470, Math.max(190, Math.sqrt(w * h) * 0.34));
    this.water.resize(w, h);
    this.pads = makePads(w > h * 0.9);
    if (!first) {
      const grow = this.length() / was;
      for (const f of this.fish) { f.base *= grow; f.L *= grow; f.place(f.x * kx, f.y * ky, f.a); }
      this.write();
    }
  }

  private length() { return this.unit * 0.98; }

  ripple(x: number, y: number, r: number, a: number) { this.water.poke(x, y, r, this.reduced ? a * 0.4 : a); }

  /** Swap in new text. Letters already in the pond swim over to spell it. */
  setText(text: string) {
    const list = words(text);
    if (!list.length) return false;
    this.text = list.join(' ');
    const old = this.fish.flatMap((f) => f.glyphs);
    const copies = [0, 5, 3, 2, 1, 1, 1, 1, 1][list.length];
    const crowd = Math.max(0.74, 1 - Math.max(0, list.length * copies - 5) * 0.06);
    const used = new Set<number>();
    this.fish = [];
    list.forEach((word) => {
      for (let c = 0; c < copies; c++) {
        // The word picks its variety. A second fish takes the next one free.
        let v = (hash(word.toLowerCase()) + c) % VARIETIES.length;
        for (let i = 0; used.has(v) && i < VARIETIES.length; i++) v = (v + 1) % VARIETIES.length;
        used.add(v);
        if (used.size === VARIETIES.length) used.clear();
        const f = new Koi(word, VARIETIES[v], this.length() * crowd, this.atlas.advance, c + 1);
        f.home = 1;
        this.fish.push(f);
      }
    });
    this.home = true;
    this.write();
    if (old.length) {
      let i = 0;
      const n = this.fish.reduce((s, f) => s + f.glyphs.length, 0);
      for (const f of this.fish)
        for (const g of f.glyphs) {
          const o = old[Math.floor((i++ / n) * old.length)];
          if (Number.isNaN(o.x)) continue;
          g.ox = o.x - g.tx; g.oy = o.y - g.ty;
          g.x = o.x; g.y = o.y;
        }
    }
    return true;
  }

  /** Lay the words out big and give every letter a place inside them. */
  private write() {
    if (!this.fish.length) return;
    const H = this.h - this.bottom;
    const list = words(this.text);
    const probe = document.createElement('canvas');
    const c = probe.getContext('2d', { willReadFrequently: true })!;
    const font = (s: number) => `800 ${s}px ${FAMILY}, system-ui, sans-serif`;
    const maxW = this.w * (this.w > this.h ? 0.74 : 0.9), maxH = H * 0.62;
    let best = { size: 0, lines: [list] };
    // Try every line count and keep whichever sets the words largest.
    c.font = font(100);
    const wd = list.map((x) => c.measureText(x).width), sp = c.measureText(' ').width;
    for (let n = 1; n <= list.length; n++) {
      const target = (wd.reduce((a, b) => a + b + sp, 0) / n) * 1.04;
      const lines: string[][] = [[]];
      let lw = 0;
      list.forEach((word, i) => {
        if (lw && lw + wd[i] > target && lines.length < n) { lines.push([]); lw = 0; }
        lines[lines.length - 1].push(word); lw += wd[i] + sp;
      });
      const widest = Math.max(...lines.map((l) => c.measureText(l.join(' ')).width));
      const size = Math.min((maxW / widest) * 100, maxH / (lines.length * 1.02), this.h * 0.36);
      if (size > best.size) best = { size, lines };
    }
    const { size, lines } = best;
    const per = this.fish.length / list.length;
    let wi = 0;
    const top = H * 0.5 - (lines.length * size * 1.02) / 2;
    c.font = font(size);
    const space = c.measureText(' ').width;
    lines.forEach((line, li) => {
      let x = (this.w - c.measureText(line.join(' ')).width) / 2;
      const base = top + size * (0.86 + li * 1.02);
      for (const word of line) {
        c.font = font(size);
        const ww = c.measureText(word).width;
        const group = this.fish.slice(Math.round(wi * per), Math.round((wi + 1) * per));
        this.fillWord(word, group, x, base, size, ww, font);
        x += ww + space;
        wi++;
      }
    });
  }

  private fillWord(word: string, group: Koi[], x: number, base: number, size: number, ww: number, font: (s: number) => string) {
    const pad = Math.ceil(size * 0.1), W = Math.ceil(ww) + pad * 2, H = Math.ceil(size * 1.35);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d', { willReadFrequently: true })!;
    c.font = font(size); c.fillStyle = '#000'; c.fillText(word, pad, size);
    const d = c.getImageData(0, 0, W, H).data;
    const ink = (px: number, py: number) => (px < 0 || py < 0 || px >= W || py >= H ? 0 : d[(Math.floor(py) * W + Math.floor(px)) * 4 + 3] / 255);
    const glyphs = group.flatMap((f) => f.glyphs.filter((g) => g.part !== 'eye'));
    const cells = (s: number) => {
      const out: [number, number][] = [];
      let r = 0;
      for (let py = s / 2; py < H; py += s * 0.92, r++)
        for (let px = s / 2 + (r % 2 ? s * 0.4 : 0); px < W; px += s * 0.8) {
          const q = s * 0.24;
          if ((ink(px, py) * 2 + ink(px - q, py) + ink(px + q, py) + ink(px, py - q) + ink(px, py + q)) / 6 > 0.55) out.push([px, py]);
        }
      return out;
    };
    let area = 0;
    for (let i = 3; i < d.length; i += 16) area += d[i] / 255;
    let s = Math.max(3, Math.sqrt((area * 4) / glyphs.length) * 0.98), list = cells(s);
    for (let i = 0; i < 24 && list.length > glyphs.length; i++) list = cells((s *= 1.03));
    if (!list.length) list = [[W / 2, H / 2]];
    // Fill letter by letter, so each fish spells its own stretch of the word.
    const ends: number[] = [];
    let run = '';
    for (const ch of graphemes(word)) { run += ch; ends.push(pad + c.measureText(run).width); }
    const slot = (px: number) => { const i = ends.findIndex((e) => px < e); return i < 0 ? ends.length - 1 : i; };
    list = list.map((q) => [slot(q[0]), q] as const).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
    const total = glyphs.length, share = list.length / total;
    const rnd = rng(hash(word));
    glyphs.forEach((g, i) => {
      const at = Math.floor(i * share);
      const spare = i > 0 && Math.floor((i - 1) * share) === at;
      const p = list[Math.min(list.length - 1, at)];
      g.tx = x - pad + p[0]; g.ty = base - size + p[1];
      g.ts = s * 1.06; g.ta = spare ? 0 : 1;
      g.delay = 0.62 * (p[0] / W) + 0.38 * rnd();
    });
    for (const f of group) {
      for (const g of f.glyphs) if (g.part === 'eye') { g.tx = x + ww / 2; g.ty = base - size * 0.36; g.ta = 0; g.ts = 1; g.delay = 0.9; }
      f.anchor = [x + ww / 2, base - size * 0.36, ww];
      f.letters = [];
    }
    // The skin gathers too: a soft copy of each big letter sits behind the small ones.
    graphemes(word).forEach((ch, i) => {
      const x0 = i ? ends[i - 1] : pad, f = group[Math.min(group.length - 1, Math.floor(((i + 0.5) / ends.length) * group.length))];
      f.letters.push({ ch, x: x - pad + (x0 + ends[i]) / 2, y: base - size * 0.3, size });
    });
  }

  gather() { this.home = true; }

  release() {
    this.home = false;
    const n = this.fish.length;
    this.fish.forEach((f, i) => {
      if (f.home < 0.98) return;
      // Leave from the word itself, mostly heading left so the text on their backs reads.
      const [ax, ay, ww] = f.anchor;
      const spread = (i / Math.max(1, n - 1) - 0.5) * 2;
      const a = Math.PI + (f.rnd() - 0.5) * 1.3 + (f.rnd() < 0.26 ? Math.PI : 0);
      const H = this.h - this.bottom;
      const x = ax + (f.rnd() - 0.5) * ww * 0.7, y = ay + spread * H * 0.24 * (i % 2 ? 1 : -1) + (f.rnd() - 0.5) * H * 0.1;
      f.place(Math.min(this.w - f.L * 0.5, Math.max(f.L * 0.5, x)), Math.min(H - f.L * 0.3, Math.max(f.L * 0.3, y)), a);
      f.speed = f.L * 0.12;
    });
  }

  feed(x: number, y: number, n = 6) {
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * 6.28, r = Math.sqrt(this.rnd()) * this.unit * 0.17;
      const fx = Math.min(this.w - 14, Math.max(14, x + Math.cos(a) * r)), fy = Math.min(this.h - 14, Math.max(14, y + Math.sin(a) * r));
      this.food.push({ x: fx, y: fy, ch: CRUMBS[Math.floor(this.rnd() * CRUMBS.length)], age: -i * 0.05, gone: false });
    }
    this.ripple(x, y, 13, -1.5);
    if (this.food.length > 60) this.food.splice(0, this.food.length - 60);
  }

  /** Drag through the water. dx, dy are how far the finger moved this event. */
  drag(x: number, y: number, dx: number, dy: number, pressed: boolean) {
    const sp = Math.hypot(dx, dy);
    if (sp < 0.5) return;
    const k = pressed ? 1 : 0.28;
    this.ripple(x, y, pressed ? 20 : 10, -Math.min(0.34, sp * 0.018) * k);
    if (pressed || sp > 26) for (const f of this.fish) f.scare(x, y, Math.min(1, sp / (pressed ? 22 : 90)));
    const s = this.stir;
    s.x = x; s.y = y; s.vx = s.vx * 0.5 + dx * 30 * k; s.vy = s.vy * 0.5 + dy * 30 * k; s.on = pressed ? 1 : 0.4;
  }

  /** Advance by real time in fixed 60 Hz steps. */
  update(dt: number) {
    this.acc = Math.min(this.acc + dt, 0.1);
    while (this.acc >= 1 / 60 - 1e-6) { this.step(1 / 60); this.acc -= 1 / 60; }
  }

  private step(dt: number) {
    this.t += dt * this.calm;
    if (this.t % 1.7 < dt * this.calm && !this.reduced) this.ripple(this.rnd() * this.w, this.rnd() * this.h, 9, -0.25);
    this.water.step();
    for (const f of this.fish) {
      const to = this.home ? 1 : 0;
      f.home += Math.max(-dt / (this.reduced ? 0.5 : 1.9), Math.min(dt / (this.reduced ? 0.5 : 1.5), to - f.home));
      if (f.home < 0.999) f.step(dt, this);
    }
    for (const c of this.food) {
      c.age += dt;
      if (c.gone || c.age < 0) continue;
      const [sx, sy] = this.water.slope(c.x, c.y);
      c.x -= sx * 40 * dt; c.y -= sy * 40 * dt;
    }
    this.food = this.food.filter((c) => !c.gone && c.age < 18);
    for (const p of this.pads) stepPad(p, dt, this.t, this.w, this.h, this.unit, this.water);
    this.letters(dt);
  }

  private out = [0, 0, 0, 0];

  private letters(dt: number) {
    const s = this.stir, R = this.unit * 0.17, live = s.on > 0.02;
    const damp = Math.exp(-dt * 5.2);
    for (const f of this.fish) {
      let stray = 0;
      for (const g of f.glyphs) {
        this.where(f, g);
        const o = this.out;
        if (live) {
          const dx = o[0] + g.ox - s.x, dy = o[1] + g.oy - s.y, d2 = (dx * dx + dy * dy) / (R * R);
          if (d2 < 4) {
            const k = Math.exp(-d2 * 1.6) * s.on, d = Math.sqrt(d2) * R + 4, sp = Math.hypot(s.vx, s.vy);
            const j = 0.5 + ((g.delay * 97.3) % 1);
            g.vx += (s.vx * 0.3 + (dx / d) * sp * 0.24) * k * j;
            g.vy += (s.vy * 0.3 + (dy / d) * sp * 0.24) * k * j;
            g.vr += (dx * s.vy - dy * s.vx) * 0.00002 * k * j * 60 * dt * 10;
          }
        }
        g.vx = (g.vx - g.ox * 24 * dt) * damp; g.vy = (g.vy - g.oy * 24 * dt) * damp;
        g.vr = (g.vr - g.or * 26 * dt) * damp;
        g.ox += g.vx * dt; g.oy += g.vy * dt; g.or += g.vr * dt;
        g.x = o[0] + g.ox; g.y = o[1] + g.oy;
        stray += Math.min(1, (Math.abs(g.ox) + Math.abs(g.oy)) / (f.L * 0.2));
      }
      f.loose = stray / f.glyphs.length;
    }
    s.vx *= 0.8; s.vy *= 0.8; s.on *= 0.86;
  }

  /** Blend between a letter's place on the fish and its place in the word. */
  private where(f: Koi, g: Glyph) {
    const o = this.out, D = 0.9;
    const h = ease(clamp01(f.home * (1 + D) - (1 - g.delay) * D));
    if (h >= 1) { o[0] = g.tx; o[1] = g.ty; o[2] = 0; o[3] = 1; return h; }
    f.target(g, o);
    if (h > 0) {
      const dx = g.tx - o[0], dy = g.ty - o[1], arc = Math.sin(Math.PI * h) * 0.16 * (g.delay > 0.5 ? 1 : -1);
      o[0] += dx * h - dy * arc; o[1] += dy * h + dx * arc;
      o[2] += wrap(-o[2]) * h;
    }
    return h;
  }

  build(): Frame {
    const fr = this.frame;
    fr.w = this.w; fr.h = this.h; fr.t = this.t; fr.calm = this.reduced ? 0 : 1; fr.unit = this.unit; fr.water = this.water;
    fr.fishShade.n = fr.fishFill.n = fr.padFill.n = fr.under.n = fr.over.n = 0;
    fr.ranges.length = 0;
    for (const f of this.fish) {
      const m0 = fr.fishFill.n, g0 = fr.under.n;
      // Skin thins out while the letters are knocked loose.
      const solid = (1 - clamp01(f.home * 1.5)) * (1 - clamp01(f.loose * 2.4));
      if (solid > 0.01) this.skin(f, solid);
      const set = clamp01((f.home - 0.72) / 0.28);
      if (set > 0) {
        const m = f.coat.color(0.5, 0.1), n = f.coat.color(0.32, -0.3);
        const c = m.map((v, i) => (v * 0.5 + n[i] * 0.5) * 0.57 + [0.02, 0.08, 0.1][i]) as RGB;
        for (const b of f.letters) fr.under.add(b.ch, isEmojiCached(b.ch), b.x, b.y, b.size, 0, c, 0.92 * ease(set) * (1 - clamp01(f.loose * 1.3)));
      }
      for (const g of f.glyphs) {
        const h = this.where(f, g), o = this.out;
        const size = g.size * f.L * o[3];
        const c = g.color, lum = c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1;
        // Ink letters lift slightly inside the big word so it stays readable.
        const lift = lum < 0.35 ? h * 0.1 : 0;
        const shade = g.part === 'body' ? 1 - 0.16 * (1 - h) * Math.min(1, Math.abs(g.v) / (halfWidth(g.s) + 0.001)) ** 2 : 1;
        const alpha = g.alpha * (1 - h) + g.ta * h;
        const col: RGB = [c[0] * shade + lift, c[1] * shade + lift, c[2] * shade + lift];
        fr.under.add(g.ch, g.emoji || isEmojiCached(g.ch), g.x, g.y, size * (1 - h) + g.ts * 1.12 * h, o[2] + g.or, col, alpha);
      }
      fr.ranges.push({ m0, m1: fr.fishFill.n, g0, g1: fr.under.n });
    }
    const k = this.unit / 326;
    for (const c of this.food) {
      if (c.age < 0) continue;
      const drop = clamp01(c.age / 0.22), pop = 1 + (1 - drop) * 1.4;
      const [sx, sy] = this.water.slope(c.x, c.y);
      fr.over.add(c.ch, false, c.x, c.y, 27 * k * pop, (sx - sy) * 1.2 + Math.sin(this.t * 0.9 + c.x) * 0.25, CRUMB_COLORS[c.ch.charCodeAt(0) % 3], drop * clamp01((18 - c.age) / 3));
    }
    for (const p of this.pads) drawPad(p, this.t, this.unit, fr.padFill, fr.over);
    return fr;
  }

  private p0 = [0, 0, 0];
  /** A translucent body under the type, so letters read as skin and not confetti. */
  private skin(f: Koi, solid: number) {
    const { fishFill: fill, fishShade: shade } = this.frame;
    const S = 30, T = 6, L = f.L;
    let prev: { x: number; y: number; c: RGB; e: number }[] = [];
    for (let i = 0; i <= S; i++) {
      const s = 0.004 + (i / S) * 0.99, hw = halfWidth(s);
      const row: typeof prev = [];
      for (let j = 0; j <= T; j++) {
        const t = (j / T) * 2 - 1;
        f.at(s, t * hw * L * 1.03, this.p0);
        const c = f.coat.color(s, t * 0.98), k = 0.8 - 0.27 * t * t;
        row.push({ x: this.p0[0], y: this.p0[1], c: [c[0] * k, c[1] * k * 0.96, c[2] * k], e: t });
      }
      if (i) for (let j = 0; j < T; j++)
        for (const [a, b] of [[prev, j], [prev, j + 1], [row, j + 1], [prev, j], [row, j + 1], [row, j]] as const) { const q = a[b]; fill.vert(q.x, q.y, q.c, 0.9 * solid, q.e); }
      prev = row;
    }
    // Shadow on the pond floor, tail included.
    let last: number[] | null = null;
    for (let i = 0; i <= 26; i++) {
      const s = -0.02 + (i / 26) * 1.32, hw = s < 1 ? halfWidth(Math.max(0.02, s)) * 1.35 : 0.03 + (s - 1) * 0.26;
      const al = 0.9 * solid * (s < 1 ? clamp01((s + 0.02) / 0.09) : 1 - (s - 1) / 0.36);
      f.at(s, hw * L, this.p0); const a = [this.p0[0], this.p0[1]];
      f.at(s, -hw * L, this.p0); const now = [...a, this.p0[0], this.p0[1], al];
      if (last) {
        const v = (r: number[], side: 0 | 1) => shade.vert(r[side * 2], r[side * 2 + 1], [0, 0, 0], r[4], side ? -1 : 1);
        v(last, 0); v(last, 1); v(now, 1); v(last, 0); v(now, 1); v(now, 0);
      }
      last = now;
    }
  }
}

const emo = new Map<string, boolean>();
function isEmojiCached(ch: string) {
  let e = emo.get(ch);
  if (e === undefined) { e = graphemes(ch).some(isEmoji) && !/^[*&]$/.test(ch); emo.set(ch, e); }
  return e;
}
