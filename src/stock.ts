import { Koi, rng } from './koi';
import type { Pond } from './pond';

const el = (tag: string, text: string, cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };

const FISH: { name: string; about: string; size: string; price: string; coat: number; seed: number }[] = [
  { name: 'Kohaku', about: 'White with red. The one everybody pictures, and the hardest to get right.', size: '14 in, three years', price: '$480', coat: 0, seed: 3.1 },
  { name: 'Tancho', about: 'One red spot, on the head and nowhere else. We get about two a year.', size: '16 in, four years', price: 'Spoken for', coat: 1, seed: 9 },
  { name: 'Benigoi', about: 'Red nearly all the way through. First to the food, every time.', size: '15 in, three years', price: '$220', coat: 3, seed: 10.8 },
  { name: 'Shiro muji', about: 'Plain white. Overlooked until the light goes, and then the only one you can see.', size: '13 in, three years', price: '$90', coat: 2, seed: 21 },
];

/** Fill the list and hand back a fish for every row. */
export const stock = (list: HTMLElement) => FISH.map((f, i) => {
  const li = document.createElement('li'), show = el('div', '', 'show'), text = document.createElement('div');
  show.setAttribute('role', 'img'); show.setAttribute('aria-label', `${f.name} koi, drawn in characters`);
  text.append(el('h3', f.name), el('p', f.about), el('p', f.size), el('p', f.price, f.price[0] === '$' ? 'price' : 'price gone'));
  li.append(show, text); list.append(li);
  const row = { show, koi: new Koi(0, 0, 0, 100, f.coat, f.seed, rng(i + 5)), facing: i % 2 ? 0 : Math.PI, keen: false };
  li.addEventListener('pointerenter', () => { row.keen = true; }); li.addEventListener('pointerleave', () => { row.keen = false; });
  return row;
});

/** Fish on show follow their rows as the page scrolls. The grid they are drawn on does not move. */
export function showStock(rows: ReturnType<typeof stock>, pond: Pond, H: number, dt: number) {
  pond.shown = [];
  for (const r of rows) {
    const b = r.show.getBoundingClientRect();
    if (b.bottom < -80 || b.top > H + 80) continue;
    const len = Math.min(b.width * 0.7, b.height * 1.9), left = r.facing !== 0;
    r.koi.hold(b.left + b.width / 2 + (left ? -0.62 : 0.62) * len, b.top + b.height / 2, r.facing, len, r.keen ? 0.55 : 0.1, dt * (pond.calm ? 0.4 : 1));
    pond.shown.push(r.koi);
  }
}
