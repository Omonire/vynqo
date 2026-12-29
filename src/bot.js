import { config } from './config.js';
import * as db from './db.js';
import { PLANS, planOf } from './plans.js';
import * as ai from './ai.js';
import * as linkedin from './linkedin.js';
import { sendMessage, answerCallback, poll } from './telegram.js';
import { tick } from './scheduler.js';

const MOCK_NOTE = 'Note: mock AI is on. Add AI_API_KEY to .env for real drafts.';

const HELP = [
  'Commands:',
  '/ideas - get 3 post ideas',
  '/write <topic> - write a post about a topic',
  '/draft <id> - show a saved draft again',
  '/connect - link your LinkedIn account',
  '/status - plan, usage and scheduled posts',
  '/plan - compare plans',
  '/upgrade - change plan',
  '/cancel - stop the current step',
  '/help - this list',
].join('\n');

function send(chatId, text, keyboard) {
  return sendMessage(chatId, text, keyboard).catch((err) => console.error('Send failed:', err.message));
}

const fmtUtc = (iso) => `${new Date(iso).toISOString().slice(0, 16).replace('T', ' ')} UTC`;

function questionFor(step) {
  switch (step) {
    case 'name':
      return "Hi, I'm Vynqo. I write LinkedIn posts in your voice.\n\nFirst, what is your name?";
    case 'role':
      return 'What do you do? Send your role or business in a few words.';
    case 'topics':
      return 'Which topics do you want to post about? Send 2 to 5, separated by commas.';
    case 'tone':
      return 'How should your posts sound? For example: direct, warm, a little funny.';
    case 'samples':
      return 'Paste 1 to 3 of your past LinkedIn posts. I will learn your voice from them.\nSend /skip if you have none.';
    default:
      return '';
  }
}

function plansText() {
  const lines = ['Vynqo plans:'];
  for (const plan of Object.values(PLANS)) {
    const price = plan.price === 0 ? '$0' : `$${plan.price} a month`;
    lines.push('', `${plan.name} - ${price}`, ...plan.features.map((feature) => `  - ${feature}`));
  }
  lines.push('', 'Payments are not connected yet in this build.');
  return lines.join('\n');
}

function quotaText(user, plan) {
  return [
    `You used all ${plan.postsPerMonth} posts on the ${plan.name} plan this month.`,
    '',
    `Pro is $4.99 a month for up to ${PLANS.pro.postsPerMonth} posts.`,
    `Pro Plus (Elite) is $9.99 a month for up to ${PLANS.elite.postsPerMonth} posts.`,
    'Send /plan to compare. Payments are not connected yet in this build.',
  ].join('\n');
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
  const user = db.getOrCreateUser(chatId);
  if (text.startsWith('/')) return handleCommand(user, text);
  if (user.waiting) return handleWaiting(user, text);
  if (user.onboard_step) return handleOnboarding(user, text);
  return send(chatId, 'Send /ideas to get post ideas, or /write <topic>. Send /help for all commands.');
}

// --- Commands ---

async function handleCommand(user, text) {
  const chatId = user.telegram_id;
  const [rawCmd, ...rest] = text.split(/\s+/);
  const cmd = rawCmd.toLowerCase().split('@')[0];
  const arg = rest.join(' ').trim();

  if (cmd === '/start') {
    if (user.onboard_step) return send(chatId, questionFor(user.onboard_step));
    return send(chatId, `Welcome back, ${user.name || 'there'}. Send /ideas or /write <topic>. Send /help for all commands.`);
  }
  if (cmd === '/skip' && user.onboard_step === 'samples') return finishOnboarding(user);
  if (cmd === '/done') {
    if (user.onboard_step === 'samples') return finishOnboarding(user);
    return send(chatId, 'Nothing to finish.');
  }
  if (cmd === '/skip') {
    if (user.onboard_step) return send(chatId, questionFor(user.onboard_step));
    return send(chatId, 'Nothing to skip.');
  }
  if (cmd === '/cancel') {
    if (!user.waiting) return send(chatId, 'Nothing to cancel.');
    db.updateUser(chatId, { waiting: null });
    return send(chatId, 'Cancelled.');
  }
  if (cmd === '/help') return send(chatId, HELP);
  if (cmd === '/plan') return send(chatId, plansText());
  if (cmd === '/upgrade') {
    return send(chatId, 'Payments are not connected yet in this build. Send /plan to compare plans.');
  }
  if (cmd === '/connect') return cmdConnect(user);
  if (cmd === '/setplan') return cmdSetPlan(user, arg);

  // Everything below needs a finished profile.
  if (user.onboard_step) return send(chatId, questionFor(user.onboard_step));

  switch (cmd) {
    case '/ideas':
      return cmdIdeas(user);
    case '/write':
      return cmdWrite(user, arg);
    case '/status':
      return cmdStatus(user);
    case '/draft':
      return cmdDraft(user, arg);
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
  return send(
    chatId,
    `Open this link to connect your LinkedIn account:\n${linkedin.connectUrl(chatId)}\n\nAfter you approve, come back here and send /status.`,
  );
}

async function cmdSetPlan(user, arg) {
  const chatId = user.telegram_id;
  if (!config.adminIds.includes(String(chatId))) return send(chatId, 'Only admins can use /setplan.');
  const [id, key] = arg.split(/\s+/);
  if (!id || !/^\d+$/.test(id) || !PLANS[key]) {
    return send(chatId, 'Usage: /setplan <telegram_id> <free|pro|elite>');
  }
  const target = db.getOrCreateUser(Number(id));
  db.updateUser(target.telegram_id, { plan: key });
  return send(chatId, `Plan for ${id} is now ${PLANS[key].name}.`);
}

async function cmdIdeas(user) {
  const chatId = user.telegram_id;
  const plan = planOf(user.plan);
  if (user.used >= plan.postsPerMonth) return send(chatId, quotaText(user, plan));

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
  const post = /^\d+$/.test(arg) ? db.getPost(Number(arg)) : null;
  if (!post || post.telegram_id !== chatId) return send(chatId, 'Usage: /draft <id>. Send /status to see your drafts.');
  if (post.status === 'draft' || post.status === 'skipped') {
    db.updatePost(post.id, { status: 'draft' });
    return sendPreview(user, db.getPost(post.id));
  }
  return send(chatId, `Post #${post.id} is ${post.status}.`);
}

async function cmdStatus(user) {
  const chatId = user.telegram_id;
  const plan = planOf(user.plan);
  const price = plan.price === 0 ? 'free' : `$${plan.price} a month`;
  const lines = [
    `Plan: ${plan.name} (${price})`,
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
  const drafts = db.postsByStatus(chatId, 'draft');
  if (drafts.length) {
    lines.push('', `Drafts waiting for you: ${drafts.map((post) => `#${post.id}`).join(', ')} (send /draft <id> to open one)`);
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
      db.updateUser(chatId, { role: text.slice(0, 200), onboard_step: 'topics' });
      return send(chatId, questionFor('topics'));
    case 'topics': {
      const topics = text.split(/[,\n;]/).map((item) => item.trim()).filter(Boolean).slice(0, 5);
      if (!topics.length) return send(chatId, 'Please send at least one topic, separated by commas.');
      db.updateUser(chatId, { topics: JSON.stringify(topics), onboard_step: 'tone' });
      return send(chatId, questionFor('tone'));
    }
    case 'tone':
      db.updateUser(chatId, { tone: text.slice(0, 400), onboard_step: 'samples' });
      return send(chatId, questionFor('samples'));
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
  const sampleCount = ai.samplesOf(user).length;
  const lines = [
    `You are all set, ${user.name || 'there'}.`,
    '',
    `Voice samples saved: ${sampleCount}`,
    '',
    'Next steps:',
    '1. Send /connect to link your LinkedIn.',
    '2. Send /ideas or /write <topic>.',
  ];
  if (ai.aiMock) lines.push('', MOCK_NOTE);
  return send(chatId, lines.join('\n'));
}

// --- Waiting-for-text steps ---

async function handleWaiting(user, text) {
  const chatId = user.telegram_id;
  const waiting = user.waiting;

  if (waiting === 'topic') {
    db.updateUser(chatId, { waiting: null });
    return createDraft(user, { title: text.slice(0, 200), angle: '' });
  }

  const [action, rawId] = waiting.split(':');
  const post = db.getPost(Number(rawId));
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
      const updated = db.updatePost(post.id, { content, status: 'draft' });
      return sendPreview(user, updated);
    } catch (err) {
      return send(chatId, `I could not change the draft: ${err.message}`);
    }
  }

  if (action === 'schedule') {
    const match = text.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/);
    const date = match
      ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5])))
      : null;
    if (!date || Number.isNaN(date.getTime())) {
      return send(chatId, 'Use this format: 2026-12-30 09:00 (UTC).');
    }
    if (date.getTime() <= Date.now()) {
      return send(chatId, 'That time is in the past. Send a future time in UTC, like 2026-12-30 09:00.');
    }
    return schedulePost(user, post, date);
  }

  db.updateUser(chatId, { waiting: null });
  return send(chatId, 'Okay. Send /help to see commands.');
}

// --- Drafts ---

async function createDraft(user, idea) {
  const chatId = user.telegram_id;
  const plan = planOf(user.plan);
  if (user.used >= plan.postsPerMonth) return send(chatId, quotaText(user, plan));
  try {
    const content = await ai.writePost(user, idea);
    const post = db.createPost({ telegramId: chatId, topic: idea.title, content });
    db.updateUser(chatId, { used: user.used + 1 });
    return sendPreview(user, post);
  } catch (err) {
    return send(chatId, `I could not write the post: ${err.message}`);
  }
}

async function sendPreview(user, post) {
  const head = ai.aiMock ? `${MOCK_NOTE}\n\nDraft preview:` : 'Draft preview:';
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
      { text: 'Custom time', callback_data: `s:${id}:custom` },
      { text: 'Back', callback_data: `s:${id}:back` },
    ],
  ];
  return send(user.telegram_id, 'When should this post go out? Times are UTC.', keyboard);
}

async function schedulePost(user, post, date) {
  const chatId = user.telegram_id;
  const iso = date.toISOString();
  db.updatePost(post.id, { status: 'scheduled', scheduled_at: iso, error: null });
  db.updateUser(chatId, { waiting: null });
  const lines = [`Scheduled for ${fmtUtc(iso)}.`];
  if (!user.linkedin_token) {
    lines.push('', 'Note: your LinkedIn is not connected yet. Send /connect before then, or I cannot publish it.');
  }
  return send(chatId, lines.join('\n'));
}

// --- Inline button actions ---

async function onCallback(query) {
  const chatId = query.message?.chat?.id;
  if (!chatId) return;
  const user = db.getOrCreateUser(chatId);
  try {
    await answerCallback(query.id);
  } catch {
    // Answering is optional.
  }
  const [tag, a, b] = String(query.data || '').split(':');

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
      case 'ok':
        return sendScheduleOptions(user, post);
      case 'now':
        return schedulePost(user, post, new Date()).then(() => tick());
      case 'edit':
        db.updateUser(chatId, { waiting: `edit:${post.id}` });
        return send(chatId, 'Send the new text for this post.');
      case 'refine':
        db.updateUser(chatId, { waiting: `refine:${post.id}` });
        return send(chatId, 'What should I change? For example: "make it shorter" or "add a short story".');
      case 'regen': {
        await send(chatId, 'Rewriting...');
        try {
          const content = await ai.writePost(user, { title: post.topic || 'my work', angle: '' });
          return sendPreview(user, db.updatePost(post.id, { content, status: 'draft' }));
        } catch (err) {
          return send(chatId, `I could not rewrite it: ${err.message}`);
        }
      }
      case 'skip':
        db.updatePost(post.id, { status: 'skipped' });
        return send(chatId, 'Skipped. Send /ideas for more.');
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
  await poll(handleUpdate, controller.signal);
}
