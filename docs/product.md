# Product

## The problem

Consistent posting on LinkedIn brings opportunities. Most people stop because drafting takes time, and because writing in a public voice feels awkward. Posting tools make it worse: they add another dashboard and still hand back a blank box. Generic AI writes like a press release, not like the person.

## The Vynqo answer

Vynqo is a ghostwriter in Telegram.

- It **learns the user's voice** from 1 to 3 past posts, plus their role, topics and tone.
- It **suggests ideas** and **drafts posts** in the first person.
- It **asks before it acts**. Every post is a preview with buttons. Nothing goes to LinkedIn without a tap.
- It **refines on request**: "make it shorter", "add a short story".
- It **schedules and publishes** to the user's personal LinkedIn profile and reports back in chat.

The user never opens a new dashboard. The whole product is a chat.

## Who it is for

Founders, consultants, freelancers, job seekers, creators, and busy professionals who want a posting habit without a writing block.

## The user journey

1. **Web page** (`/`): explains the product in one screen and sends the user to the bot with **Start on Telegram** (`https://t.me/<bot>?start=web`).
2. **Onboarding** in Telegram: `/start` → name → role → topics → tone → past posts (`/skip` or `/done` ends the sample step).
3. **Ideas** (`/ideas`): 3 titles with a one-line angle and a "Write idea N" button. Or `/write <topic>` directly.
4. **Draft preview**: the full post text with inline buttons:
   - **Approve and schedule**: in 1 hour, tomorrow 09:00 UTC, or a custom `YYYY-MM-DD HH:MM` UTC time.
   - **Post now**: schedules for the current moment and runs the publisher at once.
   - **Edit text**: replaces the post with the user's text.
   - **Ask AI to change**: one instruction, AI rewrites the post in the user's voice.
   - **Regenerate**: writes a new draft for the same topic.
   - **Skip**: marks the draft skipped.
5. **Connect LinkedIn** (`/connect`): OAuth login, token stored on the user row.
6. **Publish**: the scheduler checks every 30 seconds. Due posts go to `POST /rest/posts`. The user gets "Published to LinkedIn: …" or a failure message with the reason and fix.
7. **Status** (`/status`): plan, posts used this month, LinkedIn state, scheduled posts, drafts, failed posts.

## Plans

| Plan | Price | Posts a month | Listed features |
| --- | --- | --- | --- |
| Free | $0 | 3 | Voice learning, ideas, preview and approval in Telegram, scheduling and publishing |
| Pro | $4.99 | 30 | Everything in Free, full voice learning, ideas, AI refinement, scheduling and auto-publishing |
| Pro Plus (Elite) | $9.99 | 120 | Everything in Pro, plus all new features as they ship (trends, growth insights) |

Notes:

- Quota resets each calendar month (UTC) the next time the user is seen.
- In this build, only the monthly post count is enforced by plan. The feature list is the target split: scheduling, refinement and regeneration are currently available to all users so the flow can be tested on Free. Switch a plan with `/setplan <telegram_id> <free|pro|elite>` as an admin.
- Payments are not connected. `/upgrade` explains this, and the web page says the same.

## What is built

- Web landing page with a single job: send people to Telegram.
- Telegram bot: onboarding, voice samples, ideas, drafts, preview, edit, AI refine, regenerate, skip.
- Scheduling in UTC with a background publisher loop.
- LinkedIn OAuth and publish to a personal profile (`w_member_social`).
- SQLite storage for users, posts and ideas.
- Plans and a monthly quota check.
- Mock AI mode so the whole flow works without any API key.
- Brand tokens, docs, 20 posters, 2 promo videos with music.

## What is not built yet

- Payments (Stripe or Paystack) and self-serve upgrades.
- Posting to LinkedIn company pages (needs the vetted Community Management API).
- Trend intelligence and growth analytics (LinkedIn's reading products are closed or restricted).
- Automatic retry for a failed post. A failed post stays in `/status` with its error; the user writes a new post.
- Image or document posts. Text only.
- Time zones other than UTC in the bot wording.

## Next steps after this MVP

1. Add payments and connect them to `/upgrade` and plan changes.
2. Enforce the plan feature split (Pro for scheduling and refine).
3. Add a retry button on failed posts and warn the user before the LinkedIn token expires.
4. Add a data source for topic trends and post performance if the user wants growth insights.
5. Submit a Community Management API request only if company page posting is needed.
