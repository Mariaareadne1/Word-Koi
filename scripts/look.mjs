// Stills from the dev server: node scripts/look.mjs <width> <height> <seconds,...> [feed]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [w, h, times, feed, scale] = process.argv.slice(2);
mkdirSync('film', { recursive: true });
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(scale || 1) });
p.on('pageerror', (e) => console.log('pageerror', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text()));
await p.goto('http://localhost:5510/?norec'); await p.waitForFunction(() => window.koi);
await p.evaluate(() => koi.step(1 / 60));
let now = 0;
for (const t of times.split(',').map(Number)) {
  await p.evaluate((n) => koi.step(1 / 60, n), Math.round((t - now) * 60));
  if (feed && now === 0) await p.evaluate(([x, y]) => koi.pond.feed(x, y), feed.split(',').map(Number));
  now = t; await p.screenshot({ path: `film/l-${w}-${t}.png` });
}
await b.close();
