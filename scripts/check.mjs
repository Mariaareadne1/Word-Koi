// Random use of the production build at three sizes, watching for errors.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.argv[2] || 'http://localhost:4510/';
const b = await chromium.launch();
for (const [name, o] of Object.entries({ desktop: { viewport: { width: 1280, height: 720 } }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, reduced: { viewport: { width: 1024, height: 700 }, reducedMotion: 'reduce' } })) {
  const c = await b.newContext(o), p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  p.on('requestfailed', (r) => errs.push(r.url()));
  await p.goto(url); await p.waitForTimeout(1500);
  const { width, height } = o.viewport;
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const t of ['🍓🍓 yum', 'supercalifragilisticexpialidocious', 'a', 'もしもし maria', 'one two three four five six seven eight', '   ', 'koi']) {
    await p.fill('#words', t); await p.waitForTimeout(500);
    await p.screenshot({ path: `film/c-${name}-${[...t].slice(0, 5).join('').replace(/\W/g, '_')}.png` });
    if (r() > 0.5) await p.press('#words', 'Enter');
    for (let i = 0; i < 8; i++) {
      const x = r() * width, y = r() * height * 0.75, k = r();
      if (k < 0.4) await p.mouse.click(x, y);
      else if (k < 0.8) { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(r() * width, r() * height * 0.7, { steps: 6 }); await p.mouse.up(); }
      else await p.click(['#feed', '#call'][i % 2]);
    }
  }
  await p.click('#shoot'); await p.waitForTimeout(1500); await p.screenshot({ path: `film/c-${name}-card.png` });
  await p.click('#link'); await p.click('#close');
  await p.setViewportSize({ width: height, height: width }); await p.waitForTimeout(600);
  await p.screenshot({ path: `film/c-${name}-turned.png` });
  const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  console.log(name, errs.length ? errs : 'no errors', over ? 'OVERFLOWS' : 'fits', await p.evaluate(() => location.hash));
  await c.close();
}
await b.close();
