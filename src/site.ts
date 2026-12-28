import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import './site.css';
import { hands } from './hands';
import { Koi, rng } from './koi';
import { Pond } from './pond';
import { Renderer } from './render';

const $ = (id: string) => document.getElementById(id)!;
const el = (tag: string, text: string, cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };

const FISH: { name: string; about: string; size: string; price: string; coat: number; seed: number }[] = [
  { name: 'Kohaku', about: 'White with red. The one everybody pictures, and the hardest to get right.', size: '14 in, three years', price: '$480', coat: 0, seed: 3.1 },
  { name: 'Tancho', about: 'One red spot, on the head and nowhere else. We get about two a year.', size: '16 in, four years', price: 'Spoken for', coat: 1, seed: 9 },
  { name: 'Benigoi', about: 'Red nearly all the way through. First to the food, every time.', size: '15 in, three years', price: '$220', coat: 3, seed: 10.8 },
  { name: 'Shiro muji', about: 'Plain white. Overlooked until the light goes, and then the only one you can see.', size: '13 in, three years', price: '$90', coat: 2, seed: 21 },
];

const rows = FISH.map((f, i) => {
  const li = document.createElement('li'), show = el('div', '', 'show'), text = document.createElement('div');
  show.setAttribute('role', 'img'); show.setAttribute('aria-label', `${f.name} koi, drawn in characters`);
  text.append(el('h3', f.name), el('p', f.about), el('p', f.size), el('p', f.price, f.price[0] === '$' ? 'price' : 'price gone'));
  li.append(show, text); $('list').append(li);
  const row = { show, koi: new Koi(0, 0, 0, 100, f.coat, f.seed, rng(i + 5)), facing: i % 2 ? 0 : Math.PI, keen: false };
  li.addEventListener('pointerenter', () => { row.keen = true; }); li.addEventListener('pointerleave', () => { row.keen = false; });
  return row;
});

async function start() {
  const canvas = $('pond') as HTMLCanvasElement, foot = $('foot'), quietZone = $('quiet'), still = matchMedia('(prefers-reduced-motion: reduce)');
  await Promise.race([document.fonts.load('600 20px "IBM Plex Mono"'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const pond = new Pond(still.matches, 'one'), view = new Renderer(canvas);
  still.addEventListener('change', () => { pond.calm = still.matches; });

  let W = 0, H = 0;
  const word = () => {
    const art = document.createElement('canvas'), c = art.getContext('2d')!;
    art.width = W; art.height = H;
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    // One line, or two when the screen is narrow.
    const lines = W < 700 ? ['slow', 'fin'] : ['slowfin'];
    const face = (px: number) => { c.font = `600 ${px}px "IBM Plex Mono", ui-monospace, Menlo, monospace`; };
    face(100);
    const size = Math.min((W * 0.94) / c.measureText(lines[0]).width, H / 105 / lines.length) * 100;
    face(size); c.textAlign = lines.length > 1 ? 'left' : 'center';
    lines.forEach((text, i) => {
      const base = H - Math.min(H * 0.1, W * 0.08) - (lines.length - 1 - i) * size * 0.86, g = c.createLinearGradient(0, base - size * 0.72, 0, base);
      g.addColorStop(0, '#f00'); g.addColorStop(1, '#ff0');
      c.fillStyle = c.strokeStyle = g; c.lineJoin = 'round'; c.lineWidth = size * 0.02;
      const x = lines.length > 1 ? W * 0.03 : W / 2;
      c.fillText(text, x, base); c.strokeText(text, x, base);
    });
    view.setWord(art);
  };
  const fit = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    W = w; H = h;
    pond.resize(w, h); view.resize(w, h, Math.min(devicePixelRatio || 1, 2.5)); word();
  };
  fit();
  new ResizeObserver(() => { if (canvas.clientWidth !== W || canvas.clientHeight !== H) fit(); }).observe(canvas);
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { view.init(); fit(); });
  hands(canvas, pond);
  canvas.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.repeat) pond.feed(pond.w * (0.3 + 0.4 * Math.random()), pond.h * (0.3 + 0.4 * Math.random())); });

  // Point at a link over the water and the nearest fish come to see what it is.
  for (const a of document.querySelectorAll('header a, #foot a')) {
    const look = () => { const b = a.getBoundingClientRect(); pond.lure = { x: Math.min(W - 30, b.right + 24), y: b.top + b.height / 2 + (b.top < 60 ? 40 : 0) }; };
    const leave = () => { pond.lure = null; };
    a.addEventListener('pointerenter', look); a.addEventListener('focus', look); a.addEventListener('pointerleave', leave); a.addEventListener('blur', leave);
  }

  // The grid stays put while the page scrolls. Fish on show follow the page, so
  // scrolling makes them pass under the characters like everything else.
  const place = (dt: number) => {
    const q = quietZone.getBoundingClientRect();
    view.hush = [q.top + H * 0.04, q.bottom - H * 0.02, H * 0.16, 0.86];
    view.wordY = foot.getBoundingClientRect().bottom - H;
    pond.shown = [];
    for (const r of rows) {
      const b = r.show.getBoundingClientRect();
      if (b.bottom < -80 || b.top > H + 80) continue;
      const len = Math.min(b.width * 0.7, b.height * 1.9), left = r.facing !== 0;
      r.koi.hold(b.left + b.width / 2 + (left ? -0.62 : 0.62) * len, b.top + b.height / 2, r.facing, len, r.keen ? 0.55 : 0.1, dt * (pond.calm ? 0.4 : 1));
      pond.shown.push(r.koi);
    }
  };

  let then = 0, manual = false;
  const loop = (now: number) => {
    if (manual) return;
    const dt = then ? Math.min(0.05, (now - then) / 1000) : 0; then = now;
    pond.update(dt); place(dt); view.draw(pond); requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  if (import.meta.env.DEV) (window as any).koi = { pond, view, step(dt: number, n = 1) { manual = true; for (let i = 0; i < n; i++) { pond.update(dt); place(dt); } view.draw(pond); } };
}
// Without WebGL the page still reads, on plain dark water.
start().catch((e) => console.error(e));
