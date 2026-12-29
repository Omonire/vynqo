# Telegram bot

The bot uses long polling (`getUpdates`) with the Telegram Bot API. It answers only private chats. Code: `src/bot.js`, transport: `src/telegram.js`.

## Commands

| Command | What it does |
| --- | --- |
| `/start` | First time: starts onboarding. Later: greets the user, shows buttons (Get ideas, Write a post, Settings, Profile) and names any profile fields that are empty. Repeats the current onboarding question if one is open. |
| `/ideas` | Asks AI for 3 ideas: 2 from the user's topics and 1 timely idea for their industry. Saves them and shows a "Write idea N" button for each. Checks the monthly quota first. |
| `/write <topic>` | Writes a draft about the topic. Without a topic, asks "What should the post be about?" and waits for the next message. |
| `/drafts` | Lists saved drafts and skipped posts (newest 10) with an "Open #id" button. |
| `/draft <id>` | Shows a saved draft or skipped post again, with its buttons. |
| `/approve [id]` | Approves a draft and shows the schedule buttons. Without an id, uses the newest saved draft. |
| `/edit [id] <new text>` | Replaces the draft text at once. With only an id (or nothing), waits for the next message as the new text. |
| `/regenerate [id]` | Asks AI for a new version of the draft (same topic, same profile, feedback notes). Does not use quota. |
| `/schedule [id] <YYYY-MM-DD HH:MM>` | Sets a UTC time at once, or with no time shows the schedule buttons. Without an id, uses the newest saved draft. |
| `/history` | Last 10 published posts with id, time and topic. |
| `/profile` | Shows the full profile: name, role, industry, experience, goals, topics, tone, post length, voice sample count, approved posts count, plan, LinkedIn state. |
| `/settings` | Shows current preferences with buttons: Tone, Topics, Post length, Goals, Industry, Experience, Add voice sample, Show profile. Each button asks for the new value and saves it. |
| `/subscription` (also `/upgrade`) | Plan, price, posts used, active-until date, billing email. Paid plans get Upgrade/Change and Cancel renewal buttons; everyone gets a Compare plans button. |
| `/status` | Plan, price, expiry, posts used this month, LinkedIn connection, scheduled posts, saved drafts, failed posts. |
| `/plan` | Lists the three plans, prices and features. |
| `/connect` | Sends the LinkedIn login link for this Telegram ID. Warns if another account is already connected. |
| `/disconnect` | Asks for a tap, then clears the LinkedIn token. |
| `/cancel` | Clears a pending text step (topic, edit, refine, custom schedule time, email, settings value). |
| `/skip` | During onboarding: moves past the current step (mainly voice samples). Outside onboarding: repeats the question. |
| `/done` | Ends the voice sample step and finishes onboarding. |
| `/help` | Shows the command list. |
| `/setplan <telegram_id> <free\|pro\|elite>` | Admin only. Changes a user's plan and clears its expiry date. Admin IDs come from `ADMIN_TELEGRAM_IDS`. |

Unknown commands get "Unknown command. Send /help for the list." Text outside a step gets a hint to use `/ideas` or `/write`, with buttons. Any new command stops a pending text step.

## Onboarding

The first message creates the user with `onboard_step = 'name'`. The bot stores one step at a time in `users.onboard_step`:

1. **name**: "what is your name?"
2. **role**: job title or business.
3. **industry**: field of work.
4. **experience**: years of experience (free text, for example `5` or `3-5`).
5. **goals**: what the user wants LinkedIn posts to do (clients, job, authority, network).
6. **topics**: 2 to 5 topics, separated by commas, new lines or semicolons (max 5 saved).
7. **tone**: free text, for example "direct, warm, a little funny".
8. **length**: `short` (about 80 words), `medium` (about 150) or `long` (about 220). A number of words is also accepted.
9. **samples**: paste 1 to 3 past posts. Each message is saved as one sample (max 5 kept). `/skip` or `/done` finishes.

When onboarding finishes, the bot shows how many samples were saved, the post length and the next steps: `/connect`, `/ideas` or `/write <topic>`, `/settings`.

A user who finished onboarding before the new fields existed can add them with `/settings`. `/start` lists which fields are empty.

While onboarding is open, commands that need a finished profile repeat the current question instead. `/help`, `/plan`, `/subscription`, `/cancel`, `/connect` and `/setplan` still work.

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
| `act:ideas` / `act:write` / `act:profile` / `act:settings` / `act:help` | Home buttons |
| `idea:<ideaId>` | Write a draft from a saved idea (uses one post from the quota) |
| `d:<postId>:open` | Show the preview again |
| `d:<postId>:ok` | Show schedule options: In 1 hour, Tomorrow 9:00, Post now, Custom time, Back |
| `d:<postId>:now` | Approve, set `scheduled_at` to now, then run the scheduler tick at once |
| `d:<postId>:edit` | Wait for the next message and use it as the new post text |
| `d:<postId>:refine` | Wait for the next message and send it to AI as the change instruction |
| `d:<postId>:regen` | Ask AI for a new draft for the same topic |
| `d:<postId>:skip` | Mark the post `skipped` (it stays in `/drafts`) |
| `s:<postId>:now` | Approve and publish at once |
| `s:<postId>:1h` | Schedule for now + 1 hour |
| `s:<postId>:tom9` | Schedule for tomorrow 09:00 UTC |
| `s:<postId>:custom` | Wait for `YYYY-MM-DD HH:MM` in UTC |
| `s:<postId>:back` | Show the preview again |
| `set:<field>` | Ask for a new preference value: `tone`, `topics`, `length`, `goals`, `industry`, `experience`, `sample` |
| `pay:<plan>` | Start Paystack checkout for `pro` or `elite` (asks for an email the first time) |
| `pay:cancel`, `pay:cancelyes`, `pay:cancelno` | Cancel renewal with a confirmation step |
| `sub:plans` | Show the plan list |
| `li:offyes`, `li:offno` | Confirm or skip LinkedIn disconnect |

Rules:

- A post that is already `scheduled` or `published` cannot be changed by a button.
- A custom time must be in the future and in UTC. The bot replies with the expected format when parsing fails.
- Scheduling without a connected LinkedIn account is allowed, with a warning that the post will fail unless the user runs `/connect` first.
- Editing, refining, regenerating and skipping do not use quota. A draft uses one post from the quota when it is first written.
- Approved posts get `approved_at`. They are used as extra voice samples for the AI.
- Refine instructions are saved on the post as `feedback` and go into later prompts.
- `answerCallbackQuery` is always called so the Telegram spinner stops.

## Scheduled time and publishing loop

- Times are stored as ISO strings in UTC. The bot always says "UTC" in questions.
- The scheduler runs every 30 seconds when `TELEGRAM_BOT_TOKEN` is set. It selects posts with `status = 'scheduled'` and `scheduled_at <= now`.
- If LinkedIn is not connected, the post becomes `failed` with "LinkedIn is not connected" and the user gets a message that says to run `/connect` and write the post again.
- If publishing throws, the post becomes `failed` with the error text. The bot message includes the error and suggests `/connect` if the login expired.
- On success, the post becomes `published` with `published_at` and `linkedin_post_id`, and the user gets "Published to LinkedIn: "<topic>"". The post itself is quoted in the notification.

## Messages from the bot outside a command

- "Published to LinkedIn: …" or "I could not publish …" from the scheduler.
- "LinkedIn connected as <name>. Now send /ideas or /write <topic>." after the OAuth callback.
- "Payment received. Your Pro plan is active until …", renewal, failed payment and plan ended messages from Paystack events.
- "Note: mock AI is on. Add AI_API_KEY to .env for real drafts." at the top of ideas, drafts and onboarding finish when no AI key is set.

## Local testing without Telegram

`npm run smoke` imports the bot and runs offline checks with no token. With a real token in `.env` and `npm start`, the bot polls Telegram and answers real users. To set a user's plan in development, make yourself an admin with `ADMIN_TELEGRAM_IDS=<your numeric id>` and send `/setplan <id> pro`.
