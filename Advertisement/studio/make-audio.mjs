// Builds the Vynqo promo soundtrack: 16 seconds of original music and sound effects.
// No samples, no dependencies. Everything is synthesised into a 48 kHz stereo WAV.
// 120 BPM, 8 bars of 2 s. Scene cuts at 3.2, 6.4, 9.6 and 12.8 s each get a riser and an impact.
// Usage: node make-audio.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(here, '../video/vynqo-promo.wav');
fs.mkdirSync(path.dirname(OUT), { recursive: true });

const SR = 48000;
const DURATION = 16;
const N = SR * DURATION;
const TAU = Math.PI * 2;
const BAR = 2; // seconds (4 beats at 120 BPM)
const CUTS = [3.2, 6.4, 9.6, 12.8];

const L = new Float64Array(N);
const R = new Float64Array(N);

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// Deterministic noise source so every render gives the same audio file.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Equal-power pan: -1 left, 0 centre, +1 right.
function place(startSec, durSec, pan, fn) {
  const start = Math.round(startSec * SR);
  const count = Math.round(durSec * SR);
  const angle = ((pan + 1) * Math.PI) / 4;
  const gl = Math.cos(angle);
  const gr = Math.sin(angle);
  for (let i = 0; i < count; i++) {
    const idx = start + i;
    if (idx < 0 || idx >= N) continue;
    const v = fn(i / SR);
    L[idx] += v * gl;
    R[idx] += v * gr;
  }
}

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * x));

// --- Voices ---

function pad(start, dur, midis, gain = 0.052) {
  midis.forEach((midi, n) => {
    const f = hz(midi);
    const detune = 1 + (n - 2) * 0.0007;
    const pan = ((n / (midis.length - 1)) * 2 - 1) * 0.55;
    const phase = n * 0.9;
    place(start, dur + 0.75, pan, (x) => {
      const env = smooth(x / 0.5) * (x > dur ? smooth(1 - (x - dur) / 0.75) : 1);
      const vib = 1 + 0.0016 * Math.sin(TAU * 0.35 * x + phase);
      const w = TAU * f * detune * vib * x;
      return (Math.sin(w) + 0.32 * Math.sin(2 * w) + 0.12 * Math.sin(3 * w) + 0.05 * Math.sin(4 * w)) * env * gain;
    });
  });
}

function pluck(start, midi, gain = 0.06, pan = 0) {
  const f = hz(midi);
  place(start, 1.1, pan, (x) => {
    const env = Math.exp(-x * 6.2) * Math.min(1, x / 0.004);
    const w = TAU * f * x;
    return (Math.sin(w) + 0.45 * Math.sin(2 * w) * Math.exp(-x * 4) + 0.2 * Math.sin(3 * w) * Math.exp(-x * 7)) * env * gain;
  });
}

function bass(start, midi, dur, gain = 0.17) {
  const f = hz(midi);
  place(start, dur + 0.12, 0, (x) => {
    const env = Math.min(1, x / 0.012) * Math.exp(-x * 1.7) * (x > dur ? smooth(1 - (x - dur) / 0.12) : 1);
    const w = TAU * f * x;
    return (Math.sin(w) + 0.22 * Math.sin(2 * w)) * env * gain;
  });
}

function kick(start, gain = 0.26) {
  // Pitch drops from 127 Hz to 42 Hz. The phase is the closed-form integral of that sweep.
  place(start, 0.34, 0, (x) => {
    const phase = TAU * (42 * x + (85 / 30) * (1 - Math.exp(-30 * x)));
    return Math.sin(phase) * Math.exp(-x * 13) * gain;
  });
}

function hat(start, gain = 0.034, pan = 0.3, seed = 1) {
  const rnd = mulberry32(seed);
  let lp = 0;
  place(start, 0.09, pan, (x) => {
    const n = rnd() * 2 - 1;
    lp += 0.75 * (n - lp);
    return (n - lp) * Math.exp(-x * 58) * gain;
  });
}

function riser(endAt, dur = 0.95, gain = 0.075) {
  const rnd = mulberry32(Math.round(endAt * 1000));
  let lp = 0;
  place(endAt - dur, dur, 0, (x) => {
    const k = x / dur;
    const a = 0.015 + 0.55 * k * k;
    lp += a * ((rnd() * 2 - 1) - lp);
    return lp * Math.pow(k, 2.3) * gain;
  });
}

function impact(start, gain = 0.2) {
  const rnd = mulberry32(Math.round(start * 1000) + 7);
  let lp = 0;
  place(start, 1.1, 0, (x) => {
    const phase = TAU * (38 * x + (44 / 9) * (1 - Math.exp(-9 * x)));
    const sub = Math.sin(phase) * Math.exp(-x * 4.2);
    lp += 0.06 * ((rnd() * 2 - 1) - lp);
    return (sub + lp * Math.exp(-x * 16) * 0.6) * gain;
  });
}

function bell(start, midi, gain = 0.055, pan = 0) {
  const f = hz(midi);
  place(start, 1.9, pan, (x) => {
    const w = TAU * f * x;
    const env = Math.exp(-x * 2.6) * Math.min(1, x / 0.004);
    return Math.sin(w + 1.7 * Math.exp(-x * 5) * Math.sin(3.01 * w)) * env * gain;
  });
}

// --- Score ---

// Fmaj9 | Am7 | Dm9 | Bbmaj7 | Fmaj9 | Am7 | Bbmaj7 | Fmaj9 (MIDI notes)
const CHORDS = [
  [53, 57, 60, 64, 67],
  [45, 52, 55, 60, 64],
  [50, 57, 60, 64, 65],
  [46, 53, 57, 62, 65],
  [53, 57, 60, 64, 67],
  [45, 52, 55, 60, 64],
  [46, 53, 57, 62, 65],
  [53, 57, 60, 64, 72],
];

const ARP = [1, 2, 3, 4, 3, 2, 4, 2];

for (let bar = 0; bar < 8; bar++) {
  const t0 = bar * BAR;
  const chord = CHORDS[bar];

  // Pad bed under every bar.
  pad(t0, 1.85, chord, bar === 0 ? 0.046 : 0.052);

  // Bass enters on bar 1.
  if (bar >= 1) {
    const root = chord[0] >= 50 ? chord[0] - 12 : chord[0];
    bass(t0, root, 0.82, 0.16);
    bass(t0 + 1.0, root, 0.5, 0.12);
    bass(t0 + 1.5, root, 0.34, 0.09);
  }

  // Pluck arpeggio on eighth notes from bar 1.
  if (bar >= 1) {
    for (let step = 0; step < 8; step++) {
      const note = chord[ARP[step]] + 12;
      const accent = step % 4 === 0 ? 1 : step % 2 === 0 ? 0.8 : 0.62;
      const fadeIn = bar === 1 && step < 2 ? 0.7 : 1;
      pluck(t0 + step * 0.25, note, 0.058 * accent * fadeIn, step % 2 === 0 ? -0.32 : 0.32);
    }
  }

  // Drums.
  kick(t0, bar === 1 ? 0.17 : 0.25);
  kick(t0 + 1.0, bar === 1 ? 0.13 : 0.21);
  if (bar >= 2) kick(t0 + 1.75, 0.1);
  if (bar >= 2) {
    for (let k = 0; k < 4; k++) hat(t0 + 0.25 + k * 0.5, 0.032, 0.32, bar * 10 + k);
  } else if (bar === 1) {
    hat(t0 + 0.5, 0.022, 0.3, 50);
    hat(t0 + 1.5, 0.024, 0.3, 51);
  }
}

// Scene transitions: riser into each cut, impact on the cut.
const IMPACTS = [0.16, 0.17, 0.2, 0.27];
CUTS.forEach((cut, i) => {
  riser(cut, 0.95, 0.07 + i * 0.006);
  impact(cut, IMPACTS[i]);
});

// Opening: one soft sub thump and a quiet bell.
impact(0.04, 0.09);
bell(0.08, 72, 0.035, -0.2);

// Logo reveal at 12.8 s and the end card at 14.05 s.
bell(12.86, 84, 0.06, -0.25); // C6
bell(12.9, 77, 0.048, 0.25); // F5
bell(14.06, 72, 0.05, -0.2); // C5
bell(14.1, 77, 0.045, 0.2); // F5
bell(14.15, 81, 0.038, 0); // A5

// Last bar: strip drums so the CTA can land, keep pad, bass and a light arp.
// (The loop above scored bars 0-7; the final Fmaj9 pad on bar 7 rings into the fade.)

// --- Master ---

let peak = 0;
for (let i = 0; i < N; i++) {
  const time = i / SR;
  const fadeIn = smooth(time / 0.12);
  const fadeOut = time > 15.15 ? smooth(1 - (time - 15.15) / 0.85) : 1;
  const g = fadeIn * fadeOut;
  L[i] = Math.tanh(L[i] * 1.1) * g;
  R[i] = Math.tanh(R[i] * 1.1) * g;
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const norm = peak > 0 ? 0.9 / peak : 1;

const bytesPerSample = 2;
const dataSize = N * 2 * bytesPerSample;
const buf = Buffer.alloc(44 + dataSize);
buf.write('RIFF', 0);
buf.writeUInt32LE(36 + dataSize, 4);
buf.write('WAVE', 8);
buf.write('fmt ', 12);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20); // PCM
buf.writeUInt16LE(2, 22); // stereo
buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 2 * bytesPerSample, 28);
buf.writeUInt16LE(2 * bytesPerSample, 32);
buf.writeUInt16LE(16, 34);
buf.write('data', 36);
buf.writeUInt32LE(dataSize, 40);

for (let i = 0; i < N; i++) {
  const l = Math.max(-1, Math.min(1, L[i] * norm));
  const r = Math.max(-1, Math.min(1, R[i] * norm));
  buf.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(r * 32767), 44 + i * 4 + 2);
}

fs.writeFileSync(OUT, buf);
const rms = Math.sqrt(([...Array(200)].reduce((acc, _, k) => {
  const i = Math.floor((k / 200) * N);
  return acc + (L[i] * norm) ** 2 + (R[i] * norm) ** 2;
}, 0)) / 400);
console.log(`Audio written: ${path.relative(process.cwd(), OUT)} (${DURATION}s, ${SR} Hz stereo, peak ${(peak * norm).toFixed(2)}, sampled RMS ${rms.toFixed(3)})`);
