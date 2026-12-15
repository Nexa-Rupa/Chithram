// Sound effects made on this computer from simple synthesis (noise, filters, sine
// waves), so there is nothing to download and nothing to license.
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const SR = 44100;
const VERSION = 1; // bump to regenerate cached files

type Synth = () => Float32Array;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** RBJ band-pass, centre frequency can change every sample. */
function bandpass() {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x: number, f: number, q: number) => {
    const w = (2 * Math.PI * Math.min(f, SR * 0.45)) / SR;
    const a = Math.sin(w) / (2 * q);
    const b0 = a, b2 = -a, a0 = 1 + a, a1 = -2 * Math.cos(w), a2 = 1 - a;
    const y = (b0 * x + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}
function lowpass() {
  let y = 0;
  return (x: number, f: number) => {
    const k = 1 - Math.exp((-2 * Math.PI * f) / SR);
    y += k * (x - y);
    return y;
  };
}

const buf = (sec: number) => new Float32Array(Math.round(sec * SR));
const env = (t: number, a: number, d: number) => (t < a ? t / a : Math.exp(-(t - a) / d));

const whoosh: Synth = () => {
  const o = buf(0.9), r = rng(7), bp = bandpass();
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    const p = t / 0.9;
    const f = 250 + 3200 * Math.sin(Math.PI * Math.min(1, p * 1.1)) ** 2;
    const e = Math.sin(Math.PI * Math.min(1, p)) ** 1.6;
    o[i] = bp(r() * 2 - 1, f, 1.4) * e * 2.2;
  }
  return o;
};

const impact: Synth = () => {
  const o = buf(1.8), r = rng(3), lp = lowpass();
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    const f = 40 + 70 * Math.exp(-t * 18);
    ph += (2 * Math.PI * f) / SR;
    const body = Math.sin(ph) * Math.exp(-t * 2.6);
    const click = lp(r() * 2 - 1, 2200) * Math.exp(-t * 40);
    o[i] = Math.tanh((body * 1.1 + click * 0.9) * 1.6) * 0.9;
  }
  return o;
};

const riser: Synth = () => {
  const d = 2.2, o = buf(d), r = rng(11), bp = bandpass();
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR, p = t / d;
    const f = 200 * Math.pow(30, p);
    ph += (2 * Math.PI * (180 + 700 * p * p)) / SR;
    const e = Math.pow(p, 2.2) * (p > 0.97 ? (1 - p) / 0.03 : 1);
    o[i] = (bp(r() * 2 - 1, f, 2) * 1.6 + Math.sin(ph) * 0.25) * e;
  }
  return o;
};

/** Bright chord with a low hit: a logo sting. */
const sting: Synth = () => {
  const d = 3.2, o = buf(d);
  const notes = [130.81, 196, 261.63, 329.63, 392, 587.33, 783.99];
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    let v = 0;
    notes.forEach((n, k) => {
      const dec = 1.6 - k * 0.12;
      v += (Math.sin(2 * Math.PI * n * t) + 0.3 * Math.sin(4 * Math.PI * n * t + k)) * env(t, 0.012 + k * 0.004, dec) * (k > 4 ? 0.5 : 1);
    });
    ph += (2 * Math.PI * (55 + 50 * Math.exp(-t * 14))) / SR;
    v = v / notes.length + Math.sin(ph) * Math.exp(-t * 3) * 0.7;
    o[i] = Math.tanh(v * 1.4) * 0.85;
  }
  return o;
};

const shimmer: Synth = () => {
  const d = 1.6, o = buf(d), r = rng(5);
  const parts = Array.from({ length: 14 }, (_, k) => ({ f: 1800 + r() * 4200, at: r() * 0.7, ph: r() * 6 }));
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    let v = 0;
    for (const p of parts) if (t > p.at) v += Math.sin(2 * Math.PI * p.f * (t - p.at) + p.ph) * Math.exp(-(t - p.at) * 5);
    o[i] = (v / 5) * 0.6;
  }
  return o;
};

/** Deep trailer hit with a growl. */
const boom: Synth = () => {
  const d = 3.4, o = buf(d), r = rng(9), lp = lowpass();
  let p1 = 0, p2 = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    p1 += (2 * Math.PI * (36 + 30 * Math.exp(-t * 6))) / SR;
    p2 += (2 * Math.PI * 55) / SR;
    let saw = 0;
    for (let h = 1; h < 9; h++) saw += Math.sin(p2 * h) / h;
    const growl = lp(saw, 420) * env(t, 0.05, 1.1) * 0.55;
    const sub = Math.sin(p1) * Math.exp(-t * 1.1);
    const crack = (r() * 2 - 1) * Math.exp(-t * 30) * 0.6;
    o[i] = Math.tanh((sub + growl + crack) * 1.7) * 0.92;
  }
  return o;
};

const click: Synth = () => {
  const o = buf(0.08), r = rng(2), bp = bandpass();
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    o[i] = bp(r() * 2 - 1, 3200, 3) * Math.exp(-t * 120) * 3 + Math.sin(2 * Math.PI * 1200 * t) * Math.exp(-t * 90) * 0.3;
  }
  return o;
};

const pop: Synth = () => {
  const o = buf(0.18);
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    ph += (2 * Math.PI * (220 + 700 * Math.exp(-t * 40))) / SR;
    o[i] = Math.sin(ph) * env(t, 0.003, 0.05) * 0.8;
  }
  return o;
};

const chime: Synth = () => {
  const o = buf(1.5);
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    const a = Math.sin(2 * Math.PI * 1046.5 * t) * env(t, 0.004, 0.45);
    const b = t > 0.11 ? Math.sin(2 * Math.PI * 1568 * (t - 0.11)) * env(t - 0.11, 0.004, 0.55) : 0;
    o[i] = (a + b) * 0.35;
  }
  return o;
};

const tick: Synth = () => {
  const o = buf(0.05), r = rng(4), bp = bandpass();
  for (let i = 0; i < o.length; i++) o[i] = bp(r() * 2 - 1, 2500, 2) * Math.exp((-i / SR) * 160) * 1.6;
  return o;
};

export const SFX: Record<string, Synth> = { whoosh, impact, riser, sting, shimmer, boom, click, pop, chime, tick };

function wav(samples: Float32Array) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + samples.length * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24);
  b.writeUInt32LE(SR * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(samples.length * 2, 40);
  // fade the last 10 ms so nothing clicks
  const fade = Math.round(SR * 0.01);
  for (let i = 0; i < samples.length; i++) {
    const g = i > samples.length - fade ? (samples.length - i) / fade : 1;
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i] * g)) * 32767), 44 + i * 2);
  }
  return b;
}

/** Make (once) every effect in `dir`; returns name -> file name. */
export async function makeSfx(dir: string) {
  await fs.mkdir(dir, { recursive: true });
  const out: Record<string, string> = {};
  for (const [name, synth] of Object.entries(SFX)) {
    const file = `sfx_${name}_v${VERSION}.wav`;
    const full = path.join(dir, file);
    if (!existsSync(full)) await fs.writeFile(full, wav(synth()));
    out[name] = file;
  }
  return out;
}
