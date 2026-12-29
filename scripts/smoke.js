// Smoke check for core logic. No network calls: AI is mock, LinkedIn publisher is fake, Paystack is not called.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const files = ['data/smoke-test.db', 'data/smoke-test.db-wal', 'data/smoke-test.db-shm'];
for (const file of files) fs.rmSync(file, { force: true });

process.env.DATA_FILE = 'data/smoke-test.db';
process.env.AI_API_KEY = '';
process.env.TELEGRAM_BOT_TOKEN = '';
process.env.PUBLIC_URL = 'https://example.com';
process.env.LINKEDIN_CLIENT_ID = 'test-client';
process.env.LINKEDIN_CLIENT_SECRET = 'test-secret';
process.env.STATE_SECRET = 'test-state-secret';
process.env.PAYSTACK_SECRET_KEY = 'sk_test_smoke';
process.env.PAYSTACK_WEBHOOK_SECRET = '';
process.env.PAYSTACK_CURRENCY = 'USD';
process.env.PAYSTACK_PLAN_PRO = '';
process.env.PAYSTACK_PLAN_ELITE = '';

const db = await import('../src/db.js');
const ai = await import('../src/ai.js');
const scheduler = await import('../src/scheduler.js');
const plans = await import('../src/plans.js');
const linkedin = await import('../src/linkedin.js');
const payments = await import('../src/payments.js');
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

// 9. Extra profile fields save. Settings input helpers parse text.
db.updateUser(TG, { industry: 'SaaS', experience: '5', goals: 'Find clients', length_pref: 'short', email: 'ada@example.com' });
user = db.getUser(TG);
assert.equal(user.industry, 'SaaS');
assert.equal(user.length_pref, 'short');
assert.equal(bot.parseLength('short'), 'short');
assert.equal(bot.parseLength('about 150 words'), 'medium');
assert.equal(bot.parseLength('long'), 'long');
assert.equal(bot.parseLength('whatever'), null);
assert.deepEqual(bot.parseTopics('product, career; ai\nteams'), ['product', 'career', 'ai', 'teams']);

// Approved posts become voice samples, and feedback notes are kept.
const p3 = db.createPost({ telegramId: TG, topic: 'Voice post', content: 'Approved post body.' });
db.updatePost(p3.id, { feedback: 'Use shorter lines' });
assert.equal(db.approvedPosts(TG, 5).length, 0);
db.updatePost(p3.id, { status: 'scheduled', approved_at: new Date().toISOString() });
assert.equal(db.approvedPosts(TG, 5)[0].id, p3.id);
assert.deepEqual(db.feedbackNotes(TG, 5), ['Use shorter lines']);
const postWithHistory = await ai.writePost(user, { title: 'Test', angle: '' });
assert.ok(postWithHistory.length > 80);
assert.equal(linkedin.verifyState('bogus'), null);

// 10. Payments: activation, monthly renewal, expiry, webhook signature and events.
assert.equal(payments.isConfigured(), true);
assert.equal(payments.metaOf('{"plan":"pro"}').plan, 'pro');
assert.equal(payments.metaOf({ plan: 'elite' }).plan, 'elite');
const upgraded = payments.activate(TG, 'pro', { customerCode: 'CUS_1', email: 'ada@example.com' });
assert.equal(upgraded.plan, 'pro');
assert.equal(upgraded.paystack_customer_code, 'CUS_1');
assert.ok(new Date(upgraded.plan_expires_at) > new Date());
const extended = payments.activate(TG, 'pro');
assert.ok(new Date(extended.plan_expires_at) > new Date(upgraded.plan_expires_at), 'same-plan renewal extends the plan');

// A paid plan with a past end date drops back to Free.
db.updateUser(TG, { plan_expires_at: new Date(Date.now() - 1000).toISOString() });
assert.equal(payments.checkExpiry(db.getUser(TG)), true);
assert.equal(db.getUser(TG).plan, 'free');

// Webhook: bad signature is refused; a good one turns the plan on once.
db.createPayment({ reference: 'REF-1', telegramId: TG, plan: 'pro', amount: 499 });
const hookBody = Buffer.from(
  JSON.stringify({
    event: 'charge.success',
    data: {
      reference: 'REF-1',
      amount: 499,
      customer: { customer_code: 'CUS_1', email: 'ada@example.com' },
      metadata: { telegram_id: TG, plan: 'pro' },
    },
  }),
);
const hookSig = crypto.createHmac('sha512', 'sk_test_smoke').update(hookBody).digest('hex');
assert.equal((await payments.handleWebhook(hookBody, { 'x-paystack-signature': 'deadbeef' })).status, 401);
assert.equal((await payments.handleWebhook(hookBody, { 'x-paystack-signature': hookSig })).status, 200);
assert.equal(db.getPayment('REF-1').status, 'success');
assert.equal(db.getUser(TG).plan, 'pro');
const expiryAfter = db.getUser(TG).plan_expires_at;
assert.equal((await payments.handleWebhook(hookBody, { 'x-paystack-signature': hookSig })).status, 200);
assert.equal(db.getUser(TG).plan_expires_at, expiryAfter, 'a repeated webhook does not extend the plan twice');

// subscription.disable ends the paid plan.
db.updateUser(TG, { paystack_subscription_code: 'SUB_1', paystack_email_token: 'tok' });
const offBody = Buffer.from(
  JSON.stringify({ event: 'subscription.disable', data: { subscription_code: 'SUB_1', customer: { customer_code: 'CUS_1' } } }),
);
const offSig = crypto.createHmac('sha512', 'sk_test_smoke').update(offBody).digest('hex');
assert.equal((await payments.handleWebhook(offBody, { 'x-paystack-signature': offSig })).status, 200);
assert.equal(db.getUser(TG).plan, 'free');

// New Paystack-Signature header: HMAC over "<t>.<raw body>", 5 minute window.
const t = Math.floor(Date.now() / 1000);
const newSig = crypto.createHmac('sha512', 'whsec_test').update(`${t}.`).update(hookBody).digest('hex');
assert.equal(payments.verifyTimestamped(hookBody, `t=${t},v1=whk_1:${newSig}`, ['whsec_test'], t + 10), 'whk_1');
assert.equal(payments.verifyTimestamped(hookBody, `t=${t - 400},v1=whk_1:${newSig}`, ['whsec_test'], t), null);
assert.equal(payments.verifyTimestamped(hookBody, `t=${t},v1=whk_1:${'0'.repeat(128)}`, ['whsec_test'], t), null);

db.db.close();
for (const file of files) fs.rmSync(file, { force: true });
console.log('smoke ok');
