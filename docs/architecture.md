# Architecture

## Stack

- **Runtime:** Node.js 22.13 or newer (built and tested on Node 24). No npm dependencies in the app.
- **Built-ins used:** `node:http`, global `fetch`, `node:sqlite` (`DatabaseSync`), `node:crypto`, `node:fs`, `node:path`, `process.loadEnvFile`.
- **Storage:** SQLite file at `data/vynqo.db` (WAL mode). The folder is git-ignored.
- **Telegram:** Bot API long polling. No webhook, no public URL needed for the bot.
- **AI:** any OpenAI-compatible `POST {AI_BASE_URL}/chat/completions`. When `AI_API_KEY` is empty, a built-in mock writes template ideas and posts so every flow can be tested offline.
- **LinkedIn:** OAuth 2.0 (OpenID Connect + Share on LinkedIn) and REST posts API, personal profile only.
- **Payments:** Paystack REST API (`/plan`, `/transaction/initialize`, `/transaction/verify/:ref`, `/subscription/disable`) and signed webhooks.
- **Web:** one HTTP server serves the landing page, the brand files, `/health`, `/status`, the LinkedIn OAuth routes and the Paystack callback and webhook routes.
- **Ads:** the ad studio in `Advertisement/studio/` uses React, Framer Motion, Vite, Playwright (frame capture) and ffmpeg (encode and mux). These tools are not needed to run Vynqo itself.

## Process layout

`src/server.js` starts the HTTP server. When `TELEGRAM_BOT_TOKEN` is set, it also starts the bot polling loop and the scheduler. Without a token the web server still runs (useful for previewing the landing page), and `/health` reports `"bot": false`.

```
src/
  server.js     HTTP: landing page, static brand files, /health, /status, /linkedin/*, /pay/*
  bot.js        Telegram commands, onboarding, settings, inline buttons, previews
  telegram.js   Bot API calls and polling loop
  scheduler.js  30-second loop that publishes due posts
  linkedin.js   OAuth URL, state signing, token exchange, profile, publish
  payments.js   Paystack plans, checkout, verify, webhook events, cancel, expiry
  ai.js         Ideas, post writing, refinement; live API or mock
  db.js         SQLite schema, migrations, queries
  log.js        Error log file (data/errors.log) and recent errors
  plans.js      Plan table, prices and features
  config.js     Reads .env and process env
```

## HTTP routes

| Route | Method | Response |
| --- | --- | --- |
| `/` | GET | Landing page (`public/index.html`) with the Telegram bot link filled in from `TELEGRAM_BOT_USERNAME` |
| `/landing.css` | GET | Landing page styles |
| `/brand/*` | GET | Files from `brand/`: `tokens.css`, fonts, logos. Paths that try to leave the folder return 404. |
| `/health` | GET | JSON: `{ ok, bot, botUsername, ai, linkedin, paystack }` |
| `/status` | GET | Plain HTML server status page: settings on/off, webhook and redirect URLs, last 5 errors |
| `/linkedin/connect?tg=<id>` | GET | 302 to LinkedIn, or 503 when LinkedIn settings are missing, or 400 when `tg` is not numeric |
| `/linkedin/callback` | GET | Handles OAuth `code` and `state`, saves the token, sends a Telegram message, shows a small HTML page |
| `/pay/callback` | GET | Verifies the payment reference with Paystack, turns the plan on, shows a small HTML page |
| `/pay/webhook` | POST | Checks the Paystack signature on the raw body, handles `charge.success`, `subscription.*` and `invoice.payment_failed` |

Other methods get 405 (except `/pay/webhook`). Unknown routes get 404.

## Database

Tables in `src/db.js`. On start, `ensureColumns` adds new columns to databases made by older versions.

**users**

| Column | Type | Note |
| --- | --- | --- |
| `telegram_id` | INTEGER PK | Chat ID |
| `name`, `role`, `industry`, `experience`, `goals`, `tone` | TEXT | From onboarding or `/settings` |
| `length_pref` | TEXT | `short`, `medium`, `long`, or null |
| `topics` | TEXT | JSON array, max 5 |
| `samples` | TEXT | JSON array of past posts, max 5 |
| `email` | TEXT | Billing email for Paystack |
| `onboard_step` | TEXT | `name`, `role`, `industry`, `experience`, `goals`, `topics`, `tone`, `length`, `samples`, or null |
| `waiting` | TEXT | Pending text step: `topic`, `edit:<postId>`, `refine:<postId>`, `schedule:<postId>`, `email:<plan>`, `set:<field>` |
| `plan` | TEXT | `free` (default), `pro`, `elite` |
| `plan_expires_at` | TEXT | ISO time. Null for Free and for admin-set plans |
| `period_month` | TEXT | `YYYY-MM` used for the quota reset |
| `used` | INTEGER | Posts written this month |
| `linkedin_token`, `linkedin_person_id`, `linkedin_name`, `linkedin_expires_at` | TEXT | Saved after OAuth |
| `paystack_customer_code`, `paystack_subscription_code`, `paystack_email_token` | TEXT | Saved from payments and webhooks |
| `created_at` | TEXT | ISO time |

`getOrCreateUser` inserts a new user with `onboard_step = 'name'` and resets `used` to 0 when `period_month` is not the current UTC month.

**posts**

`id`, `telegram_id`, `topic`, `content`, `status` (`draft`, `scheduled`, `published`, `failed`, `skipped`), `scheduled_at`, `published_at`, `approved_at`, `linkedin_post_id`, `feedback`, `error`, `created_at`.

**ideas**

`id`, `telegram_id`, `title`, `angle`, `created_at`.

**payments**

`id`, `reference` (unique), `telegram_id`, `plan`, `amount`, `status` (`pending`, `success`), `created_at`, `updated_at`.

**meta**

`key`, `value`. Stores Paystack plan codes created automatically, per mode (`test` / `live`).

All updates go through column whitelists (`userColumns`, `postColumns`, `paymentColumns`) so request data cannot write arbitrary columns.

## AI layer (`src/ai.js`)

- `voiceBlock(user)` builds the prompt context: name, role, industry, experience, goals, topics, tone, post length, up to 5 past posts, up to 3 approved posts, and up to 3 feedback notes from past AI changes.
- `generateIdeas(user, 3)` asks for a JSON array of `{ title, angle }`: 2 ideas from the user's topics and 1 timely idea for their industry. It tolerates code fences and plain numbered lists.
- `writePost(user, idea)` asks for a first-person post: first line under 12 words, short paragraphs, one idea, no hashtags or emojis unless the tone calls for them, length from the user's `length_pref` (short 60–100, medium 120–180, long 200–260 words), ending with a question or takeaway. It forbids invented experiences, achievements, employers, numbers and qualifications.
- `refinePost(user, content, instruction)` rewrites the draft using the user's instruction and keeps the facts.
- Mock mode (`aiMock = !config.ai.apiKey`) returns template text. "Make it shorter" (or concise, trim, brief) shortens the mock post; other instructions return it unchanged. Mock mode never calls the network.

API failures throw an error that the bot shows in chat. Nothing is retried automatically.

## Scheduler (`src/scheduler.js`)

- `startScheduler(30000)` sets an interval (unref'd so it does not keep tests alive).
- `tick()` guards against overlapping runs, loads due posts, and for each one publishes through `publisher(user, content)`. The default publisher is `linkedin.publishPost`. Tests replace it with `setPublisher(fn)`.
- Results are written to the post row (`published_at`, `linkedin_post_id`, or `error`) and sent to the user through `sendMessage`. Notification errors are logged and do not stop the loop.

## LinkedIn (`src/linkedin.js`)

- `isConfigured()` needs client ID, client secret and `PUBLIC_URL`.
- `connectUrl(tgId)` builds the authorization URL with scope `openid profile w_member_social` and a state of `<tgId>.<hmac>` (HMAC-SHA256, first 24 hex chars, secret `STATE_SECRET` or the LinkedIn client secret).
- `verifyState(state)` checks the signature with a timing-safe compare.
- `exchangeCode(code)` posts to the access token endpoint.
- `fetchProfile(token)` reads `sub` and `name` from `/v2/userinfo`.
- `publishPost(token, personId, text)` posts to `/rest/posts` with `LinkedIn-Version`, `X-Restli-Protocol-Version: 2.0.0`, author `urn:li:person:<sub>`, visibility PUBLIC, MAIN_FEED distribution, lifecycle PUBLISHED.

See `docs/linkedin-setup.md` for app setup and limits.

## Payments (`src/payments.js`)

See [payments.md](payments.md). Short version: `/subscription` → email if missing → `startCheckout` → Paystack page → `/pay/callback` verifies and activates, or `charge.success` webhook activates. Renewals extend `plan_expires_at`; `subscription.disable` and past expiry dates drop the user to Free. Webhook signatures are checked over the raw body (`Paystack-Signature` with `whsec_...`, or `x-paystack-signature` with the secret key).

## Logging

`src/log.js` writes errors to the console and to `data/errors.log` as JSON lines (`at`, `scope`, `message`). `/status` shows the last 5. Logging never throws.

## Configuration

All values are read in `src/config.js` from `.env` (if present) or the environment. See `.env.example` for comments.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port (this chat's preview uses `3008`) |
| `PUBLIC_URL` | empty | Public base URL for OAuth, LinkedIn and Paystack callbacks |
| `TELEGRAM_BOT_TOKEN` | empty | Bot token; off when empty |
| `TELEGRAM_BOT_USERNAME` | empty | Bot username for web links (`https://t.me/<name>?start=web`) |
| `ADMIN_TELEGRAM_IDS` | empty | Comma-separated numeric IDs for `/setplan` |
| `AI_API_KEY` | empty | Empty means mock AI |
| `AI_BASE_URL` | `https://api.openai.com/v1` | OpenAI-compatible base URL |
| `AI_MODEL` | `gpt-4o-mini` | Model name |
| `LINKEDIN_CLIENT_ID` / `LINKEDIN_CLIENT_SECRET` | empty | LinkedIn app credentials |
| `LINKEDIN_REDIRECT_URI` | `<PUBLIC_URL>/linkedin/callback` | Override for the callback |
| `LINKEDIN_API_VERSION` | `202611` | `LinkedIn-Version` header (`YYYYMM`) |
| `STATE_SECRET` | LinkedIn client secret, then `dev-secret` | OAuth state signing key |
| `PAYSTACK_SECRET_KEY` | empty | Paystack secret key; payments off when empty |
| `PAYSTACK_WEBHOOK_SECRET` | empty | Optional `whsec_...` signing secret |
| `PAYSTACK_CURRENCY` | `USD` | Currency for plans and amounts |
| `PAYSTACK_PLAN_PRO` / `PAYSTACK_PLAN_ELITE` | empty | Optional plan codes; created automatically when empty |
| `DATA_FILE` | `data/vynqo.db` | SQLite path; `errors.log` is written in the same folder |

## Checks

- `npm run check`: `node --check` on every file in `src/` and `scripts/`.
- `npm run smoke`: offline check with a temporary SQLite file, mock AI and a fake LinkedIn publisher. Covers the profile fields, settings helpers, approved posts and feedback in the AI context, quota, plan values, scheduler with and without a connection, no early publish, OAuth state signing, the connect URL scope, a `/start` update through the bot handler, Paystack activation, renewal extension, expiry downgrade, webhook signature checks and events (`charge.success`, repeated delivery, `subscription.disable`).

## Not tested live yet

There were no API keys when this build was made. Telegram polling, the real AI call, the LinkedIn token exchange and `POST /rest/posts`, and the Paystack checkout, verify and webhook calls have not been run against the live services. The request shapes follow the current API docs. Check them with real keys before opening to users.
