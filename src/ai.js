import { config } from './config.js';

// Mock AI is used when no AI_API_KEY is set. Drafts still flow through the whole app.
export const aiMock = !config.ai.apiKey;

export function samplesOf(user) {
  try {
    const list = JSON.parse(user.samples || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function topicsOf(user) {
  try {
    const list = JSON.parse(user.topics || '[]');
    return Array.isArray(list) ? list.filter(Boolean) : [];
  } catch {
    return [];
  }
}

function voiceBlock(user) {
  const samples = samplesOf(user);
  const lines = [
    `Name: ${user.name || 'unknown'}`,
    `Role: ${user.role || 'unknown'}`,
    `Topics: ${topicsOf(user).join(', ') || 'professional growth'}`,
    `Tone: ${user.tone || 'clear and confident'}`,
  ];
  if (samples.length) {
    lines.push('Past posts by this person. Copy the voice, rhythm and habits, not the content:');
    samples.forEach((sample, index) => lines.push(`--- Sample ${index + 1} ---\n${sample}`));
  }
  return lines.join('\n');
}

async function chat(messages) {
  const res = await fetch(`${config.ai.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.ai.apiKey}`,
    },
    body: JSON.stringify({
      model: config.ai.model,
      messages,
      temperature: 0.8,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`AI request failed (${res.status}): ${body.slice(0, 200)}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text || !text.trim()) throw new Error('AI returned an empty response');
  return text.trim();
}

function parseIdeas(raw, count) {
  let data = null;
  try {
    data = JSON.parse(raw);
  } catch {
    const match = raw.match(/\[[\s\S]*\]/);
    if (match) {
      try {
        data = JSON.parse(match[0]);
      } catch {
        data = null;
      }
    }
  }
  if (!Array.isArray(data)) {
    data = raw
      .split('\n')
      .map((line) => line.replace(/^\s*(\d+[.)]|[-*])\s*/, '').trim())
      .filter(Boolean)
      .map((line) => ({ title: line.slice(0, 100), angle: '' }));
  }
  const ideas = data
    .filter((item) => item && item.title)
    .slice(0, count)
    .map((item) => ({ title: String(item.title).slice(0, 140), angle: String(item.angle || '').slice(0, 300) }));
  if (!ideas.length) throw new Error('AI returned no ideas');
  return ideas;
}

export async function generateIdeas(user, count = 3) {
  if (aiMock) {
    const topics = topicsOf(user);
    const pick = (index) => topics[index % Math.max(topics.length, 1)] || 'professional growth';
    return Array.from({ length: count }, (_, index) => ({
      title: `One lesson from my work on ${pick(index)}`,
      angle: `Share one specific moment, what you learned, and why it matters for ${pick(index)}.`,
    }));
  }
  const raw = await chat([
    {
      role: 'system',
      content:
        `You help a professional plan LinkedIn posts. Suggest fresh, specific ideas that fit the person's role and topics. ` +
        `Avoid generic advice and clichés. Return ONLY a valid JSON array of ${count} objects with keys "title" (short idea title) and "angle" (one sentence on what the post should say).`,
    },
    {
      role: 'user',
      content: `${voiceBlock(user)}\n\nGive me ${count} post ideas.`,
    },
  ]);
  return parseIdeas(raw, count);
}

function mockPost(user, idea) {
  const topic = (idea.title || 'my work').toLowerCase();
  return [
    idea.title || 'A small lesson that changed my work',
    '',
    `I have been thinking about ${topic} lately.`,
    '',
    'The best progress I have seen did not come from one big move. It came from small habits, repeated on normal days.',
    '',
    'Three things that helped me:',
    '- Write down the one thing that matters this week.',
    '- Ask for feedback before you feel ready.',
    '- Share the lesson, not just the win.',
    '',
    'What is one small habit that changed your work this year?',
  ].join('\n');
}

export async function writePost(user, idea) {
  if (aiMock) return mockPost(user, idea);
  const text = await chat([
    {
      role: 'system',
      content: [
        'You are Vynqo, an expert LinkedIn ghostwriter.',
        'Write the post as the user, in the first person, matching the voice in the samples.',
        'Rules:',
        '- Open with a strong first line of 12 words or less.',
        '- Use short paragraphs and plain, simple words.',
        '- One idea per post. No filler, no "In today\'s fast-paced world".',
        '- Do not invent facts, numbers, names or events that are not in the samples or the idea.',
        '- No hashtags and no emojis unless the user tone clearly uses them.',
        '- End with one question or one clear takeaway.',
        '- Length: 100 to 220 words.',
        'Return ONLY the post text. No title, no notes, no quotes around it.',
      ].join('\n'),
    },
    {
      role: 'user',
      content: `${voiceBlock(user)}\n\nIdea title: ${idea.title}\nAngle: ${idea.angle || 'your choice'}\n\nWrite the post.`,
    },
  ]);
  return text.replace(/^["']|["']$/g, '').trim().slice(0, 3000);
}

export async function refinePost(user, content, instruction) {
  if (aiMock) {
    if (/short|concise|trim|brief/i.test(instruction)) {
      const parts = content.split(/\n{2,}/).filter(Boolean);
      if (parts.length > 2) return [parts[0], parts[1], parts[parts.length - 1]].join('\n\n');
    }
    return content;
  }
  const text = await chat([
    {
      role: 'system',
      content:
        'You are Vynqo, an expert LinkedIn ghostwriter. Rewrite the post below using the instruction. ' +
        'Keep the user\'s voice and all true facts. Do not add new facts. Return ONLY the rewritten post text, no notes.',
    },
    {
      role: 'user',
      content: `${voiceBlock(user)}\n\nPost:\n${content}\n\nInstruction: ${instruction}`,
    },
  ]);
  return text.replace(/^["']|["']$/g, '').trim().slice(0, 3000);
}
