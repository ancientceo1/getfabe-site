// Neemt _bron/hero-b.html beeld voor beeld op en maakt img/hero-b.mp4,
// img/hero-b.webm en img/hero-b-poster.webp. Niet gepubliceerd (map begint met _).
// Vraagt: Playwright (PW=<map met node_modules/playwright>, standaard C:/tmp/site-meet),
// Chromium (CHROME=<pad>, anders die van Playwright) en ffmpeg op PATH.
// Gebruik: node _bron/neem-hero-b-op.mjs
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const hier = dirname(fileURLToPath(import.meta.url));
const site = join(hier, '..');
const { chromium } = createRequire(join(process.env.PW || 'C:/tmp/site-meet', 'x.js'))('playwright');
const FPS = 24, POSTER_T = 9.0;
const tmp = join(process.env.TEMP || '/tmp', 'hero-b-frames');
rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width: 600, height: 800 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(join(hier, 'hero-b.html')).href + '?stil');
await page.evaluate(() => Promise.all([...document.images].map(i => i.decode())));
const duur = await page.evaluate(() => window.DUUR);
const n = Math.round(duur * FPS);
for (let f = 0; f < n; f++) {
  await page.evaluate(t => window.render(t), f / FPS);
  await page.screenshot({ path: join(tmp, `f${String(f).padStart(4, '0')}.png`) });
}
await page.evaluate(t => window.render(t), POSTER_T);
await page.screenshot({ path: join(tmp, 'poster.png') });
await browser.close();

const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' });
const inv = ['-framerate', String(FPS), '-i', join(tmp, 'f%04d.png')];
ff(...inv, '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', join(site, 'img/hero-b.mp4'));
ff(...inv, '-c:v', 'libvpx-vp9', '-crf', '42', '-b:v', '0', '-row-mt', '1', '-deadline', 'good', '-pix_fmt', 'yuv420p', '-an', join(site, 'img/hero-b.webm'));
ff('-i', join(tmp, 'poster.png'), '-c:v', 'libwebp', '-quality', '78', join(site, 'img/hero-b-poster.webp'));
for (const f of ['hero-b.mp4', 'hero-b.webm', 'hero-b-poster.webp']) console.log(f, statSync(join(site, 'img', f)).size, 'bytes');
console.log('beelden:', n, 'fps:', FPS);
