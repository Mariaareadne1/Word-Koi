// Stills of each interaction: fed, stirred, called back.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
p.on('pageerror', (e) => console.log('pageerror', e.message));
await p.goto('http://localhost:5510/?norec'); await p.waitForFunction(() => window.koi);
const run = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) koi.pond.update(1 / 60); koi.step(0); }, n);
await p.evaluate(() => { koi.step(0); koi.write('say something nice', 1e9); });
await run(20); await p.evaluate(() => koi.release()); await run(330);
await p.evaluate(() => koi.pond.feed(600, 300, 8)); await run(80); await p.screenshot({ path: 'film/a-feed.png' });
await run(70); await p.screenshot({ path: 'film/a-eat.png' });
const f = await p.evaluate(() => { const k = koi.pond.fish.find((f) => f.x > 300 && f.x < 1000 && f.y > 150 && f.y < 560) ?? koi.pond.fish[0]; return [k.px[9], k.py[9]]; });
for (let i = -6; i <= 6; i++) { await p.evaluate(([x, y, i]) => koi.pond.drag(x + i * 22, y + i * 12, 22, 12, true), [...f, i]); await run(1); }
await run(5); await p.screenshot({ path: 'film/a-stir.png' });
await run(160); await p.evaluate(() => koi.pond.gather()); await run(55); await p.screenshot({ path: 'film/a-gather.png' });
await run(60); await p.screenshot({ path: 'film/a-home.png' });
await b.close();
