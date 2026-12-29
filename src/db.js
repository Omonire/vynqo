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
  topics TEXT DEFAULT '[]',
  tone TEXT,
  samples TEXT DEFAULT '[]',
  onboard_step TEXT DEFAULT 'name',
  waiting TEXT,
  plan TEXT DEFAULT 'free',
  period_month TEXT,
  used INTEGER DEFAULT 0,
  linkedin_token TEXT,
  linkedin_person_id TEXT,
  linkedin_name TEXT,
  linkedin_expires_at TEXT,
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
`);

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
  'topics',
  'tone',
  'samples',
  'onboard_step',
  'waiting',
  'plan',
  'period_month',
  'used',
  'linkedin_token',
  'linkedin_person_id',
  'linkedin_name',
  'linkedin_expires_at',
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

const postColumns = new Set(['topic', 'content', 'status', 'scheduled_at', 'published_at', 'error']);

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
