import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

const dbPath = path.resolve(config.dataFile);
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  telegram_id INTEGER PRIMARY KEY,
  name TEXT,
  role TEXT,
  industry TEXT,
  experience TEXT,
  goals TEXT,
  topics TEXT DEFAULT '[]',
  tone TEXT,
  length_pref TEXT,
  samples TEXT DEFAULT '[]',
  onboard_step TEXT DEFAULT 'name',
  waiting TEXT,
  plan TEXT DEFAULT 'free',
  plan_expires_at TEXT,
  period_month TEXT,
  used INTEGER DEFAULT 0,
  email TEXT,
  linkedin_token TEXT,
  linkedin_person_id TEXT,
  linkedin_name TEXT,
  linkedin_expires_at TEXT,
  paystack_customer_code TEXT,
  paystack_subscription_code TEXT,
  paystack_email_token TEXT,
  created_at TEXT
);
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  telegram_id INTEGER NOT NULL,
  topic TEXT,
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  scheduled_at TEXT,
  published_at TEXT,
  approved_at TEXT,
  linkedin_post_id TEXT,
  feedback TEXT,
  error TEXT,
  created_at TEXT
);
CREATE TABLE IF NOT EXISTS ideas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  telegram_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  angle TEXT,
  created_at TEXT
);
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT UNIQUE,
  telegram_id INTEGER NOT NULL,
  plan TEXT NOT NULL,
  amount INTEGER,
  status TEXT DEFAULT 'pending',
  created_at TEXT,
  updated_at TEXT
);
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT
);
`);

// Add new columns to databases made by older versions.
function ensureColumns(table, columns) {
  const have = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((col) => col.name));
  for (const [name, type] of Object.entries(columns)) {
    if (!have.has(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`);
  }
}

ensureColumns('users', {
  industry: 'TEXT',
  experience: 'TEXT',
  goals: 'TEXT',
  length_pref: 'TEXT',
  plan_expires_at: 'TEXT',
  email: 'TEXT',
  paystack_customer_code: 'TEXT',
  paystack_subscription_code: 'TEXT',
  paystack_email_token: 'TEXT',
});
ensureColumns('posts', {
  approved_at: 'TEXT',
  linkedin_post_id: 'TEXT',
  feedback: 'TEXT',
});

const monthKey = () => new Date().toISOString().slice(0, 7);
const nowIso = () => new Date().toISOString();

function clean(value) {
  if (value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return value;
}

// --- Users ---

export function getUser(telegramId) {
  return db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(telegramId);
}

export function userByCustomerCode(code) {
  return code ? db.prepare('SELECT * FROM users WHERE paystack_customer_code = ?').get(code) : undefined;
}

export function userBySubscriptionCode(code) {
  return code ? db.prepare('SELECT * FROM users WHERE paystack_subscription_code = ?').get(code) : undefined;
}

export function userByEmail(email) {
  return email ? db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).toLowerCase()) : undefined;
}

export function getOrCreateUser(telegramId) {
  let user = getUser(telegramId);
  if (!user) {
    db.prepare('INSERT INTO users (telegram_id, period_month, created_at) VALUES (?, ?, ?)').run(
      telegramId,
      monthKey(),
      nowIso(),
    );
    user = getUser(telegramId);
  }
  // Monthly quota reset.
  if (user.period_month !== monthKey()) {
    db.prepare('UPDATE users SET used = 0, period_month = ? WHERE telegram_id = ?').run(monthKey(), telegramId);
    user = getUser(telegramId);
  }
  return user;
}

const userColumns = new Set([
  'name',
  'role',
  'industry',
  'experience',
  'goals',
  'topics',
  'tone',
  'length_pref',
  'samples',
  'onboard_step',
  'waiting',
  'plan',
  'plan_expires_at',
  'period_month',
  'used',
  'email',
  'linkedin_token',
  'linkedin_person_id',
  'linkedin_name',
  'linkedin_expires_at',
  'paystack_customer_code',
  'paystack_subscription_code',
  'paystack_email_token',
]);

export function updateUser(telegramId, patch) {
  const keys = Object.keys(patch).filter((key) => userColumns.has(key));
  if (!keys.length) return;
  const sql = `UPDATE users SET ${keys.map((key) => `${key} = ?`).join(', ')} WHERE telegram_id = ?`;
  db.prepare(sql).run(...keys.map((key) => clean(patch[key])), telegramId);
}

// --- Posts ---

export function createPost({ telegramId, topic, content }) {
  const result = db
    .prepare("INSERT INTO posts (telegram_id, topic, content, status, created_at) VALUES (?, ?, ?, 'draft', ?)")
    .run(telegramId, topic ?? null, content, nowIso());
  return getPost(Number(result.lastInsertRowid));
}

export function getPost(id) {
  return db.prepare('SELECT * FROM posts WHERE id = ?').get(id);
}

const postColumns = new Set([
  'topic',
  'content',
  'status',
  'scheduled_at',
  'published_at',
  'approved_at',
  'linkedin_post_id',
  'feedback',
  'error',
]);

export function updatePost(id, patch) {
  const keys = Object.keys(patch).filter((key) => postColumns.has(key));
  if (keys.length) {
    const sql = `UPDATE posts SET ${keys.map((key) => `${key} = ?`).join(', ')} WHERE id = ?`;
    db.prepare(sql).run(...keys.map((key) => clean(patch[key])), id);
  }
  return getPost(id);
}

export function duePosts(now) {
  return db
    .prepare("SELECT * FROM posts WHERE status = 'scheduled' AND scheduled_at <= ? ORDER BY scheduled_at")
    .all(now);
}

export function scheduledPostsFor(telegramId) {
  return db
    .prepare("SELECT * FROM posts WHERE telegram_id = ? AND status = 'scheduled' ORDER BY scheduled_at")
    .all(telegramId);
}

export function postsByStatus(telegramId, status) {
  return db
    .prepare('SELECT * FROM posts WHERE telegram_id = ? AND status = ? ORDER BY id DESC')
    .all(telegramId, status);
}

// Saved drafts and skipped posts, newest first.
export function draftsFor(telegramId, limit = 10) {
  return db
    .prepare("SELECT * FROM posts WHERE telegram_id = ? AND status IN ('draft', 'skipped') ORDER BY id DESC LIMIT ?")
    .all(telegramId, limit);
}

export function publishedPosts(telegramId, limit = 10) {
  return db
    .prepare("SELECT * FROM posts WHERE telegram_id = ? AND status = 'published' ORDER BY published_at DESC, id DESC LIMIT ?")
    .all(telegramId, limit);
}

// Posts the user approved. They are used as extra voice samples for the AI.
export function approvedPosts(telegramId, limit = 3) {
  return db
    .prepare('SELECT * FROM posts WHERE telegram_id = ? AND approved_at IS NOT NULL ORDER BY id DESC LIMIT ?')
    .all(telegramId, limit);
}

export function feedbackNotes(telegramId, limit = 3) {
  return db
    .prepare("SELECT feedback FROM posts WHERE telegram_id = ? AND feedback IS NOT NULL AND feedback <> '' ORDER BY id DESC LIMIT ?")
    .all(telegramId, limit)
    .map((row) => row.feedback);
}

// --- Ideas ---

export function createIdea(telegramId, title, angle) {
  const result = db
    .prepare('INSERT INTO ideas (telegram_id, title, angle, created_at) VALUES (?, ?, ?, ?)')
    .run(telegramId, title, angle ?? null, nowIso());
  return getIdea(Number(result.lastInsertRowid));
}

export function getIdea(id) {
  return db.prepare('SELECT * FROM ideas WHERE id = ?').get(id);
}

// --- Payments ---

export function createPayment({ reference, telegramId, plan, amount }) {
  db.prepare(
    "INSERT INTO payments (reference, telegram_id, plan, amount, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'pending', ?, ?)",
  ).run(reference, telegramId, plan, amount, nowIso(), nowIso());
  return getPayment(reference);
}

export function getPayment(reference) {
  return db.prepare('SELECT * FROM payments WHERE reference = ?').get(reference);
}

const paymentColumns = new Set(['status', 'amount', 'plan', 'telegram_id']);

export function updatePayment(reference, patch) {
  const keys = Object.keys(patch).filter((key) => paymentColumns.has(key));
  if (keys.length) {
    const sql = `UPDATE payments SET ${keys.map((key) => `${key} = ?`).join(', ')}, updated_at = ? WHERE reference = ?`;
    db.prepare(sql).run(...keys.map((key) => clean(patch[key])), nowIso(), reference);
  }
  return getPayment(reference);
}

// --- Small key/value store (Paystack plan codes) ---

export function getMeta(key) {
  const row = db.prepare('SELECT value FROM meta WHERE key = ?').get(key);
  return row ? row.value : null;
}

export function setMeta(key, value) {
  db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(
    key,
    String(value),
  );
}
