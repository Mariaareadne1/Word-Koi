import '@fontsource/ibm-plex-mono/latin-600.css';
import '@fontsource/gabarito/latin-400.css';
import '@fontsource/gabarito/latin-600.css';
import '@fontsource/gabarito/latin-700.css';
import '@fontsource/gabarito/latin-800.css';
import './footer.css';
import { hands } from './hands';
import { Pond } from './pond';
import { Renderer } from './render';

const $ = (id: string) => document.getElementById(id)!;
const el = (tag: string, text: string, cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };

for (const [name, about, price] of [
  ['Gyokuro', 'Shaded green from Yame. Sweet, a little like broth', '$14'],
  ['Alishan oolong', 'High mountain Taiwan. Butter and gardenia', '$12'],
  ['Silver needle', 'Fuding white tea. Melon, hay, very quiet', '$13'],
  ['Hojicha', 'Roasted in the back room on Tuesdays', '$8'],
  ['Genmaicha', 'Green tea with toasted rice', '$8'],
  ['Osmanthus black', 'Keemun with apricot-smelling flowers', '$10'],
  ['Barley', 'No caffeine. Served cold until October', '$6'],
]) { const li = document.createElement('li'); li.append(el('b', name), el('span', about), el('span', price, 'price')); $('teas').append(li); }

const days: [string, string][] = [['Sunday', '10 to 5'], ['Monday', 'Closed'], ['Tuesday', '11 to 7'], ['Wednesday', '11 to 7'], ['Thursday', '11 to 7'], ['Friday', '11 to 9'], ['Saturday', '10 to 9']];
const today = new Date().getDay();
for (let i = 1; i <= 7; i++) { const [d, h] = days[i % 7], cls = i % 7 === today ? 'now' : ''; $('days').append(el('dt', d, cls), el('dd', h, cls)); }
$('today').textContent = days[today][1] === 'Closed' ? 'Closed today' : `Open today, ${days[today][1]}`;

async function start() {
  const canvas = $('pond') as HTMLCanvasElement, foot = $('foot'), quiet = matchMedia('(prefers-reduced-motion: reduce)');
  await Promise.race([Promise.all([document.fonts.load('600 20px "IBM Plex Mono"'), document.fonts.load('800 200px Gabarito')]), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const pond = new Pond(quiet.matches, 'one'), view = new Renderer(canvas);
  quiet.addEventListener('change', () => { pond.calm = quiet.matches; });

  const word = () => {
    const w = foot.clientWidth, h = foot.clientHeight, art = document.createElement('canvas'), c = art.getContext('2d')!;
    art.width = w; art.height = h;
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    c.font = '800 100px Gabarito, system-ui, sans-serif'; c.textAlign = 'center'; c.letterSpacing = '-3px';
    const size = Math.min((w * 0.9) / c.measureText('minnow').width, (h * 0.62) / 72) * 100;
    c.font = `800 ${size}px Gabarito, system-ui, sans-serif`; c.letterSpacing = `${-size * 0.03}px`;
    const base = h - Math.min(h * 0.1, w * 0.07), g = c.createLinearGradient(0, base - size * 0.56, 0, base);
    g.addColorStop(0, '#f00'); g.addColorStop(1, '#ff0');
    c.fillStyle = g; c.fillText('minnow', w / 2, base);
    view.setWord(art);
  };
  const fit = () => {
    if (!foot.clientWidth || !foot.clientHeight) return;
    pond.resize(foot.clientWidth, foot.clientHeight);
    view.resize(foot.clientWidth, foot.clientHeight, Math.min(devicePixelRatio || 1, 2.5));
    word();
  };
  fit();
  new ResizeObserver(fit).observe(foot);
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { view.init(); fit(); });
  hands(canvas, pond);
  canvas.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.repeat) pond.feed(pond.w * (0.3 + 0.4 * Math.random()), pond.h * (0.3 + 0.4 * Math.random())); });

  // Point at a link and the nearest fish come to see what it is.
  for (const a of foot.querySelectorAll('a')) {
    const look = () => { const b = a.getBoundingClientRect(), f = foot.getBoundingClientRect(); pond.lure = { x: b.right - f.left + 24, y: b.top - f.top + b.height / 2 }; };
    const leave = () => { pond.lure = null; };
    a.addEventListener('pointerenter', look); a.addEventListener('focus', look); a.addEventListener('pointerleave', leave); a.addEventListener('blur', leave);
  }
  // The footer sits behind the page, so uncover it when the keyboard gets there.
  foot.addEventListener('focusin', (e) => { if ((e.target as HTMLElement).matches(':focus-visible')) scrollTo({ top: document.body.scrollHeight }); });

  // Only run while some of the pond is showing.
  let then = 0, manual = false;
  const page = $('page'), loop = (now: number) => {
    if (manual) return;
    if (page.getBoundingClientRect().bottom < innerHeight) { if (then) pond.update((now - then) / 1000); then = now; view.draw(pond); } else then = 0;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  if (import.meta.env.DEV) (window as any).koi = { pond, view, step(dt: number, n = 1) { manual = true; for (let i = 0; i < n; i++) pond.update(dt); view.draw(pond); } };
}
// Without WebGL the footer is still a footer, with its links on dark water.
start().catch((e) => console.error(e));
