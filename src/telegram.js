import { config } from './config.js';

const apiUrl = (method) => `https://api.telegram.org/bot${config.telegramToken}/${method}`;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function call(method, payload = {}) {
  const res = await fetch(apiUrl(method), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    throw new Error(`Telegram ${method} failed: ${data.description || res.status}`);
  }
  return data.result;
}

export async function sendMessage(chatId, text, keyboard) {
  const payload = {
    chat_id: chatId,
    text: String(text).slice(0, 4000),
    disable_web_page_preview: true,
  };
  if (keyboard) payload.reply_markup = { inline_keyboard: keyboard };
  return call('sendMessage', payload);
}

export function answerCallback(callbackId, text = '') {
  return call('answerCallbackQuery', { callback_query_id: callbackId, ...(text ? { text } : {}) });
}

export async function getMe() {
  return call('getMe');
}

// Long polling loop. Runs until the signal is aborted.
export async function poll(handler, signal) {
  let offset = 0;
  while (!signal.aborted) {
    try {
      const res = await fetch(apiUrl('getUpdates') + `?timeout=25&offset=${offset}`, { signal });
      const data = await res.json().catch(() => ({}));
      if (!data.ok) {
        console.error('Telegram getUpdates error:', data.description || res.status);
        await sleep(3000);
        continue;
      }
      for (const update of data.result) {
        offset = update.update_id + 1;
        handler(update).catch((err) => console.error('Update handler error:', err.message));
      }
    } catch (err) {
      if (signal.aborted) break;
      console.error('Telegram polling error:', err.message);
      await sleep(3000);
    }
  }
}
