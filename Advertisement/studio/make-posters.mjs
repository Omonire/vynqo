// Builds the 20 Vynqo posters: SVG sources in ../posters/src and PNGs in ../posters.
// Usage: node make-posters.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DESIGNS } from './posters/designs.mjs';
import { posterSvg, ROOT, W, H } from './posters/svg-kit.mjs';
import { launchBrowser } from './browser.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const posterDir = path.resolve(here, '../posters');
const srcDir = path.join(posterDir, 'src');
fs.mkdirSync(srcDir, { recursive: true });

const fonts = {
  'Plus Jakarta Sans': fs.readFileSync(path.join(ROOT, 'brand/fonts/PlusJakartaSans.ttf')).toString('base64'),
  Inter: fs.readFileSync(path.join(ROOT, 'brand/fonts/Inter.ttf')).toString('base64'),
};
// SVG sources stay light by default (fonts are referenced by name). Set SVG_EMBED_FONTS=1
// to write self-contained SVGs with Sora, Manrope and JetBrains Mono embedded as base64.
const embedFonts = process.env.SVG_EMBED_FONTS === '1';

function fontCss(urls) {
  return `@font-face{font-family:'Plus Jakarta Sans';src:url(${urls['Plus Jakarta Sans']}) format('truetype');font-weight:200 800;}` +
    `@font-face{font-family:'Inter';src:url(${urls.Inter}) format('truetype');font-weight:100 900;}` +
    `@font-face{font-family:'IBM Plex Mono';src:url(${urls.Mono}) format('truetype');font-weight:400 700;}`;
}

const svgFontCss = fontCss({
  'Plus Jakarta Sans': `data:font/ttf;base64,${fonts['Plus Jakarta Sans']}`,
  Inter: `data:font/ttf;base64,${fonts.Inter}`,
  Mono: `data:font/ttf;base64,${fs.readFileSync(path.join(ROOT, 'brand/fonts/IBMPlexMono.ttf')).toString('base64')}`,
});
const htmlFontCss = fontCss({
  'Plus Jakarta Sans': `url('file://${path.join(ROOT, 'brand/fonts/PlusJakartaSans.ttf')}')`,
  Inter: `url('file://${path.join(ROOT, 'brand/fonts/Inter.ttf')}')`,
  Mono: `url('file://${path.join(ROOT, 'brand/fonts/IBMPlexMono.ttf')}')`,
});

const embedSvgFonts = (svg) => svg.replace(/(<svg[^>]*>)/, `$1<style>${svgFontCss}</style>`);

const only = process.argv[2] ? Number(process.argv[2]) : null;
const designs = DESIGNS.filter((d) => !only || d.n === only);

const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const started = Date.now();

for (const design of designs) {
  const base = `vynqo-poster-${String(design.n).padStart(2, '0')}`;
  const svg = posterSvg(design);

  // SVG source (self-contained: fonts embedded by default).
  fs.writeFileSync(path.join(srcDir, `${base}.svg`), `${embedFonts ? embedSvgFonts(svg) : svg}\n`);

  // PNG render. Uses the same SVG, with the fonts loaded from brand/fonts.
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${htmlFontCss}html,body{margin:0;background:#000}svg{display:block}</style></head><body>${svg}</body></html>`;
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(posterDir, `${base}.png`), type: 'png' });
  const kb = (fs.statSync(path.join(posterDir, `${base}.png`)).size / 1024).toFixed(0);
  console.log(`${base}.png  ${kb} KB  ${design.title}`);
}

await browser.close();
console.log(`Done: ${designs.length} posters in ${((Date.now() - started) / 1000).toFixed(1)}s`);
