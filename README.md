# Vynqo

AI writes LinkedIn posts in your voice. You approve them in Telegram. Vynqo schedules and publishes them to LinkedIn.

Repo: <https://github.com/Omonire/vynqo>

The app has no npm dependencies. It uses Node built-ins: `http`, `fetch`, `node:sqlite`. Needs Node 22.13 or newer.

## What works in this build

- Web landing page at `/` that sends visitors to the Telegram bot. The bot link comes from `TELEGRAM_BOT_USERNAME`.
- Telegram onboarding: name, role, topics, tone, past post samples (voice learning).
- `/ideas`: 3 post ideas from AI, based on the user's profile and voice samples.
- `/write <topic>` or button "Write idea N": AI drafts a post.
- Preview in Telegram with buttons: Approve and schedule, Post now, Edit text, Ask AI to change, Regenerate, Skip.
- Scheduling in UTC (in 1 hour, tomorrow 9:00, or custom `YYYY-MM-DD HH:MM`). A loop publishes due posts.
- LinkedIn login with OAuth ("Share on LinkedIn" scope `w_member_social`) and publish to the user's personal profile.
- Plans: Free (3 posts a month), Pro $4.99 (30 posts a month), Pro Plus / Elite $9.99 (120 posts a month).
  Quota resets each calendar month. `/setplan <telegram_id> <free|pro|elite>` for admins.

## What is not built yet

- Payments (Stripe or Paystack). `/upgrade` only shows a message.
- Posting to LinkedIn company pages (needs the vetted Community Management API).
- Trend intelligence and growth analytics.
- Retry of a failed post (failed posts are shown in `/status`; write a new post instead).

## Setup

1. Copy `.env.example` to `.env` and fill in the values.
2. Telegram: talk to @BotFather, make a bot, put the token in `TELEGRAM_BOT_TOKEN`. Put the bot username (without `@`) in `TELEGRAM_BOT_USERNAME`, so the web page can link to it. Put your numeric Telegram ID in `ADMIN_TELEGRAM_IDS`.
3. AI: put any OpenAI-compatible key in `AI_API_KEY`, and change `AI_BASE_URL` / `AI_MODEL` if needed. Without a key, Vynqo uses mock drafts so you can test the whole flow.
4. LinkedIn: make an app at https://developer.linkedin.com/. Add the products "Share on LinkedIn" and "Sign In with LinkedIn using OpenID Connect". Add the redirect URL `<PUBLIC_URL>/linkedin/callback`. Put the client ID and secret in `.env`.
5. `PUBLIC_URL` must be reachable by the user's browser. On a local machine, use a tunnel (for example ngrok) and set `PUBLIC_URL` to the tunnel URL.
6. Start: `npm start` (or `npm run dev` for watch mode). Landing page: http://localhost:3000. Operator status page: http://localhost:3000/status. Health: `/health`.

Full setup, bot commands, API details and limits: [docs/](docs/README.md).

## Brand, docs and ads

- **Docs:** [docs/README.md](docs/README.md) — product, bot, architecture, LinkedIn setup, brand, design tokens, marketing kit.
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
- `src/db.js`: SQLite tables: `users`, `posts`, `ideas`.
- `src/plans.js`: plan limits and features.
- `src/telegram.js`: Telegram Bot API calls and long polling.
- `src/config.js`: reads `.env`.
- `public/`: landing page.
- `brand/`: design tokens, fonts, logos.
- `docs/`: documentation.
- `Advertisement/`: posters, videos, audio, ad studio.
