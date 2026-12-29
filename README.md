# Vynqo

AI writes LinkedIn posts in your voice. You approve them in Telegram. Vynqo schedules and publishes them to LinkedIn.

Repo: <https://github.com/Omonire/vynqo>

The app has no npm dependencies. It uses Node built-ins: `http`, `fetch`, `node:sqlite`. Needs Node 22.13 or newer.

## What works in this build

- Web landing page at `/` that sends visitors to the Telegram bot. The bot link comes from `TELEGRAM_BOT_USERNAME`.
- Telegram onboarding: name, role, industry, experience, goals, topics, tone, post length, and past post samples (voice learning).
- `/ideas`: 2 post ideas from the user's topics and 1 timely idea for their industry. `/write <topic>` drafts from a topic.
- Preview in Telegram with buttons: Approve and schedule, Post now, Edit text, Ask AI to change, Regenerate, Skip.
- Commands for content and voice: `/drafts`, `/draft <id>`, `/approve`, `/edit`, `/regenerate`, `/schedule`, `/history`, `/profile`, `/settings`, `/status`.
- AI context: profile fields, past posts, approved posts and feedback notes. It must not invent experience, numbers or qualifications.
- Scheduling in UTC (in 1 hour, tomorrow 9:00, post now, or custom `YYYY-MM-DD HH:MM`). A loop publishes due posts.
- LinkedIn login with OAuth ("Share on LinkedIn" scope `w_member_social`), publish to the personal profile, and `/disconnect`.
- Plans: Free (3 posts a month), Pro $4.99 (30 posts a month), Pro Plus / Elite $9.99 (120 posts a month).
  Quota resets each calendar month. `/subscription` upgrades through Paystack (monthly renewal, cancel, expiry). `/setplan <telegram_id> <free|pro|elite>` for admins.
- Error log at `data/errors.log`; `/status` shows the latest errors and the webhook URLs.

## What is not built yet

- Live testing with real Telegram, AI, LinkedIn and Paystack keys (the code was checked offline only).
- Enforcing the plan feature split (only the monthly post count is enforced).
- Posting to LinkedIn company pages (needs the vetted Community Management API).
- Live trend data and growth analytics (the timely idea in `/ideas` is from the AI, not a trend feed).
- Retry of a failed post (failed posts are shown in `/status`; write a new post instead).

See [docs/audit.md](docs/audit.md) for the full audit and answers to the handoff questions.

## Setup

1. Copy `.env.example` to `.env` and fill in the values.
2. Telegram: talk to @BotFather, make a bot, put the token in `TELEGRAM_BOT_TOKEN`. Put the bot username (without `@`) in `TELEGRAM_BOT_USERNAME`, so the web page can link to it. Put your numeric Telegram ID in `ADMIN_TELEGRAM_IDS`.
3. AI: put any OpenAI-compatible key in `AI_API_KEY`, and change `AI_BASE_URL` / `AI_MODEL` if needed. Without a key, Vynqo uses mock drafts so you can test the whole flow.
4. LinkedIn: make an app at https://developer.linkedin.com/. Add the products "Share on LinkedIn" and "Sign In with LinkedIn using OpenID Connect". Add the redirect URL `<PUBLIC_URL>/linkedin/callback`. Put the client ID and secret in `.env`.
5. Paystack: make an account at https://paystack.com/ and put the secret key in `PAYSTACK_SECRET_KEY`. Add the webhook URL `<PUBLIC_URL>/pay/webhook` in the Paystack dashboard. Details: [docs/payments.md](docs/payments.md).
6. `PUBLIC_URL` must be reachable by the user's browser. On a local machine, use a tunnel (for example ngrok) and set `PUBLIC_URL` to the tunnel URL.
7. Start: `npm start` (or `npm run dev` for watch mode). Landing page: http://localhost:3000. Operator status page: http://localhost:3000/status. Health: `/health`.

Full setup, bot commands, API details and limits: [docs/](docs/README.md).

## Brand, docs and ads

- **Docs:** [docs/README.md](docs/README.md) — handoff audit, product, bot, architecture, LinkedIn setup, payments, brand, design tokens, marketing kit.
- **Brand tokens:** [brand/tokens.json](brand/tokens.json) and the generated `brand/tokens.css`. Fonts and logos are in `brand/`. Rebuild CSS with `node scripts/build-tokens.mjs`.
- **Web page:** `public/index.html` + `public/landing.css`, served by `src/server.js` at `/`.
- **Advertisement:** [Advertisement/README.md](Advertisement/README.md) — 20 posters (PNG + SVG), two promo videos with music (square and vertical), the audio track, and the Framer Motion + ffmpeg studio that builds them.
- **Export all ad media:** `npm run export:ads` writes `export/vynqo-ad-assets.zip`. The zip holds the posters, video covers, video files, soundtrack, brand logos, tokens and fonts. No dependencies needed.

## Checks

- `npm run check`: syntax check for all files in `src/` and `scripts/`.
- `npm run smoke`: runs DB, mock AI, quota, scheduler and LinkedIn OAuth state logic with no network calls.

## Files

- `src/server.js`: HTTP server: landing page, `/health`, `/status`, `/linkedin/connect`, `/linkedin/callback`.
- `src/bot.js`: Telegram commands, onboarding, inline buttons.
- `src/scheduler.js`: publishes due posts every 30 seconds.
- `src/ai.js`: ideas, drafts, refinement. Uses the LLM API, or mock text when no key is set.
- `src/linkedin.js`: OAuth URL, token exchange, profile fetch, post publish.
- `src/payments.js`: Paystack plans, checkout, verify, webhook, renewals, cancel, expiry.
- `src/log.js`: error log file (`data/errors.log`) and recent errors for `/status`.
- `src/db.js`: SQLite tables: `users`, `posts`, `ideas`, `payments`, `meta`.
- `src/plans.js`: plan limits and features.
- `src/telegram.js`: Telegram Bot API calls and long polling.
- `src/config.js`: reads `.env`.
- `public/`: landing page.
- `brand/`: design tokens, fonts, logos.
- `docs/`: documentation.
- `Advertisement/`: posters, videos, audio, ad studio.
