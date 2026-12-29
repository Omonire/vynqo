# Design tokens

`brand/tokens.json` is the source of truth for Vynqo's colour, type, space, shape, shadow and motion. `brand/tokens.css` is generated from it. The web page, the posters and the motion video all read from the same file.

## Files

| File | What it is |
| --- | --- |
| `brand/tokens.json` | Token source. Plain JSON with two levels of groups. |
| `brand/tokens.css` | Generated CSS custom properties (`--vq-*`). Do not edit by hand. |
| `scripts/build-tokens.mjs` | Generator. Run `node scripts/build-tokens.mjs` after a change. |
| `brand/fonts/` | Sora and Manrope variable fonts. |

## Token groups

| Group | Examples | CSS name |
| --- | --- | --- |
| `color` | `color.ink.900`, `color.volt.500`, `color.violet.500` | `--vq-color-ink-900` |
| `semantic` | `semantic.bg`, `semantic.accent`, `semantic.text-muted` | `--vq-semantic-bg` |
| `typography.fontFamily` | `display`, `body`, `mono` | `--vq-font-family-display` |
| `typography.fontSize` | `xs` 12px, `base` 16px, `4xl` 48px, `7xl` 112px | `--vq-font-size-4xl` |
| `typography.fontWeight` | `regular` 400, `semibold` 600, `extrabold` 800 | `--vq-font-weight-bold` |
| `typography.lineHeight` | `tight` 1.02, `normal` 1.5 | `--vq-line-height-normal` |
| `typography.letterSpacing` | `tight` -0.04em, `wider` 0.16em | `--vq-letter-spacing-tight` |
| `space` | `1` 4px, `4` 16px, `8` 32px, `24` 96px | `--vq-space-8` |
| `radius` | `sm` 10px, `lg` 20px, `xl` 28px, `full` 999px | `--vq-radius-xl` |
| `shadow` | `md`, `lg`, `glow-volt`, `glow-violet` | `--vq-shadow-glow-volt` |
| `gradient` | `signal`, `dusk`, `ember`, `glow-volt`, `glow-violet` | `--vq-gradient-signal` |
| `motion` | `duration`, `ease`, `distance`, `stagger`, `fps` | `--vq-motion-duration-base` |
| `breakpoint` | `sm`, `md`, `lg`, `xl` | `--vq-breakpoint-md` |

### References inside the JSON

A value that starts with `@` is a reference to another token. `semantic.accent` is `@color.volt.500`, so the CSS generator writes `var(--vq-color-volt-500)`. Change the base colour once and every semantic alias follows.

### Semantic tokens

Use semantic tokens in product UI and marketing pages. Use raw colour tokens only when you need a specific shade.

| Semantic token | Points to | Use |
| --- | --- | --- |
| `bg` | ink 900 | Page background |
| `bg-deep` | ink 950 | Footer, deep panels |
| `surface` | ink 800 | Cards, chat bubbles |
| `surface-raised` | ink 700 | Chips, keys, inputs |
| `border` / `border-strong` | ink 600 / ink 500 | Outlines |
| `text` / `text-muted` | paper 50 / #A6ADC4 | Body text |
| `text-inverse` | ink 950 | Text on light surfaces |
| `accent` / `accent-hover` / `accent-press` | volt 500 / 400 / 600 | Primary action |
| `on-accent` | ink 950 | Text on volt |
| `accent-2` / `accent-3` | violet 500 / coral 500 | Secondary accents |
| `focus` | volt 400 | Focus rings |

## How each surface uses the tokens

- **Web page:** `public/index.html` loads `/brand/tokens.css` and then `/landing.css`. `landing.css` uses `var(--vq-*)` for colours, type, radius, shadow and motion. Fonts come from `/brand/fonts/*.ttf`.
- **Posters:** `Advertisement/studio/make-posters.mjs` imports `brand/tokens.json` and builds each SVG from the colour, type and radius values. No hex value lives in poster code except white and black overlays.
- **Motion video:** `Advertisement/studio/src/MotionVideo.jsx` imports `brand/tokens.json`. Scene timing comes from `motion.duration.scene` (900 ms) and a 3.2 s scene length; easing comes from `motion.ease.out` converted to a cubic bezier with Framer Motion's `cubicBezier`.
- **Audio:** `Advertisement/studio/make-audio.mjs` cuts scenes at 3.2 s (8 beats at 120 BPM), the same grid as the video.

## Motion tokens

| Token | Value | Use |
| --- | --- | --- |
| `duration.instant` | 90 ms | Button press |
| `duration.fast` | 180 ms | Hover, small state change |
| `duration.base` | 320 ms | Cards, chat bubbles |
| `duration.slow` | 560 ms | Panels, section reveal |
| `duration.scene` | 900 ms | Scene entrance in video |
| `duration.cinematic` | 1400 ms | Logo reveal, end card |
| `ease.out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Default for movement and opacity |
| `ease.in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Loops, camera pans |
| `ease.spring` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Small pop on badges and keys |
| `stagger.base` | 70 ms | Lists, card rows |
| `fps` | 30 | Video frame rate |

## Adding or changing a token

1. Edit `brand/tokens.json`.
2. Run `node scripts/build-tokens.mjs`.
3. Run `npm run check` to confirm the scripts still parse.
4. Rebuild the web page (nothing to build) and, if the change touches posters or video, run the ad studio again (`Advertisement/README.md`).

Keep names stable. Add a new token instead of changing the meaning of an existing one.
