# Vynqo documentation

Vynqo is an AI LinkedIn ghostwriter that lives in Telegram. It learns the user's voice, sends post ideas and drafts, takes approval with inline buttons, schedules posts and publishes them to LinkedIn. Paid plans are billed through Paystack.

Start here:

| Doc | Read it for |
| --- | --- |
| [Handoff audit](audit.md) | Answers to the handoff questions, what changed, what is open, timeline |
| [Product](product.md) | What Vynqo does, who it is for, plans, and what is not built |
| [Telegram bot](telegram-bot.md) | Every command, onboarding step, button and admin action |
| [Architecture](architecture.md) | How the code is laid out, the database, the scheduler, AI, payments and logging |
| [LinkedIn setup](linkedin-setup.md) | Creating the LinkedIn app, OAuth, the posting call, limits |
| [Payments](payments.md) | Paystack setup, checkout, webhook, renewals, cancel, expiry |
| [Brand guide](brand.md) | Voice, logo, colour, type and motion rules |
| [Design tokens](design-tokens.md) | Token groups, CSS names, and how web, posters and video share them |
| [Marketing kit](marketing-kit.md) | The 20 posters, the two promo videos with music, captions, and how to rebuild |

## Repo map

```
vynqo/
  src/                 Node server: Telegram bot, scheduler, AI, LinkedIn, Paystack, SQLite, log
  scripts/             smoke check, design token build, ad export
  public/              Landing page (HTML, CSS) that sends users to Telegram
  brand/               Design tokens, fonts, logo files
  docs/                This folder
  Advertisement/       Posters, promo videos, audio, and the ad studio source
  README.md            Quick start
  .env.example         All settings with comments
```

## The short version

1. A user opens the web page and taps **Start on Telegram**. They land in a chat with the Vynqo bot.
2. `/start` runs onboarding: name, role, industry, experience, goals, topics, tone, post length, and 1 to 3 past posts for voice learning.
3. `/ideas` gives 3 angles (2 from their topics, 1 timely). Tapping one, or sending `/write <topic>`, makes a draft.
4. The draft arrives as a Telegram message with buttons: approve and schedule, post now, edit, ask AI to change, regenerate, skip.
5. `/connect` links the user's LinkedIn profile once. A loop publishes scheduled posts when they are due and messages the user.
6. `/drafts`, `/approve`, `/edit`, `/regenerate`, `/schedule`, `/history`, `/profile`, `/settings` manage content and voice from the chat.
7. Plans set a monthly post count: Free 3, Pro $4.99 (30), Pro Plus (Elite) $9.99 (120). `/subscription` upgrades through Paystack.
