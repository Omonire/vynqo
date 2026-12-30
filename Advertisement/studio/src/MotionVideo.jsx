// Vynqo promo video: a 16 second motion design built with Framer Motion.
// One MotionValue (t, seconds) drives every movement through useTransform.
// Preview: `npm run motion` (plays live in the browser).
// Video:   `npm run video` (steps t frame by frame and records it with Playwright + ffmpeg).
import { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useTransform, cubicBezier, useAnimationFrame } from 'framer-motion';
import tokens from '../../../brand/tokens.json';

const c = tokens.color;
const INK950 = c.ink['950'];
const INK900 = c.ink['900'];
const INK800 = c.ink['800'];
const INK700 = c.ink['700'];
const INK600 = c.ink['600'];
const INK500 = c.ink['500'];
const PAPER = c.paper['50'];
const PAPER100 = c.paper['100'];
const VOLT = c.volt['500'];
const VOLT400 = c.volt['400'];
const VOLT300 = c.volt['300'];
const VOLT600 = c.volt['600'];
const VIOLET = c.violet['500'];
const VIOLET400 = c.violet['400'];
const VIOLET300 = c.violet['300'];
const VIOLET600 = c.violet['600'];
const MUTED = c.muted;
const SOFT = '#DDE0EC';

// Motion tokens (brand/tokens.json -> motion.ease / motion.duration)
const EASE_OUT = cubicBezier(0.22, 1, 0.36, 1);
const EASE_INOUT = cubicBezier(0.65, 0, 0.35, 1);
const EASE_SPRING = cubicBezier(0.34, 1.56, 0.64, 1);

export const DURATION = 16;
const SCENE = 3.2;
const CUTS = [0, SCENE, SCENE * 2, SCENE * 3, SCENE * 4, DURATION];
const DESIGN_W = 1080;
const DESIGN_H = 1080;

const F_D = { fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" };
const F_M = { fontFamily: "'IBM Plex Mono', ui-monospace, monospace" };

// ---------------------------------------------------------------- helpers

// 0 -> 1 progress for the interval [start, start + dur], with easing, clamped.
function useProgress(t, start, dur, ease = EASE_OUT) {
  return useTransform(t, [start, start + dur], [0, 1], { clamp: true, ease });
}

// Slides and fades a block in.
function Rise({ t, start, dur = 0.65, y = 44, x = 0, children, style, ease = EASE_OUT }) {
  const p = useProgress(t, start, dur, ease);
  const opacity = useTransform(p, [0, 0.55], [0, 1]);
  const ty = useTransform(p, [0, 1], [y, 0]);
  const tx = useTransform(p, [0, 1], [x, 0]);
  return <motion.div style={{ opacity, y: ty, x: tx, ...style }}>{children}</motion.div>;
}

// Scene wrapper: fades and lifts in at `start`, fades and lifts out at `end`.
// The first scene is already on screen at t = 0, so it skips the fade in.
function Scene({ t, start, end, children, first = false }) {
  const one = useMotionValue(1);
  const inRaw = useTransform(t, [start, start + 0.42], [0, 1], { clamp: true, ease: EASE_OUT });
  const inP = first ? one : inRaw;
  const outP = useTransform(t, [end - 0.32, end], [0, 1], { clamp: true, ease: EASE_INOUT });
  const opacity = useTransform([inP, outP], ([i, o]) => i * (1 - o));
  const y = useTransform([inP, outP], ([i, o]) => (1 - i) * 44 - o * 34);
  const scale = useTransform([inP, outP], ([i, o]) => 0.965 + 0.035 * i - 0.02 * o);
  return (
    <motion.div style={{ position: 'absolute', left: 0, top: 0, width: DESIGN_W, height: DESIGN_H, opacity, y, scale }}>
      {children}
    </motion.div>
  );
}

function Mark({ size = 96 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" style={{ display: 'block' }}>
      <defs>
        <linearGradient id="vq-mark-l" x1="19" y1="17" x2="31.5" y2="45" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={VOLT} />
          <stop offset="1" stopColor={c.sky['500']} />
        </linearGradient>
        <linearGradient id="vq-mark-r" x1="48" y1="18" x2="39" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={c.sky['500']} />
          <stop offset="1" stopColor={VOLT} />
        </linearGradient>
        <mask id="vq-mark-gap">
          <rect width="64" height="64" fill="#fff" />
          <path d="M19 17 L31.5 45" fill="none" stroke="#000" strokeWidth="16.5" strokeLinecap="round" />
        </mask>
      </defs>
      <path d="M39 44 L48 18" fill="none" stroke="url(#vq-mark-r)" strokeWidth="9.5" strokeLinecap="round" mask="url(#vq-mark-gap)" />
      <path d="M19 17 L31.5 45" fill="none" stroke="url(#vq-mark-l)" strokeWidth="13" strokeLinecap="round" />
    </svg>
  );
}

function Tick({ size = 24, bg = VOLT, fg = INK950 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: 'block', flex: 'none' }}>
      <circle cx="12" cy="12" r="12" fill={bg} />
      <path d="M6.8 12.3 L10.4 15.8 L17.2 8.6" fill="none" stroke={fg} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function WaveBar({ t, index, color, base = 14, amp = 64, speed = 2.4, width = 8 }) {
  const height = useTransform(t, (v) => {
    const swell = 0.55 + 0.45 * Math.sin(index * 0.62 + v * 1.15);
    const osc = 0.5 + 0.5 * Math.sin(v * speed + index * 0.88);
    return Math.max(6, base + amp * swell * osc);
  });
  return <motion.span style={{ display: 'block', width, height, borderRadius: 99, background: color }} />;
}

function Wave({ t, count, amp = 64, base = 14, color = VOLT, alt = VIOLET400, style }) {
  return (
    <div style={{ position: 'absolute', display: 'flex', alignItems: 'center', gap: 7, height: base + amp + 8, ...style }}>
      {Array.from({ length: count }, (_, i) => (
        <WaveBar key={i} t={t} index={i} color={i % 8 === 5 ? alt : color} base={base} amp={amp * (0.55 + 0.45 * Math.sin(((i + 1) / (count + 1)) * Math.PI))} />
      ))}
    </div>
  );
}

function Eyebrow({ children, style }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, ...F_M, fontSize: 22, fontWeight: 600, letterSpacing: '0.16em', color: VOLT400, ...style }}>
      <span style={{ width: 11, height: 11, borderRadius: 99, background: VOLT }} />
      {children}
    </div>
  );
}

function Pill({ children, style }) {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        borderRadius: 999,
        padding: '0 26px',
        height: 54,
        background: INK800,
        border: `1.5px solid ${INK600}`,
        color: PAPER,
        fontSize: 22,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- backdrop + chrome

function Backdrop({ t, height }) {
  const x1 = useTransform(t, [0, DURATION], [0, 150]);
  const y1 = useTransform(t, [0, DURATION], [0, -110]);
  const x2 = useTransform(t, [0, DURATION], [0, -140]);
  const y2 = useTransform(t, [0, DURATION], [0, 70]);
  const rot = useTransform(t, [0, DURATION], [0, 20]);
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: INK900 }}>
      {/* slow rotating conic tint for depth */}
      <motion.div
        style={{
          position: 'absolute',
          left: 540 - 900,
          top: height / 2 - 900,
          width: 1800,
          height: 1800,
          rotate: rot,
          background: `conic-gradient(from 0deg, transparent 0deg, rgba(0,132,255,0.10) 70deg, transparent 150deg, rgba(10,43,255,0.07) 250deg, transparent 330deg)`,
        }}
      />
      <motion.div style={{ position: 'absolute', left: -300, top: -320, width: 1150, height: 1150, x: x1, y: y1, background: 'radial-gradient(circle, rgba(10,43,255,0.20), transparent 62%)' }} />
      <motion.div style={{ position: 'absolute', right: -380, bottom: -380, width: 1250, height: 1250, x: x2, y: y2, background: 'radial-gradient(circle, rgba(0,132,255,0.32), transparent 62%)' }} />
      <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(255,255,255,0.07) 1.6px, transparent 1.6px)', backgroundSize: '36px 36px' }} />
      {/* vignette */}
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 45%, transparent 45%, rgba(2,4,10,0.55) 100%)' }} />
    </div>
  );
}

function VerticalChrome({ height, t }) {
  const topP = useTransform(t, [0.1, 0.7], [0, 1], { clamp: true, ease: EASE_OUT });
  const O = useTransform(topP, [0, 1], [0, 1]);
  return (
    <>
      <motion.div style={{ position: 'absolute', left: 76, top: 76, display: 'flex', alignItems: 'center', gap: 14, opacity: O }}>
        <Mark size={58} />
        <div style={{ ...F_D, fontWeight: 700, fontSize: 38, letterSpacing: '-0.05em', color: PAPER }}>
          vynqo<span style={{ color: VOLT }}>.</span>
        </div>
      </motion.div>
      <motion.div style={{ position: 'absolute', left: 76, right: 76, bottom: 84, display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: O }}>
        <span style={{ ...F_M, fontSize: 22, letterSpacing: '0.12em', color: MUTED }}>AI LINKEDIN GHOSTWRITER</span>
        <span style={{ fontWeight: 700, fontSize: 26, color: PAPER }}>Start on Telegram →</span>
      </motion.div>
      {/* soft rings in the empty top and bottom space */}
      <div style={{ position: 'absolute', left: '50%', top: 250, width: 560, height: 560, marginLeft: -280, borderRadius: '50%', border: '1.5px solid rgba(10,43,255,0.10)' }} />
      <div style={{ position: 'absolute', left: '50%', bottom: 40, width: 700, height: 700, marginLeft: -350, borderRadius: '50%', border: '1.5px dashed rgba(0,132,255,0.22)' }} />
    </>
  );
}

// A lime slab that sweeps across the cut between scenes.
function Wipe({ t, at, height }) {
  const p = useTransform(t, [at - 0.3, at + 0.24], [0, 1], { clamp: true, ease: EASE_INOUT });
  const x = useTransform(p, [0, 1], [-420, DESIGN_W + 60]);
  const opacity = useTransform(p, [0, 0.18, 0.8, 1], [0, 0.95, 0.95, 0]);
  return (
    <motion.div
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        height,
        left: 0,
        width: 260,
        x,
        opacity,
        zIndex: 40,
        background: 'linear-gradient(90deg, transparent, rgba(10,43,255,0.75) 35%, rgba(184,198,255,0.95) 50%, rgba(10,43,255,0.75) 65%, transparent)',
        pointerEvents: 'none',
      }}
    />
  );
}

// ---------------------------------------------------------------- scene 1: hook

function SceneOne({ t }) {
  const ringRot = useTransform(t, [0, SCENE], [0, 70]);
  const ringRot2 = useTransform(t, [0, SCENE], [0, -46]);
  const markP = useProgress(t, 0.06, 0.8, EASE_SPRING);
  const markScale = useTransform(markP, [0, 1], [0.25, 1]);
  const markRot = useTransform(markP, [0, 1], [-30, 0]);
  const markO = useTransform(t, [0.06, 0.28], [0, 1], { clamp: true });
  const waveO = useTransform(t, [0.95, 1.35], [0, 1], { clamp: true, ease: EASE_OUT });
  const ctaP = useProgress(t, 1.35, 0.6, EASE_SPRING);
  const ctaScale = useTransform(ctaP, [0, 1], [0.55, 1]);
  const ctaO = useTransform(t, [1.35, 1.55], [0, 1], { clamp: true });
  const pulse = useTransform(t, (v) => 1 + (v > 1.95 ? 0.016 * Math.sin((v - 1.95) * 7) : 0));

  return (
    <>
      <Rise t={t} start={0.12} y={16} style={{ position: 'absolute', left: 0, right: 0, top: 46, display: 'flex', justifyContent: 'center' }}>
        <Eyebrow>AI LINKEDIN GHOSTWRITER</Eyebrow>
      </Rise>

      {/* rings + mark */}
      <motion.div style={{ position: 'absolute', left: 540 - 136, top: 228 - 136, width: 272, height: 272, rotate: ringRot }}>
        <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '2px dashed rgba(10,43,255,0.38)' }} />
        <div style={{ position: 'absolute', left: '50%', top: -7, width: 14, height: 14, marginLeft: -7, borderRadius: '50%', background: VIOLET400 }} />
      </motion.div>
      <motion.div style={{ position: 'absolute', left: 540 - 102, top: 228 - 102, width: 204, height: 204, rotate: ringRot2 }}>
        <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '2px solid rgba(0,132,255,0.42)' }} />
        <div style={{ position: 'absolute', left: '50%', bottom: -6, width: 12, height: 12, marginLeft: -6, borderRadius: '50%', background: VOLT }} />
      </motion.div>
      <motion.div style={{ position: 'absolute', left: 540 - 48, top: 228 - 48, opacity: markO, scale: markScale, rotate: markRot }}>
        <Mark size={96} />
      </motion.div>

      {/* headline */}
      <Rise t={t} start={0.32} y={64} style={{ position: 'absolute', left: 0, right: 0, top: 374, textAlign: 'center' }}>
        <div style={{ ...F_D, fontWeight: 800, fontSize: 116, lineHeight: 1.06, letterSpacing: '-0.05em', color: PAPER }}>Your voice.</div>
      </Rise>
      <Rise t={t} start={0.46} y={64} style={{ position: 'absolute', left: 0, right: 0, top: 496, textAlign: 'center' }}>
        <div style={{ ...F_D, fontWeight: 800, fontSize: 116, lineHeight: 1.06, letterSpacing: '-0.05em', color: VOLT }}>On autopilot.</div>
      </Rise>
      <Rise t={t} start={0.72} y={26} dur={0.6} style={{ position: 'absolute', left: 0, right: 0, top: 646, textAlign: 'center' }}>
        <div style={{ fontSize: 33, fontWeight: 500, lineHeight: 1.5, color: MUTED }}>
          AI writes your LinkedIn posts in your voice.
          <br />
          You approve them in Telegram.
        </div>
      </Rise>

      {/* voice wave */}
      <motion.div style={{ opacity: waveO }}>
        <Wave t={t} count={32} amp={72} base={12} style={{ left: '50%', top: 760, transform: 'translateX(-50%)' }} />
      </motion.div>
      <motion.div style={{ position: 'absolute', left: '50%', top: 760, width: 200, height: 120, transform: 'translateX(-50%)', background: 'radial-gradient(ellipse at center, rgba(10,43,255,0.22), transparent 70%)', opacity: waveO }} />

      {/* CTA */}
      <motion.div style={{ position: 'absolute', left: 0, right: 0, top: 928, display: 'flex', justifyContent: 'center', opacity: ctaO, scale: ctaScale }}>
        <motion.div style={{ scale: pulse }}>
          <Pill style={{ height: 86, padding: '0 46px', background: VOLT, border: 'none', color: INK950, ...F_D, fontSize: 31, fontWeight: 700, boxShadow: '0 18px 60px rgba(10,43,255,0.32)' }}>
            Start on Telegram →
          </Pill>
        </motion.div>
      </motion.div>
    </>
  );
}

// ---------------------------------------------------------------- scene 2: voice learning

const SAMPLES = [
  { label: 'SAMPLE 01', text: 'The best progress came from small habits, repeated on normal days.' },
  { label: 'SAMPLE 02', text: 'I stopped writing for the algorithm. I started writing for one person.' },
  { label: 'SAMPLE 03', text: 'Ask for feedback before you feel ready. Then ship.' },
];

function SampleCard({ t, s, i, sample }) {
  const start = s + 0.42 + i * 0.2;
  const p = useProgress(t, start, 0.55, EASE_OUT);
  const opacity = useTransform(p, [0, 0.6], [0, 1]);
  const x = useTransform(p, [0, 1], [46, 0]);
  const scale = useTransform(p, [0, 1], [0.96, 1]);
  return (
    <motion.div style={{ opacity, x, scale, background: INK700, border: `1.5px solid ${INK500}`, borderRadius: 22, padding: '16px 20px 18px', minHeight: 142 }}>
      <div style={{ ...F_M, fontSize: 16, fontWeight: 600, letterSpacing: '0.12em', color: VOLT400, marginBottom: 8 }}>{sample.label}</div>
      <div style={{ fontSize: 24, fontWeight: 500, lineHeight: 1.46, color: '#E6E8F2' }}>{sample.text}</div>
    </motion.div>
  );
}

function SceneTwo({ t }) {
  const s = SCENE;
  const badgeP = useProgress(t, s + 1.3, 0.55, EASE_SPRING);
  const badgeScale = useTransform(badgeP, [0, 1], [0.4, 1]);
  const badgeO = useTransform(t, [s + 1.3, s + 1.46], [0, 1], { clamp: true });
  const waveO = useTransform(t, [s + 0.9, s + 1.3], [0, 1], { clamp: true, ease: EASE_OUT });
  const chips = ['Rhythm', 'Tone', 'Habits'];

  return (
    <>
      <Rise t={t} start={s + 0.16} y={16} style={{ position: 'absolute', left: 84, top: 104 }}>
        <Eyebrow>VOICE LEARNING</Eyebrow>
      </Rise>
      <Rise t={t} start={s + 0.26} y={58} style={{ position: 'absolute', left: 82, top: 164 }}>
        <div style={{ ...F_D, fontWeight: 800, fontSize: 82, lineHeight: 1.06, letterSpacing: '-0.045em', color: PAPER }}>
          It learns
          <br />
          how you
          <br />
          <span style={{ color: VOLT }}>write.</span>
        </div>
      </Rise>
      <Rise t={t} start={s + 0.5} y={28} style={{ position: 'absolute', left: 84, top: 448 }}>
        <div style={{ fontSize: 30, fontWeight: 500, lineHeight: 1.55, color: MUTED }}>
          Paste 1 to 3 past posts.
          <br />
          Vynqo keeps your rhythm,
          <br />
          tone and habits.
        </div>
      </Rise>

      {/* trait chips */}
      <div style={{ position: 'absolute', left: 84, top: 636, display: 'flex', gap: 12 }}>
        {chips.map((label, i) => (
          <Rise key={label} t={t} start={s + 0.86 + i * 0.12} y={18} dur={0.5}>
            <Pill style={{ height: 50, padding: '0 22px', background: 'rgba(10,43,255,0.10)', border: '1.5px solid rgba(10,43,255,0.4)', color: VOLT300, ...F_M, fontSize: 21 }}>
              {label}
            </Pill>
          </Rise>
        ))}
      </div>

      {/* voice wave */}
      <motion.div style={{ opacity: waveO }}>
        <div style={{ position: 'absolute', left: 84, top: 742, ...F_M, fontSize: 17, letterSpacing: '0.14em', color: MUTED }}>YOUR VOICE PROFILE</div>
        <Wave t={t} count={24} amp={58} base={10} width={7} style={{ left: 84, top: 776 }} />
      </motion.div>

      {/* samples card */}
      <Rise t={t} start={s + 0.3} y={54} dur={0.7} style={{ position: 'absolute', left: 600, top: 100, width: 400, height: 720 }}>
        <div style={{ width: '100%', height: '100%', background: INK800, border: `1.5px solid ${INK600}`, borderRadius: 36, padding: 26, display: 'flex', flexDirection: 'column', gap: 13, boxShadow: '0 30px 80px rgba(0,0,0,0.45)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
            <Mark size={40} />
            <span style={{ ...F_D, fontSize: 25, fontWeight: 600, color: PAPER }}>Voice samples</span>
            <span style={{ marginLeft: 'auto', ...F_M, fontSize: 16, color: MUTED }}>3 saved</span>
          </div>
          {SAMPLES.map((sample, i) => (
            <SampleCard key={sample.label} t={t} s={s} i={i} sample={sample} />
          ))}
          <motion.div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'center', opacity: badgeO, scale: badgeScale }}>
            <Pill style={{ height: 62, padding: '0 30px', background: VOLT, border: 'none', color: INK950, ...F_D, fontSize: 25, fontWeight: 700, gap: 12 }}>
              <Tick size={26} bg={INK950} fg={VOLT} />
              Voice saved
            </Pill>
          </motion.div>
        </div>
      </Rise>
    </>
  );
}

// ---------------------------------------------------------------- scene 3: ideas -> draft

const IDEAS = [
  { num: '01', title: 'One lesson from my last launch' },
  { num: '02', title: 'The habit that changed my work' },
  { num: '03', title: 'A mistake I will not repeat' },
];

function IdeaCard({ t, s, i, idea, tapped }) {
  const start = s + 0.16 + i * 0.13;
  const p = useProgress(t, start, 0.55, EASE_OUT);
  const opacity = useTransform(p, [0, 0.6], [0, 1]);
  const x = useTransform(p, [0, 1], [70, 0]);
  const press = useTransform(t, [s + 1.0, s + 1.13, s + 1.46], [1, tapped ? 1.045 : 1, tapped ? 1.02 : 1], { clamp: true, ease: EASE_OUT });
  const glow = useTransform(t, [s + 0.98, s + 1.12], [0, tapped ? 1 : 0], { clamp: true });
  const chipPress = useTransform(t, [s + 1.04, s + 1.16, s + 1.36], [1, tapped ? 0.9 : 1, 1], { clamp: true });
  return (
    <motion.div style={{ position: 'absolute', left: 84, top: i * 116, width: 912, height: 100, opacity, x, scale: press }}>
      <div style={{ position: 'absolute', inset: 0, background: INK800, border: `1.5px solid ${INK600}`, borderRadius: 28 }} />
      <motion.div style={{ position: 'absolute', inset: 0, borderRadius: 28, border: `2.5px solid ${VOLT}`, boxShadow: '0 0 44px rgba(10,43,255,0.22)', opacity: glow }} />
      <div style={{ position: 'absolute', left: 32, top: 0, height: 100, display: 'flex', alignItems: 'center', ...F_M, fontSize: 26, fontWeight: 600, color: VOLT400 }}>{idea.num}</div>
      <div style={{ position: 'absolute', left: 100, top: 0, height: 100, display: 'flex', alignItems: 'center', ...F_D, fontSize: 33, fontWeight: 600, letterSpacing: '-0.02em', color: PAPER }}>{idea.title}</div>
      <motion.div style={{ position: 'absolute', right: 24, top: 28, scale: chipPress }}>
        <Pill style={{ height: 44, padding: '0 20px', background: tapped ? VOLT : 'transparent', border: `1.5px solid ${tapped ? VOLT : INK500}`, color: tapped ? INK950 : SOFT, fontSize: 21, fontWeight: 700 }}>Idea {i + 1}</Pill>
      </motion.div>
    </motion.div>
  );
}

const DRAFT_LINES = [
  'I stopped writing for the algorithm.',
  'I started writing for one person:',
  'the junior I was five years ago.',
  'One idea. A short first line.',
  'A real question at the end.',
];

function SceneThree({ t }) {
  const s = SCENE * 2;
  const listO = useTransform(t, [s + 1.52, s + 1.74], [1, 0], { clamp: true, ease: EASE_INOUT });
  const listY = useTransform(t, [s + 1.52, s + 1.74], [0, -34], { clamp: true, ease: EASE_INOUT });
  const tapP = useProgress(t, s + 1.06, 0.42, EASE_OUT);
  const tapScale = useTransform(tapP, [0, 1], [0.4, 2.3]);
  const tapO = useTransform(tapP, [0, 0.25, 1], [0, 0.95, 0]);

  const panelP = useProgress(t, s + 1.62, 0.62, EASE_OUT);
  const panelO = useTransform(panelP, [0, 0.6], [0, 1]);
  const panelY = useTransform(panelP, [0, 1], [80, 0]);
  const panelS = useTransform(panelP, [0, 1], [0.96, 1]);
  const btnP = useProgress(t, s + 2.36, 0.5, EASE_SPRING);
  const btnS = useTransform(btnP, [0, 1], [0.7, 1]);
  const btnO = useTransform(t, [s + 2.36, s + 2.52], [0, 1], { clamp: true });

  return (
    <>
      <Rise t={t} start={s + 0.14} y={16} style={{ position: 'absolute', left: 84, top: 142 }}>
        <Eyebrow>POST IDEAS</Eyebrow>
      </Rise>
      <Rise t={t} start={s + 0.22} y={54} style={{ position: 'absolute', left: 82, top: 188 }}>
        <div style={{ ...F_D, fontWeight: 800, fontSize: 82, lineHeight: 1.05, letterSpacing: '-0.045em', color: PAPER }}>
          One message.
          <br />
          <span style={{ color: VOLT }}>Three ideas.</span>
        </div>
      </Rise>

      {/* idea list */}
      <motion.div style={{ position: 'absolute', left: 0, top: 424, width: DESIGN_W, height: 340, opacity: listO, y: listY }}>
        {IDEAS.map((idea, i) => (
          <IdeaCard key={idea.num} t={t} s={s} i={i} idea={idea} tapped={i === 1} />
        ))}
        {/* tap ripple on "Idea 2" */}
        <motion.div style={{ position: 'absolute', left: 918 - 44, top: 116 + 50 - 44, width: 88, height: 88, borderRadius: '50%', border: `3px solid ${VOLT}`, scale: tapScale, opacity: tapO }} />
      </motion.div>

      {/* draft preview panel */}
      <motion.div style={{ position: 'absolute', left: 84, top: 414, width: 912, opacity: panelO, y: panelY, scale: panelS }}>
        <div style={{ background: INK800, border: `1.5px solid ${INK600}`, borderRadius: 36, padding: '32px 36px 34px', boxShadow: '0 34px 90px rgba(0,0,0,0.5)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
            <Mark size={42} />
            <span style={{ ...F_D, fontSize: 26, fontWeight: 600, color: PAPER }}>Vynqo</span>
            <span style={{ ...F_M, fontSize: 19, color: MUTED }}>DRAFT PREVIEW</span>
            <span style={{ marginLeft: 'auto' }}>
              <Pill style={{ height: 40, padding: '0 18px', background: 'rgba(10,43,255,0.10)', border: '1.5px solid rgba(10,43,255,0.4)', color: VOLT300, ...F_M, fontSize: 17 }}>in your voice</Pill>
            </span>
          </div>
          <div style={{ marginTop: 28 }}>
            {DRAFT_LINES.map((line, i) => (
              <Rise key={line} t={t} start={s + 1.84 + i * 0.085} y={16} dur={0.42}>
                <div style={{ fontSize: 31, fontWeight: 500, lineHeight: 1.56, color: i === 0 ? PAPER : '#E3E6F0' }}>{line}</div>
              </Rise>
            ))}
          </div>
          <motion.div style={{ marginTop: 26, display: 'flex', gap: 14, alignItems: 'center', opacity: btnO, scale: btnS, transformOrigin: 'left center' }}>
            <Pill style={{ height: 64, padding: '0 30px', background: VOLT, border: 'none', color: INK950, ...F_D, fontSize: 25, fontWeight: 700 }}>Approve and schedule</Pill>
            <Pill style={{ height: 64, padding: '0 24px', background: INK700, border: `1.5px solid ${INK500}`, color: SOFT, fontSize: 23 }}>Post now</Pill>
            <Pill style={{ height: 64, padding: '0 24px', background: INK700, border: `1.5px solid ${INK500}`, color: SOFT, fontSize: 23 }}>Edit</Pill>
          </motion.div>
        </div>
      </motion.div>
    </>
  );
}

// ---------------------------------------------------------------- scene 4: approve + publish

function SceneFour({ t }) {
  const s = SCENE * 3;
  const approvePress = useTransform(t, [s + 0.46, s + 0.58, s + 0.76], [1, 0.94, 1], { clamp: true, ease: EASE_INOUT });
  const ripP = useProgress(t, s + 0.56, 0.46, EASE_OUT);
  const ripS = useTransform(ripP, [0, 1], [0.5, 2.1]);
  const ripO = useTransform(ripP, [0, 0.2, 1], [0, 0.9, 0]);

  const chipPress = useTransform(t, [s + 0.9, s + 1.02, s + 1.22], [1, 0.93, 1], { clamp: true, ease: EASE_INOUT });
  const chipGlow = useTransform(t, [s + 0.94, s + 1.08], [0, 1], { clamp: true });

  const arrowP = useProgress(t, s + 1.38, 0.38, EASE_INOUT);
  const cardP = useProgress(t, s + 1.34, 0.55, EASE_OUT);
  const cardO = useTransform(cardP, [0, 0.6], [0, 1]);
  const cardY = useTransform(cardP, [0, 1], [46, 0]);
  const cardS = useTransform(cardP, [0, 1], [0.92, 1]);

  const stampP = useProgress(t, s + 1.76, 0.52, EASE_SPRING);
  const stampS = useTransform(stampP, [0, 1], [1.9, 1]);
  const stampR = useTransform(stampP, [0, 1], [-26, -8]);
  const stampO = useTransform(t, [s + 1.76, s + 1.9], [0, 1], { clamp: true });

  const toastP = useProgress(t, s + 2.14, 0.5, EASE_OUT);
  const toastO = toastP;
  const toastY = useTransform(toastP, [0, 1], [22, 0]);

  const scheduleBtnShadow = '0 16px 50px rgba(10,43,255,0.28)';

  return (
    <>
      <Rise t={t} start={s + 0.14} y={16} style={{ position: 'absolute', left: 84, top: 100 }}>
        <Eyebrow>APPROVE &amp; PUBLISH</Eyebrow>
      </Rise>
      <Rise t={t} start={s + 0.22} y={54} style={{ position: 'absolute', left: 82, top: 146 }}>
        <div style={{ ...F_D, fontWeight: 800, fontSize: 78, lineHeight: 1.07, letterSpacing: '-0.045em', color: PAPER }}>
          You approve.
          <br />
          <span style={{ color: VOLT }}>Vynqo publishes.</span>
        </div>
      </Rise>

      {/* Telegram draft card */}
      <Rise t={t} start={s + 0.28} y={54} dur={0.7} style={{ position: 'absolute', left: 84, top: 372 }}>
        <div style={{ position: 'relative', width: 540, height: 596, background: INK800, border: `1.5px solid ${INK600}`, borderRadius: 36, padding: 30, boxShadow: '0 34px 90px rgba(0,0,0,0.5)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
            <Mark size={36} />
            <span style={{ ...F_D, fontSize: 23, fontWeight: 600, color: PAPER }}>Draft preview</span>
            <span style={{ marginLeft: 'auto', ...F_M, fontSize: 16, color: VOLT400 }}>READY</span>
          </div>
          <div style={{ marginTop: 22, fontSize: 26, fontWeight: 500, lineHeight: 1.52, color: '#E3E6F0' }}>
            I stopped writing for the algorithm.
            <br />
            I started writing for one person.
            <br />
            Three things changed my posts.
          </div>

          {/* approve */}
          <div style={{ position: 'absolute', left: 30, top: 214, width: 480 }}>
            <motion.div style={{ scale: approvePress }}>
              <div style={{ height: 68, borderRadius: 999, background: VOLT, color: INK950, display: 'flex', alignItems: 'center', justifyContent: 'center', ...F_D, fontSize: 26, fontWeight: 700, boxShadow: scheduleBtnShadow }}>Approve and schedule</div>
            </motion.div>
            <motion.div style={{ position: 'absolute', left: 240 - 46, top: 34 - 46, width: 92, height: 92, borderRadius: '50%', border: `3px solid ${VOLT}`, scale: ripS, opacity: ripO, pointerEvents: 'none' }} />
          </div>

          {/* keys */}
          <div style={{ position: 'absolute', left: 30, top: 302, width: 480, display: 'flex', gap: 16 }}>
            <div style={{ flex: 1, height: 52, borderRadius: 999, background: INK700, border: `1.5px solid ${INK500}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 600, color: SOFT }}>Post now</div>
            <div style={{ flex: 1, height: 52, borderRadius: 999, background: INK700, border: `1.5px solid ${INK500}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 600, color: SOFT }}>Edit text</div>
          </div>

          {/* schedule picker */}
          <div style={{ position: 'absolute', left: 30, top: 382, ...F_M, fontSize: 17, letterSpacing: '0.12em', color: MUTED }}>CHOOSE A TIME (UTC)</div>
          <div style={{ position: 'absolute', left: 30, top: 412, display: 'flex', gap: 12 }}>
            <Pill style={{ height: 54, padding: '0 22px', background: INK700, border: `1.5px solid ${INK500}`, color: SOFT, fontSize: 21 }}>1 hour</Pill>
            <motion.div style={{ position: 'relative', scale: chipPress }}>
              <Pill style={{ height: 54, padding: '0 22px', background: 'rgba(10,43,255,0.14)', border: `1.5px solid ${VOLT}`, color: VOLT300, fontSize: 21, fontWeight: 700 }}>Tomorrow 9:00</Pill>
              <motion.div style={{ position: 'absolute', right: -7, top: -7, opacity: chipGlow, transform: 'scale(1)' }}>
                <Tick size={24} bg={VOLT} fg={INK950} />
              </motion.div>
            </motion.div>
            <Pill style={{ height: 54, padding: '0 22px', background: INK700, border: `1.5px solid ${INK500}`, color: SOFT, fontSize: 21 }}>Custom</Pill>
          </div>

          {/* scheduled strip */}
          <Rise t={t} start={s + 1.14} y={18} dur={0.5} style={{ position: 'absolute', left: 30, top: 494 }}>
            <div style={{ width: 480, height: 62, borderRadius: 18, background: 'rgba(10,43,255,0.10)', border: '1.5px solid rgba(10,43,255,0.42)', display: 'flex', alignItems: 'center', gap: 12, padding: '0 20px' }}>
              <span style={{ width: 10, height: 10, borderRadius: 99, background: VOLT, boxShadow: '0 0 0 5px rgba(10,43,255,0.18)' }} />
              <span style={{ fontSize: 22, fontWeight: 600, color: VOLT300 }}>Scheduled · Tomorrow 09:00 UTC</span>
            </div>
          </Rise>
        </div>
      </Rise>

      {/* flow arrow */}
      <svg width="60" height="52" viewBox="0 0 60 52" style={{ position: 'absolute', left: 634, top: 612, overflow: 'visible' }}>
        <motion.path d="M2 26 H54 M40 12 L54 26 L40 40" fill="none" stroke={VOLT} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" style={{ pathLength: arrowP, opacity: arrowP }} />
      </svg>

      {/* LinkedIn post card */}
      <motion.div style={{ position: 'absolute', left: 700, top: 470, width: 304, opacity: cardO, y: cardY, scale: cardS }}>
        <div style={{ position: 'relative', height: 340, background: INK800, border: `1.5px solid ${INK600}`, borderRadius: 30, padding: 22, boxShadow: '0 30px 80px rgba(0,0,0,0.5)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: '#0A66C2', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', ...F_D, fontSize: 20, fontWeight: 800 }}>in</div>
            <div>
              <div style={{ fontSize: 21, fontWeight: 700, color: PAPER, lineHeight: 1.15 }}>LinkedIn</div>
              <div style={{ fontSize: 15, color: MUTED, fontWeight: 500 }}>Your profile</div>
            </div>
          </div>
          <div style={{ marginTop: 18, fontSize: 20, fontWeight: 500, lineHeight: 1.5, color: '#E3E6F0' }}>
            I stopped writing for the
            <br />
            algorithm. I started writing
            <br />
            for one person.
          </div>
          <div style={{ position: 'absolute', left: 22, right: 22, bottom: 20, display: 'flex', gap: 8 }}>
            <div style={{ height: 9, flex: 2, borderRadius: 99, background: INK600 }} />
            <div style={{ height: 9, flex: 1, borderRadius: 99, background: INK700 }} />
          </div>
          {/* published stamp */}
          <motion.div style={{ position: 'absolute', left: '50%', top: 168, marginLeft: -112, width: 224, height: 62, borderRadius: 16, background: 'rgba(6,7,11,0.82)', border: `3px solid ${VOLT}`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, opacity: stampO, scale: stampS, rotate: stampR, boxShadow: '0 12px 44px rgba(196,242,79,0.25)' }}>
            <Tick size={26} bg={VOLT} fg={INK950} />
            <span style={{ ...F_D, fontSize: 26, fontWeight: 800, letterSpacing: '0.04em', color: VOLT }}>PUBLISHED</span>
          </motion.div>
        </div>
      </motion.div>

      {/* toast */}
      <motion.div style={{ position: 'absolute', left: 700, top: 842, width: 304, opacity: toastO, y: toastY }}>
        <div style={{ height: 56, borderRadius: 999, background: INK800, border: `1.5px solid ${INK600}`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, fontSize: 20, fontWeight: 600, color: SOFT }}>
          <Tick size={22} bg={VOLT} fg={INK950} />
          Sent to your Telegram
        </div>
      </motion.div>
    </>
  );
}

// ---------------------------------------------------------------- scene 5: plans + CTA

const PLANS = [
  { name: 'Free', price: '$0', posts: '3 posts a month' },
  { name: 'Pro', price: '$4.99', posts: '30 posts a month', hot: true },
  { name: 'Pro Plus', price: '$9.99', posts: '120 posts a month' },
];

function PlanCard({ t, s, i, plan }) {
  const start = s + 0.48 + i * 0.12;
  const p = useProgress(t, start, 0.62, EASE_OUT);
  const opacity = useTransform(p, [0, 0.55], [0, 1]);
  const y = useTransform(p, [0, 1], [46, 0]);
  const scale = plan.hot ? 1.035 : 1;
  return (
    <motion.div style={{ position: 'relative', width: 288, height: 172, opacity, y, scale }}>
      <div style={{ position: 'absolute', inset: 0, borderRadius: 28, background: plan.hot ? 'linear-gradient(180deg, #1B2236, #121522 70%)' : INK800, border: `1.5px solid ${plan.hot ? VOLT : INK600}`, boxShadow: plan.hot ? '0 0 0 1px rgba(10,43,255,0.35), 0 16px 54px rgba(10,43,255,0.16)' : 'none' }} />
      {plan.hot && (
        <div style={{ position: 'absolute', top: -15, left: 24 }}>
          <Pill style={{ height: 30, padding: '0 14px', background: VOLT, border: 'none', color: INK950, ...F_M, fontSize: 14, fontWeight: 700, letterSpacing: '0.1em' }}>MOST POPULAR</Pill>
        </div>
      )}
      <div style={{ position: 'absolute', left: 24, top: 22, fontSize: 21, fontWeight: 600, color: plan.hot ? VOLT300 : MUTED }}>{plan.name}</div>
      <div style={{ position: 'absolute', left: 24, top: 52, display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span style={{ ...F_D, fontSize: 48, fontWeight: 800, letterSpacing: '-0.045em', color: PAPER }}>{plan.price}</span>
        <span style={{ fontSize: 20, fontWeight: 500, color: MUTED }}>/ month</span>
      </div>
      <div style={{ position: 'absolute', left: 24, top: 122, fontSize: 23, fontWeight: 600, color: plan.hot ? VOLT300 : SOFT }}>{plan.posts}</div>
    </motion.div>
  );
}

function SceneFive({ t }) {
  const s = SCENE * 4;
  const ringRot = useTransform(t, [s, DURATION], [0, 40]);
  const markP = useProgress(t, s + 0.1, 0.7, EASE_SPRING);
  const markScale = useTransform(markP, [0, 1], [0.3, 1]);
  const markRot = useTransform(markP, [0, 1], [-24, 0]);
  const markO = useTransform(t, [s + 0.1, s + 0.3], [0, 1], { clamp: true });

  const ctaP = useProgress(t, s + 0.94, 0.62, EASE_SPRING);
  const ctaScale = useTransform(ctaP, [0, 1], [0.5, 1]);
  const ctaO = useTransform(t, [s + 0.94, s + 1.14], [0, 1], { clamp: true });
  const pulse = useTransform(t, (v) => 1 + (v > s + 1.62 ? 0.016 * Math.sin((v - s - 1.62) * 7) : 0));

  const cmds = ['/start', '/ideas', '/connect'];

  return (
    <>
      <motion.div style={{ position: 'absolute', left: 540 - 92, top: 172 - 92, width: 184, height: 184, rotate: ringRot }}>
        <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '2px dashed rgba(10,43,255,0.42)' }} />
        <div style={{ position: 'absolute', left: '50%', top: -7, width: 14, height: 14, marginLeft: -6, borderRadius: '50%', background: VIOLET400 }} />
      </motion.div>
      <motion.div style={{ position: 'absolute', left: 540 - 58, top: 172 - 58, opacity: markO, scale: markScale, rotate: markRot }}>
        <Mark size={116} />
      </motion.div>

      <Rise t={t} start={s + 0.24} y={52} style={{ position: 'absolute', left: 0, right: 0, top: 296, textAlign: 'center' }}>
        <div style={{ ...F_D, fontWeight: 800, fontSize: 90, lineHeight: 1.05, letterSpacing: '-0.045em', color: PAPER }}>Start posting</div>
      </Rise>
      <Rise t={t} start={s + 0.36} y={52} style={{ position: 'absolute', left: 0, right: 0, top: 392, textAlign: 'center' }}>
        <div style={{ ...F_D, fontWeight: 800, fontSize: 90, lineHeight: 1.05, letterSpacing: '-0.045em', color: VOLT }}>from Telegram.</div>
      </Rise>

      {/* plans */}
      <div style={{ position: 'absolute', left: 84, top: 530, display: 'flex', gap: 24 }}>
        {PLANS.map((plan, i) => (
          <PlanCard key={plan.name} t={t} s={s} i={i} plan={plan} />
        ))}
      </div>

      {/* CTA */}
      <motion.div style={{ position: 'absolute', left: 0, right: 0, top: 762, display: 'flex', justifyContent: 'center', opacity: ctaO, scale: ctaScale }}>
        <motion.div style={{ scale: pulse }}>
          <Pill style={{ height: 96, padding: '0 52px', background: VOLT, border: 'none', color: INK950, ...F_D, fontSize: 34, fontWeight: 800, boxShadow: '0 20px 70px rgba(10,43,255,0.34)' }}>
            Open Telegram · Send /start
          </Pill>
        </motion.div>
      </motion.div>

      {/* commands */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 896, display: 'flex', justifyContent: 'center', gap: 14 }}>
        {cmds.map((cmd, i) => (
          <Rise key={cmd} t={t} start={s + 1.12 + i * 0.1} y={20} dur={0.5}>
            <Pill style={{ height: 50, padding: '0 24px', background: INK800, border: `1.5px solid ${INK600}`, color: VOLT400, ...F_M, fontSize: 22 }}>{cmd}</Pill>
          </Rise>
        ))}
      </div>
      <Rise t={t} start={s + 1.5} y={16} dur={0.5} style={{ position: 'absolute', left: 0, right: 0, top: 974, textAlign: 'center' }}>
        <div style={{ fontSize: 26, fontWeight: 500, color: MUTED }}>Free plan · 3 posts a month · No card needed</div>
      </Rise>
    </>
  );
}

// ---------------------------------------------------------------- app

export function App({ format = 'square', capture = false, fps = 30 }) {
  const vertical = format === 'vertical';
  const height = vertical ? 1920 : 1080;
  const top = (height - DESIGN_H) / 2;
  const totalFrames = Math.round(DURATION * fps);
  const t = useMotionValue(0);
  const [playing, setPlaying] = useState(!capture);
  const [frame, setFrame] = useState(0);
  const [scale, setScale] = useState(1);
  const loopRef = useRef({ start: 0, raf: 0 });

  // Preview: fit the stage into the window.
  useEffect(() => {
    if (capture) return undefined;
    const fit = () => {
      const sx = (window.innerWidth - 32) / DESIGN_W;
      const sy = (window.innerHeight - 150) / height;
      setScale(Math.max(0.15, Math.min(sx, sy, 1)));
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [capture, height]);

  // Preview: playhead loop.
  useEffect(() => {
    if (capture) return undefined;
    document.fonts.ready.then(() => {
      window.__ready = true;
    });
    return undefined;
  }, [capture]);

  useAnimationFrame((time) => {
    if (capture || !playing) return;
    if (!loopRef.current.start) loopRef.current.start = time - t.get() * 1000;
    let seconds = (time - loopRef.current.start) / 1000;
    if (seconds >= DURATION) {
      seconds = seconds % DURATION;
      loopRef.current.start = time - seconds * 1000;
    }
    t.set(seconds);
    const f = Math.floor(seconds * fps);
    setFrame((prev) => (prev === f ? prev : f));
  });

  // Capture: expose a frame stepper. Playwright calls window.__stepTo(frameIndex).
  useEffect(() => {
    if (!capture) return undefined;
    let raf = 0;
    t.set(0);
    setFrame(0);
    const nextFrame = () =>
      new Promise((resolve) => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          raf = requestAnimationFrame(() => resolve(null));
        });
      });
    window.__stepTo = async (index) => {
      t.set(Math.min(index, totalFrames - 1) / fps);
      await nextFrame();
      return index;
    };
    window.__frames = totalFrames;
    window.__fps = fps;
    window.__done = false;
    document.fonts.ready.then(async () => {
      await nextFrame();
      await nextFrame();
      window.__ready = true;
    });
    return () => {
      cancelAnimationFrame(raf);
      delete window.__stepTo;
    };
  }, [capture, fps, totalFrames, t]);

  const stage = (
    <div style={{ position: 'relative', width: DESIGN_W, height, overflow: 'hidden', background: INK900, color: PAPER, fontFamily: "'Manrope', system-ui, sans-serif" }}>
      <Backdrop t={t} height={height} />
      {vertical && <VerticalChrome height={height} t={t} />}

      <div style={{ position: 'absolute', left: 0, top, width: DESIGN_W, height: DESIGN_H, overflow: 'hidden' }}>
        <Scene t={t} start={CUTS[0]} end={CUTS[1]} first>
          <SceneOne t={t} />
        </Scene>
        <Scene t={t} start={CUTS[1]} end={CUTS[2]}>
          <SceneTwo t={t} />
        </Scene>
        <Scene t={t} start={CUTS[2]} end={CUTS[3]}>
          <SceneThree t={t} />
        </Scene>
        <Scene t={t} start={CUTS[3]} end={CUTS[4]}>
          <SceneFour t={t} />
        </Scene>
        <Scene t={t} start={CUTS[4]} end={CUTS[5]}>
          <SceneFive t={t} />
        </Scene>
      </div>

      {CUTS.slice(1, 5).map((at) => (
        <Wipe key={at} t={t} at={at} />
      ))}
    </div>
  );

  if (capture) return stage;

  const previewSeconds = frame / fps;
  return (
    <>
      <div className="preview-shell" style={{ width: DESIGN_W * scale, height: height * scale }}>
        <div style={{ width: DESIGN_W, height, transform: `scale(${scale})`, transformOrigin: 'top left' }}>{stage}</div>
      </div>
      <div className="preview-ui">
        <button type="button" onClick={() => setPlaying((p) => !p)}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <input
          type="range"
          min={0}
          max={DURATION}
          step={1 / fps}
          value={previewSeconds}
          onChange={(event) => {
            setPlaying(false);
            const value = Number(event.target.value);
            t.set(value);
            setFrame(Math.floor(value * fps));
          }}
        />
        <input
          type="range"
          min={0}
          max={DURATION}
          step={1 / fps}
          value={previewSeconds}
          onChange={(event) => {
            setPlaying(false);
            const value = Number(event.target.value);
            t.set(value);
            setFrame(Math.floor(value * fps));
          }}
        />
        <span className="time">{previewSeconds.toFixed(2)}s / {DURATION}s</span>
        <a href={`?format=${vertical ? 'square' : 'vertical'}`}>{vertical ? 'Square 1:1' : 'Vertical 9:16'}</a>
      </div>
    </>
  );
}
