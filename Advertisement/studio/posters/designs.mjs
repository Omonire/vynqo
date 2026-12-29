// The 20 Vynqo publicity posters. Each entry draws only the middle of the poster;
// svg-kit adds the background, header and footer.
import { C, T, R, Line, Circle, mark, pill, tick, eyebrow, smallDot } from './svg-kit.mjs';

const mono = { family: 'mono' };
const sora = { family: 'display' };
const body = { family: 'body' };

function checkRow(x, y, text, p, o = {}) {
  const { size = 31, color = p.soft, r = 13, gap = 46, weight = 500 } = o;
  return `${tick(x, y - size * 0.34, r, p.tickBg, p.tickFg)}${T(x + gap, y, text, { size, weight, fill: color, family: 'body' })}`;
}

export const DESIGNS = [
  // 01 — Launch hero
  {
    n: 1,
    slug: 'hero',
    title: 'LinkedIn posts in your voice. Approved from Telegram.',
    tone: 'dark',
    body: (p) => `
${Circle(1010, 90, 300, { stroke: C.volt500, opacity: 0.22 })}
${Circle(1010, 90, 420, { stroke: C.volt500, opacity: 0.12, dash: '4 14' })}
${Circle(1010, 90, 560, { stroke: C.violet400, opacity: 0.16 })}
${eyebrow(80, 245, 'AI LinkedIn ghostwriter', C.volt400)}
${T(74, 412, 'LinkedIn posts', { size: 112, weight: 800, ls: -0.05, fill: p.text })}
${T(74, 528, 'in your voice.', { size: 112, weight: 800, ls: -0.05, fill: C.volt500 })}
${T(74, 664, 'Approved from', { size: 96, weight: 700, ls: -0.04, fill: p.text })}
${T(74, 766, 'Telegram.', { size: 96, weight: 700, ls: -0.04, fill: p.text })}
${T(80, 856, 'Vynqo drafts your posts in your voice.\nYou approve them in Telegram.\nIt publishes to LinkedIn on time.', { size: 32, weight: 500, fill: p.muted, family: 'body', lh: 1.5 })}
${pill({ x: 76, y: 1004, w: 470, h: 88, label: 'Start on Telegram →', fill: C.volt500, color: C.ink950, size: 29 })}
`,
  },

  // 02 — Telegram chat mock
  {
    n: 2,
    slug: 'telegram',
    title: 'Approve a post from Telegram.',
    tone: 'dusk',
    body: (p) => `
${eyebrow(80, 225, 'Preview and approval', C.volt400)}
${T(76, 336, 'Approve a post', { size: 92, weight: 800, ls: -0.045, fill: p.text })}
${T(76, 436, 'from Telegram.', { size: 92, weight: 800, ls: -0.045, fill: C.volt500 })}
${R(110, 480, 860, 640, { fill: C.ink800, rx: 44, stroke: C.ink600, sw: 2 })}
${mark(154, 514, 58)}
${T(230, 546, 'Vynqo', { size: 36, weight: 700, fill: p.text })}
${T(230, 576, 'bot', { size: 23, weight: 600, fill: C.volt500, family: 'body' })}
${Line(154, 600, 926, 600, { stroke: p.line, sw: 1.5 })}
${R(154, 620, 772, 286, { fill: C.ink700, rx: 28 })}
${T(190, 664, 'DRAFT PREVIEW', { size: 20, weight: 600, fill: C.volt400, family: 'mono', ls: 0.12 })}
${T(190, 718, "I stopped writing for the algorithm.\nI started writing for one person:\nthe junior I was five years ago.\nOne idea. A short first line. A real\nquestion at the end.", { size: 28, weight: 500, fill: '#E6E8F2', family: 'body', lh: 1.52 })}
${pill({ x: 154, y: 926, w: 772, h: 66, label: 'Approve and schedule', fill: C.volt500, color: C.ink950, size: 28 })}
${pill({ x: 154, y: 1008, w: 248, h: 56, label: 'Post now', fill: C.ink700, color: p.soft, size: 23, weight: 600, stroke: C.ink500, sw: 1.5 })}
${pill({ x: 415, y: 1008, w: 248, h: 56, label: 'Edit text', fill: C.ink700, color: p.soft, size: 23, weight: 600, stroke: C.ink500, sw: 1.5 })}
${pill({ x: 676, y: 1008, w: 250, h: 56, label: 'Ask AI', fill: C.ink700, color: p.soft, size: 23, weight: 600, stroke: C.ink500, sw: 1.5 })}
${T(540, 1180, 'Draft → your tap → published.', { size: 29, weight: 600, fill: p.muted, anchor: 'middle', family: 'body' })}
`,
  },

  // 03 — Voice learning (paper)
  {
    n: 3,
    slug: 'voice',
    title: 'It writes like you.',
    tone: 'paper',
    body: (p) => `
${eyebrow(80, 222, 'Voice learning', C.ink700, C.violet600)}
${T(74, 392, 'It writes', { size: 132, weight: 800, ls: -0.05, fill: p.text })}
${R(66, 414, 540, 126, { fill: C.volt500, rx: 18 })}
${T(74, 518, 'like you.', { size: 132, weight: 800, ls: -0.05, fill: C.ink950 })}
${[26, 52, 86, 46, 118, 72, 156, 98, 62, 124, 174, 94, 60, 136, 78, 48, 110, 158, 86, 54, 120, 72, 42, 98, 64, 34].map((h, i) => `<rect x="${650 + i * 13.6}" y="${478 - h / 2}" width="8" height="${h}" rx="4" fill="${[C.ink900, C.ink900, C.violet500, C.ink900, C.volt600][i % 5]}"/>`).join('')}
${pill({ x: 650, y: 600, w: 250, h: 50, label: 'VOICE SAVED', fill: C.ink900, color: C.volt400, size: 19, family: 'mono', ls: 0.08 })}
${T(80, 760, 'Paste one to three past posts.\nVynqo learns your rhythm, tone\nand habits. Then it writes as you.', { size: 36, weight: 500, fill: p.soft, family: 'body', lh: 1.5 })}
${R(76, 952, 928, 226, { fill: C.paper100, rx: 28, stroke: C.paper200, sw: 2 })}
${T(116, 1004, 'SAMPLE 01 · SAVED TO YOUR VOICE', { size: 20, weight: 700, fill: C.violet700, family: 'mono', ls: 0.1 })}
${T(116, 1064, 'The best progress did not come from one big move.\nIt came from small habits, repeated on normal days.', { size: 31, weight: 600, fill: C.ink900, lh: 1.55 })}
`,
  },

  // 04 — Ideas (volt)
  {
    n: 4,
    slug: 'ideas',
    title: 'Stuck? Send /ideas.',
    tone: 'volt',
    body: (p) => `
${Circle(1000, 150, 190, { stroke: C.ink950, opacity: 0.1 })}
${Circle(1000, 150, 300, { stroke: C.ink950, opacity: 0.08 })}
${eyebrow(80, 222, 'Post ideas', C.ink950)}
${T(76, 392, 'Stuck?', { size: 130, weight: 800, ls: -0.05, fill: C.ink950 })}
${T(76, 520, 'Send /ideas.', { size: 116, weight: 800, ls: -0.045, fill: C.ink950 })}
${[
  ['01', 'One lesson from my last launch', 'What you expected, what happened, what changed.', 'Write idea 1'],
  ['02', 'The habit that changed my work', 'One small habit, repeated on normal days.', 'Write idea 2'],
  ['03', 'A mistake I will not repeat', 'Tell the story, then the fix you use now.', 'Write idea 3'],
].map(([num, title, angle, cta], i) => {
  const y = 600 + i * 180;
  return `${R(76, y, 928, 156, { fill: C.ink950, rx: 30 })}
${T(114, y + 60, num, { size: 28, weight: 600, fill: C.volt400, family: 'mono', ls: 0.04 })}
${T(184, y + 58, title, { size: 34, weight: 700, fill: C.paper, ls: -0.025 })}
${T(184, y + 104, angle, { size: 26, weight: 500, fill: C.muted, family: 'body' })}
${pill({ x: 836, y: y + 46, w: 138, h: 46, label: cta.replace('Write idea ', 'Idea '), fill: C.volt500, color: C.ink950, size: 21 })}
`;
}).join('\n')}
${T(540, 1180, 'Three fresh angles from your topics and your voice.', { size: 28, weight: 600, fill: C.ink950, anchor: 'middle', family: 'body' })}
`,
  },

  // 05 — Command list
  {
    n: 5,
    slug: 'commands',
    title: 'Your whole LinkedIn workflow. One chat.',
    tone: 'dark',
    body: (p) => `
${eyebrow(80, 222, 'Telegram commands', C.volt400)}
${T(76, 356, 'Your whole', { size: 92, weight: 800, ls: -0.045, fill: p.text })}
${T(76, 460, 'LinkedIn workflow.', { size: 92, weight: 800, ls: -0.045, fill: p.text })}
${T(76, 564, 'One chat.', { size: 92, weight: 800, ls: -0.045, fill: C.volt500 })}
${[
  ['/start', 'Set up your voice'],
  ['/ideas', 'Get 3 post ideas'],
  ['/write <topic>', 'Draft a post about anything'],
  ['/connect', 'Link your LinkedIn'],
  ['/status', 'Plan, usage and queue'],
  ['/plan', 'Compare plans and limits'],
].map(([cmd, desc], i) => {
  const y = 648 + i * 84;
  return `${R(76, y, 264, 54, { fill: C.ink800, rx: 16, stroke: C.ink600, sw: 1.5 })}
${T(102, y + 36, cmd, { size: 25, weight: 600, fill: C.volt400, family: 'mono' })}
${T(376, y + 36, desc, { size: 30, weight: 500, fill: p.soft, family: 'body' })}
${Line(76, y + 68, 1004, y + 68, { stroke: p.line, sw: 1.5, opacity: 0.6 })}`;
}).join('\n')}
`,
  },

  // 06 — Free plan (paper)
  {
    n: 6,
    slug: 'free-plan',
    title: 'Free. Three posts a month.',
    tone: 'paper',
    body: (p) => `
${eyebrow(80, 222, 'Free plan', C.ink700, C.violet600)}
${T(74, 366, 'Three posts,', { size: 108, weight: 800, ls: -0.045, fill: p.text })}
${T(74, 480, 'every month.', { size: 108, weight: 800, ls: -0.045, fill: p.text })}
${pill({ x: 76, y: 530, w: 220, h: 74, label: 'Free.', fill: C.volt500, color: C.ink950, size: 44, weight: 800, family: 'display' })}
${R(76, 668, 340, 326, { fill: C.volt500, rx: 60 })}
${T(246, 920, '3', { size: 300, weight: 800, fill: C.ink950, anchor: 'middle', ls: -0.05 })}
${checkRow(468, 724, 'No card needed', p, { size: 34 })}
${checkRow(468, 800, 'Real drafts in your voice', p, { size: 34 })}
${checkRow(468, 876, 'Approve, schedule and post', p, { size: 34 })}
${checkRow(468, 952, 'Works with your LinkedIn', p, { size: 34, color: p.muted })}
${pill({ x: 76, y: 1058, w: 480, h: 86, label: 'Start free on Telegram →', fill: C.ink950, color: C.paper, size: 28 })}
`,
  },

  // 07 — Pro plan (dark)
  {
    n: 7,
    slug: 'pro-plan',
    title: 'Pro. $4.99 a month. 30 posts.',
    tone: 'dark',
    body: (p) => `
${Circle(1000, 230, 250, { stroke: C.volt500, opacity: 0.14 })}
${Circle(1000, 230, 380, { stroke: C.volt500, opacity: 0.08, dash: '4 14' })}
${pill({ x: 76, y: 212, w: 260, h: 50, label: 'MOST POPULAR', fill: C.volt500, color: C.ink950, size: 20, family: 'mono', ls: 0.08 })}
${T(72, 448, 'Pro', { size: 176, weight: 800, ls: -0.05, fill: p.text })}
${T(76, 622, '$4.99', { size: 150, weight: 800, ls: -0.05, fill: C.volt500 })}
${T(590, 622, '/ month', { size: 44, weight: 600, fill: p.muted, family: 'body' })}
${R(76, 692, 928, 326, { fill: C.ink800, rx: 36, stroke: C.volt600, sw: 2 })}
${T(124, 782, '30 posts a month', { size: 58, weight: 700, ls: -0.03, fill: p.text })}
${checkRow(126, 852, 'Full voice learning, ideas and AI refinement', p)}
${checkRow(126, 906, 'Scheduling and auto-publishing to LinkedIn', p)}
${checkRow(126, 960, 'Preview and approval in Telegram', p)}
${pill({ x: 76, y: 1078, w: 470, h: 86, label: 'Get Pro on Telegram →', fill: C.volt500, color: C.ink950, size: 28 })}
`,
  },

  // 08 — Elite plan (violet)
  {
    n: 8,
    slug: 'elite-plan',
    title: 'Pro Plus (Elite). $9.99 a month. 120 posts.',
    tone: 'violet',
    body: (p) => `
${Circle(1010, 120, 230, { stroke: C.violet300, opacity: 0.3 })}
${Circle(1010, 120, 360, { stroke: C.violet300, opacity: 0.16, dash: '4 14' })}
${eyebrow(80, 222, 'Pro Plus · Elite tier', C.violet300, C.volt500)}
${T(76, 360, 'Pro Plus', { size: 66, weight: 600, ls: -0.03, fill: C.violet300 })}
${T(72, 566, 'Elite.', { size: 230, weight: 800, ls: -0.055, fill: p.text })}
${T(76, 706, '$9.99', { size: 138, weight: 800, ls: -0.05, fill: C.volt500 })}
${T(520, 706, '/ month', { size: 42, weight: 600, fill: p.soft, family: 'body' })}
${R(76, 758, 928, 312, { fill: p.panel, rx: 36, stroke: p.panelBorder, sw: 2 })}
${T(124, 842, '120 posts a month', { size: 58, weight: 700, ls: -0.03, fill: p.text })}
${checkRow(126, 908, 'Everything in Pro', p)}
${checkRow(126, 960, 'All new features as they ship', p)}
${checkRow(126, 1012, 'Trend intelligence and growth insights', p)}
${pill({ x: 76, y: 1098, w: 520, h: 86, label: 'Get Elite on Telegram →', fill: C.volt500, color: C.ink950, size: 28 })}
`,
  },

  // 09 — Scheduling (dark)
  {
    n: 9,
    slug: 'schedule',
    title: 'Schedule it. Forget it.',
    tone: 'dark',
    body: (p) => `
${eyebrow(80, 222, 'Scheduling in UTC', C.volt400)}
${T(76, 356, 'Schedule it.', { size: 108, weight: 800, ls: -0.045, fill: p.text })}
${T(76, 474, 'Forget it.', { size: 108, weight: 800, ls: -0.045, fill: C.volt500 })}
${Circle(902, 330, 92, { fill: C.ink800, stroke: C.ink600, sw: 3 })}
${Line(902, 330, 902, 268, { stroke: C.volt500, sw: 9 })}
${Line(902, 330, 842, 330, { stroke: C.paper, sw: 10 })}
${Circle(902, 330, 8, { fill: C.ink950, stroke: C.volt500, sw: 3 })}
${R(76, 580, 928, 492, { fill: C.ink800, rx: 36, stroke: C.ink600, sw: 2 })}
${Line(300, 668, 300, 930, { stroke: C.ink600, sw: 2, dash: '4 10' })}
${[
  ['18:42', 'You approve a draft', 'From Telegram. One tap.', C.volt500],
  ['09:00', 'Vynqo publishes to LinkedIn', 'Your personal profile, on time.', C.violet400],
  ['09:01', 'You get a message', 'Published to LinkedIn: your post.', C.volt500],
].map(([time, title, sub, dot], i) => {
  const y = 676 + i * 124;
  return `${Circle(300, y - 12, 8, { fill: dot })}
${T(124, y, time, { size: 42, weight: 700, fill: dot === C.violet400 ? C.violet300 : C.volt500, ls: -0.02 })}
${T(344, y, title, { size: 34, weight: 600, fill: p.text, ls: -0.02 })}
${T(344, y + 42, sub, { size: 27, weight: 500, fill: p.muted, family: 'body' })}`;
}).join('\n')}
${T(124, 1030, 'ALL TIMES UTC · IN 1 HOUR · TOMORROW 09:00 · CUSTOM', { size: 19, weight: 600, fill: p.muted, family: 'mono', ls: 0.06 })}
`,
  },

  // 10 — Control (paper + dark card)
  {
    n: 10,
    slug: 'control',
    title: 'You approve. Vynqo publishes.',
    tone: 'paper',
    body: (p) => `
${eyebrow(80, 222, 'You stay in control', C.ink700, C.violet600)}
${T(74, 356, 'You approve.', { size: 96, weight: 800, ls: -0.04, fill: p.text })}
${T(74, 468, 'Vynqo publishes.', { size: 96, weight: 800, ls: -0.04, fill: p.text })}
${pill({ x: 788, y: 212, w: 216, h: 48, label: 'YOUR CALL', fill: C.coral500, color: C.paper, size: 20, family: 'mono', ls: 0.08 })}
${T(80, 548, 'Nothing goes out without your tap.', { size: 34, weight: 500, fill: p.soft, family: 'body' })}
${R(76, 592, 928, 556, { fill: C.ink950, rx: 40 })}
${T(116, 650, 'DRAFT PREVIEW', { size: 20, weight: 600, fill: C.volt400, family: 'mono', ls: 0.12 })}
${T(116, 708, "I stopped writing for the algorithm.\nI started writing for one person.\nOne idea per post. A short first line.\nA real question at the end.", { size: 29, weight: 500, fill: '#E3E6F0', family: 'body', lh: 1.5 })}
${pill({ x: 116, y: 884, w: 848, h: 74, label: 'Approve and schedule', fill: C.volt500, color: C.ink950, size: 28 })}
${['Post now', 'Edit', 'Refine', 'Regen', 'Skip'].map((label, i) => pill({ x: 116 + i * 172, y: 978, w: 160, h: 56, label, fill: C.ink700, color: C.paper, size: 23, weight: 600, stroke: C.ink500, sw: 1.5 })).join('')}
${T(116, 1096, 'Five buttons. One decision. Yours.', { size: 25, weight: 500, fill: C.muted, family: 'body' })}
`,
  },

  // 11 — Refine (dark)
  {
    n: 11,
    slug: 'refine',
    title: 'Make it shorter.',
    tone: 'dark',
    body: (p) => `
${eyebrow(80, 222, 'AI refinement', C.volt400)}
${T(76, 330, '“Make it shorter.”', { size: 88, weight: 800, ls: -0.04, fill: p.text })}
${T(80, 396, 'Tell Vynqo what to change. In plain words.', { size: 32, weight: 500, fill: p.muted, family: 'body' })}
${R(76, 450, 928, 288, { fill: C.ink800, rx: 32, stroke: C.ink600, sw: 2 })}
${T(116, 500, 'BEFORE', { size: 20, weight: 600, fill: p.muted, family: 'mono', ls: 0.14 })}
${T(116, 556, "I have been thinking a lot lately about how\nimportant it is for professionals to build a\nstrong brand on LinkedIn, and I believe there\nare several lessons I have learned over the\nyears that I would like to share with you.", { size: 28, weight: 500, fill: p.soft, family: 'body', lh: 1.5 })}
${pill({ x: 430, y: 766, w: 574, h: 64, label: 'You: make it shorter.', fill: C.violet600, color: C.paper, size: 26, weight: 600 })}
${R(76, 860, 928, 246, { fill: C.ink800, rx: 32, stroke: C.volt500, sw: 2 })}
${T(116, 910, 'AFTER · AI REFINEMENT', { size: 20, weight: 600, fill: C.volt400, family: 'mono', ls: 0.12 })}
${T(116, 966, 'I stopped writing for the algorithm.\nI started writing for one person.\nThree things changed my posts.', { size: 29, weight: 500, fill: p.text, family: 'body', lh: 1.5 })}
`,
  },

  // 12 — Consistency quote (paper)
  {
    n: 12,
    slug: 'consistency',
    title: 'Consistency beats intensity.',
    tone: 'paper',
    body: (p) => `
${Circle(1010, 130, 210, { stroke: C.ink900, opacity: 0.08 })}
${Circle(1010, 130, 320, { stroke: C.ink900, opacity: 0.06, dash: '4 14' })}
${eyebrow(80, 222, 'A note on posting', C.ink700, C.violet600)}
${T(72, 468, 'Consistency', { size: 140, weight: 800, ls: -0.05, fill: p.text })}
${R(66, 516, 436, 130, { fill: C.volt500, rx: 18 })}
${T(74, 622, 'beats', { size: 140, weight: 800, ls: -0.05, fill: C.ink950 })}
${T(74, 772, 'intensity.', { size: 140, weight: 800, ls: -0.05, fill: p.text })}
${T(80, 888, 'One good post a week beats five in one night.\nVynqo keeps your rhythm alive.', { size: 35, weight: 500, fill: p.soft, family: 'body', lh: 1.5 })}
${pill({ x: 76, y: 1066, w: 450, h: 86, label: 'Start on Telegram →', fill: C.ink950, color: C.paper, size: 28 })}
`,
  },

  // 13 — Blank post box (dark)
  {
    n: 13,
    slug: 'blank-box',
    title: 'Never stare at a blank post box again.',
    tone: 'dark',
    body: (p) => `
${eyebrow(80, 222, 'For people who freeze at the box', C.volt400)}
${T(76, 346, 'Never stare at a', { size: 92, weight: 800, ls: -0.045, fill: p.text })}
${T(76, 452, 'blank post box', { size: 96, weight: 800, ls: -0.045, fill: C.volt500 })}
${T(76, 562, 'again.', { size: 96, weight: 800, ls: -0.045, fill: p.text })}
${R(76, 626, 928, 330, { fill: C.ink800, rx: 36, stroke: C.ink600, sw: 2 })}
${T(120, 696, 'Write something…', { size: 34, weight: 500, fill: p.muted, family: 'body' })}
${R(124, 724, 6, 58, { fill: C.volt500, rx: 3 })}
${R(120, 818, 760, 18, { fill: C.ink700, rx: 9 })}
${R(120, 858, 600, 18, { fill: C.ink700, rx: 9 })}
${R(120, 898, 680, 18, { fill: C.ink700, rx: 9 })}
${T(966, 922, '0 / 3000', { size: 21, weight: 600, fill: p.muted, family: 'mono', anchor: 'end' })}
${T(80, 1034, 'Vynqo starts it for you. Send /ideas or /write.', { size: 32, weight: 500, fill: p.soft, family: 'body' })}
${pill({ x: 76, y: 1080, w: 450, h: 82, label: 'Start on Telegram →', fill: C.volt500, color: C.ink950, size: 27 })}
`,
  },

  // 14 — Three steps (volt)
  {
    n: 14,
    slug: 'three-steps',
    title: 'Connect. Approve. Done.',
    tone: 'volt',
    body: (p) => `
${Circle(1020, 90, 240, { stroke: C.ink950, opacity: 0.1 })}
${eyebrow(80, 222, 'How it works', C.ink950, C.violet600)}
${pill({ x: 636, y: 196, w: 368, h: 56, label: 'Start on Telegram →', fill: C.ink950, color: C.volt500, size: 22 })}
${T(76, 336, 'Three steps. That is it.', { size: 70, weight: 800, ls: -0.04, fill: C.ink950 })}
${[
  ['1', 'Connect', 'Link your LinkedIn. Paste 1 to 3 past posts.'],
  ['2', 'Approve', 'Vynqo drafts in your voice. You tap the button.'],
  ['3', 'Done', 'It goes out on schedule. You get a message.'],
].map(([num, title, sub], i) => {
  const y = 580 + i * 240;
  return `${T(78, y, num, { size: 196, weight: 800, ls: -0.05, fill: C.ink950 })}
${T(356, y - 80, title, { size: 112, weight: 800, ls: -0.045, fill: C.ink950 })}
${T(362, y - 22, sub, { size: 30, weight: 500, fill: C.ink800, family: 'body' })}`;
}).join('\n')}
${Line(76, 620, 1004, 620, { stroke: C.ink950, sw: 1.5, opacity: 0.22 })}
${Line(76, 860, 1004, 860, { stroke: C.ink950, sw: 1.5, opacity: 0.22 })}
`,
  },

  // 15 — Audience (paper)
  {
    n: 15,
    slug: 'audience',
    title: 'Built for people with something to say.',
    tone: 'paper',
    body: (p) => `
${eyebrow(80, 222, 'Who it is for', C.ink700, C.violet600)}
${T(74, 352, 'Built for people', { size: 102, weight: 800, ls: -0.045, fill: p.text })}
${T(74, 464, 'with something', { size: 102, weight: 800, ls: -0.045, fill: p.text })}
${T(74, 576, 'to say.', { size: 102, weight: 800, ls: -0.045, fill: p.text })}
${['Founders', 'Consultants', 'Freelancers', 'Creators', 'Job seekers', 'Coaches'].map((label, i) => {
  const x = 76 + (i % 2) * 480;
  const y = 646 + Math.floor(i / 2) * 124;
  const dot = [C.volt600, C.violet500, C.coral500][i % 3];
  return `${R(x, y, 448, 108, { fill: C.paper100, rx: 28, stroke: C.paper200, sw: 2 })}
${smallDot(x + 42, y + 54, 9, dot)}
${T(x + 68, y + 67, label, { size: 40, weight: 600, fill: C.ink900, ls: -0.03 })}`;
}).join('\n')}
${T(80, 1068, 'If you have something to say,\nVynqo helps you say it.', { size: 33, weight: 500, fill: p.soft, family: 'body', lh: 1.45 })}
`,
  },

  // 16 — Onboarding (dusk)
  {
    n: 16,
    slug: 'onboarding',
    title: 'Tell Vynqo who you are. Once.',
    tone: 'dusk',
    body: (p) => {
      const bubbles = [
        ['bot', 76, 610, 560, "Hi, I'm Vynqo. What is your name?"],
        ['me', 874, 692, 130, 'Ada.'],
        ['bot', 76, 774, 300, 'What do you do?'],
        ['me', 694, 856, 310, 'Product manager.'],
        ['bot', 76, 938, 420, 'Topics you write about?'],
        ['me', 504, 1020, 500, 'Product, career, leadership.'],
      ];
      return `
${eyebrow(80, 222, 'Personalised onboarding', C.volt400)}
${T(76, 322, 'Tell Vynqo', { size: 100, weight: 800, ls: -0.045, fill: p.text })}
${T(76, 432, 'who you are.', { size: 100, weight: 800, ls: -0.045, fill: p.text })}
${T(76, 542, 'Once.', { size: 100, weight: 800, ls: -0.045, fill: C.volt500 })}
${bubbles.map(([who, x, y, w, text]) =>
  who === 'bot'
    ? `${R(x, y, w, 68, { fill: C.ink700, rx: 26, stroke: C.ink600, sw: 1.5 })}${T(x + 30, y + 44, text, { size: 28, weight: 500, fill: p.soft, family: 'body' })}`
    : `${R(x, y, w, 68, { fill: C.volt500, rx: 26 })}${T(x + 28, y + 44, text, { size: 28, weight: 700, fill: C.ink950, family: 'body' })}`,
).join('\n')}
${T(80, 1150, 'Then Vynqo writes in your voice.', { size: 30, weight: 500, fill: p.muted, family: 'body' })}
`;
    },
  },

  // 17 — Feature grid (dark)
  {
    n: 17,
    slug: 'feature-grid',
    title: 'Everything, in one chat.',
    tone: 'dark',
    body: (p) => `
${eyebrow(80, 222, 'What is inside', C.volt400)}
${T(76, 340, 'Everything,', { size: 104, weight: 800, ls: -0.045, fill: p.text })}
${T(76, 456, 'in one chat.', { size: 104, weight: 800, ls: -0.045, fill: C.volt500 })}
${['Voice learning', 'Post ideas', 'AI refinement', 'Preview and approval', 'Scheduling in UTC', 'Auto-publishing', 'Telegram control', 'LinkedIn login', 'Failed post alerts', 'Three plans'].map((label, i) => {
  const x = 76 + (i % 2) * 480;
  const y = 524 + Math.floor(i / 2) * 124;
  return `${R(x, y, 448, 104, { fill: C.ink800, rx: 26, stroke: C.ink600, sw: 1.5 })}
${tick(x + 46, y + 52, 17, C.volt500, C.ink950)}
${T(x + 82, y + 63, label, { size: 32, weight: 600, fill: p.text, ls: -0.02 })}`;
}).join('\n')}
`,
  },

  // 18 — /write (violet)
  {
    n: 18,
    slug: 'write',
    title: 'Your next post is one command away.',
    tone: 'violet',
    body: (p) => `
${eyebrow(80, 222, 'One message is enough', C.violet300, C.volt500)}
${T(74, 330, 'Your next post is', { size: 92, weight: 800, ls: -0.045, fill: p.text })}
${T(74, 444, 'one command away.', { size: 92, weight: 800, ls: -0.045, fill: C.volt500 })}
${R(76, 520, 928, 388, { fill: C.ink950, rx: 36, stroke: p.panelBorder, sw: 2 })}
${Circle(120, 570, 9, { fill: C.coral500 })}
${Circle(152, 570, 9, { fill: C.volt500 })}
${Circle(184, 570, 9, { fill: C.violet400 })}
${T(116, 664, '> /write one lesson from', { size: 36, weight: 600, fill: C.paper, family: 'mono' })}
${T(116, 712, '  my last launch', { size: 36, weight: 600, fill: C.paper, family: 'mono' })}
${T(116, 792, 'Drafting in your voice…', { size: 28, weight: 500, fill: C.muted, family: 'mono' })}
${T(116, 838, 'Draft ready. Sent to Telegram.', { size: 28, weight: 500, fill: C.muted, family: 'mono' })}
${T(116, 884, '+ Awaiting your approval', { size: 28, weight: 600, fill: C.volt500, family: 'mono' })}
${T(80, 986, 'Type a topic. Get a draft in your voice.\nApprove it. Vynqo publishes it.', { size: 33, weight: 500, fill: p.soft, family: 'body', lh: 1.45 })}
${pill({ x: 76, y: 1090, w: 420, h: 82, label: 'Open Telegram →', fill: C.volt500, color: C.ink950, size: 28 })}
`,
  },

  // 19 — Old way vs Vynqo (paper)
  {
    n: 19,
    slug: 'old-way',
    title: 'Posting takes minutes. Or one message.',
    tone: 'paper',
    body: (p) => `
${eyebrow(80, 222, 'Two ways to post', C.ink700, C.violet600)}
${T(74, 336, 'Posting takes', { size: 100, weight: 800, ls: -0.045, fill: p.text })}
${T(74, 444, 'minutes. Or one', { size: 100, weight: 800, ls: -0.045, fill: p.text })}
${R(66, 462, 470, 108, { fill: C.volt500, rx: 16 })}
${T(74, 556, 'message.', { size: 100, weight: 800, ls: -0.045, fill: C.ink950 })}
${R(76, 636, 448, 470, { fill: C.paper100, rx: 32, stroke: C.paper200, sw: 2 })}
${R(556, 636, 448, 470, { fill: C.ink950, rx: 32 })}
${T(112, 700, 'THE OLD WAY', { size: 21, weight: 700, fill: C.ink600, family: 'mono', ls: 0.12 })}
${T(592, 700, 'WITH VYNQO', { size: 21, weight: 700, fill: C.volt400, family: 'mono', ls: 0.12 })}
${['Open LinkedIn', 'Find an idea', 'Draft. Delete.', 'Draft again', 'Edit for 30 minutes', 'Forget to post'].map((t, i) => `${smallDot(128, 756 + i * 58, 6, C.coral500)}${T(154, 766 + i * 58, t, { size: 28, weight: 500, fill: C.ink700, family: 'body' })}`).join('\n')}
${['Send /ideas', 'Pick one', 'Read the draft', 'Tap approve', 'Pick a time', "Done. It's live."].map((t, i) => `${smallDot(608, 756 + i * 58, 6, C.volt500)}${T(634, 766 + i * 58, t, { size: 28, weight: 500, fill: C.paper, family: 'body' })}`).join('\n')}
${T(540, 1168, 'One way takes an evening. The other takes a tap.', { size: 30, weight: 600, fill: C.ink700, anchor: 'middle', family: 'body' })}
`,
  },

  // 20 — End card (dark)
  {
    n: 20,
    slug: 'end-card',
    title: 'Start posting from Telegram.',
    tone: 'dark',
    body: (p) => `
<defs><radialGradient id="gcta" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.volt500}" stop-opacity="0.24"/><stop offset="1" stop-color="${C.volt500}" stop-opacity="0"/></radialGradient></defs>
${Circle(540, 320, 420, { fill: 'url(#gcta)' })}
${Circle(540, 320, 180, { stroke: C.volt500, opacity: 0.18 })}
${Circle(540, 320, 290, { stroke: C.volt500, opacity: 0.1, dash: '4 14' })}
${mark(476, 250, 128)}
${T(540, 576, 'Start posting', { size: 112, weight: 800, ls: -0.05, fill: p.text, anchor: 'middle' })}
${T(540, 698, 'from Telegram.', { size: 112, weight: 800, ls: -0.05, fill: C.volt500, anchor: 'middle' })}
${T(540, 770, 'AI drafts. You approve. Vynqo publishes.', { size: 33, weight: 500, fill: p.muted, anchor: 'middle', family: 'body' })}
${pill({ x: 240, y: 818, w: 600, h: 62, label: 'Free plan · 3 posts a month', fill: C.ink800, color: p.soft, size: 26, weight: 600, stroke: C.ink600, sw: 1.5 })}
${pill({ x: 250, y: 912, w: 580, h: 98, label: 'Open Telegram →', fill: C.volt500, color: C.ink950, size: 34, weight: 800, family: 'display' })}
${['/start', '/ideas', '/connect'].map((cmd, i) => pill({ x: 290 + i * 172, y: 1070, w: 160, h: 52, label: cmd, fill: C.ink800, color: C.volt400, size: 23, weight: 600, stroke: C.ink600, sw: 1.5, family: 'mono' })).join('')}
`,
  },
];
