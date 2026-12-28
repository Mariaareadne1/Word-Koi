import '@fontsource/ibm-plex-mono/latin-600.css';
import './style.css';
import { Pond } from './pond';
import { Renderer } from './render';

const canvas = document.getElementById('pond') as HTMLCanvasElement;
const quiet = matchMedia('(prefers-reduced-motion: reduce)');

async function start() {
  await Promise.race([document.fonts.load('600 20px "IBM Plex Mono"'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const pond = new Pond(quiet.matches);
  quiet.addEventListener('change', () => { pond.calm = quiet.matches; });
  const view = new Renderer(canvas);
  const fit = () => {
    if (!innerWidth || !innerHeight) return;
    pond.resize(innerWidth, innerHeight);
    view.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2.5));
  };
  fit();
  addEventListener('resize', fit);
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { view.init(); fit(); });

  let last: { x: number; y: number; t: number } | null = null, down = false, moved = 0;
  canvas.addEventListener('pointerdown', (e) => { down = true; moved = 0; last = { x: e.clientX, y: e.clientY, t: e.timeStamp }; try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } });
  canvas.addEventListener('pointermove', (e) => {
    if (!e.isPrimary) return;
    if (last) {
      const dx = e.clientX - last.x, dy = e.clientY - last.y;
      moved += Math.hypot(dx, dy);
      if (!down || moved > 10) pond.stir(e.clientX, e.clientY, dx, dy, (e.timeStamp - last.t) / 1000, down);
    }
    last = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  });
  canvas.addEventListener('pointerup', (e) => { if (down && moved <= 10) pond.feed(e.clientX, e.clientY); down = false; });
  canvas.addEventListener('pointercancel', () => { down = false; last = null; });
  canvas.addEventListener('pointerleave', () => { last = null; });
  addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); pond.feed(pond.w * (0.3 + 0.4 * Math.random()), pond.h * (0.3 + 0.4 * Math.random())); }
  });

  let then = 0, manual = false;
  const loop = (now: number) => {
    if (manual) return;
    if (then) pond.update((now - then) / 1000);
    then = now; view.draw(pond); requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  if (import.meta.env.DEV) {
    (window as any).koi = { pond, view, step(dt: number, n = 1) { manual = true; for (let i = 0; i < n; i++) pond.update(dt); view.draw(pond); } };
    import('./dev/record').then((m) => m.recorder(canvas));
  }
}
start().catch((e) => { console.error(e); canvas.hidden = true; document.getElementById('fail')!.hidden = false; });
