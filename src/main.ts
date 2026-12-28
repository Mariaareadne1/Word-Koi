import '@fontsource/m-plus-rounded-1c/latin-700.css';
import '@fontsource/m-plus-rounded-1c/latin-800.css';
import '@fontsource/m-plus-rounded-1c/latin-900.css';
import '@fontsource/m-plus-rounded-1c/latin-ext-800.css';
import './style.css';
import { picture } from './picture';
import { Pond } from './pond';
import { Atlas, FAMILY, Renderer } from './render';
import { clean, DEFAULT_TEXT, fromHash, toHash } from './text';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('pond'), input = $<HTMLInputElement>('words'), call = $<HTMLButtonElement>('call'), card = $<HTMLDialogElement>('card');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

async function start() {
  await Promise.all([700, 800, 900].map((w) => document.fonts.load(`${w} 40px ${FAMILY}`))).catch(() => {});
  const atlas = new Atlas();
  let gl: Renderer;
  try { gl = new Renderer(canvas, atlas); } catch { $('fail').hidden = false; return; }
  const pond = new Pond(atlas, reduced);

  const fit = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    pond.resize(w, h, w <= 700 ? 168 : 92);
  };
  fit();
  addEventListener('resize', fit);

  // Words in, koi out.
  let timer = 0;
  const label = () => { call.textContent = pond.home ? 'Let go' : 'Call back'; call.setAttribute('aria-pressed', String(pond.home)); };
  const release = () => { clearTimeout(timer); if (pond.home) { pond.release(); label(); } };
  const write = (text: string, wait: number) => {
    if (!pond.setText(text)) return;
    label();
    clearTimeout(timer);
    timer = window.setTimeout(release, wait);
  };
  const remember = () => { try { history.replaceState(null, '', '#' + toHash(pond.text)); } catch { /* framed */ } };

  write(fromHash(location.hash) || DEFAULT_TEXT, reduced ? 300 : 1100);
  addEventListener('hashchange', () => { const t = fromHash(location.hash); if (t && t !== pond.text) { input.value = t; write(t, 1100); } });
  input.addEventListener('input', () => { const t = clean(input.value); write(t, 1400); if (t.trim()) remember(); });
  $('form').addEventListener('submit', (e) => { e.preventDefault(); release(); input.blur(); });
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || card.open || e.key.length !== 1 || e.key === ' ') return;
    if (document.activeElement === document.body) input.focus(); // just start typing
  });

  // Feeding, stirring, calling.
  const hint = $('hint');
  let fed = 0;
  const feed = (x: number, y: number) => { pond.feed(x, y); if (++fed === 1) hint.classList.add('gone'); };
  $('feed').addEventListener('click', () => { release(); feed(innerWidth * (0.3 + Math.random() * 0.4), innerHeight * (0.28 + Math.random() * 0.3)); $('say').textContent = 'You dropped some commas in the pond.'; });
  call.addEventListener('click', () => { clearTimeout(timer); if (pond.home) release(); else { pond.gather(); label(); $('say').textContent = `The koi spell: ${pond.text}`; } });

  let last: { x: number; y: number; far: number; id: number } | null = null;
  let hover: { x: number; y: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => { last = { x: e.clientX, y: e.clientY, far: 0, id: e.pointerId }; canvas.setPointerCapture(e.pointerId); input.blur(); });
  canvas.addEventListener('pointermove', (e) => {
    const from = last ?? hover;
    if (last && e.pointerId !== last.id) return;
    if (from) {
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (last) last.far += Math.hypot(dx, dy);
      if (!last || last.far > 8) pond.drag(e.clientX, e.clientY, dx, dy, !!last);
    }
    if (last) { last.x = e.clientX; last.y = e.clientY; } else hover = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerup', (e) => { if (last && last.far <= 8) { release(); feed(e.clientX, e.clientY); } last = null; hover = null; });
  canvas.addEventListener('pointercancel', () => { last = null; });
  canvas.addEventListener('pointerleave', () => { hover = null; });

  // A picture to share.
  let url = '';
  $('shoot').addEventListener('click', async () => {
    gl.draw(pond.build());
    const blob = await picture(canvas, pond.text);
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    $<HTMLImageElement>('shot').src = url;
    $<HTMLImageElement>('shot').alt = `Koi made of the words: ${pond.text}`;
    $<HTMLAnchorElement>('save').href = url;
    $('link').textContent = 'Copy link';
    card.showModal();
  });
  $('link').addEventListener('click', async () => {
    const link = location.href.split('#')[0] + '#' + toHash(pond.text);
    try { await navigator.clipboard.writeText(link); $('link').textContent = 'Copied'; } catch { $('link').textContent = 'Could not copy'; }
  });
  $('close').addEventListener('click', () => card.close());
  card.addEventListener('click', (e) => { if (e.target === card) card.close(); });

  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => gl.init());

  let then = performance.now(), manual = false;
  const loop = (now: number) => {
    if (manual) return;
    pond.update(Math.min(0.1, (now - then) / 1000));
    then = now;
    if (!card.open) gl.draw(pond.build());
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  if (import.meta.env.DEV) {
    // Local only. Stripped from every build.
    Object.assign(window, { koi: { pond, step: (dt: number) => { manual = true; pond.update(dt); gl.draw(pond.build()); }, write, release } });
    const { recorder } = await import('./dev/record');
    recorder(canvas);
  }
}
void start();
