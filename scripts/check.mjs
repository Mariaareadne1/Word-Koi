// Random use of the production build at three sizes, watching for errors.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.argv[2] || 'http://localhost:4510/';
const b = await chromium.launch();
const only = process.argv[3];
for (const [name, o] of Object.entries({ desktop: { viewport: { width: 900, height: 520 } }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, reduced: { viewport: { width: 700, height: 460 }, reducedMotion: 'reduce' } })) {
  if (only && only !== name) continue;
  const c = await b.newContext(o), p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  p.on('requestfailed', (r) => errs.push(r.url()));
  await p.goto(url); await p.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' })); await p.waitForTimeout(800);
  const { width, height } = o.viewport;
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 10; i++) {
    const k = r();
    if (k < 0.45) await p.mouse.click(r() * width, r() * height);
    else if (k < 0.85) { await p.mouse.move(r() * width, r() * height); await p.mouse.down(); await p.mouse.move(r() * width, r() * height, { steps: 3 }); await p.mouse.up(); }
    else await p.keyboard.press('Space');
  }
  await p.setViewportSize({ width: height, height: width }); await p.waitForTimeout(500);
  const ok = await p.evaluate(() => (document.getElementById('fail')?.hidden ?? true) && document.documentElement.scrollWidth <= innerWidth );
  console.log(name, errs.length ? errs : 'no errors', ok ? 'fits' : 'PROBLEM');
}
await b.close();
