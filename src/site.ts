import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import './site.css';
import { hands } from './hands';
import { Pond } from './pond';
import { Renderer } from './render';
import { showStock, stock } from './stock';

const $ = (id: string) => document.getElementById(id)!;

const rows = stock($('list'));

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

  const place = (dt: number) => {
    const q = quietZone.getBoundingClientRect();
    view.hush = [q.top + H * 0.04, q.bottom - H * 0.02, H * 0.16, 0.86];
    view.wordY = foot.getBoundingClientRect().bottom - H;
    showStock(rows, pond, H, dt);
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
