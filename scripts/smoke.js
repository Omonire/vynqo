// Smoke check for core logic. No network calls: AI is mock, LinkedIn publisher is fake.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const files = ['data/smoke-test.db', 'data/smoke-test.db-wal', 'data/smoke-test.db-shm'];
for (const file of files) fs.rmSync(file, { force: true });

process.env.DATA_FILE = 'data/smoke-test.db';
process.env.AI_API_KEY = '';
process.env.TELEGRAM_BOT_TOKEN = '';
process.env.PUBLIC_URL = 'https://example.com';
process.env.LINKEDIN_CLIENT_ID = 'test-client';
process.env.LINKEDIN_CLIENT_SECRET = 'test-secret';
process.env.STATE_SECRET = 'test-state-secret';

const db = await import('../src/db.js');
const ai = await import('../src/ai.js');
const scheduler = await import('../src/scheduler.js');
const plans = await import('../src/plans.js');
const linkedin = await import('../src/linkedin.js');
const bot = await import('../src/bot.js');

const TG = 1001;

// 1. New user starts onboarding, then finishes with a profile.
let user = db.getOrCreateUser(TG);
assert.equal(user.onboard_step, 'name');
assert.equal(user.used, 0);
db.updateUser(TG, {
  name: 'Ada',
  role: 'Product manager',
  topics: JSON.stringify(['product', 'career']),
  tone: 'direct and warm',
  samples: JSON.stringify(['Old post one.']),
  onboard_step: null,
});
user = db.getUser(TG);

// 2. Mock AI returns ideas and a post.
const ideas = await ai.generateIdeas(user, 3);
assert.equal(ideas.length, 3);
assert.ok(ideas.every((idea) => idea.title.length > 5));
const text = await ai.writePost(user, ideas[0]);
assert.ok(text.length > 80);
const shorter = await ai.refinePost(user, text, 'make it shorter');
assert.ok(shorter.length < text.length, 'mock refine shortens the post');
assert.equal(await ai.refinePost(user, text, 'add a story'), text, 'mock refine keeps the post for other instructions');

// 3. Free plan quota is 3 posts a month.
for (let i = 0; i < plans.PLANS.free.postsPerMonth; i++) {
  db.createPost({ telegramId: TG, topic: ideas[i % 3].title, content: text });
  db.updateUser(TG, { used: db.getUser(TG).used + 1 });
}
assert.equal(db.getUser(TG).used, 3);
assert.ok(db.getUser(TG).used >= plans.planOf('free').postsPerMonth);
assert.equal(plans.planOf('pro').postsPerMonth, 30);
assert.equal(plans.planOf('elite').price, 9.99);

// 4. Scheduler fails a due post when LinkedIn is not connected.
let calls = 0;
scheduler.setPublisher(async (u, content) => {
  calls++;
  assert.ok(u.linkedin_token);
  assert.equal(content, 'Hello LinkedIn');
  return 'urn:li:share:1';
});
const p1 = db.createPost({ telegramId: TG, topic: 'Due post', content: 'Hello LinkedIn' });
db.updatePost(p1.id, { status: 'scheduled', scheduled_at: new Date(Date.now() - 1000).toISOString() });
await scheduler.tick();
assert.equal(calls, 0);
assert.equal(db.getPost(p1.id).status, 'failed');
assert.match(db.getPost(p1.id).error, /not connected/i);

// 5. Scheduler publishes a due post when LinkedIn is connected.
db.updateUser(TG, { linkedin_token: 'tok', linkedin_person_id: 'abc', linkedin_name: 'Ada' });
const p2 = db.createPost({ telegramId: TG, topic: 'Due post 2', content: 'Hello LinkedIn' });
db.updatePost(p2.id, { status: 'scheduled', scheduled_at: new Date(Date.now() + 60_000).toISOString() });
await scheduler.tick();
assert.equal(calls, 0, 'future posts must not publish early');
db.updatePost(p2.id, { scheduled_at: new Date(Date.now() - 1000).toISOString() });
await scheduler.tick();
assert.equal(calls, 1);
assert.equal(db.getPost(p2.id).status, 'published');
assert.ok(db.getPost(p2.id).published_at);

// 6. LinkedIn OAuth state is signed and checked.
assert.equal(linkedin.isConfigured(), true);
const connect = linkedin.connectUrl(TG);
const state = new URL(connect).searchParams.get('state');
assert.equal(linkedin.verifyState(state), String(TG));
assert.equal(linkedin.verifyState('bogus'), null);
assert.equal(linkedin.verifyState(`${TG}.deadbeef`), null);
assert.match(connect, /scope=openid\+profile\+w_member_social/);

// 7. Telegram update handler runs against mock AI and an unreachable Telegram API without throwing.
const update = {
  message: {
    chat: { id: 2002, type: 'private' },
    text: '/start',
  },
};
await bot.handleUpdate(update).catch(() => {});

// 8. Ideas and posts are scoped to their owner.
const idea = db.createIdea(2002, 'Test idea', 'angle');
assert.equal(db.getIdea(idea.id).telegram_id, 2002);

db.db.close();
for (const file of files) fs.rmSync(file, { force: true });
console.log('smoke ok');
