// Films the demo one frame at a time, so it is smooth even without a GPU.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const FPS = 60, END = 14, every = +(process.argv[2] || 1), out = process.argv[3] || 'film/word-koi.mp4';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
p.on('pageerror', (e) => console.log('pageerror', e.message));
await p.goto('http://localhost:5510/?norec'); await p.waitForFunction(() => window.koi);
await p.evaluate(() => {
  koi.step(0); koi.write('say something nice', 1e9);
  for (let i = 0; i < 10; i++) koi.pond.update(1 / 60);
  koi.release(); for (let i = 0; i < 300; i++) koi.pond.update(1 / 60);
  const c = document.createElement('div'); c.id = 'cur';
  c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;pointer-events:none;width:26px;height:30px;filter:drop-shadow(0 2px 3px #0236)';
  c.innerHTML = '<svg width="26" height="30" viewBox="0 0 26 30"><path d="M3 2l18 13.5-8.2 1.2 4.6 8.8-4 2-4.5-9L3 24z" fill="#12393f" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>';
  document.body.append(c);
});
const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS / every), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });

const text = 'happy new year';
const sm = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
// t, x, y. Straight eased moves between points.
const path = [[0, 560, 640], [3.9, 560, 640], [5.4, 500, 330], [6.5, 500, 330], [7.1, 810, 250], [8.9, 810, 250], [9.7, 300, 250]];
const pos = (t) => {
  if (t >= 9.7 && t < 11.1) { const u = (t - 9.7) / 1.4; return [300 + 640 * u, 330 - 90 * Math.cos(u * Math.PI * 2.5)]; }
  if (t >= 11.1) { const k = sm(11.1, 11.9, t); return [940 + (782 - 940) * k, 330 + (664 - 330) * k]; }
  let i = path.findIndex((q) => q[0] > t); if (i < 0) i = path.length - 1; if (i < 1) i = 1;
  const [t0, x0, y0] = path[i - 1], [t1, x1, y1] = path[i], k = sm(t0, t1, t);
  return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k];
};
const at = (f, s) => f === Math.round(s * FPS);
await p.mouse.move(560, 640);
for (let f = 0; f < END * FPS; f++) {
  const t = f / FPS, [x, y] = pos(t);
  await p.mouse.move(x, y);
  for (let i = 0; i < text.length; i++) if (at(f, 0.25 + i * 0.105 + (text[i] === ' ' ? 0.03 : 0)))
    await p.evaluate((v) => { const e = document.getElementById('words'); e.focus(); e.value = v; koi.write(v, 1e9); }, text.slice(0, i + 1));
  if (at(f, 3.5)) await p.evaluate(() => { document.activeElement.blur(); koi.release(); });
  if (at(f, 6.0) || at(f, 7.6) || at(f, 12.0)) { await p.mouse.down(); await p.mouse.up(); }
  if (at(f, 9.72)) await p.mouse.down();
  if (at(f, 11.08)) await p.mouse.up();
  await p.evaluate(([x, y]) => { document.getElementById('cur').style.transform = `translate(${x - 3}px,${y - 2}px)`; koi.step(1 / 60); }, [x, y]);
  if (f % every) continue;
  const shot = await p.screenshot({ type: 'jpeg', quality: 96 });
  if (!ff.stdin.write(shot)) await new Promise((r) => ff.stdin.once('drain', r));
}
ff.stdin.end(); await new Promise((r) => ff.on('close', r));
await b.close();
