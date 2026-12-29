import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import * as db from './db.js';
import * as linkedin from './linkedin.js';
import * as payments from './payments.js';
import { PLANS } from './plans.js';
import { sendMessage } from './telegram.js';
import { startBot } from './bot.js';
import { startScheduler } from './scheduler.js';
import { logError, recentErrors } from './log.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BRAND_DIR = path.join(ROOT, 'brand');
const PUBLIC_DIR = path.join(ROOT, 'public');

const STATIC_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

export function telegramBotUrl() {
  const username = config.telegramBotUsername;
  return username ? `https://t.me/${username}?start=web` : '';
}

function page(res, status, title, body) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 640px; margin: 48px auto; padding: 0 20px; color: #1f2937; line-height: 1.5; }
  h1 { font-size: 22px; }
  code { background: #f3f4f6; padding: 1px 5px; border-radius: 4px; }
  .ok { color: #047857; } .off { color: #b91c1c; }
</style>
</head>
<body>
<h1>${title}</h1>
${body}
</body>
</html>`);
}

// Serves a file from a folder. Returns false when the file is missing or the path tries to escape.
function staticFile(res, baseDir, relPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(relPath);
  } catch {
    return false;
  }
  const file = path.resolve(baseDir, decoded.replace(/^\/+/, ''));
  if (file !== baseDir && !file.startsWith(baseDir + path.sep)) return false;
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    return false;
  }
  if (!stat.isFile()) return false;
  const type = STATIC_TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': stat.size,
    'Cache-Control': 'public, max-age=3600',
  });
  fs.createReadStream(file).pipe(res);
  return true;
}

function landingPage(res) {
  const username = config.telegramBotUsername;
  const url = telegramBotUrl();
  const handle = username ? `@${username}` : 'the Vynqo bot';
  const notice = username
    ? ''
    : '<div class="setup-notice">The Telegram bot link is not set yet. Add <code>TELEGRAM_BOT_USERNAME</code> to <code>.env</code> and restart Vynqo.</div>';
  let html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  html = html
    .replaceAll('{{TELEGRAM_URL}}', url || '#')
    .replaceAll('{{BOT_HANDLE}}', escapeHtml(handle))
    .replace('{{BOT_NOTICE}}', notice);
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
  res.end(html);
}

function statusPage(res) {
  const rows = [
    ['Telegram bot', Boolean(config.telegramToken)],
    ['Telegram bot link', Boolean(config.telegramBotUsername), config.telegramBotUsername ? `@${config.telegramBotUsername}` : 'set TELEGRAM_BOT_USERNAME'],
    ['AI', true, config.ai.apiKey ? 'live' : 'mock (AI_API_KEY is not set)'],
    ['LinkedIn', linkedin.isConfigured()],
    ['Payments (Paystack)', payments.isConfigured(), payments.isConfigured() ? `currency ${config.paystack.currency}` : 'set PAYSTACK_SECRET_KEY and PUBLIC_URL'],
    ['Public URL', Boolean(config.publicUrl)],
  ];
  const list = rows
    .map(([name, on, note]) => {
      const state = on ? '<span class="ok">on</span>' : '<span class="off">off</span>';
      return `<li>${name}: ${state}${note ? ` (${escapeHtml(note)})` : ''}</li>`;
    })
    .join('');
  const errors = recentErrors(5);
  const errorBlock = errors.length
    ? `<h2>Recent errors</h2><ul>${errors.map((err) => `<li><code>${escapeHtml(err.scope)}</code> ${escapeHtml(err.at)}: ${escapeHtml(err.message)}</li>`).join('')}</ul>`
    : '<p>No errors logged.</p>';
  page(
    res,
    200,
    'Vynqo is running',
    `<p>This server runs the web page, the Telegram bot, the LinkedIn login and Paystack payments.</p>
<ul>${list}</ul>
<h2>Webhooks and links</h2>
<ul>
<li>Paystack webhook: <code>${escapeHtml(config.publicUrl ? `${config.publicUrl}/pay/webhook` : '<PUBLIC_URL>/pay/webhook')}</code></li>
<li>LinkedIn redirect URL: <code>${escapeHtml(config.publicUrl ? `${config.publicUrl}/linkedin/callback` : '<PUBLIC_URL>/linkedin/callback')}</code></li>
</ul>
${errorBlock}
<p>Open Telegram and send <code>/help</code> to your bot.</p>
<p><a href="/">Landing page</a> · <a href="/health">/health</a></p>`,
  );
}

async function linkedinConnect(res, url) {
  const tg = url.searchParams.get('tg') || '';
  if (!linkedin.isConfigured()) {
    return page(
      res,
      503,
      'LinkedIn is not configured',
      '<p>Add <code>LINKEDIN_CLIENT_ID</code>, <code>LINKEDIN_CLIENT_SECRET</code> and <code>PUBLIC_URL</code> to <code>.env</code>, then restart Vynqo.</p>',
    );
  }
  if (!/^\d+$/.test(tg)) return page(res, 400, 'Bad link', '<p>The link is missing a user. Send <code>/connect</code> in Telegram again.</p>');
  res.writeHead(302, { Location: linkedin.connectUrl(tg) });
  res.end();
}

async function linkedinCallback(res, url) {
  const error = url.searchParams.get('error');
  if (error) {
    return page(res, 200, 'LinkedIn login was cancelled', '<p>Nothing changed. You can close this tab and go back to Telegram.</p>');
  }
  const state = url.searchParams.get('state');
  const code = url.searchParams.get('code');
  const tgId = linkedin.verifyState(state);
  const user = tgId && /^\d+$/.test(tgId) ? db.getUser(Number(tgId)) : null;
  if (!user || !code) {
    return page(res, 400, 'Bad or expired link', '<p>Send <code>/connect</code> in Telegram to get a new link.</p>');
  }
  try {
    const token = await linkedin.exchangeCode(code);
    const profile = await linkedin.fetchProfile(token.access_token);
    const expiresAt = new Date(Date.now() + (Number(token.expires_in) || 0) * 1000).toISOString();
    db.updateUser(user.telegram_id, {
      linkedin_token: token.access_token,
      linkedin_person_id: profile.personId,
      linkedin_name: profile.name,
      linkedin_expires_at: expiresAt,
    });
    if (config.telegramToken) {
      sendMessage(
        user.telegram_id,
        `LinkedIn connected as ${profile.name}.\n\nNow send /ideas or /write <topic>.`,
      ).catch((err) => logError('telegram notify after link', err));
    }
    return page(res, 200, 'LinkedIn connected', `<p>Connected as <strong>${escapeHtml(profile.name)}</strong>. You can close this tab and go back to Telegram.</p>`);
  } catch (err) {
    logError('linkedin callback', err);
    return page(res, 500, 'LinkedIn connection failed', `<p>${escapeHtml(err.message)}</p><p>Send <code>/connect</code> in Telegram to try again.</p>`);
  }
}

async function payCallback(res, url) {
  const reference = url.searchParams.get('reference') || url.searchParams.get('trxref');
  if (!reference) {
    return page(res, 400, 'Missing payment reference', '<p>Send <code>/subscription</code> in Telegram to try again.</p>');
  }
  if (!payments.isConfigured()) {
    return page(res, 503, 'Payments are not set up', '<p>Add <code>PAYSTACK_SECRET_KEY</code> and <code>PUBLIC_URL</code> to <code>.env</code>, then restart Vynqo.</p>');
  }
  try {
    const result = await payments.verifyPayment(reference);
    const name = PLANS[result.planKey]?.name || result.planKey;
    return page(res, 200, 'Payment complete', `<p>Your <strong>${escapeHtml(name)}</strong> plan is active. You can close this tab and go back to Telegram.</p>`);
  } catch (err) {
    logError('paystack callback', err);
    return page(res, 400, 'Payment not complete', `<p>${escapeHtml(err.message)}</p><p>Send <code>/subscription</code> in Telegram to try again.</p>`);
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

function readBody(req, limit = 1_000_000) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('Body is too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function route(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  // Paystack sends POST events with a signature over the raw body.
  if (pathname === '/pay/webhook') {
    if (req.method !== 'POST') return json(res, 405, { ok: false, message: 'Use POST.' });
    const raw = await readBody(req);
    const result = await payments.handleWebhook(raw, req.headers);
    return json(res, result.status, { ok: result.status === 200, message: result.message });
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') return page(res, 405, 'Method not allowed', '<p>Only GET is supported.</p>');
  if (pathname === '/') return landingPage(res);
  if (pathname === '/landing.css' || pathname === '/favicon.ico') {
    return staticFile(res, PUBLIC_DIR, pathname === '/favicon.ico' ? 'favicon.ico' : 'landing.css')
      ? undefined
      : page(res, 404, 'Not found', '<p>Nothing here. Go to <a href="/">/</a>.</p>');
  }
  if (pathname.startsWith('/brand/')) {
    if (staticFile(res, BRAND_DIR, pathname.slice('/brand/'.length))) return undefined;
    return page(res, 404, 'Not found', '<p>Nothing here. Go to <a href="/">/</a>.</p>');
  }
  switch (pathname) {
    case '/status':
      return statusPage(res);
    case '/health':
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(
        JSON.stringify({
          ok: true,
          bot: Boolean(config.telegramToken),
          botUsername: config.telegramBotUsername || null,
          ai: config.ai.apiKey ? 'live' : 'mock',
          linkedin: linkedin.isConfigured(),
          paystack: payments.isConfigured(),
        }),
      );
    case '/linkedin/connect':
      return linkedinConnect(res, url);
    case '/linkedin/callback':
      return linkedinCallback(res, url);
    case '/pay/callback':
      return payCallback(res, url);
    default:
      return page(res, 404, 'Not found', '<p>Nothing here. Go to <a href="/">/</a>.</p>');
  }
}

const server = http.createServer((req, res) => {
  route(req, res).catch((err) => {
    logError('request', err);
    if (!res.headersSent) page(res, 500, 'Server error', '<p>Something went wrong. Check the server logs.</p>');
  });
});

server.listen(config.port, '0.0.0.0', () => {
  console.log(`Vynqo web is on http://localhost:${config.port}`);
  if (!config.telegramToken) {
    console.warn('TELEGRAM_BOT_TOKEN is not set. Telegram bot and scheduler are off. The web server is still on.');
    return;
  }
  const controller = new AbortController();
  startBot(controller.signal).catch((err) => logError('bot', err));
  startScheduler();
  const stop = () => {
    controller.abort();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1000).unref();
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
});
