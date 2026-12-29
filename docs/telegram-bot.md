# Telegram bot

The bot uses long polling (`getUpdates`) with the Telegram Bot API. It answers only private chats. Code: `src/bot.js`, transport: `src/telegram.js`.

## Commands

| Command | What it does |
| --- | --- |
| `/start` | First time: starts onboarding. Later: greets the user and points to `/ideas` and `/write`. Repeats the current onboarding question if one is open. |
| `/ideas` | Asks AI for 3 ideas from the user's role, topics, tone and voice samples. Saves them and shows a "Write idea N" button for each. Checks the monthly quota first. |
| `/write <topic>` | Writes a draft about the topic. Without a topic, asks "What should the post be about?" and waits for the next message. |
| `/draft <id>` | Shows a saved draft or skipped post again, with its buttons. |
| `/connect` | Sends the LinkedIn login link for this Telegram ID. Explains what to set in `.env` if LinkedIn is not configured. |
| `/status` | Plan, price, posts used this month, LinkedIn connection, scheduled posts, drafts waiting, failed posts. |
| `/plan` | Lists the three plans, prices and features. Notes that payments are not connected. |
| `/upgrade` | Replies that payments are not connected yet and points to `/plan`. |
| `/cancel` | Clears a pending text step (topic, edit, refine, custom schedule time). |
| `/skip` | During onboarding: moves past the current step (mainly the voice samples step). Outside onboarding: repeats the question. |
| `/done` | Ends the voice sample step and finishes onboarding. |
| `/help` | Shows the command list. |
| `/setplan <telegram_id> <free\|pro\|elite>` | Admin only. Changes a user's plan. Admin IDs come from `ADMIN_TELEGRAM_IDS`. |

Unknown commands get "Unknown command. Send /help for the list." Text outside a step gets a hint to use `/ideas` or `/write`.

## Onboarding

`/start` creates the user with `onboard_step = 'name'`. The bot stores one step at a time in `users.onboard_step`:

1. **name**: "what is your name?"
2. **role**: "What do you do?"
3. **topics**: 2 to 5 topics, separated by commas, new lines or semicolons (max 5 saved).
4. **tone**: free text, for example "direct, warm, a little funny".
5. **samples**: paste 1 to 3 past posts. Each message is saved as one sample (max 5 kept). `/skip` or `/done` finishes. The user can send `/done` or `/skip` at any time.

When onboarding finishes, the bot shows how many samples were saved and the next steps: `/connect`, then `/ideas` or `/write <topic>`.

While onboarding is open, other commands that need a finished profile (ideas, write, status) repeat the current question instead. `/help`, `/plan`, `/cancel`, `/connect` and `/setplan` still work.

## Draft preview and buttons

A draft is shown as a message with an inline keyboard:

```
[ Approve and schedule ]
[ Post now ] [ Edit text ]
[ Ask AI to change ] [ Regenerate ]
[ Skip ]
```

Callback data formats:

| Data | Action |
| --- | --- |
| `idea:<ideaId>` | Write a draft from a saved idea (uses one post from the quota) |
| `d:<postId>:ok` | Show schedule options: In 1 hour, Tomorrow 9:00, Custom time, Back |
| `d:<postId>:now` | Set `scheduled_at` to now, then run the scheduler tick at once |
| `d:<postId>:edit` | Wait for the next message and use it as the new post text |
| `d:<postId>:refine` | Wait for the next message and send it to AI as the change instruction |
| `d:<postId>:regen` | Ask AI for a new draft for the same topic |
| `d:<postId>:skip` | Mark the post `skipped` |
| `s:<postId>:1h` | Schedule for now + 1 hour |
| `s:<postId>:tom9` | Schedule for tomorrow 09:00 UTC |
| `s:<postId>:custom` | Wait for `YYYY-MM-DD HH:MM` in UTC |
| `s:<postId>:back` | Show the preview again |

Rules:

- A post that is already `scheduled` or `published` cannot be changed by a button.
- A custom time must be in the future and in UTC. The bot replies with the expected format when parsing fails.
- Scheduling without a connected LinkedIn account is allowed, with a warning that the post will fail unless the user runs `/connect` first.
- Editing, refining, regenerating and skipping do not use quota. A draft uses one post from the quota when it is first written.
- `answerCallbackQuery` is always called so the Telegram spinner stops.

## Scheduled time and publishing loop

- Times are stored as ISO strings in UTC. The bot always says "UTC" in questions.
- The scheduler runs every 30 seconds when `TELEGRAM_BOT_TOKEN` is set. It selects posts with `status = 'scheduled'` and `scheduled_at <= now`.
- If LinkedIn is not connected, the post becomes `failed` with "LinkedIn is not connected" and the user gets a message that says to run `/connect` and write the post again.
- If publishing throws, the post becomes `failed` with the error text. The bot message includes the error and suggests `/connect` if the login expired.
- On success, the post becomes `published` with `published_at`, and the user gets "Published to LinkedIn: "<topic>"". The post itself is quoted in the notification.

## Messages from the bot outside a command

- "Published to LinkedIn: …" or "I could not publish …" from the scheduler.
- "LinkedIn connected as <name>. Now send /ideas or /write <topic>." after the OAuth callback.
- "Note: mock AI is on. Add AI_API_KEY to .env for real drafts." at the top of ideas, drafts and onboarding finish when no AI key is set.

## Local testing without Telegram

`npm run smoke` imports the bot and calls `handleUpdate` with a fake `/start` message. It does not need a token. With a real token in `.env` and `npm start`, the bot polls Telegram and answers real users. To set a user's plan in development, make yourself an admin with `ADMIN_TELEGRAM_IDS=<your numeric id>` and send `/setplan <id> pro`.
