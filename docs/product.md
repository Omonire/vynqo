# Product

## The problem

Consistent posting on LinkedIn brings opportunities. Most people stop because drafting takes time, and because writing in a public voice feels awkward. Posting tools make it worse: they add another dashboard and still hand back a blank box. Generic AI writes like a press release, not like the person.

## The Vynqo answer

Vynqo is a ghostwriter in Telegram.

- It **learns the user's voice** from past posts, plus their role, industry, experience, goals, topics, tone and post length. Approved posts and AI-change feedback are added over time.
- It **suggests ideas** (two from the user's topics, one timely idea for their industry) and **drafts posts** in the first person.
- It **asks before it acts**. Every post is a preview with buttons. Nothing goes to LinkedIn without a tap.
- It **refines on request**: "make it shorter", "add a short story".
- It **never invents** personal experiences, achievements, employers, numbers or qualifications.
- It **schedules and publishes** to the user's personal LinkedIn profile and reports back in chat.

The user never opens a new dashboard. The whole product is a chat.

## Who it is for

Professionals, students, creators, entrepreneurs, founders, consultants, freelancers and job seekers who want a posting habit without a writing block.

## The user journey

1. **Web page** (`/`): explains the product in one screen and sends the user to the bot with **Start on Telegram** (`https://t.me/<bot>?start=web`).
2. **Onboarding** in Telegram: `/start` → name → role → industry → experience → goals → topics → tone → post length → past posts (`/skip` or `/done` ends the sample step).
3. **Ideas** (`/ideas`): 3 titles with a one-line angle and a "Write idea N" button. Or `/write <topic>` directly.
4. **Draft preview**: the full post text with inline buttons:
   - **Approve and schedule**: in 1 hour, tomorrow 09:00 UTC, post now, or a custom `YYYY-MM-DD HH:MM` UTC time.
   - **Post now**: schedules for the current moment and runs the publisher at once.
   - **Edit text**: replaces the post with the user's text.
   - **Ask AI to change**: one instruction, AI rewrites the post in the user's voice.
   - **Regenerate**: writes a new draft for the same topic.
   - **Skip**: marks the draft skipped; it stays in `/drafts`.
5. **Manage** with commands: `/drafts`, `/draft <id>`, `/approve`, `/edit`, `/regenerate`, `/schedule`, `/history`, `/profile`, `/settings`, `/status`.
6. **Connect LinkedIn** (`/connect`): OAuth login, token stored on the user row. `/disconnect` removes it.
7. **Publish**: the scheduler checks every 30 seconds. Due posts go to `POST /rest/posts`. The user gets "Published to LinkedIn: …" or a failure message with the reason and fix.
8. **Subscription** (`/subscription`): plan, usage, upgrade through Paystack, cancel renewal.

## Plans

| Plan | Price | Posts a month | Listed features |
| --- | --- | --- | --- |
| Free | $0 | 3 | Voice learning, ideas, preview and approval in Telegram, scheduling and publishing |
| Pro | $4.99 | 30 | Everything in Free, full voice learning, ideas, AI refinement, scheduling and auto-publishing |
| Pro Plus (Elite) | $9.99 | 120 | Everything in Pro, plus all new features as they ship (trends, growth insights) |

Notes:

- Quota resets each calendar month (UTC) the next time the user is seen.
- Only the monthly post count is enforced by plan. The feature list is the target split: scheduling, refinement and regeneration are available to all users so the flow can be tested on Free.
- Upgrades use Paystack (cards, monthly renewals). See [payments.md](payments.md). An admin can set any plan with `/setplan <telegram_id> <free|pro|elite>`.
- The Free plan limit (3 posts a month) is a proposal for sign-off. Change `postsPerMonth` in `src/plans.js` to adjust.

## What is built

- Web landing page with a single job: send people to Telegram.
- Telegram bot: onboarding, profile, voice samples, ideas, drafts, preview, edit, AI refine, regenerate, save, approve, schedule, history, settings.
- Scheduling in UTC with a background publisher loop.
- LinkedIn OAuth and publish to a personal profile (`w_member_social`); disconnect.
- SQLite storage for users, posts, ideas, payments.
- Plans, a monthly quota check, and Paystack subscriptions with renewals, cancellation and expiry.
- Mock AI mode so the whole flow works without any API key.
- Error log file and an operator status page.
- Brand tokens, docs, 20 posters, 2 promo videos with music.

## What is not built yet

- Live testing with real Telegram, AI, LinkedIn and Paystack keys (no keys were available).
- Enforcing the plan feature split (Pro for scheduling and refine).
- Posting to LinkedIn company pages (needs the vetted Community Management API).
- Trend data and growth analytics (LinkedIn's reading products are closed or restricted). The timely idea in `/ideas` comes from the AI's own knowledge, not a live trend feed.
- Automatic retry for a failed post. A failed post stays in `/status`; the user can write a new post.
- Image or document posts. Text only.
- Time zones other than UTC in the bot wording.
- Encryption at rest for LinkedIn and Paystack tokens.

## Next steps after this MVP

1. Add real keys to `.env`, test the whole journey live.
2. Decide the brand direction (current tokens or the proposed blue palette).
3. Enforce the plan feature split.
4. Add a retry button on failed posts and warn the user before the LinkedIn token expires.
5. Before real users: HTTPS, DB backups, token encryption, privacy note.
