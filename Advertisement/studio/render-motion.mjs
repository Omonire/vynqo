// Renders the Framer Motion composition to MP4 files with music.
// Steps t frame by frame through the Vite app in headless Chromium (Playwright),
// saves each frame, then encodes with ffmpeg and muxes the soundtrack.
//
// Usage:
//   node render-motion.mjs              both formats (square 1:1 and vertical 9:16)
//   node render-motion.mjs square       only 1080 x 1080
//   node render-motion.mjs vertical     only 1080 x 1920
// Needs: ffmpeg in PATH, browser installed via `npx playwright install chromium`.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launchBrowser, browserEnv } from './browser.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(here, '../video');
const WAV = path.join(OUT_DIR, 'vynqo-promo.wav');
const FPS = 30;
const DURATION = 16;
const PORT = 5179; // same port as `npm run motion`; a running preview server is reused
const SIZES = { square: [1080, 1080], vertical: [1080, 1920] };
const FRAMES_ROOT = '/tmp/vynqo-frames';
const KEEP_FRAMES = process.env.KEEP_FRAMES === '1';

function run(cmd, args, opts = {}) {
  const result = spawnSync(cmd, args, { stdio: 'inherit', ...opts });
  if (result.status !== 0) throw new Error(`${cmd} exited with ${result.status}`);
}

function ffmpegAvailable() {
  const probe = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  if (probe.status !== 0) throw new Error('ffmpeg is not installed or not in PATH. Install ffmpeg first.');
}

async function waitForServer(url, timeoutMs = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Vite did not start at ${url}`);
}

const requested = process.argv.slice(2).filter((arg) => SIZES[arg]);
const formats = requested.length ? requested : ['square', 'vertical'];

ffmpegAvailable();
fs.mkdirSync(OUT_DIR, { recursive: true });

// 1. Fresh soundtrack.
console.log('Building the soundtrack...');
run(process.execPath, [path.join(here, 'make-audio.mjs')], { cwd: here });

// 2. Vite dev server for the composition. Vite 8 allows one dev server per project,
// so reuse the preview server if it is already running (for example `npm run motion`).
const BASE_URL = `http://127.0.0.1:${PORT}/`;
let vite = null;
let viteLog = '';
try {
  await fetch(BASE_URL);
} catch {
  vite = spawn(process.execPath, [path.join(here, 'node_modules/vite/bin/vite.js'), '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], {
    cwd: here,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: browserEnv(),
  });
  vite.stdout.on('data', (chunk) => (viteLog += chunk));
  vite.stderr.on('data', (chunk) => (viteLog += chunk));
}

const totalFrames = Math.round(DURATION * FPS);
const browserReady = { browser: null };

try {
  await waitForServer(BASE_URL);
  const browser = await launchBrowser();
  browserReady.browser = browser;

  for (const format of formats) {
    const [width, height] = SIZES[format];
    console.log(`\n[${format}] ${width}x${height}, ${totalFrames} frames at ${FPS} fps`);

    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto(`http://127.0.0.1:${PORT}/?capture=1&format=${format}&fps=${FPS}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
    const frames = await page.evaluate(() => window.__frames);
    if (frames !== totalFrames) throw new Error(`Expected ${totalFrames} frames, page reports ${frames}`);
    if (errors.length) throw new Error(`Page errors: ${errors.join(' | ')}`);

    const dir = path.join(FRAMES_ROOT, format);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });

    // Capture through CDP with fast JPEG encoding. It is about twice as fast as page.screenshot
    // and the frames are only an intermediate step before the H.264 encode.
    const cdp = await page.context().newCDPSession(page);
    const started = Date.now();
    for (let i = 0; i < totalFrames; i++) {
      await page.evaluate((index) => window.__stepTo(index), i);
      const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95, optimizeForSpeed: true });
      fs.writeFileSync(path.join(dir, `${String(i).padStart(4, '0')}.jpg`), Buffer.from(shot.data, 'base64'));
      if (i % 60 === 0) {
        const rate = ((i + 1) / ((Date.now() - started) / 1000)).toFixed(1);
        console.log(`  frame ${i}/${totalFrames} (${rate} fps of capture)`);
      }
    }
    await page.close();
    console.log(`  captured ${totalFrames} frames in ${((Date.now() - started) / 1000).toFixed(1)}s`);

    // 3. Encode with the soundtrack.
    const outFile = path.join(OUT_DIR, `vynqo-promo-${format}.mp4`);
    run('ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-framerate', String(FPS), '-i', path.join(dir, '%04d.jpg'),
      '-i', WAV,
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
      '-shortest',
      outFile,
    ]);

    // 4. Poster frame from the end card (14.6 s).
    run('ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-ss', '14.6', '-i', outFile, '-frames:v', '1', '-q:v', '2',
      path.join(OUT_DIR, `vynqo-promo-${format}-poster.jpg`),
    ]);

    if (!KEEP_FRAMES) fs.rmSync(dir, { recursive: true, force: true });
    const mb = (fs.statSync(outFile).size / (1024 * 1024)).toFixed(2);
    console.log(`  wrote ${path.relative(path.resolve(here, '../..'), outFile)} (${mb} MB)`);
  }
} catch (err) {
  console.error('\nRender failed:', err.message);
  if (viteLog.trim()) console.error('Vite log:\n' + viteLog.split('\n').slice(-12).join('\n'));
  process.exitCode = 1;
} finally {
  await browserReady.browser?.close().catch(() => {});
  vite?.kill('SIGTERM');
}
