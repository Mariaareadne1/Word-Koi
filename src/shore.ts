import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import '@fontsource/marcellus/latin-400.css';
import './shore.css';
import { hands } from './hands';
import { Pond } from './pond';
import { Renderer } from './render';

const canvas = document.getElementById('pond') as HTMLCanvasElement, notes = document.getElementById('notes')!;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const NAME = 'Slowfin';

async function start() {
  await Promise.race([Promise.all([document.fonts.load('600 20px "IBM Plex Mono"'), document.fonts.load('200px Marcellus')]), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const pond = new Pond(still.matches, 'shore'), view = new Renderer(canvas);
  still.addEventListener('change', () => { pond.calm = still.matches; });

  let W = 0, H = 0;
  const fit = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    W = w; H = h;
    const dpr = Math.min(devicePixelRatio || 1, 2.5), art = document.createElement('canvas'), c = art.getContext('2d')!;
    // Size the name to the page, then hang it under the notes with the waterline near its feet.
    c.font = '100px Marcellus, Optima, serif';
    const size = Math.min((w * 0.955) / c.measureText(NAME).width, 5.2) * 100;
    const top = Math.max(notes.offsetHeight + 12, Math.min(innerHeight * 0.36, h * 0.3)), base = top + size * 0.76;
    pond.shore = base - size * 0.10; pond.top = top + size * 0.4;
    pond.resize(w, h); view.resize(w, h, dpr);
    const y0 = Math.floor((top - size * 0.1) * dpr), bh = Math.ceil(size * 1.2 * dpr);
    art.width = canvas.width; art.height = bh;
    c.fillStyle = '#000'; c.fillRect(0, 0, art.width, bh);
    c.scale(dpr, dpr); c.font = `${size}px Marcellus, Optima, serif`; c.textAlign = 'center'; c.lineJoin = 'round';
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = '#f00'; c.fillText(NAME, w / 2, base - y0 / dpr);
    c.strokeStyle = '#0f0'; c.lineWidth = Math.max(1, size * 0.004); c.strokeText(NAME, w / 2, base - y0 / dpr);
    view.setMask(art);
    view.paper = { shore: pond.shore, band: [y0, bh], dpr };
    view.draw(pond); // resizing clears the canvas, so fill it before the next frame
  };
  fit();
  new ResizeObserver(() => { if (canvas.clientWidth !== W || canvas.clientHeight !== H) fit(); }).observe(canvas);
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { view.init(); fit(); });
  hands(canvas, pond);
  canvas.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.repeat) pond.feed(W * (0.3 + 0.4 * Math.random()), pond.shore + (H - pond.shore) * (0.3 + 0.4 * Math.random())); });

  let then = 0, manual = false;
  const loop = (now: number) => { if (manual) return; if (then) pond.update((now - then) / 1000); then = now; view.draw(pond); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  if (import.meta.env.DEV) (window as any).koi = { pond, view, step(dt: number, n = 1) { manual = true; for (let i = 0; i < n; i++) pond.update(dt); view.draw(pond); } };
}
start().catch((e) => { console.error(e); canvas.hidden = true; document.body.classList.add('plain'); });
