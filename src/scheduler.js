import * as db from './db.js';
import * as linkedin from './linkedin.js';
import { sendMessage } from './telegram.js';

// LinkedIn's API cannot schedule posts. This loop publishes due posts on time.
// The publisher can be replaced in tests.
let publisher = (user, text) => linkedin.publishPost(user.linkedin_token, user.linkedin_person_id, text);
let timer = null;
let running = false;

export function setPublisher(fn) {
  publisher = fn;
}

export function startScheduler(intervalMs = 30000) {
  if (timer) return;
  timer = setInterval(() => {
    tick().catch((err) => console.error('Scheduler error:', err.message));
  }, intervalMs);
  timer.unref?.();
}

export function stopScheduler() {
  clearInterval(timer);
  timer = null;
}

async function notify(telegramId, text) {
  try {
    await sendMessage(telegramId, text);
  } catch (err) {
    console.error('Notify failed:', err.message);
  }
}

export async function tick() {
  if (running) return;
  running = true;
  try {
    const due = db.duePosts(new Date().toISOString());
    for (const post of due) {
      const user = db.getUser(post.telegram_id);
      const label = `"${post.topic || 'your post'}"`;
      if (!user || !user.linkedin_token || !user.linkedin_person_id) {
        db.updatePost(post.id, { status: 'failed', error: 'LinkedIn is not connected' });
        await notify(
          post.telegram_id,
          `I could not publish ${label}. Your LinkedIn is not connected.\nSend /connect, then write the post again with /ideas or /write.`,
        );
        continue;
      }
      try {
        await publisher(user, post.content);
        db.updatePost(post.id, { status: 'published', published_at: new Date().toISOString(), error: null });
        await notify(post.telegram_id, `Published to LinkedIn: ${label}`);
      } catch (err) {
        db.updatePost(post.id, { status: 'failed', error: err.message });
        await notify(post.telegram_id, `I could not publish ${label}.\n${err.message}\nIf your LinkedIn login expired, send /connect to link it again.`);
      }
    }
  } finally {
    running = false;
  }
}
