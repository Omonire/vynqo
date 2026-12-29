# Architecture

## Stack

- **Runtime:** Node.js 22.13 or newer (built and tested on Node 24). No npm dependencies in the app.
- **Built-ins used:** `node:http`, global `fetch`, `node:sqlite` (`DatabaseSync`), `node:crypto`, `node:fs`, `node:path`, `process.loadEnvFile`.
- **Storage:** SQLite file at `data/vynqo.db` (WAL mode). The folder is git-ignored.
- **Telegram:** Bot API long polling. No webhook, no public URL needed for the bot.
- **AI:** any OpenAI-compatible `POST {AI_BASE_URL}/chat/completions`. When `AI_API_KEY` is empty, a built-in mock writes template ideas and posts so every flow can be tested offline.
- **LinkedIn:** OAuth 2.0 (OpenID Connect + Share on LinkedIn) and REST posts API, personal profile only.
- **Web:** one HTTP server serves the landing page, the brand files, `/health`, `/status`, and the LinkedIn OAuth routes.
- **Ads:** the ad studio in `Advertisement/studio/` uses React, Framer Motion, Vite, Playwright (frame capture) and ffmpeg (encode and mux). These tools are not needed to run Vynqo itself.

## Process layout

`src/server.js` starts the HTTP server. When `TELEGRAM_BOT_TOKEN` is set, it also starts the bot polling loop and the scheduler. Without a token the web server still runs (useful for previewing the landing page), and `/health` reports `"bot": false`.

```
src/
  server.js     HTTP: landing page, static brand files, /health, /status, /linkedin/*
  bot.js        Telegram commands, onboarding, inline buttons, previews
  telegram.js   Bot API calls and polling loop
  scheduler.js  30-second loop that publishes due posts
  linkedin.js   OAuth URL, state signing, token exchange, profile, publish
  ai.js         Ideas, post writing, refinement; live API or mock
  db.js         SQLite schema and queries
  plans.js      Plan table, prices and features
  config.js     Reads .env and process env
```

## HTTP routes

| Route | Method | Response |
| --- | --- | --- |
| `/` | GET | Landing page (`public/index.html`) with the Telegram bot link filled in from `TELEGRAM_BOT_USERNAME` |
| `/landing.css` | GET | Landing page styles |
| `/brand/*` | GET | Files from `brand/`: `tokens.css`, fonts, logos. Paths that try to leave the folder return 404. |
| `/health` | GET | JSON: `{ ok, bot, botUsername, ai, linkedin }` |
| `/status` | GET | Plain HTML server status page for the operator |
| `/linkedin/connect?tg=<id>` | GET | 302 to LinkedIn, or 503 when LinkedIn settings are missing, or 400 when `tg` is not numeric |
| `/linkedin/callback` | GET | Handles OAuth `code` and `state`, saves the token, sends a Telegram message, shows a small HTML page |

Other methods get 405. Unknown routes get 404.

## Database

Three tables in `src/db.js`:

**users**

| Column | Type | Note |
| --- | --- | --- |
| `telegram_id` | INTEGER PK | Chat ID |
| `name`, `role`, `tone` | TEXT | From onboarding |
| `topics` | TEXT | JSON array, max 5 |
| `samples` | TEXT | JSON array of past posts, max 5 |
| `onboard_step` | TEXT | `name`, `role`, `topics`, `tone`, `samples`, or null |
| `waiting` | TEXT | Pending text step: `topic`, `edit:<postId>`, `refine:<postId>`, `schedule:<postId>` |
| `plan` | TEXT | `free` (default), `pro`, `elite` |
| `period_month` | TEXT | `YYYY-MM` used for the quota reset |
| `used` | INTEGER | Posts written this month |
| `linkedin_token`, `linkedin_person_id`, `linkedin_name`, `linkedin_expires_at` | TEXT | Saved after OAuth |
| `created_at` | TEXT | ISO time |

`getOrCreateUser` inserts a new user with `onboard_step = 'name'` and resets `used` to 0 when `period_month` is not the current UTC month.

**posts**

`id`, `telegram_id`, `topic`, `content`, `status` (`draft`, `scheduled`, `published`, `failed`, `skipped`), `scheduled_at`, `published_at`, `error`, `created_at`.

**ideas**

`id`, `telegram_id`, `title`, `angle`, `created_at`.

All updates go through column whitelists (`userColumns`, `postColumns`) so request data cannot write arbitrary columns.

## AI layer (`src/ai.js`)

- `voiceBlock(user)` builds the prompt context: name, role, topics, tone and up to 5 past posts, with an instruction to copy voice and rhythm rather than content.
- `generateIdeas(user, 3)` asks for a JSON array of `{ title, angle }`. It tolerates code fences and plain numbered lists.
- `writePost(user, idea)` asks for a first-person post: first line under 12 words, short paragraphs, one idea, no invented facts, no hashtags or emojis unless the tone calls for them, 100 to 220 words, ending with a question or takeaway.
- `refinePost(user, content, instruction)` rewrites the draft using the user's instruction and keeps the facts.
- Mock mode (`aiMock = !config.ai.apiKey`) returns template text. "Make it shorter" (or concise, trim, brief) shortens the mock post; other instructions return it unchanged. Mock mode never calls the network.

API failures throw an error that the bot shows in chat. Nothing is retried automatically.

## Scheduler (`src/scheduler.js`)

- `startScheduler(30000)` sets an interval (unref'd so it does not keep tests alive).
- `tick()` guards against overlapping runs, loads due posts, and for each one publishes through `publisher(user, content)`. The default publisher is `linkedin.publishPost`. Tests replace it with `setPublisher(fn)`.
- Results are written to the post row and sent to the user through `sendMessage`. Notification errors are logged and do not stop the loop.

## LinkedIn (`src/linkedin.js`)

- `isConfigured()` needs client ID, client secret and `PUBLIC_URL`.
- `connectUrl(tgId)` builds the authorization URL with scope `openid profile w_member_social` and a state of `<tgId>.<hmac>` (HMAC-SHA256, first 24 hex chars, secret `STATE_SECRET` or the LinkedIn client secret).
- `verifyState(state)` checks the signature with a timing-safe compare.
- `exchangeCode(code)` posts to the access token endpoint.
- `fetchProfile(token)` reads `sub` and `name` from `/v2/userinfo`.
- `publishPost(token, personId, text)` posts to `/rest/posts` with `LinkedIn-Version`, `X-Restli-Protocol-Version: 2.0.0`, author `urn:li:person:<sub>`, visibility PUBLIC, MAIN_FEED distribution, lifecycle PUBLISHED.

See `docs/linkedin-setup.md` for app setup and limits.

## Configuration

All values are read in `src/config.js` from `.env` (if present) or the environment. See `.env.example` for comments.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port (this chat's preview uses `3008`) |
| `PUBLIC_URL` | empty | Public base URL for OAuth redirect |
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
| `DATA_FILE` | `data/vynqo.db` | SQLite path |

## Checks

- `npm run check`: `node --check` on every file in `src/` and `scripts/`.
- `npm run smoke`: offline check with a temporary SQLite file and a fake LinkedIn publisher. Covers mock AI, quota, plan values, scheduler with and without a connection, no early publish, OAuth state signing, the connect URL scope, and a `/start` update through the bot handler.

## Not tested live yet

There were no API keys when this build was made. Telegram polling, the real AI call, the LinkedIn token exchange and `POST /rest/posts` have not been run against the live services. The request shapes follow the current API docs. Check them with real keys before opening to users.
