# Vynqo brand guide

## Who Vynqo is

Vynqo is an AI LinkedIn ghostwriter that lives in Telegram. It learns how you write, drafts posts in your voice, takes your approval in chat, and publishes to LinkedIn on time.

- **One line:** LinkedIn posts in your voice. Approved from Telegram.
- **What we sell:** a posting habit you can keep. Not "10x your reach".
- **Who it is for:** founders, consultants, freelancers, job seekers and creators. People with something to say and no time to draft.
- **What makes it different:** the user does not open a new app or dashboard. They reply to a chat like a person.

## Brand personality

| We are | We are not |
| --- | --- |
| Calm and confident | Loud or hype-driven |
| Direct and warm | Cold or corporate |
| Helpful like a good editor | A robot that talks about "leveraging synergies" |
| Human and plain-spoken | Full of buzzwords and fake stats |

### Voice and tone

- Use short sentences. One idea per sentence.
- Use common words. Say what a thing does.
- Write in the active voice: "Vynqo writes the post", not "posts are generated".
- Talk about the user's work, not our technology.
- Show the product with real Telegram commands: `/start`, `/ideas`, `/write`, `/connect`.
- Never invent numbers, users, revenue or results.

### Taglines

- Primary: **LinkedIn posts in your voice. Approved from Telegram.**
- Support: An AI ghostwriter in your pocket.
- Call to action: Start on Telegram.
- Short form (posters, bio): Your voice. On autopilot.

## Logo

Files are in `brand/`:

| File | Use |
| --- | --- |
| `brand/logo-mark.svg` | App icon, avatar, favicon, small spaces. The mark alone. |
| `brand/logo-wordmark.svg` | "vynqo" wordmark only, for places that already show the mark. |
| `brand/logo.svg` | Full lockup: mark and wordmark side by side. |

The mark is a blue-to-cyan gradient "V" built from two rounded strokes. The wider left stroke is Electric Blue to Cyan; the shorter right stroke sits behind it with a thin cut between the two. The "V" reads as a check and as a voice mark. It stands for two things Vynqo always does: write in your voice, and wait for your approval.

### Logo rules

- Keep clear space around the logo equal to half the mark's width.
- Minimum mark size: 24 px. Minimum full lockup width: 120 px.
- Use the mark on dark ink, paper or volt backgrounds. The mark has a transparent background and no tile, so it sits directly on the surface.
- Do not stretch, rotate, re-colour or add shadows to the logo.
- Do not write the name in all caps in text ("Vynqo", not "VYNQO"). In the wordmark itself it is lowercase.

## Colour

The palette is built on ink (midnight navy), paper (cool off-white) and volt (electric blue). Violet is the second voice (bright blue). Cyan is the third (the mark gradient). Coral and sky are rare accents.

| Role | Token | Hex | Use |
| --- | --- | --- | --- |
| Base | `color.ink.900` | `#050816` | Page and poster backgrounds |
| Deep | `color.ink.950` | `#02040A` | Text on volt, deep shadows |
| Surface | `color.ink.800` | `#0A1028` | Cards, chat bubbles, panels |
| Raised | `color.ink.700` | `#0F1736` | Inputs, chips, secondary buttons |
| Border | `color.ink.600` | `#1A2450` | Card and button outlines |
| Paper | `color.paper.50` | `#FFFFFF` | Main text on dark, light posters |
| Muted text | `color.muted` | `#8A94B8` | Support text |
| Volt | `color.volt.500` | `#0A2BFF` | Primary action, highlights, the "V" |
| Violet | `color.violet.500` | `#0084FF` | Secondary accent, gradients |
| Cyan | `color.sky.500` | `#00CFFF` | The mark gradient, bright accents |
| Coral | `color.coral.500` | `#FF6F4D` | Rare callouts on light backgrounds |
| Sky | `color.sky.400` | `#7FD9FF` | Rare data accents |

### Colour balance

Use a rough 70 / 20 / 8 / 2 mix: 70% ink or paper, 20% surface and borders, 8% volt, 2% violet or coral. Volt is the loudest colour in the system, so use it for one thing per screen: the main button or the key word in a headline.

Contrast: ink text on volt, and paper text on ink, pass WCAG AA for body text. Do not set muted text on volt. Do not use volt for long paragraphs.

## Typography

| Role | Font | Weights | Notes |
| --- | --- | --- | --- |
| Display | Plus Jakarta Sans | 600, 700, 800 | Headlines, prices, big numbers. Letter spacing -0.02em to -0.05em. |
| Body and UI | Inter | 400, 500, 600, 700 | Paragraphs, buttons, chat text. |
| Code | IBM Plex Mono | 400, 500, 600, 700 | Telegram commands and small labels only. |

The fonts are stored in `brand/fonts/` (`PlusJakartaSans.ttf`, `Inter.ttf`, `IBMPlexMono.ttf`) and served at `/brand/fonts/`. They are free Google Fonts under the SIL Open Font License.

Rules:

- One display font and one body font. Never mix a third family (monospace is for commands only).
- Headlines are sentence case. Do not use title case in long headlines.
- Keep headline tracking tight and body text loose (1.5 to 1.65 line height).
- Small labels above titles are uppercase, monospace, wide tracking: `HOW IT WORKS`.

## Layout and shape

- Corners are soft, never sharp: cards use radius 20 to 40 px, buttons are full pills.
- Big blocks of dark with a soft coloured glow behind the subject. Glows are volt or violet, never both at full strength.
- Left-align text. Centre only in a final call to action.
- Use generous space. One message per poster.

## Motion

All motion tokens are in `brand/tokens.json` under `motion`. Durations run from 90 ms (tap feedback) to 1400 ms (logo reveal). The default ease is `cubic-bezier(0.22, 1, 0.36, 1)` (fast out, calm stop). Scenes in the promo video are 3.2 s long, cut on a 120 BPM beat. See `docs/design-tokens.md`.

## Asset checklist

- [x] Design tokens: `brand/tokens.json`, `brand/tokens.css`
- [x] Fonts: `brand/fonts/Sora.ttf`, `brand/fonts/Manrope.ttf`
- [x] Logos: mark, wordmark, lockup (SVG)
- [x] Web page with the same tokens: `public/index.html`, `src/server.js`
- [x] 20 posters: `Advertisement/posters/`
- [x] Promo videos with music: `Advertisement/video/`
