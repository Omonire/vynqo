// Small SVG drawing kit for the Vynqo posters. All colours come from brand/tokens.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, '../../..');
export const tokens = JSON.parse(fs.readFileSync(path.join(ROOT, 'brand/tokens.json'), 'utf8'));

export const W = 1080;
export const H = 1350;
const c = tokens.color;
export const C = {
  ink950: c.ink['950'],
  ink900: c.ink['900'],
  ink800: c.ink['800'],
  ink700: c.ink['700'],
  ink600: c.ink['600'],
  ink500: c.ink['500'],
  paper: c.paper['50'],
  paper100: c.paper['100'],
  paper200: c.paper['200'],
  paper300: c.paper['300'],
  volt200: c.volt['200'],
  volt300: c.volt['300'],
  volt400: c.volt['400'],
  volt500: c.volt['500'],
  volt600: c.volt['600'],
  volt700: c.volt['700'],
  violet300: c.violet['300'],
  violet400: c.violet['400'],
  violet500: c.violet['500'],
  violet600: c.violet['600'],
  violet700: c.violet['700'],
  coral400: c.coral['400'],
  coral500: c.coral['500'],
  sky400: c.sky['400'],
  sky500: c.sky['500'],
  white: c.white,
  muted: c.muted,
  success: c.success,
  warning: c.warning,
  danger: c.danger,
};

export const FONT = {
  display: 'Plus Jakarta Sans',
  body: 'Inter',
  mono: 'IBM Plex Mono, ui-monospace, Menlo, Consolas, monospace',
};

export function esc(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}

// Text block. Use \n for line breaks. Letter spacing is in em.
export function T(x, y, text, o = {}) {
  const {
    size = 40,
    weight = 600,
    fill = C.paper,
    family = 'display',
    anchor = 'start',
    ls = family === 'mono' ? 0 : -0.02,
    lh = 1.14,
    opacity = 1,
  } = o;
  const fam = family === 'mono' ? FONT.mono : FONT[family] || family;
  const lines = String(text).split('\n');
  const attrs = `x="${x}" y="${y}" font-family="${fam}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${ls}em"${opacity !== 1 ? ` opacity="${opacity}"` : ''}`;
  if (lines.length === 1) return `<text ${attrs}>${esc(lines[0])}</text>`;
  const step = Math.round(size * lh);
  const tspans = lines.map((line, i) => `<tspan x="${x}" dy="${i === 0 ? 0 : step}">${esc(line)}</tspan>`).join('');
  return `<text ${attrs}>${tspans}</text>`;
}

export function R(x, y, w, h, o = {}) {
  const { fill = 'none', rx = 0, stroke = 'none', sw = 1, opacity = 1 } = o;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${opacity !== 1 ? ` opacity="${opacity}"` : ''}/>`;
}

export function Line(x1, y1, x2, y2, o = {}) {
  const { stroke = C.ink600, sw = 2, opacity = 1, dash = '' } = o;
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"${opacity !== 1 ? ` opacity="${opacity}"` : ''}${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
}

export function Circle(cx, cy, r, o = {}) {
  const { fill = 'none', stroke = 'none', sw = 2, opacity = 1, dash = '' } = o;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${opacity !== 1 ? ` opacity="${opacity}"` : ''}${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
}

// The Vynqo mark (same shapes as brand/logo-mark.svg), at any size and position.
export function mark(x, y, size = 58) {
  const s = size / 64;
  return `<g transform="translate(${x}, ${y}) scale(${s})">
  <defs>
    <linearGradient id="vqm-l" x1="19" y1="17" x2="31.5" y2="45" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.volt500}"/><stop offset="1" stop-color="${C.sky500}"/></linearGradient>
    <linearGradient id="vqm-r" x1="48" y1="18" x2="39" y2="44" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.sky500}"/><stop offset="1" stop-color="${C.volt500}"/></linearGradient>
    <mask id="vqm-gap"><rect width="64" height="64" fill="#fff"/><path d="M19 17 L31.5 45" fill="none" stroke="#000" stroke-width="16.5" stroke-linecap="round"/></mask>
  </defs>
  <path d="M39 44 L48 18" fill="none" stroke="url(#vqm-r)" stroke-width="9.5" stroke-linecap="round" mask="url(#vqm-gap)"/>
  <path d="M19 17 L31.5 45" fill="none" stroke="url(#vqm-l)" stroke-width="13" stroke-linecap="round"/>
</g>`;
}

// "vynqo." wordmark with the accent dot.
export function word(x, y, { size = 36, fill = C.paper, dot = C.volt500 } = {}) {
  const width = size * 2.92;
  const r = size * 0.105;
  return `${T(x, y, 'vynqo', { size, weight: 700, fill, ls: -0.05 })}${Circle(x + width + r * 0.8, y - r * 0.55, r, { fill: dot })}`;
}

// Rounded pill with centred text.
export function pill({ x, y, w, h, label, fill, color, size = 26, weight = 700, stroke = 'none', sw = 2, family = 'body', ls = 0 }) {
  const cx = x + w / 2;
  const cy = y + h / 2 + size * 0.34;
  return `${R(x, y, w, h, { fill, rx: h / 2, stroke, sw })}${T(cx, cy, label, { size, weight, fill: color, family, anchor: 'middle', ls })}`;
}

// Small circle with a tick.
export function tick(cx, cy, r, bg, fg) {
  return `${Circle(cx, cy, r, { fill: bg })}<path d="M${cx - r * 0.42} ${cy + r * 0.02} L${cx - r * 0.1} ${cy + r * 0.36} L${cx + r * 0.46} ${cy - r * 0.36}" fill="none" stroke="${fg}" stroke-width="${Math.max(2, r * 0.3)}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

export function smallDot(cx, cy, r, fill, opacity = 1) {
  return Circle(cx, cy, r, { fill, opacity });
}

// Uppercase mono label with a small leading dot.
export function eyebrow(x, y, text, color, dotColor) {
  return `${smallDot(x + 6, y - 7, 6, dotColor || color)}${T(x + 24, y, text.toUpperCase(), { size: 21, weight: 600, family: 'mono', ls: 0.16, fill: color })}`;
}

// --- Backgrounds ---

const dots = (color, opacity) =>
  `<pattern id="dots" width="36" height="36" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.7" fill="${color}" fill-opacity="${opacity}"/></pattern>`;

function bgDark() {
  return `<defs>
    <radialGradient id="gv" cx="0.12" cy="0.06" r="0.78"><stop offset="0" stop-color="${C.volt500}" stop-opacity="0.20"/><stop offset="1" stop-color="${C.volt500}" stop-opacity="0"/></radialGradient>
    <radialGradient id="gvi" cx="0.94" cy="0.96" r="0.85"><stop offset="0" stop-color="${C.violet500}" stop-opacity="0.34"/><stop offset="1" stop-color="${C.violet500}" stop-opacity="0"/></radialGradient>
    ${dots(C.paper, 0.06)}
  </defs>
  <rect width="${W}" height="${H}" fill="${C.ink900}"/>
  <rect width="${W}" height="${H}" fill="url(#gv)"/>
  <rect width="${W}" height="${H}" fill="url(#gvi)"/>
  <rect width="${W}" height="${H}" fill="url(#dots)"/>`;
}

function bgDusk() {
  return `<defs>
    <linearGradient id="gd" x1="0" y1="0" x2="0.85" y2="1"><stop offset="0" stop-color="${C.ink900}"/><stop offset="0.55" stop-color="${C.ink700}"/><stop offset="1" stop-color="${C.violet700}"/></linearGradient>
    <radialGradient id="gv" cx="0.1" cy="0.05" r="0.7"><stop offset="0" stop-color="${C.volt500}" stop-opacity="0.16"/><stop offset="1" stop-color="${C.volt500}" stop-opacity="0"/></radialGradient>
    ${dots(C.paper, 0.06)}
  </defs>
  <rect width="${W}" height="${H}" fill="url(#gd)"/>
  <rect width="${W}" height="${H}" fill="url(#gv)"/>
  <rect width="${W}" height="${H}" fill="url(#dots)"/>`;
}

function bgPaper() {
  return `<defs>
    <radialGradient id="gpv" cx="0.88" cy="0.05" r="0.72"><stop offset="0" stop-color="${C.volt400}" stop-opacity="0.6"/><stop offset="1" stop-color="${C.volt400}" stop-opacity="0"/></radialGradient>
    <radialGradient id="gpi" cx="0.04" cy="0.96" r="0.7"><stop offset="0" stop-color="${C.violet400}" stop-opacity="0.18"/><stop offset="1" stop-color="${C.violet400}" stop-opacity="0"/></radialGradient>
    ${dots(C.ink900, 0.08)}
  </defs>
  <rect width="${W}" height="${H}" fill="${C.paper}"/>
  <rect width="${W}" height="${H}" fill="url(#gpv)"/>
  <rect width="${W}" height="${H}" fill="url(#gpi)"/>
  <rect width="${W}" height="${H}" fill="url(#dots)"/>`;
}

function bgVolt() {
  return `<defs>
    <linearGradient id="gvolt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.volt400}"/><stop offset="1" stop-color="${C.volt500}"/></linearGradient>
    <radialGradient id="gpw" cx="0.1" cy="0.04" r="0.7"><stop offset="0" stop-color="${C.paper}" stop-opacity="0.5"/><stop offset="1" stop-color="${C.paper}" stop-opacity="0"/></radialGradient>
    <radialGradient id="gpv2" cx="0.92" cy="0.96" r="0.7"><stop offset="0" stop-color="${C.volt700}" stop-opacity="0.45"/><stop offset="1" stop-color="${C.volt700}" stop-opacity="0"/></radialGradient>
    ${dots(C.ink950, 0.09)}
  </defs>
  <rect width="${W}" height="${H}" fill="url(#gvolt)"/>
  <rect width="${W}" height="${H}" fill="url(#gpw)"/>
  <rect width="${W}" height="${H}" fill="url(#gpv2)"/>
  <rect width="${W}" height="${H}" fill="url(#dots)"/>`;
}

function bgViolet() {
  return `<defs>
    <linearGradient id="gvio" x1="0" y1="0" x2="0.9" y2="1"><stop offset="0" stop-color="${C.violet600}"/><stop offset="0.55" stop-color="${C.violet700}"/><stop offset="1" stop-color="${C.ink950}"/></linearGradient>
    <radialGradient id="gvl" cx="0.05" cy="0.98" r="0.75"><stop offset="0" stop-color="${C.volt500}" stop-opacity="0.24"/><stop offset="1" stop-color="${C.volt500}" stop-opacity="0"/></radialGradient>
    ${dots(C.paper, 0.07)}
  </defs>
  <rect width="${W}" height="${H}" fill="url(#gvio)"/>
  <rect width="${W}" height="${H}" fill="url(#gvl)"/>
  <rect width="${W}" height="${H}" fill="url(#dots)"/>`;
}

export const TONES = {
  dark: {
    bg: bgDark,
    text: C.paper,
    soft: '#DDE0EC',
    muted: C.muted,
    panel: C.ink800,
    panelBorder: C.ink600,
    raised: C.ink700,
    line: C.ink600,
    accent: C.volt500,
    onAccent: C.ink950,
    accent2: C.violet400,
    tickBg: C.volt500,
    tickFg: C.ink950,
    dot: C.volt500,
  },
  dusk: {
    bg: bgDusk,
    text: C.paper,
    soft: '#DDE0EC',
    muted: '#B9BED4',
    panel: C.ink800,
    panelBorder: 'rgba(248,246,240,0.16)',
    raised: C.ink700,
    line: 'rgba(248,246,240,0.16)',
    accent: C.volt500,
    onAccent: C.ink950,
    accent2: C.violet400,
    tickBg: C.volt500,
    tickFg: C.ink950,
    dot: C.volt500,
  },
  paper: {
    bg: bgPaper,
    text: C.ink900,
    soft: C.ink700,
    muted: '#3D4560',
    panel: C.paper100,
    panelBorder: C.paper200,
    raised: C.white,
    line: C.paper200,
    accent: C.volt500,
    onAccent: C.ink950,
    accent2: C.violet600,
    tickBg: C.ink900,
    tickFg: C.volt500,
    dot: C.volt500,
  },
  volt: {
    bg: bgVolt,
    text: C.ink950,
    soft: C.ink800,
    muted: '#1B2033',
    panel: C.ink950,
    panelBorder: 'rgba(6,7,11,0.2)',
    raised: 'rgba(6,7,11,0.1)',
    line: 'rgba(6,7,11,0.22)',
    accent: C.ink950,
    onAccent: C.volt500,
    accent2: C.violet700,
    tickBg: C.ink950,
    tickFg: C.volt500,
    dot: C.ink950,
  },
  violet: {
    bg: bgViolet,
    text: C.paper,
    soft: '#E6E2FF',
    muted: '#C4BDF2',
    panel: 'rgba(11,13,20,0.55)',
    panelBorder: 'rgba(192,181,255,0.35)',
    raised: 'rgba(11,13,20,0.45)',
    line: 'rgba(192,181,255,0.28)',
    accent: C.volt500,
    onAccent: C.ink950,
    accent2: C.violet300,
    tickBg: C.volt500,
    tickFg: C.ink950,
    dot: C.volt500,
  },
};

const pad2 = (n) => String(n).padStart(2, '0');

export function posterSvg({ n, tone, body }) {
  const p = TONES[tone];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
${p.bg()}
${mark(76, 62, 58)}
${word(150, 103, { size: 36, fill: p.text, dot: p.dot })}
${T(1004, 101, `${pad2(n)} / 20`, { size: 21, weight: 600, family: 'mono', ls: 0.08, fill: p.muted, anchor: 'end' })}
${body(p)}
${Line(76, 1232, 1004, 1232, { stroke: p.line, sw: 1.5, opacity: 0.9 })}
${T(76, 1280, 'AI LinkedIn ghostwriter', { size: 23, weight: 600, fill: p.muted, family: 'body' })}
${T(1004, 1280, 'Start on Telegram →', { size: 23, weight: 700, fill: p.text, anchor: 'end', family: 'body' })}
</svg>`;
}
