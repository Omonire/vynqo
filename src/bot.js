import { config } from './config.js';
import * as db from './db.js';
import { PLANS, planOf } from './plans.js';
import * as ai from './ai.js';
import * as linkedin from './linkedin.js';
import * as payments from './payments.js';
import { sendMessage, answerCallback, poll } from './telegram.js';
import { tick } from './scheduler.js';
import { logError } from './log.js';

const MOCK_NOTE = 'Note: mock AI is on. Add AI_API_KEY to .env for real drafts.';

const HELP = [
  'Commands:',
  '/ideas - get 3 post ideas',
  '/write <topic> - write a post about a topic',
  '/drafts - view your saved drafts',
  '/draft <id> - open one draft',
  '/approve <id> - approve and schedule a draft',
  '/edit <id> - change the text of a draft',
  '/regenerate <id> - write a new version of a draft',
  '/schedule <id> - pick a time for a draft',
  '/history - view your published posts',
  '/profile - view your profile and voice',
  '/settings - change your preferences',
  '/subscription - plan, usage and upgrade',
  '/connect - link your LinkedIn account',
  '/disconnect - unlink your LinkedIn account',
  '/status - plan, usage and scheduled posts',
  '/plan - compare plans',
  '/cancel - stop the current step',
  '/help - this list',
].join('\n');

const LENGTH_LABELS = {
  short: 'short (about 80 words)',
  medium: 'medium (about 150 words)',
  long: 'long (about 220 words)',
};

function send(chatId, text, keyboard) {
  return sendMessage(chatId, text, keyboard).catch((err) => logError('telegram send', err));
}

const fmtUtc = (iso) => `${new Date(iso).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
const fmtDate = (iso) => (iso ? new Date(iso).toISOString().slice(0, 10) : '');

function isEmail(text) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(text || '').trim());
}

export function parseTopics(text) {
  return text
    .split(/[,\n;]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 5);
}

export function parseLength(text) {
  const value = String(text || '').toLowerCase();
  if (/\b(short|brief|small|mini)\b/.test(value)) return 'short';
  if (/\b(medium|normal|standard|mid)\b/.test(value)) return 'medium';
  if (/\b(long|detailed|big)\b/.test(value)) return 'long';
  const number = value.match(/\d+/);
  if (number) {
    const words = Number(number[0]);
    if (words <= 100) return 'short';
    if (words >= 200) return 'long';
    return 'medium';
  }
  return null;
}

function parseUtc(text) {
  const match = String(text || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5])));
  return Number.isNaN(date.getTime()) ? null : date;
}

function questionFor(step) {
  switch (step) {
    case 'name':
      return "Hi, I'm Vynqo. I write LinkedIn posts in your voice.\n\nFirst, what is your name?";
    case 'role':
      return 'What do you do? Send your job title or business in a few words.';
    case 'industry':
      return 'Which industry or field do you work in? For example: software, finance, health, education.';
    case 'experience':
      return 'How many years of experience do you have in this field? Send a number, like 2 or 8.';
    case 'goals':
      return 'What should your LinkedIn posts help you do? For example: find clients, get a job, build authority, grow my network.';
    case 'topics':
      return 'Which topics do you want to post about? Send 2 to 5, separated by commas.';
    case 'tone':
      return 'How should your posts sound? For example: direct, warm, a little funny.';
    case 'length':
      return 'How long should your posts be?\nSend short (about 80 words), medium (about 150) or long (about 220).';
    case 'samples':
      return 'Paste 1 to 3 of your past LinkedIn posts. I will learn your voice from them.\nSend /skip if you have none.';
    default:
      return '';
  }
}

const SET_QUESTIONS = {
  name: 'Send your name.',
  role: 'Send your role or business in a few words.',
  industry: 'Send your industry or field.',
  experience: 'How many years of experience do you have? Send a number, like 2 or 8.',
  goals: 'What should your LinkedIn posts help you do?',
  topics: 'Send 2 to 5 topics, separated by commas.',
  tone: 'How should your posts sound? For example: direct, warm, a little funny.',
  length: 'How long should your posts be?\nSend short (about 80 words), medium (about 150) or long (about 220).',
  sample: 'Paste 1 to 3 of your past LinkedIn posts. I will learn your voice from them.',
};

function homeKeyboard() {
  return [
    [
      { text: 'Get ideas', callback_data: 'act:ideas' },
      { text: 'Write a post', callback_data: 'act:write' },
    ],
    [
      { text: 'Settings', callback_data: 'act:settings' },
      { text: 'Profile', callback_data: 'act:profile' },
    ],
  ];
}

function missingFields(user) {
  const missing = [];
  if (!user.industry) missing.push('industry');
  if (!user.experience) missing.push('experience');
  if (!user.goals) missing.push('goals');
  if (!user.length_pref) missing.push('post length');
  return missing;
}

function plansText() {
  const lines = ['Vynqo plans:'];
  for (const plan of Object.values(PLANS)) {
    const price = plan.price === 0 ? '$0' : `$${plan.price} a month`;
    lines.push('', `${plan.name} - ${price}`, ...plan.features.map((feature) => `  - ${feature}`));
  }
  lines.push('', payments.isConfigured() ? 'Send /subscription to upgrade.' : 'Payments are not set up yet. Send /subscription to see your plan.');
  return lines.join('\n');
}

function quotaText(plan) {
  return [
    `You used all ${plan.postsPerMonth} posts on the ${plan.name} plan this month.`,
    '',
    `Pro is $4.99 a month for up to ${PLANS.pro.postsPerMonth} posts.`,
    `Pro Plus (Elite) is $9.99 a month for up to ${PLANS.elite.postsPerMonth} posts.`,
    payments.isConfigured() ? 'Send /subscription to upgrade.' : 'Payments are not connected yet in this build. Send /plan to compare.',
  ].join('\n');
}

function profileText(user) {
  const plan = planOf(user.plan);
  return [
    'Your Vynqo profile',
    '',
    `Name: ${user.name || 'not set'}`,
    `Role: ${user.role || 'not set'}`,
    `Industry: ${user.industry || 'not set'}`,
    `Experience: ${user.experience || 'not set'}`,
    `LinkedIn goals: ${user.goals || 'not set'}`,
    `Topics: ${ai.topicsOf(user).join(', ') || 'not set'}`,
    `Tone: ${user.tone || 'not set'}`,
    `Post length: ${LENGTH_LABELS[user.length_pref] || 'not set'}`,
    `Voice samples: ${ai.samplesOf(user).length}`,
    `Approved posts used for voice: ${db.approvedPosts(user.telegram_id, 50).length}`,
    `Plan: ${plan.name}`,
    `LinkedIn: ${user.linkedin_token ? `connected as ${user.linkedin_name || 'your account'}` : 'not connected'}`,
  ].join('\n');
}

const editable = (post) => post.status === 'draft' || post.status === 'skipped';
const notEditable = (post) => `Post #${post.id} is ${post.status}. Send /drafts to see your saved drafts.`;

function latestDraft(chatId) {
  return db.draftsFor(chatId, 1)[0] || null;
}

// Finds a post the user owns by id. With no id, uses the newest saved draft.
function findDraft(user, arg) {
  const text = String(arg || '').trim();
  if (!text) {
    const post = latestDraft(user.telegram_id);
    return post ? { post } : { error: 'You have no saved draft. Send /ideas or /write <topic> first.' };
  }
  if (!/^\d+$/.test(text)) return { error: 'Send a post number, like 12. Send /drafts to see your drafts.' };
  const post = db.getPost(Number(text));
  if (!post || post.telegram_id !== user.telegram_id) return { error: `I could not find post #${text}. Send /drafts to see your drafts.` };
  return { post };
}

// --- Message entry ---

export async function handleUpdate(update) {
  if (update.message) return onMessage(update.message);
  if (update.callback_query) return onCallback(update.callback_query);
}

async function onMessage(message) {
  if (!message.text || message.chat.type !== 'private') return;
  const chatId = message.chat.id;
  const text = message.text.trim();
  let user = db.getOrCreateUser(chatId);
  if (payments.checkExpiry(user)) user = db.getUser(chatId);
  if (text.startsWith('/')) return handleCommand(user, text);
  if (user.waiting) return handleWaiting(user, text);
  if (user.onboard_step) return handleOnboarding(user, text);
  return send(chatId, 'Send /ideas to get post ideas, or /write <topic>. Send /help for all commands.', homeKeyboard());
}

// --- Commands ---

async function handleCommand(user, text) {
  const chatId = user.telegram_id;
  const [rawCmd, ...rest] = text.split(/\s+/);
  const cmd = rawCmd.toLowerCase().split('@')[0];
  const arg = rest.join(' ').trim();

  if (cmd === '/start') {
    if (user.onboard_step) return send(chatId, questionFor(user.onboard_step));
    db.updateUser(chatId, { waiting: null });
    const lines = [`Welcome back, ${user.name || 'there'}.`, '', 'Send /ideas or /write <topic>. Send /help for all commands.'];
    const missing = missingFields(user);
    if (missing.length) lines.push('', `Your profile is missing: ${missing.join(', ')}. Send /settings to add them.`);
    return send(chatId, lines.join('\n'), homeKeyboard());
  }
  if (cmd === '/skip' && user.onboard_step === 'samples') return finishOnboarding(user);
  if (cmd === '/done') {
    if (user.onboard_step === 'samples') return finishOnboarding(user);
    return send(chatId, 'Nothing to finish.');
  }
  if (cmd === '/cancel') {
    if (!user.waiting) return send(chatId, 'Nothing to cancel.');
    db.updateUser(chatId, { waiting: null });
    return send(chatId, 'Cancelled.');
  }
  if (cmd === '/skip') {
    if (user.onboard_step) return send(chatId, questionFor(user.onboard_step));
    return send(chatId, 'Nothing to skip.');
  }

  // Any new command stops a pending text step (except the ones handled above).
  if (user.waiting) {
    db.updateUser(chatId, { waiting: null });
    user = { ...user, waiting: null };
  }

  if (cmd === '/help') return send(chatId, HELP);
  if (cmd === '/plan') return send(chatId, plansText());
  if (cmd === '/subscription' || cmd === '/upgrade') return cmdSubscription(user);
  if (cmd === '/connect') return cmdConnect(user);
  if (cmd === '/disconnect') return cmdDisconnect(user);
  if (cmd === '/setplan') return cmdSetPlan(user, arg);

  // Everything below needs a finished profile.
  if (user.onboard_step) return send(chatId, questionFor(user.onboard_step));

  switch (cmd) {
    case '/ideas':
      return cmdIdeas(user);
    case '/write':
      return cmdWrite(user, arg);
    case '/draft':
      return cmdDraft(user, arg);
    case '/drafts':
      return cmdDrafts(user);
    case '/approve':
      return cmdApprove(user, arg);
    case '/edit':
      return cmdEdit(user, arg);
    case '/regenerate':
      return cmdRegenerate(user, arg);
    case '/schedule':
      return cmdSchedule(user, arg);
    case '/history':
      return cmdHistory(user);
    case '/profile':
      return send(chatId, profileText(user), [[{ text: 'Edit settings', callback_data: 'act:settings' }]]);
    case '/settings':
      return cmdSettings(user);
    case '/status':
      return cmdStatus(user);
    default:
      return send(chatId, 'Unknown command. Send /help for the list.');
  }
}

async function cmdConnect(user) {
  const chatId = user.telegram_id;
  if (!linkedin.isConfigured()) {
    return send(
      chatId,
      'LinkedIn is not set up on this server yet. Add LINKEDIN_CLIENT_ID, LINKEDIN_CLIENT_SECRET and PUBLIC_URL to .env, then restart Vynqo.',
    );
  }
  const already = user.linkedin_token ? `Your LinkedIn is connected as ${user.linkedin_name || 'your account'}. To use another account, first send /disconnect.\n\n` : '';
  return send(
    chatId,
    `${already}Open this link to connect your LinkedIn account:\n${linkedin.connectUrl(chatId)}\n\nAfter you approve, come back here and send /status.`,
  );
}

async function cmdDisconnect(user) {
  const chatId = user.telegram_id;
  if (!user.linkedin_token) return send(chatId, 'Your LinkedIn is not connected.');
  return send(chatId, 'Disconnect your LinkedIn account from Vynqo? Scheduled posts will fail until you connect again.', [
    [{ text: 'Yes, disconnect', callback_data: 'li:offyes' }],
    [{ text: 'Cancel', callback_data: 'li:offno' }],
  ]);
}

async function cmdSetPlan(user, arg) {
  const chatId = user.telegram_id;
  if (!config.adminIds.includes(String(chatId))) return send(chatId, 'Only admins can use /setplan.');
  const [id, key] = arg.split(/\s+/);
  if (!id || !/^\d+$/.test(id) || !PLANS[key]) {
    return send(chatId, 'Usage: /setplan <telegram_id> <free|pro|elite>');
  }
  const target = db.getOrCreateUser(Number(id));
  db.updateUser(target.telegram_id, { plan: key, plan_expires_at: null });
  return send(chatId, `Plan for ${id} is now ${PLANS[key].name}.`);
}

async function cmdIdeas(user) {
  const chatId = user.telegram_id;
  const plan = planOf(user.plan);
  if (user.used >= plan.postsPerMonth) return send(chatId, quotaText(plan));

  await send(chatId, 'Thinking of 3 ideas...');
  try {
    const ideas = await ai.generateIdeas(user, 3);
    const lines = [];
    const rows = [];
    for (const [index, idea] of ideas.entries()) {
      const saved = db.createIdea(chatId, idea.title, idea.angle);
      lines.push(`${index + 1}. ${idea.title}${idea.angle ? `\n   ${idea.angle}` : ''}`);
      rows.push([{ text: `Write idea ${index + 1}`, callback_data: `idea:${saved.id}` }]);
    }
    const head = ai.aiMock ? `${MOCK_NOTE}\n\nPost ideas:` : 'Post ideas:';
    return send(chatId, `${head}\n\n${lines.join('\n\n')}`, rows);
  } catch (err) {
    return send(chatId, `I could not get ideas: ${err.message}`);
  }
}

async function cmdWrite(user, arg) {
  const chatId = user.telegram_id;
  if (!arg) {
    db.updateUser(chatId, { waiting: 'topic' });
    return send(chatId, 'What should the post be about? Send the topic or a rough idea.');
  }
  return createDraft(user, { title: arg.slice(0, 200), angle: '' });
}

async function cmdDraft(user, arg) {
  const chatId = user.telegram_id;
  const text = String(arg || '').trim();
  if (!text) return cmdDrafts(user);
  if (!/^\d+$/.test(text)) return send(chatId, 'Usage: /draft <id>. Send /drafts to see your saved drafts.');
  const post = db.getPost(Number(text));
  if (!post || post.telegram_id !== chatId) return send(chatId, `I could not find post #${text}. Send /drafts to see your drafts.`);
  if (editable(post)) {
    db.updatePost(post.id, { status: 'draft' });
    return sendPreview(user, db.getPost(post.id));
  }
  return send(chatId, `Post #${post.id} is ${post.status}.`);
}

async function cmdDrafts(user) {
  const chatId = user.telegram_id;
  const drafts = db.draftsFor(chatId, 10);
  if (!drafts.length) return send(chatId, 'No saved drafts. Send /ideas or /write <topic> to make one.');
  const lines = ['Saved drafts:'];
  const rows = [];
  for (const post of drafts) {
    const first = (post.content || '').split('\n').find((line) => line.trim()) || '';
    lines.push('', `#${post.id} (${post.status}) - ${post.topic || first.slice(0, 60)}`);
    rows.push([{ text: `Open #${post.id}`, callback_data: `d:${post.id}:open` }]);
  }
  return send(chatId, lines.join('\n'), rows);
}

async function cmdApprove(user, arg) {
  const chatId = user.telegram_id;
  const found = findDraft(user, arg);
  if (found.error) return send(chatId, found.error);
  const post = found.post;
  if (!editable(post)) return send(chatId, notEditable(post));
  return sendScheduleOptions(user, post);
}

async function cmdEdit(user, arg) {
  const chatId = user.telegram_id;
  const raw = String(arg || '').trim();
  const withText = raw.match(/^(\d+)\s+([\s\S]+)$/);
  const idOnly = raw.match(/^(\d+)$/);

  if (withText) {
    const found = findDraft(user, withText[1]);
    if (found.error) return send(chatId, found.error);
    const post = found.post;
    if (!editable(post)) return send(chatId, notEditable(post));
    const updated = db.updatePost(post.id, { content: withText[2].trim().slice(0, 3000), status: 'draft' });
    return sendPreview(user, updated);
  }
  if (raw && !idOnly) {
    return send(chatId, 'Usage: /edit <id> <new text>, or /edit <id> and send the new text next.');
  }
  const found = findDraft(user, idOnly ? raw : '');
  if (found.error) return send(chatId, found.error);
  const post = found.post;
  if (!editable(post)) return send(chatId, notEditable(post));
  db.updateUser(chatId, { waiting: `edit:${post.id}` });
  return send(chatId, `Send the new text for post #${post.id}.\n\n${post.content}`);
}

async function cmdRegenerate(user, arg) {
  const chatId = user.telegram_id;
  const found = findDraft(user, arg);
  if (found.error) return send(chatId, found.error);
  const post = found.post;
  if (!editable(post)) return send(chatId, notEditable(post));
  return regenerate(user, post);
}

async function cmdSchedule(user, arg) {
  const chatId = user.telegram_id;
  const raw = String(arg || '').trim();
  let idText = '';
  let timeText = raw;
  const idFirst = raw.match(/^(\d+)(?:\s+([\s\S]+))?$/);
  if (idFirst) {
    idText = idFirst[1];
    timeText = (idFirst[2] || '').trim();
  }
  const found = findDraft(user, idText);
  if (found.error) return send(chatId, found.error);
  const post = found.post;
  if (!editable(post)) return send(chatId, notEditable(post));
  if (!timeText) return sendScheduleOptions(user, post);
  const date = parseUtc(timeText);
  if (!date) return send(chatId, 'Use this format: /schedule <id> 2026-12-30 09:00 (UTC).');
  if (date.getTime() <= Date.now()) return send(chatId, 'That time is in the past. Send a future time in UTC, like 2026-12-30 09:00.');
  return schedulePost(user, post, date);
}

async function cmdHistory(user) {
  const chatId = user.telegram_id;
  const posts = db.publishedPosts(chatId, 10);
  if (!posts.length) return send(chatId, 'No published posts yet. Send /ideas or /write <topic> to make your first post.');
  const lines = ['Published posts:'];
  for (const post of posts) {
    const first = (post.content || '').split('\n').find((line) => line.trim()) || '';
    lines.push('', `#${post.id} - ${fmtUtc(post.published_at)}`, post.topic || first.slice(0, 80));
  }
  return send(chatId, lines.join('\n'));
}

function settingsKeyboard() {
  return [
    [
      { text: 'Tone', callback_data: 'set:tone' },
      { text: 'Topics', callback_data: 'set:topics' },
    ],
    [
      { text: 'Post length', callback_data: 'set:length' },
      { text: 'Goals', callback_data: 'set:goals' },
    ],
    [
      { text: 'Industry', callback_data: 'set:industry' },
      { text: 'Experience', callback_data: 'set:experience' },
    ],
    [{ text: 'Add voice sample', callback_data: 'set:sample' }],
    [{ text: 'Show profile', callback_data: 'act:profile' }],
  ];
}

async function cmdSettings(user) {
  const lines = [
    'Settings',
    '',
    `Name: ${user.name || 'not set'}`,
    `Role: ${user.role || 'not set'}`,
    `Industry: ${user.industry || 'not set'}`,
    `Experience: ${user.experience || 'not set'}`,
    `Goals: ${user.goals || 'not set'}`,
    `Topics: ${ai.topicsOf(user).join(', ') || 'not set'}`,
    `Tone: ${user.tone || 'not set'}`,
    `Post length: ${LENGTH_LABELS[user.length_pref] || 'not set'}`,
    `Voice samples: ${ai.samplesOf(user).length}`,
    '',
    'Tap what you want to change.',
  ];
  return send(user.telegram_id, lines.join('\n'), settingsKeyboard());
}

function subscriptionText(user) {
  const plan = planOf(user.plan);
  const lines = [
    'Subscription',
    '',
    `Plan: ${plan.name} - ${plan.price === 0 ? 'free' : `$${plan.price} a month`}`,
    `Posts used this month: ${user.used} of ${plan.postsPerMonth}`,
  ];
  if (user.plan !== 'free') {
    if (user.plan_expires_at) lines.push(`Active until: ${fmtDate(user.plan_expires_at)}`);
    else lines.push('Set by an admin. No expiry date.');
  }
  if (user.email) lines.push(`Billing email: ${user.email}`);
  if (plan.price > 0) lines.push('', 'Your plan includes:', ...plan.features.map((feature) => `  - ${feature}`));
  if (!payments.isConfigured()) {
    lines.push('', 'Payments are not set up on this server yet. Send /plan to compare plans.');
  } else if (user.plan === 'free') {
    lines.push('', 'Upgrade to get more posts each month.');
  }
  return lines.join('\n');
}

function subscriptionKeyboard(user) {
  if (!payments.isConfigured()) return [[{ text: 'Compare plans', callback_data: 'sub:plans' }]];
  const rows = [];
  const verb = user.plan === 'free' ? 'Upgrade to' : 'Change to';
  for (const plan of Object.values(PLANS)) {
    if (plan.price > 0 && plan.key !== user.plan) {
      rows.push([{ text: `${verb} ${plan.name} - $${plan.price}/month`, callback_data: `pay:${plan.key}` }]);
    }
  }
  if (user.plan !== 'free') rows.push([{ text: 'Cancel renewal', callback_data: 'pay:cancel' }]);
  rows.push([{ text: 'Compare plans', callback_data: 'sub:plans' }]);
  return rows;
}

async function cmdSubscription(user) {
  return send(user.telegram_id, subscriptionText(user), subscriptionKeyboard(user));
}

async function beginCheckout(user, planKey) {
  const chatId = user.telegram_id;
  const plan = PLANS[planKey];
  if (!plan || plan.price <= 0) return send(chatId, 'Send /subscription to pick a plan.');
  if (!payments.isConfigured()) return send(chatId, 'Payments are not set up on this server yet. Send /plan to compare plans.');
  if (user.plan === planKey) return send(chatId, `You are already on the ${plan.name} plan. Send /subscription to see it.`);
  if (!isEmail(user.email)) {
    db.updateUser(chatId, { waiting: `email:${planKey}` });
    return send(chatId, `I need an email for your Paystack receipt.\nSend your email to continue with ${plan.name} ($${plan.price} a month), or /cancel.`);
  }
  try {
    const { url } = await payments.startCheckout(user, planKey);
    return send(
      chatId,
      `Open this link to pay for ${plan.name} ($${plan.price} a month):\n${url}\n\nAfter you pay, come back here. I will message you when the plan is active.`,
      [[{ text: 'Open payment page', url }]],
    );
  } catch (err) {
    return send(chatId, `I could not start the payment: ${err.message}`);
  }
}

async function cmdStatus(user) {
  const chatId = user.telegram_id;
  const plan = planOf(user.plan);
  const price = plan.price === 0 ? 'free' : `$${plan.price} a month`;
  const lines = [
    `Plan: ${plan.name} (${price})${user.plan_expires_at && user.plan !== 'free' ? ` until ${fmtDate(user.plan_expires_at)}` : ''}`,
    `Posts used this month: ${user.used} of ${plan.postsPerMonth}`,
    `LinkedIn: ${user.linkedin_token ? `connected as ${user.linkedin_name || 'your account'}` : 'not connected. Send /connect.'}`,
  ];
  const scheduled = db.scheduledPostsFor(chatId);
  if (scheduled.length) {
    lines.push('', 'Scheduled:');
    for (const post of scheduled) {
      lines.push(`#${post.id} ${fmtUtc(post.scheduled_at)} - ${post.topic || 'post'}`);
    }
  } else {
    lines.push('Scheduled: nothing');
  }
  const drafts = db.draftsFor(chatId, 10);
  if (drafts.length) {
    lines.push('', `Saved drafts: ${drafts.map((post) => `#${post.id}`).join(', ')} (send /drafts to open one)`);
  }
  const failed = db.postsByStatus(chatId, 'failed');
  if (failed.length) {
    lines.push('', 'Failed:');
    for (const post of failed.slice(0, 3)) lines.push(`#${post.id} - ${post.error}`);
  }
  return send(chatId, lines.join('\n'));
}

// --- Onboarding ---

async function handleOnboarding(user, text) {
  const chatId = user.telegram_id;
  switch (user.onboard_step) {
    case 'name': {
      const name = text.slice(0, 80);
      db.updateUser(chatId, { name, onboard_step: 'role' });
      return send(chatId, `Nice to meet you, ${name}.\n\n${questionFor('role')}`);
    }
    case 'role':
      db.updateUser(chatId, { role: text.slice(0, 200), onboard_step: 'industry' });
      return send(chatId, questionFor('industry'));
    case 'industry':
      db.updateUser(chatId, { industry: text.slice(0, 120), onboard_step: 'experience' });
      return send(chatId, questionFor('experience'));
    case 'experience':
      db.updateUser(chatId, { experience: text.slice(0, 60), onboard_step: 'goals' });
      return send(chatId, questionFor('goals'));
    case 'goals':
      db.updateUser(chatId, { goals: text.slice(0, 300), onboard_step: 'topics' });
      return send(chatId, questionFor('topics'));
    case 'topics': {
      const topics = parseTopics(text);
      if (!topics.length) return send(chatId, 'Please send at least one topic, separated by commas.');
      db.updateUser(chatId, { topics: JSON.stringify(topics), onboard_step: 'tone' });
      return send(chatId, questionFor('tone'));
    }
    case 'tone':
      db.updateUser(chatId, { tone: text.slice(0, 400), onboard_step: 'length' });
      return send(chatId, questionFor('length'));
    case 'length': {
      const length = parseLength(text);
      if (!length) return send(chatId, 'Please send short, medium or long.');
      db.updateUser(chatId, { length_pref: length, onboard_step: 'samples' });
      return send(chatId, questionFor('samples'));
    }
    case 'samples': {
      const samples = ai.samplesOf(user).concat(text.slice(0, 2500)).slice(-5);
      db.updateUser(chatId, { samples: JSON.stringify(samples) });
      return send(chatId, `Saved as sample ${samples.length}. Send another past post, or /done to finish.`);
    }
    default:
      return finishOnboarding(user);
  }
}

async function finishOnboarding(user) {
  const chatId = user.telegram_id;
  db.updateUser(chatId, { onboard_step: null, waiting: null });
  const fresh = db.getUser(chatId);
  const lines = [
    `You are all set, ${fresh.name || 'there'}.`,
    '',
    `Voice samples saved: ${ai.samplesOf(fresh).length}`,
    `Post length: ${LENGTH_LABELS[fresh.length_pref] || 'medium'}`,
    '',
    'Next steps:',
    '1. Send /connect to link your LinkedIn.',
    '2. Send /ideas or /write <topic>.',
    '3. Send /settings to change your voice or topics later.',
  ];
  if (ai.aiMock) lines.push('', MOCK_NOTE);
  return send(chatId, lines.join('\n'), homeKeyboard());
}

// --- Waiting-for-text steps ---

async function handleWaiting(user, text) {
  const chatId = user.telegram_id;
  const waiting = user.waiting;

  if (waiting === 'topic') {
    db.updateUser(chatId, { waiting: null });
    return createDraft(user, { title: text.slice(0, 200), angle: '' });
  }

  const [action, ...restParts] = waiting.split(':');
  const rest = restParts.join(':');

  if (action === 'email') {
    if (!isEmail(text)) return send(chatId, 'That does not look like an email. Send a valid email, like name@example.com, or /cancel.');
    const email = text.trim().toLowerCase().slice(0, 200);
    db.updateUser(chatId, { email, waiting: null });
    return beginCheckout({ ...user, email, waiting: null }, rest);
  }

  if (action === 'set') {
    return applySetting(user, rest, text);
  }

  const post = db.getPost(Number(rest));
  if (!post || post.telegram_id !== chatId) {
    db.updateUser(chatId, { waiting: null });
    return send(chatId, 'That post is gone. Send /ideas to start again.');
  }

  if (action === 'edit') {
    db.updateUser(chatId, { waiting: null });
    const updated = db.updatePost(post.id, { content: text.slice(0, 3000), status: 'draft' });
    return sendPreview(user, updated);
  }

  if (action === 'refine') {
    db.updateUser(chatId, { waiting: null });
    await send(chatId, 'Reworking your draft...');
    try {
      const content = await ai.refinePost(user, post.content, text);
      const updated = db.updatePost(post.id, { content, status: 'draft', feedback: text.slice(0, 300) });
      return sendPreview(user, updated);
    } catch (err) {
      return send(chatId, `I could not change the draft: ${err.message}`);
    }
  }

  if (action === 'schedule') {
    const date = parseUtc(text);
    if (!date) return send(chatId, 'Use this format: 2026-12-30 09:00 (UTC).');
    if (date.getTime() <= Date.now()) {
      return send(chatId, 'That time is in the past. Send a future time in UTC, like 2026-12-30 09:00.');
    }
    return schedulePost(user, post, date);
  }

  db.updateUser(chatId, { waiting: null });
  return send(chatId, 'Okay. Send /help to see commands.');
}

// Saves one setting from /settings.
async function applySetting(user, field, text) {
  const chatId = user.telegram_id;
  switch (field) {
    case 'name':
      db.updateUser(chatId, { name: text.slice(0, 80), waiting: null });
      return send(chatId, `Name saved: ${text.slice(0, 80)}.`);
    case 'role':
      db.updateUser(chatId, { role: text.slice(0, 200), waiting: null });
      return send(chatId, 'Role saved.');
    case 'industry':
      db.updateUser(chatId, { industry: text.slice(0, 120), waiting: null });
      return send(chatId, 'Industry saved.');
    case 'experience':
      db.updateUser(chatId, { experience: text.slice(0, 60), waiting: null });
      return send(chatId, 'Experience saved.');
    case 'goals':
      db.updateUser(chatId, { goals: text.slice(0, 300), waiting: null });
      return send(chatId, 'Goals saved.');
    case 'tone':
      db.updateUser(chatId, { tone: text.slice(0, 400), waiting: null });
      return send(chatId, 'Tone saved.');
    case 'topics': {
      const topics = parseTopics(text);
      if (!topics.length) {
        db.updateUser(chatId, { waiting: 'set:topics' });
        return send(chatId, 'Please send at least one topic, separated by commas.');
      }
      db.updateUser(chatId, { topics: JSON.stringify(topics), waiting: null });
      return send(chatId, `Topics saved: ${topics.join(', ')}.\n\nSend /ideas to get ideas, or /settings to change more.`);
    }
    case 'length': {
      const length = parseLength(text);
      if (!length) {
        db.updateUser(chatId, { waiting: 'set:length' });
        return send(chatId, 'Please send short, medium or long.');
      }
      db.updateUser(chatId, { length_pref: length, waiting: null });
      return send(chatId, `Post length saved: ${LENGTH_LABELS[length]}.`);
    }
    case 'sample': {
      const samples = ai.samplesOf(user).concat(text.slice(0, 2500)).slice(-5);
      db.updateUser(chatId, { samples: JSON.stringify(samples), waiting: null });
      return send(chatId, `Voice sample saved. You now have ${samples.length}. Send another, or /settings to change more.`);
    }
    default:
      db.updateUser(chatId, { waiting: null });
      return send(chatId, 'Send /settings to pick a setting.');
  }
}

// --- Drafts ---

async function createDraft(user, idea) {
  const chatId = user.telegram_id;
  const plan = planOf(user.plan);
  if (user.used >= plan.postsPerMonth) return send(chatId, quotaText(plan));
  try {
    const content = await ai.writePost(user, idea);
    const post = db.createPost({ telegramId: chatId, topic: idea.title, content });
    db.updateUser(chatId, { used: user.used + 1 });
    return sendPreview(user, post);
  } catch (err) {
    return send(chatId, `I could not write the post: ${err.message}`);
  }
}

async function regenerate(user, post) {
  const chatId = user.telegram_id;
  await send(chatId, 'Rewriting...');
  try {
    const content = await ai.writePost(user, { title: post.topic || 'my work', angle: '' });
    return sendPreview(user, db.updatePost(post.id, { content, status: 'draft' }));
  } catch (err) {
    return send(chatId, `I could not rewrite it: ${err.message}`);
  }
}

async function sendPreview(user, post) {
  const head = ai.aiMock ? `${MOCK_NOTE}\n\nDraft preview (#${post.id}):` : `Draft preview (#${post.id}):`;
  const id = post.id;
  const keyboard = [
    [{ text: 'Approve and schedule', callback_data: `d:${id}:ok` }],
    [
      { text: 'Post now', callback_data: `d:${id}:now` },
      { text: 'Edit text', callback_data: `d:${id}:edit` },
    ],
    [
      { text: 'Ask AI to change', callback_data: `d:${id}:refine` },
      { text: 'Regenerate', callback_data: `d:${id}:regen` },
    ],
    [{ text: 'Skip', callback_data: `d:${id}:skip` }],
  ];
  return send(user.telegram_id, `${head}\n\n${post.content}`, keyboard);
}

async function sendScheduleOptions(user, post) {
  const id = post.id;
  const keyboard = [
    [
      { text: 'In 1 hour', callback_data: `s:${id}:1h` },
      { text: 'Tomorrow 9:00', callback_data: `s:${id}:tom9` },
    ],
    [
      { text: 'Post now', callback_data: `s:${id}:now` },
      { text: 'Custom time', callback_data: `s:${id}:custom` },
    ],
    [{ text: 'Back', callback_data: `s:${id}:back` }],
  ];
  return send(user.telegram_id, `Post #${id} approved. When should it go out? Times are UTC.`, keyboard);
}

async function schedulePost(user, post, date) {
  const chatId = user.telegram_id;
  const iso = date.toISOString();
  db.updateUser(chatId, { waiting: null });
  const fresh = db.getPost(post.id);
  if (fresh.status === 'published' || fresh.status === 'scheduled') return send(chatId, 'That post is already set to go out.');
  db.updatePost(post.id, { status: 'scheduled', scheduled_at: iso, error: null, approved_at: new Date().toISOString() });
  const now = new Date();
  const lines = [iso <= now.toISOString() ? 'Publishing now...' : `Scheduled for ${fmtUtc(iso)}.`];
  if (!user.linkedin_token) {
    lines.push('', 'Note: your LinkedIn is not connected yet. Send /connect before then, or I cannot publish it.');
  }
  return send(chatId, lines.join('\n'));
}

// --- Inline button actions ---

async function onCallback(query) {
  const chatId = query.message?.chat?.id;
  if (!chatId) return;
  let user = db.getOrCreateUser(chatId);
  if (payments.checkExpiry(user)) user = db.getUser(chatId);
  try {
    await answerCallback(query.id);
  } catch {
    // Answering is optional.
  }
  const [tag, a, b] = String(query.data || '').split(':');

  if (tag === 'act') {
    switch (a) {
      case 'ideas':
        return cmdIdeas(user);
      case 'write':
        return cmdWrite(user, '');
      case 'profile':
        return send(chatId, profileText(user), [[{ text: 'Edit settings', callback_data: 'act:settings' }]]);
      case 'settings':
        return cmdSettings(user);
      case 'help':
        return send(chatId, HELP);
      default:
        return;
    }
  }

  if (tag === 'sub') return send(chatId, plansText());

  if (tag === 'set') {
    if (!SET_QUESTIONS[a]) return send(chatId, 'Send /settings to pick a setting.');
    if (user.onboard_step) return send(chatId, `Finish setup first. ${questionFor(user.onboard_step)}`);
    db.updateUser(chatId, { waiting: `set:${a}` });
    return send(chatId, SET_QUESTIONS[a]);
  }

  if (tag === 'pay') {
    if (a === 'cancel') {
      return send(
        chatId,
        `Cancel your ${planOf(user.plan).name} plan?\nPayments stop and you go back to the Free plan at once.`,
        [
          [{ text: 'Yes, cancel renewal', callback_data: 'pay:cancelyes' }],
          [{ text: 'Keep my plan', callback_data: 'pay:cancelno' }],
        ],
      );
    }
    if (a === 'cancelyes') {
      if (!payments.isConfigured()) return send(chatId, 'Payments are not set up on this server.');
      if (user.plan === 'free') return send(chatId, 'You are already on the Free plan.');
      try {
        await payments.cancelSubscription(user);
        return send(chatId, 'Your paid plan is cancelled. You are on the Free plan now. Send /subscription to upgrade again.');
      } catch (err) {
        return send(chatId, `I could not cancel it: ${err.message}`);
      }
    }
    if (a === 'cancelno') return send(chatId, 'Okay. Your plan stays the same.');
    return beginCheckout(user, a);
  }

  if (tag === 'li') {
    if (a === 'off') {
      return send(chatId, 'Disconnect your LinkedIn account from Vynqo? Scheduled posts will fail until you connect again.', [
        [{ text: 'Yes, disconnect', callback_data: 'li:offyes' }],
        [{ text: 'Cancel', callback_data: 'li:offno' }],
      ]);
    }
    if (a === 'offyes') {
      db.updateUser(chatId, { linkedin_token: null, linkedin_person_id: null, linkedin_name: null, linkedin_expires_at: null });
      return send(chatId, 'LinkedIn is disconnected. Send /connect to link it again.');
    }
    if (a === 'offno') return send(chatId, 'Okay. Nothing changed.');
  }

  if (user.onboard_step) {
    return send(chatId, `Finish setup first. ${questionFor(user.onboard_step)}`);
  }

  if (tag === 'idea') {
    const idea = db.getIdea(Number(a));
    if (!idea || idea.telegram_id !== chatId) return send(chatId, 'That idea is gone. Send /ideas to get new ones.');
    return createDraft(user, { title: idea.title, angle: idea.angle || '' });
  }

  if (tag === 'd') {
    const post = db.getPost(Number(a));
    if (!post || post.telegram_id !== chatId) return send(chatId, 'That post is gone.');
    if (post.status === 'published' || post.status === 'scheduled') {
      return send(chatId, 'That post is already set to go out.');
    }
    switch (b) {
      case 'open':
        return sendPreview(user, post);
      case 'ok':
        return sendScheduleOptions(user, post);
      case 'now':
        await schedulePost(user, post, new Date());
        return tick();
      case 'edit':
        db.updateUser(chatId, { waiting: `edit:${post.id}` });
        return send(chatId, 'Send the new text for this post.');
      case 'refine':
        db.updateUser(chatId, { waiting: `refine:${post.id}` });
        return send(chatId, 'What should I change? For example: "make it shorter" or "add a short story".');
      case 'regen':
        return regenerate(user, post);
      case 'skip':
        db.updatePost(post.id, { status: 'skipped' });
        return send(chatId, 'Skipped and saved. Send /drafts to open it again, or /ideas for more.');
      default:
        return;
    }
  }

  if (tag === 's') {
    const post = db.getPost(Number(a));
    if (!post || post.telegram_id !== chatId) return send(chatId, 'That post is gone.');
    if (post.status === 'published' || post.status === 'scheduled') {
      return send(chatId, 'That post is already set to go out.');
    }
    switch (b) {
      case 'now':
        await schedulePost(user, post, new Date());
        return tick();
      case '1h':
        return schedulePost(user, post, new Date(Date.now() + 3600_000));
      case 'tom9': {
        const date = new Date();
        date.setUTCDate(date.getUTCDate() + 1);
        date.setUTCHours(9, 0, 0, 0);
        return schedulePost(user, post, date);
      }
      case 'custom':
        db.updateUser(chatId, { waiting: `schedule:${post.id}` });
        return send(chatId, 'Send the date and time in UTC, like this:\n2026-12-30 09:00');
      case 'back':
        return sendPreview(user, post);
      default:
        return;
    }
  }
}

// --- Bot startup ---

export async function startBot(signal) {
  const controller = new AbortController();
  signal.addEventListener('abort', () => controller.abort());
  console.log('Vynqo bot is polling Telegram...');
  await poll(handleUpdate, controller.signal).catch((err) => logError('bot polling', err));
}
