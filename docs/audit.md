# Handoff audit

Audit of the Vynqo codebase against the handoff document, with answers to its questions and the work done in this pass.

## Answers to the handoff questions

**1. What parts of the codebase are functional?**

Everything below was tested offline (`npm run check`, `npm run smoke`, and a mocked bot flow test). Nothing has been run with live Telegram, AI or LinkedIn keys yet, because there were no keys.

- Telegram bot (long polling, private chats): onboarding, ideas, drafts, preview, edit, AI change, regenerate, skip/save, schedule, publish now, status, history, profile, settings, help, cancel.
- AI layer: ideas (2 from topics + 1 timely), post writing, refinement. Works with any OpenAI-compatible API, or with the built-in mock when `AI_API_KEY` is empty.
- Scheduler: own loop every 30 s publishes due posts.
- LinkedIn: OAuth 2.0 link, signed state, token exchange, profile fetch, `POST /rest/posts` to the personal profile. Disconnect clears the token.
- Plans and quota: Free 3, Pro 30, Pro Plus (Elite) 120 posts a month, reset each UTC month.
- Paystack: checkout link, callback verification, webhook (signature check), renewal, expiry, cancel renewal.
- Web: landing page (`/`), operator status (`/status`), health (`/health`), LinkedIn login routes, Paystack callback and webhook routes.
- Error logging to `data/errors.log` and the latest errors on `/status`.
- Brand, docs, 20 posters, 2 promo videos with music, ad export (`npm run export:ads`).

**2. What is the current backend architecture?**

One Node.js process, no npm dependencies in the app. `src/server.js` serves HTTP and, when `TELEGRAM_BOT_TOKEN` is set, starts the Telegram polling loop and the 30 s scheduler in the same process. SQLite (`node:sqlite`) stores everything. Details: [architecture.md](architecture.md).

**3. Which AI model/API is currently being used?**

Any OpenAI-compatible chat completions API (`POST {AI_BASE_URL}/chat/completions`). Default: `gpt-4o-mini` at `https://api.openai.com/v1`. Change `AI_MODEL` and `AI_BASE_URL` in `.env` to use another provider (for example Google Gemini's OpenAI-compatible endpoint, Groq or OpenRouter). With no key, mock drafts are used.

**4. Is the database already configured?**

Yes. SQLite file `data/vynqo.db` (WAL mode), created on first start. Tables: `users`, `posts`, `ideas`, `payments`, `meta`. New columns are added to older files automatically on start.

**5. Has LinkedIn API access been obtained?**

No. You need a LinkedIn app at <https://developer.linkedin.com/>. Self-serve products: **Share on LinkedIn** (`w_member_social`) and **Sign In with LinkedIn using OpenID Connect** (`openid profile`). That allows text posts to a personal profile. Company page posts need the vetted **Community Management API**. Reading posts and analytics needs `r_member_social`, which is closed. Vynqo does not use scraping or unofficial methods. Steps: [linkedin-setup.md](linkedin-setup.md).

**6. Is OAuth authentication implemented?**

Yes, for LinkedIn (`/linkedin/connect`, `/linkedin/callback`). State is signed with HMAC-SHA256 and checked with a timing-safe compare. The token and expiry are saved on the user row. Telegram users are identified by their private chat ID; there is no separate login.

**7. How will scheduled posts be processed?**

LinkedIn's API has no schedule field. Vynqo stores `scheduled_at` (UTC) and the scheduler loop checks every 30 s for due posts, publishes them, saves `linkedin_post_id`, and messages the user on success or failure. A failed post can be opened again with `/draft`, but there is no automatic retry yet.

**8. Which payment provider should be used?**

Paystack. It supports cards in Nigeria, Ghana, South Africa, Kenya and international cards, has monthly plans and subscriptions, and has a test mode. It is implemented in `src/payments.js` with the flow described in [payments.md](payments.md). Stripe would give better coverage for cards outside Africa; it can be added later behind the same functions (`startCheckout`, `verifyPayment`, `cancelSubscription`) if needed.

**9. What security measures are needed?**

Already in place: secrets only in `.env` (git-ignored); no tokens in the repo; signed OAuth state; webhook signature checks over the raw body with constant-time compares; `/pay/callback` always verifies with Paystack; API errors are not echoed in full; SQL column whitelists; static file path guard; bot answers only private chats and scopes posts by Telegram ID.

Before real users, add: HTTPS in front of the server (reverse proxy), strict file permissions on `.env` and `data/`, encrypted backup of `data/vynqo.db`, and encryption at rest for LinkedIn and Paystack tokens (they are stored as plain text in SQLite now). Add a privacy policy and a data delete path. Set `STATE_SECRET` to a long random value. Rotate keys if a machine is shared.

**10. What is the realistic MVP timeline?**

The MVP features are built. With accounts and keys ready, the remaining work is live testing and deployment:

- Telegram bot + AI live test: 1 day
- LinkedIn app approval + live publish test: 1–3 days (app review is outside our control)
- Paystack test mode, then live: 1 day
- Deploy with HTTPS, backups, monitoring: 1 day
- Pilot with 5–10 users and fixes: 1 week

Realistic total: about 2 weeks to a paid pilot, if the LinkedIn app and Paystack account are ready.

## What this pass added or fixed

| Handoff item | Status before | Now |
| --- | --- | --- |
| Onboarding fields (industry, experience, goals, post length) | Missing | Added to onboarding, profile, settings and AI context |
| `/profile` | Missing | Added |
| `/drafts`, `/approve`, `/edit`, `/regenerate`, `/schedule`, `/history`, `/settings`, `/subscription`, `/disconnect` | Missing | Added, with buttons where useful |
| AI context from approved posts and writing feedback | Missing | Added (approved posts and refine instructions go into the prompt) |
| Trending topic suggestion | Missing | 1 of the 3 `/ideas` is a timely idea for the user's industry |
| Avoid invented experience | Prompt only | Stronger rule: no invented facts, numbers, employers or stories |
| Payments and subscriptions | Not connected | Paystack checkout, verify, webhook, renewal, expiry, cancel |
| Subscription expiry and renewals | Missing | `plan_expires_at`, expiry downgrade, webhook events |
| Publishing history / LinkedIn post ID | Partial | `/history`, `published_at`, `linkedin_post_id`, `approved_at` stored |
| Error logging | Console only | Console + `data/errors.log`, last 5 errors on `/status` |
| Health and status page | Basic | Shows Paystack and the webhook/callback URLs |
| Landing page plan note | "Payments not connected" | Points to `/subscription` in Telegram |
| Docs | No payments or audit page | Added |

## Still open

- Live keys: Telegram, AI, LinkedIn app, Paystack. Nothing has been tested against live services.
- `LINKEDIN_API_VERSION=202611` is unverified. Change it if LinkedIn rejects the header.
- Plan feature split is not enforced (only post count).
- Company page posting, growth analytics, automatic retry of a failed post, non-UTC time zones, image posts.
- **Brand:** rebranded to the proposed blue identity. Tokens, logos, landing page CSS and ad studio source now use Midnight/Electric Blue/Bright Blue/Deep Blue and Plus Jakarta Sans/Inter/IBM Plex Mono. The finished poster PNGs and promo MP4s in the repo were generated before the rebrand; run `npm run export:ads` after rebuilding them (`cd Advertisement/studio && npm run posters && npm run video`) to refresh the export zip.

## Recommendation

1. Put real keys in `.env` on a machine or server, then test: `/start` → onboarding → `/ideas` → approve → `/connect` → publish, then Paystack test mode.
2. Decide the brand direction (keep the current tokens or switch to the blue palette).
3. Before opening to users: HTTPS, DB backups, token encryption, and a simple privacy note.
