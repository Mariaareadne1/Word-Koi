import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import './paper.css';
import { hands } from './hands';
import { Pond } from './pond';
import { Renderer } from './render';
import { showStock, stock } from './stock';

const $ = (id: string) => document.getElementById(id)!;
const rows = stock($('list'));

async function start() {
  const canvas = $('pond') as HTMLCanvasElement, hero = $('hero'), foot = $('foot'), quietZone = $('quiet'), still = matchMedia('(prefers-reduced-motion: reduce)');
  await Promise.race([document.fonts.load('600 20px "IBM Plex Mono"'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const pond = new Pond(still.matches, 'none'), view = new Renderer(canvas);
  still.addEventListener('change', () => { pond.calm = still.matches; });

  let W = 0, H = 0, dpr = 1, band = 0, lift = 0;
  const fit = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    W = w; H = h; dpr = Math.min(devicePixelRatio || 1, 2.5);
    const small = W < 700;
    pond.left = small ? 0 : W * 0.3; pond.top = small ? H * 0.24 : 0;
    pond.extra = small ? [[0.97, 0.36, 0.3], [0.8, 0.29, 0.17], [0.06, 0.66, 0.2]] : [[0.93, 0.1, 0.36], [0.82, 0.02, 0.22], [0.985, 0.36, 0.2], [0.44, 0.17, 0.15], [0.395, 0.27, 0.09]];
    pond.resize(W, H); view.resize(W, H, dpr);
    // The name, on one line or two.
    const lines = small ? ['slow', 'fin'] : ['slowfin'], art = document.createElement('canvas'), c = art.getContext('2d')!;
    const face = (px: number) => { c.font = `600 ${px}px "IBM Plex Mono", ui-monospace, Menlo, monospace`; c.letterSpacing = `${-px * 0.045}px`; };
    face(100);
    const size = Math.min((W * (small ? 0.96 : 0.985)) / c.measureText(lines[0]).width, (H * 0.52) / 78 / lines.length) * 100;
    band = Math.ceil(size * (0.84 * lines.length + 0.04)); lift = Math.min(W * 0.022, 26);
    art.width = canvas.width; art.height = Math.ceil(band * dpr);
    c.fillStyle = '#000'; c.fillRect(0, 0, art.width, art.height);
    c.scale(dpr, dpr); face(size); c.fillStyle = '#f00';
    const x = small ? W * 0.012 : (W - c.measureText(lines[0]).width) / 2;
    lines.forEach((text, i) => c.fillText(text, x, size * (0.78 + i * 0.84)));
    view.setMask(art);
    place(0); view.draw(pond);
  };

  const place = (dt: number) => {
    const a = hero.getBoundingClientRect(), z = foot.getBoundingClientRect(), q = quietZone.getBoundingClientRect(), small = W < 700;
    // The pond scrolls with the page. The one at the bottom is the same water again.
    const end = z.top < H && a.bottom < H * 0.5, box = end ? z : a;
    view.cam = box.bottom - H;
    const first = small ? [W * 0.66, a.top + a.height * 0.57, W * 0.68, a.height * 0.3] : [W * 0.725, a.top + a.height * 0.45, W * 0.385, a.height * 0.56];
    showStock(rows, pond, H, dt);
    // Every fish on the list gets a pond a little too short for its tail.
    const pools = rows.flatMap((r) => { const b = r.show.getBoundingClientRect(), len = Math.min(b.width * 0.7, b.height * 1.9); return [b.left + b.width / 2 + (r.facing ? -0.13 : 0.13) * len, b.top + b.height / 2, len * 0.62, Math.min(len * 0.3, b.height * 0.44)]; });
    view.flip = { ponds: [...first, W * 0.5, z.top + z.height * 0.9, W * 0.86, z.height * 0.8, ...pools], band: [Math.round((box.bottom - lift - band) * dpr), Math.ceil(band * dpr)], dpr };
    view.hush = [q.top + H * 0.02, q.bottom - H * 0.12, H * 0.1, 1];
  };
  fit();
  new ResizeObserver(() => { if (canvas.clientWidth !== W || canvas.clientHeight !== H) fit(); }).observe(canvas);
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { view.init(); fit(); });
  hands(canvas, pond, () => view.cam);
  canvas.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.repeat) pond.feed(W * (0.5 + 0.35 * Math.random()), H * (0.3 + 0.35 * Math.random())); });

  let then = 0, manual = false;
  const loop = (now: number) => {
    if (manual) return;
    const dt = then ? Math.min(0.05, (now - then) / 1000) : 0; then = now;
    pond.update(dt); place(dt); view.draw(pond); requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  if (import.meta.env.DEV) (window as any).koi = { pond, view, step(dt: number, n = 1) { manual = true; for (let i = 0; i < n; i++) { pond.update(dt); place(dt); } view.draw(pond); } };
}
start().catch((e) => { console.error(e); $('pond').hidden = true; document.body.classList.add('plain'); });
