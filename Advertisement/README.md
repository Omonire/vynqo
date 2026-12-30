# Vynqo Advertisement

Brand publicity assets for Vynqo: 20 posters and two promo videos with music. Everything is built from the design tokens in `brand/tokens.json`.

## What is here

```
Advertisement/
  posters/
    vynqo-poster-01.png ... vynqo-poster-20.png   1080 x 1350 (4:5) finished posters
    src/vynqo-poster-01.svg ... -20.svg            SVG sources (light; use the fonts in brand/fonts)
  video/
    vynqo-promo-square.mp4      1080 x 1080, 16 s, 30 fps, H.264 + AAC stereo (2.6 MB)
    vynqo-promo-vertical.mp4    1080 x 1920, 16 s, 30 fps, H.264 + AAC stereo
    vynqo-promo-square-poster.jpg
    vynqo-promo-vertical-poster.jpg
    vynqo-promo.wav             48 kHz stereo soundtrack (16 s, original synth)
  studio/
    make-posters.mjs            builds the 20 posters (SVG + PNG) with Playwright
    posters/svg-kit.mjs         SVG drawing helpers and backgrounds from the design tokens
    posters/designs.mjs         the 20 poster layouts and copy
    make-audio.mjs              synthesises the music and sound effects, writes the WAV
    render-motion.mjs           renders the Framer Motion composition frame by frame and encodes with ffmpeg
    src/MotionVideo.jsx         the Framer Motion video composition (all five scenes)
    src/main.jsx, styles.css, index.html, vite.config.js
    browser.mjs                 shared Playwright launcher
    package.json                scripts: motion, posters, audio, video
```

## The 20 posters

All 20 are listed with their headline and best use in `docs/marketing-kit.md`. Quick index:

| # | File | Headline |
| --- | --- | --- |
| 01 | `posters/vynqo-poster-01.png` | LinkedIn posts in your voice. Approved from Telegram. |
| 02 | `posters/vynqo-poster-02.png` | Approve a post from Telegram. |
| 03 | `posters/vynqo-poster-03.png` | It writes like you. |
| 04 | `posters/vynqo-poster-04.png` | Stuck? Send /ideas. |
| 05 | `posters/vynqo-poster-05.png` | Your whole LinkedIn workflow. One chat. |
| 06 | `posters/vynqo-poster-06.png` | Free. Three posts a month. |
| 07 | `posters/vynqo-poster-07.png` | Pro. $4.99 a month. 30 posts. |
| 08 | `posters/vynqo-poster-08.png` | Pro Plus (Elite). $9.99 a month. 120 posts. |
| 09 | `posters/vynqo-poster-09.png` | Schedule it. Forget it. |
| 10 | `posters/vynqo-poster-10.png` | You approve. Vynqo publishes. |
| 11 | `posters/vynqo-poster-11.png` | "Make it shorter." |
| 12 | `posters/vynqo-poster-12.png` | Consistency beats intensity. |
| 13 | `posters/vynqo-poster-13.png` | Never stare at a blank post box again. |
| 14 | `posters/vynqo-poster-14.png` | Connect. Approve. Done. |
| 15 | `posters/vynqo-poster-15.png` | Built for people with something to say. |
| 16 | `posters/vynqo-poster-16.png` | Tell Vynqo who you are. Once. |
| 17 | `posters/vynqo-poster-17.png` | Everything, in one chat. |
| 18 | `posters/vynqo-poster-18.png` | Your next post is one command away. |
| 19 | `posters/vynqo-poster-19.png` | Posting takes minutes. Or one message. |
| 20 | `posters/vynqo-poster-20.png` | Start posting from Telegram. |

PNG files are the ones to post. SVG files are the editable, lightweight source. They refer to Plus Jakarta Sans, Inter and IBM Plex Mono by name, so open them where those fonts are installed (the fonts are in `brand/fonts/`) or run the poster build with `SVG_EMBED_FONTS=1` to write self-contained SVGs with the fonts embedded as base64.

## The promo videos

Both videos are 16 seconds at 30 fps. Scenes start at 0.0, 3.2, 6.4, 9.6 and 12.8 s, on a 120 BPM grid:

1. **0.0 s, Hook:** "Your voice. On autopilot." with the Vynqo mark, orbit rings and a live voice wave. CTA: Start on Telegram.
2. **3.2 s, Voice:** "It learns how you write." Three past-post samples slide in, trait chips pop, "Voice saved" badge lands, the voice profile wave moves.
3. **6.4 s, Ideas:** "One message. Three ideas." Three idea cards, a tap on "Idea 2", then a draft preview with lines that appear one by one.
4. **9.6 s, Approve:** "You approve. Vynqo publishes." The approve key is pressed, a time is picked, the status turns to "Scheduled", an arrow draws to a LinkedIn card, and a PUBLISHED stamp lands.
5. **12.8 s, Plans and CTA:** the mark scales in, the three plan cards rise, and the end card says "Start posting from Telegram." with a pulsing "Open Telegram · Send /start" button.

The vertical version (1080 x 1920) centres the same 1080 x 1080 composition and adds the Vynqo lockup at the top and "Start on Telegram" at the bottom.

## How the video motion is built (Framer Motion)

`studio/src/MotionVideo.jsx` is one React component tree. There is a single Framer Motion `MotionValue` called `t` (time in seconds). Every movement is derived from it:

- `useTransform(t, [start, start + dur], [0, 1], { ease: cubicBezier(...) })` turns time into progress for each element.
- `Rise` components slide and fade blocks in (opacity, y, x via `useTransform`).
- `Scene` fades and lifts each 3.2 s chapter in and out.
- `WaveBar` computes a sine wave height from `t` directly, so the voice wave is different on every frame.
- Buttons, chips, stamps and the logo use overshoot easing (`EASE_SPRING`) for the press and pop effects.
- The timing, colours and easing come from the brand tokens (`motion.ease.out` → `cubicBezier(0.22, 1, 0.36, 1)`).

The composition runs in two modes:

- **Preview** (`npm run motion` → <http://127.0.0.1:5179>): a `useAnimationFrame` loop moves `t` forward in real time. You get Play, Pause, a scrub bar and a Square / Vertical switch. This is the live Framer Motion design.
- **Capture** (`?capture=1`): `t` only moves when the render script calls `window.__stepTo(frameIndex)`. That makes the output frame-exact and repeatable.

`render-motion.mjs` then:

1. runs `make-audio.mjs` to write `video/vynqo-promo.wav`;
2. starts (or reuses) the Vite dev server at `http://127.0.0.1:5179`;
3. opens the page in headless Chromium (Playwright) at 1080 x 1080 or 1080 x 1920;
4. calls `__stepTo(0..479)` and saves each frame through CDP (JPEG 95, fast encoding);
5. encodes the frame sequence and the soundtrack with **ffmpeg** (`libx264`, CRF 19, `yuv420p`, AAC 192k, `+faststart`);
6. pulls poster frames at 14.6 s from the finished MP4.

The soundtrack in `make-audio.mjs` is also original: an additive pad, plucked arpeggio, sub bass, soft kick, hats, scene risers, impacts and bells, all synthesised in plain Node and written as a 48 kHz stereo WAV. Scene cuts line up with the video cuts at 3.2, 6.4, 9.6 and 12.8 s.

## Export all assets

Run this from the repo root to pack every finished asset into one zip:

```bash
npm run export:ads                          # writes export/vynqo-ad-assets.zip
node scripts/export-ads.mjs --out /path/to/file.zip
```

The zip has one top folder, `vynqo-ad-assets/`:

- `README.md`: this file
- `posters/vynqo-poster-01.png` ... `-20.png`: the 20 finished posters (1080 x 1350)
- `posters/src/vynqo-poster-01.svg` ... `-20.svg`: the SVG sources
- `video/`: both MP4 videos, both poster JPGs, and `vynqo-promo.wav`
- `brand/`: `logo.svg`, `logo-mark.svg`, `logo-wordmark.svg`, `tokens.json`, `tokens.css`, and `fonts/` (Plus Jakarta Sans, Inter, IBM Plex Mono)

The script uses only Node built-ins and reads the files already in the repo. It does not need Playwright, ffmpeg or `npm install`. The `export/` folder is in `.gitignore`, so the zip is not committed.

## Rebuilding

Requirements: Node 22.13+, ffmpeg in `PATH`, and a Chromium for Playwright.

```bash
cd Advertisement/studio
npm install
npx playwright install chromium

npm run posters      # writes posters/*.png and posters/src/*.svg  (about 10 s)
npm run audio        # writes video/vynqo-promo.wav                (about 1 s)
npm run video        # writes both MP4s and the two poster JPGs   (about 2-4 min each)
```

Other commands:

```bash
npm run motion              # live Framer Motion preview at http://127.0.0.1:5179
node make-posters.mjs 7     # rebuild one poster (number 7)
node render-motion.mjs square     # square video only
node render-motion.mjs vertical   # vertical video only
SVG_EMBED_FONTS=1 node make-posters.mjs   # SVG sources with the fonts embedded (about 600 KB each)
KEEP_FRAMES=1 node render-motion.mjs      # keep the JPEG frames in /tmp/vynqo-frames
```

If `render-motion.mjs` runs while `npm run motion` is open, it reuses that Vite server. Vite 8 allows one dev server per project, so do not start a second one on another port.

### Minimal Linux boxes without browser libraries

Chromium needs system libraries (libnss3, libatk, libgbm and others). On a normal desktop, `npx playwright install --with-deps chromium` handles this. On a box without root, the libraries can be unpacked from Ubuntu `.deb` files into `/tmp/chlibs` and a small fontconfig file placed at `/tmp/chlibs/fonts.conf`. `studio/browser.mjs` detects those paths and adds `LD_LIBRARY_PATH` and `FONTCONFIG_FILE` only when they exist. Without them, nothing changes.

## Editing tips

- **Change copy or timing in the video:** edit `studio/src/MotionVideo.jsx`. Scene start times are `s = SCENE`, `SCENE * 2`, and so on at the top of each scene component. Keep cuts on multiples of 3.2 s to stay on the beat, or update `CUTS` in `make-audio.mjs` as well.
- **Change a poster:** edit its entry in `studio/posters/designs.mjs`, then run `node make-posters.mjs <n>`.
- **Change colours, fonts or radius:** edit `brand/tokens.json`, run `node scripts/build-tokens.mjs` from the repo root, then rebuild the posters and video.
- **Change the soundtrack:** edit the chord table, arp pattern or drum section in `make-audio.mjs`, then run `npm run audio` and `npm run video`.
- **Bot handle:** the ads use "Open Telegram" and "Start on Telegram" without a handle, so they do not go stale if the bot username changes. Only the web landing page uses `TELEGRAM_BOT_USERNAME`.

## Notes

- The videos and audio were rendered and checked here: MP4 streams are H.264 1080 x 1080 / 1080 x 1920 at 30 fps with AAC 48 kHz stereo, 16.0 s. The soundtrack was checked for level (mean -15 dB, peak -0.9 dB) but was not played through speakers in this environment. Preview it before publishing.
- Posters are static PNG renders of the SVG. The PNGs always use the fonts in `brand/fonts/`, whatever the `SVG_EMBED_FONTS` setting is. To re-export at another size, change `W`/`H` in `posters/svg-kit.mjs` and the viewport in `make-posters.mjs`.
