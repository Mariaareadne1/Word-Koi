import type { Pond } from './pond';

/** Tap to feed, move to ripple, drag to scatter. `down0` is how far the pond has scrolled down the canvas. */
export function hands(canvas: HTMLCanvasElement, pond: Pond, down0: () => number = () => 0) {
  let last: { x: number; y: number; t: number } | null = null, down = false, moved = 0;
  const at = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top - down0(), t: e.timeStamp }; };
  canvas.addEventListener('pointerdown', (e) => { down = true; moved = 0; last = at(e); try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } });
  canvas.addEventListener('pointermove', (e) => {
    if (!e.isPrimary) return;
    const p = at(e);
    if (last) {
      const dx = p.x - last.x, dy = p.y - last.y;
      moved += Math.hypot(dx, dy);
      if (!down || moved > 10) pond.stir(p.x, p.y, dx, dy, (p.t - last.t) / 1000, down);
    }
    last = p;
  });
  canvas.addEventListener('pointerup', (e) => { const p = at(e); if (down && moved <= 10) pond.feed(p.x, p.y); down = false; });
  canvas.addEventListener('pointercancel', () => { down = false; last = null; });
  canvas.addEventListener('pointerleave', () => { last = null; });
}
