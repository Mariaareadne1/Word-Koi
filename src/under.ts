import '@fontsource/ibm-plex-mono/latin-600.css';
import './style.css';
import './under.css';
import { hands } from './hands';
import { Pond } from './pond';
import { Renderer } from './render';

const canvas = document.getElementById('pond') as HTMLCanvasElement, line = document.getElementById('line')!;
const still = matchMedia('(prefers-reduced-motion: reduce)');

async function start() {
  await Promise.race([document.fonts.load('600 20px "IBM Plex Mono"'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const pond = new Pond(still.matches), view = new Renderer(canvas);
  const set = (k: number) => {
    view.split = Math.min(1, Math.max(0, k));
    line.style.left = `${view.split * 100}%`; line.setAttribute('aria-valuenow', String(Math.round(view.split * 100)));
  };
  set(0.5);
  const fit = () => { if (!innerWidth || !innerHeight) return; pond.resize(innerWidth, innerHeight); view.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2.5)); };
  fit(); addEventListener('resize', fit);
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { view.init(); fit(); });
  hands(canvas, pond);
  canvas.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.repeat) pond.feed(pond.w * (0.3 + 0.4 * Math.random()), pond.h * (0.3 + 0.4 * Math.random())); });

  let grab: number | null = null;
  line.addEventListener('pointerdown', (e) => { grab = e.clientX - view.split * innerWidth; try { line.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } });
  line.addEventListener('pointermove', (e) => { if (grab !== null) set((e.clientX - grab) / innerWidth); });
  for (const k of ['pointerup', 'pointercancel'] as const) line.addEventListener(k, () => { grab = null; });
  line.addEventListener('keydown', (e) => {
    const by = ({ ArrowLeft: -0.02, ArrowDown: -0.02, ArrowRight: 0.02, ArrowUp: 0.02, PageDown: -0.1, PageUp: 0.1 } as Record<string, number>)[e.key];
    if (by) set(view.split + by); else if (e.key === 'Home') set(0); else if (e.key === 'End') set(1); else return;
    e.preventDefault();
  });

  let then = 0, manual = false;
  const loop = (now: number) => { if (manual) return; if (then) pond.update((now - then) / 1000); then = now; view.draw(pond); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  if (import.meta.env.DEV) (window as any).koi = { pond, view, step(dt: number, n = 1) { manual = true; for (let i = 0; i < n; i++) pond.update(dt); view.draw(pond); } };
}
start().catch((e) => { console.error(e); canvas.hidden = line.hidden = true; document.getElementById('fail')!.hidden = false; });
