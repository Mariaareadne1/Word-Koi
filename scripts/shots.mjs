// Still frames at chosen times, stepped by hand so they match on any machine.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [,, out = 'film', size = '1280x720', url = 'http://localhost:5510/?norec', times = '0.2,1.2,2.2,3.4,6', dsf = '1'] = process.argv;
const [width, height] = size.split('x').map(Number);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: +dsf });
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && console.log(m.type(), m.text()));
p.on('pageerror', (e) => console.log('pageerror', e.message));
await p.goto(url); await p.waitForFunction(() => window.koi);
await p.evaluate(() => { koi.step(0); koi.write(decodeURIComponent(location.hash.slice(1)).replace(/-/g,' ') || 'say something nice', 1e9); });
let t = 0;
for (const at of times.split(',').map(Number)) {
  await p.evaluate(([n, t]) => { for (let i = 0; i < n; i++) { if (Math.round(t * 60) + i === 60) koi.release(); koi.pond.update(1 / 60); } koi.step(0); }, [Math.round((at - t) * 60), t]);
  t = at;
  await p.screenshot({ path: `${out}/s-${width}-${at}.png` });
}
await b.close();
