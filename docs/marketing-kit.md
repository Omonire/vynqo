# Marketing kit

Everything Vynqo needs to show up in public: 20 posters, two promo videos with music, and the source to rebuild them.

## Folder map

```
Advertisement/
  README.md                  How to rebuild and use the assets
  posters/
    vynqo-poster-01.png      Finished poster, 1080 x 1350 (4:5), for LinkedIn, Instagram, X
    ...
    vynqo-poster-20.png
    src/vynqo-poster-01.svg  Editable SVG source of each poster (self-contained fonts)
  video/
    vynqo-promo-square.mp4   1080 x 1080, 16 s, with music (LinkedIn feed, X, Instagram square)
    vynqo-promo-vertical.mp4 1080 x 1920, 16 s, with music (Reels, TikTok, Stories, Shorts)
    vynqo-promo-square-poster.jpg
    vynqo-promo-vertical-poster.jpg
    vynqo-promo.wav          The music and sound effects track
  studio/                    Source: Framer Motion scene, poster generator, audio synth, render scripts
```

## The 20 posters

| # | Headline | Idea | Best for |
| --- | --- | --- | --- |
| 01 | LinkedIn posts in your voice. Approved from Telegram. | Brand launch hero | Launch post, pinned image |
| 02 | Approve a post from Telegram. | Telegram chat mock with draft buttons | Product demo post |
| 03 | It writes like you. | Voice learning, sample bars | Feature explainer |
| 04 | Stuck? Send /ideas. | Three idea cards on volt | Idea feature, story |
| 05 | Your whole LinkedIn workflow. One chat. | Command chips | Onboarding post |
| 06 | Free. 3 posts a month. | Free plan card, big "3" | Free plan push |
| 07 | Pro. $4.99 a month. 30 posts. | Plan card with features | Pro plan push |
| 08 | Pro Plus (Elite). $9.99 a month. 120 posts. | Violet plan card | Elite plan push |
| 09 | Schedule it. Forget it. | Time card, tomorrow 09:00 UTC | Scheduling feature |
| 10 | You approve. Vynqo publishes. | Control panel with buttons | Trust and control |
| 11 | Make it shorter. | Refine chat before and after | AI refinement |
| 12 | Consistency beats intensity. | Quote card on paper | Engagement post |
| 13 | Never stare at a blank post box again. | Blinking cursor | Pain point post |
| 14 | Connect. Approve. Done. | Three big steps | Quick explainer ad |
| 15 | Built for people with something to say. | Founder, consultant, creator, job seeker | Audience post |
| 16 | Tell Vynqo who you are. Once. | Onboarding chat steps | Onboarding feature |
| 17 | Everything, in one chat. | Feature checklist grid | Full feature post |
| 18 | Your next post is one /write away. | Command card on violet | CTA post |
| 19 | Posting takes minutes. Or one message. | Old way vs Vynqo way | Comparison ad |
| 20 | Start posting from Telegram. | Logo end card | Final CTA, carousel end |

Every poster uses the Vynqo mark, the Sora typeface and the colours in `brand/tokens.json`. The poster source file for a given number matches the PNG name.

## The promo videos

Both videos are 16 seconds and 30 fps, cut on a 120 BPM grid (8 bars of 2 s). Scenes start at 0.0, 3.2, 6.4, 9.6 and 12.8 seconds:

1. **0.0 – 3.2 s, Hook:** "Your LinkedIn voice. On autopilot." with the Vynqo mark, orbit rings and a voice wave.
2. **3.2 – 6.4 s, Voice:** "It learns how you write." with sample lines and a saved voice check.
3. **6.4 – 9.6 s, Ideas:** "One message. Three ideas." Three idea cards, then a tap on "Write idea 2" and a draft preview.
4. **9.6 – 12.8 s, Approve:** "You approve. Vynqo publishes." The approve key is pressed, a time is picked, and a LinkedIn card turns to "Published".
5. **12.8 – 16.0 s, Plans and CTA:** the mark scales in, the three plans appear, and the end card says "Open Telegram. Send /start."

The motion is built with **Framer Motion**. `Advertisement/studio/src/MotionVideo.jsx` binds every position, scale, opacity and rotation to one Framer Motion `MotionValue` (time in seconds) through `useTransform`. The same file runs live in a browser (`npm run motion` in `Advertisement/studio`) and is stepped frame by frame for the video render, so the video is the real Framer Motion composition, not a copy.

The audio is made in Node with no samples: a warm pad, pluck arpeggio, sub bass, soft kick, hats, scene risers and a bell on the logo reveal. It is written as a 48 kHz stereo WAV and muxed with ffmpeg.

## Suggested captions

Use these as starting points. Adjust to your own voice. Do not add claims that are not true.

- **Launch:** "I built Vynqo. It writes LinkedIn posts in your voice, sends them to you on Telegram, and publishes the ones you approve. Free plan: 3 posts a month. Send /start to @VynqoBot." (Replace the handle with your real bot handle.)
- **Feature:** "Most posting tools give you a dashboard. Vynqo gives you a chat. Send /ideas, pick one, approve it, done."
- **Schedule:** "You do not need to be at your desk at 9 a.m. Pick a time in Telegram. Vynqo publishes it for you."
- **Plans:** "Free: 3 posts a month. Pro: $4.99 for 30. Pro Plus: $9.99 for 120 plus every new feature. Start free, move up when you are ready."

Keep captions honest: upgrades run inside Telegram with `/subscription` through Paystack. Test the paid flow in Paystack test mode before you sell paid plans.

## Rebuilding

See `Advertisement/README.md` for the exact commands. In short:

```bash
cd Advertisement/studio
npm install
npx playwright install chromium
npm run posters     # 20 SVGs + 20 PNGs
npm run audio       # music and sound effects WAV
npm run video       # square + vertical MP4 with audio (uses ffmpeg)
```

If the bot username changes, set `TELEGRAM_BOT_USERNAME` and run the poster and video scripts again. The CTA text uses the brand line "Open Telegram" and does not hard-code a handle.
