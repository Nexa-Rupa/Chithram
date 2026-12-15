// Shared motion-graphics effects for the newer styles, plus scene transitions
// that every style can use. Everything is drawn with CSS/SVG so it renders the
// same on every computer.
import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Transition } from '../shared/types.ts';
import { clamp, rnd } from './kit.tsx';

/** "#7b2ff7" -> "rgba(123,47,247,a)" */
export function rgba(hex: string, a: number) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16);
  if (Number.isNaN(n)) return `rgba(123,47,247,${a})`;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
/** Relative brightness 0..1. */
export function luma(hex: string) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16);
  if (Number.isNaN(n)) return 0.4;
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
/** A second colour that goes with the brand colour: the hue turned 45° warmer. */
export function partner(hex: string) {
  const h = hex.replace('#', '');
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return '#ff7a2f';
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let hue = 0;
  if (d) hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hue = (hue * 60 + 405) % 360;
  const l = Math.min(0.62, Math.max(0.45, (max + min) / 2));
  const sat = Math.max(0.65, d / (1 - Math.abs(max + min - 1) || 1));
  const c = (1 - Math.abs(2 * l - 1)) * Math.min(1, sat), x = c * (1 - Math.abs(((hue / 60) % 2) - 1)), m = l - c / 2;
  const [R, G, B] = hue < 60 ? [c, x, 0] : hue < 120 ? [x, c, 0] : hue < 180 ? [0, c, x] : hue < 240 ? [0, x, c] : hue < 300 ? [x, 0, c] : [c, 0, x];
  return `#${[R, G, B].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('')}`;
}

export const ease = {
  out: (x: number) => 1 - Math.pow(1 - x, 3),
  outBack: (x: number) => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2),
  inOut: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  expo: (x: number) => (x === 1 ? 1 : 1 - Math.pow(2, -10 * x)),
};
export function tween(frame: number, at: number, dur: number, e: (x: number) => number = ease.out) {
  return e(interpolate(frame, [at, at + dur], [0, 1], clamp));
}

/** Play a sound effect at a frame. */
/** Play a sound effect so that its start lands on frame `at` (a negative `at` trims the sound's start). */
export const Sfx: React.FC<{ src?: string; at?: number; volume?: number }> = ({ src, at = 0, volume = 0.6 }) =>
  src ? (
    <Sequence from={Math.max(0, Math.round(at))} durationInFrames={150} layout="none">
      <Audio src={src} volume={volume} trimBefore={at < 0 ? Math.round(-at) : undefined} />
    </Sequence>
  ) : null;

/** Slowly drifting colour fields: a soft "shader" background. */
export const MeshBg: React.FC<{ colors: string[]; base: string; speed?: number }> = ({ colors, base, speed = 1 }) => {
  const frame = useCurrentFrame();
  const t = (frame / 30) * speed;
  return (
    <AbsoluteFill style={{ background: base, overflow: 'hidden' }}>
      {colors.map((c, i) => {
        const x = 50 + 34 * Math.sin(t * 0.35 + i * 2.1);
        const y = 50 + 30 * Math.cos(t * 0.28 + i * 1.7);
        return <div key={i} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: '75%', height: '75%', transform: 'translate(-50%,-50%)', borderRadius: '50%', background: `radial-gradient(circle, ${c} 0%, transparent 65%)`, filter: 'blur(40px)', opacity: 0.85 }} />;
      })}
    </AbsoluteFill>
  );
};

/** Warm light leaking in from an edge. */
export const LightLeak: React.FC<{ at?: number; dur?: number; color?: string; strength?: number }> = ({ at = 0, dur = 50, color = '#ff8a3d', strength = 0.8 }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [at, at + dur * 0.35, at + dur], [0, 1, 0], clamp);
  if (p <= 0) return null;
  const x = interpolate(frame, [at, at + dur], [-20, 120], clamp);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'screen', opacity: p * strength }}>
      <div style={{ position: 'absolute', left: `${x}%`, top: '-20%', width: '70%', height: '140%', transform: 'translateX(-50%) rotate(18deg)', background: `radial-gradient(ellipse at center, ${color} 0%, ${rgba('#ffd166', 0.6)} 25%, transparent 65%)`, filter: 'blur(30px)' }} />
    </AbsoluteFill>
  );
};

/** Anamorphic streak with ghosts, swept across the frame. */
export const Flare: React.FC<{ at?: number; dur?: number; y?: number; color?: string }> = ({ at = 0, dur = 40, y = 50, color = '#9ad7ff' }) => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  const p = interpolate(frame, [at, at + dur], [0, 1], clamp);
  const o = interpolate(frame, [at, at + dur * 0.3, at + dur * 0.7, at + dur], [0, 1, 1, 0], clamp);
  if (o <= 0) return null;
  const x = interpolate(p, [0, 1], [-0.2, 1.2]) * width;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'screen', opacity: o }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: `${y}%`, height: 6, transform: 'translateY(-50%)', background: `linear-gradient(90deg, transparent, ${rgba(color, 0.0)} ${Math.max(0, (x / width) * 100 - 40)}%, ${color} ${(x / width) * 100}%, ${rgba(color, 0)} ${Math.min(100, (x / width) * 100 + 40)}%, transparent)`, filter: 'blur(2px)' }} />
      <div style={{ position: 'absolute', left: x, top: `${y}%`, width: 260, height: 260, transform: 'translate(-50%,-50%)', borderRadius: '50%', background: `radial-gradient(circle, #fff 0%, ${rgba(color, 0.7)} 12%, transparent 60%)` }} />
      {[0.35, 0.6, 0.8].map((k, i) => (
        <div key={i} style={{ position: 'absolute', left: width - x * k, top: `${y + (i - 1) * 6}%`, width: 60 + i * 50, height: 60 + i * 50, transform: 'translate(-50%,-50%)', borderRadius: '50%', border: `2px solid ${rgba(color, 0.35)}`, background: rgba(color, 0.08) }} />
      ))}
    </AbsoluteFill>
  );
};

/** Cinema bars. */
export const Letterbox: React.FC<{ ratio?: number; at?: number }> = ({ ratio = 2.39, at = 0 }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const target = Math.max(0, (height - width / ratio) / 2);
  const bar = target * tween(frame, at, 18, ease.inOut);
  return (
    <>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: bar, background: '#000', zIndex: 20 }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: bar, background: '#000', zIndex: 20 }} />
    </>
  );
};

/** Floating dust / sparks. */
export const Dust: React.FC<{ count?: number; color?: string; seed?: number; speed?: number }> = ({ count = 50, color = '#ffffff', seed = 1, speed = 1 }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: count }, (_, i) => {
        const r = (k: number) => rnd(seed * 100 + i * 7 + k);
        const x = (r(1) * width + frame * (r(2) - 0.5) * 1.2 * speed) % width;
        const y = (((r(3) * height - frame * (0.3 + r(4)) * speed) % height) + height) % height;
        const s = 1.5 + r(5) * 3.5;
        const tw = 0.3 + 0.7 * Math.abs(Math.sin(frame / (12 + r(6) * 20) + r(7) * 6));
        return <div key={i} style={{ position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: '50%', background: color, opacity: tw * 0.7, boxShadow: `0 0 ${s * 3}px ${color}` }} />;
      })}
    </AbsoluteFill>
  );
};

export const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.7 }) => (
  <AbsoluteFill style={{ pointerEvents: 'none', background: `radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,${strength}) 100%)` }} />
);

/** Expanding ring, e.g. on a logo hit. */
export const Shockwave: React.FC<{ at: number; color: string; size?: number }> = ({ at, color, size = 900 }) => {
  const frame = useCurrentFrame();
  const p = tween(frame, at, 26, ease.expo);
  if (frame < at || p >= 1) return null;
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', pointerEvents: 'none' }}>
      <div style={{ width: size * p, height: size * p, borderRadius: '50%', border: `${Math.max(1, 14 * (1 - p))}px solid ${color}`, opacity: 1 - p }} />
    </AbsoluteFill>
  );
};

/** White flash. */
export const Flash: React.FC<{ at: number; dur?: number; color?: string }> = ({ at, dur = 12, color = '#fff' }) => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [at, at + 2, at + dur], [0, 0.9, 0], clamp);
  return o > 0 ? <AbsoluteFill style={{ background: color, opacity: o, pointerEvents: 'none' }} /> : null;
};

/** The user's logo, or a monogram when there is none. */
export const LogoMark: React.FC<{ src?: string; name: string; color: string; size: number; style?: React.CSSProperties }> = ({ src, name, color, size, style }) =>
  src ? (
    <Img src={src} style={{ width: size, height: size, objectFit: 'contain', ...style }} />
  ) : (
    <div style={{ width: size, height: size, borderRadius: size * 0.28, background: `linear-gradient(135deg, ${color}, ${partner(color)})`, display: 'grid', placeItems: 'center', color: '#fff', fontFamily: 'Syne, Poppins, sans-serif', fontWeight: 800, fontSize: size * 0.52, ...style }}>
      {(name.trim()[0] ?? 'C').toUpperCase()}
    </div>
  );

/** Letters that decode from random symbols into the text. */
export function scramble(text: string, p: number, seed = 1) {
  const chars = '#%&*+=<>/\\?ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
  const n = text.length;
  return text
    .split('')
    .map((ch, i) => {
      if (ch === ' ') return ' ';
      const reveal = i / Math.max(1, n);
      if (p >= reveal * 0.8 + 0.2) return ch;
      return chars[Math.floor(rnd(seed + i * 13 + Math.floor(p * 40)) * chars.length)];
    })
    .join('');
}

/** A generic arrow cursor (not any product's). */
export const Cursor: React.FC<{ x: number; y: number; press?: number; scale?: number }> = ({ x, y, press = 0, scale = 1 }) => (
  <div style={{ position: 'absolute', left: x, top: y, transform: `scale(${scale * (1 - press * 0.15)})`, transformOrigin: '0 0', zIndex: 30, filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.35))' }}>
    {press > 0 && <div style={{ position: 'absolute', left: -28, top: -28, width: 56, height: 56, borderRadius: '50%', border: '3px solid rgba(255,255,255,0.9)', opacity: press, transform: `scale(${1.6 - press * 0.6})` }} />}
    <svg width={42} height={52} viewBox="0 0 28 34">
      <path d="M2 2 L2 27 L8.5 21 L13 31.5 L17.5 29.5 L13 19.5 L22 19.5 Z" fill="#111" stroke="#fff" strokeWidth={2.2} strokeLinejoin="round" />
    </svg>
  </div>
);

/** Wraps one scene: entrance for the chosen transition over its first frames. */
export const Enter: React.FC<{ kind?: Transition; index: number; children: React.ReactNode; sfx?: Record<string, string> }> = ({ kind = 'cut', index, children, sfx }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  if (kind === 'cut' || index === 0) return <>{children}</>;
  const D = kind === 'flash' || kind === 'glitch' ? 10 : 16;
  const p = tween(frame, 0, D, kind === 'whip' ? ease.expo : ease.inOut);
  let style: React.CSSProperties = {};
  let overlay: React.ReactNode = null;
  if (frame < D + 2) {
    if (kind === 'fade') style = { opacity: p };
    if (kind === 'slide') style = { transform: `translateX(${(1 - p) * width}px)` };
    if (kind === 'zoom') style = { transform: `scale(${0.4 + 0.6 * p})`, opacity: Math.min(1, p * 2), filter: `blur(${(1 - p) * 14}px)` };
    if (kind === 'whip') style = { transform: `translateX(${(1 - p) * width * 0.9}px)`, filter: `blur(${(1 - p) * 30}px)` };
    if (kind === 'iris') style = { clipPath: `circle(${p * 75}% at 50% 50%)` };
    if (kind === 'wipe') style = { clipPath: `polygon(0 0, ${p * 200}% 0, ${p * 200 - 100}% 100%, 0 100%)` };
    if (kind === 'flash') overlay = <AbsoluteFill style={{ background: '#fff', opacity: 1 - p }} />;
    if (kind === 'glitch') {
      const j = (k: number) => (rnd(frame * 7 + k) - 0.5) * 80 * (1 - p);
      style = { transform: `translate(${j(1)}px, ${j(2) * 0.3}px)`, filter: `hue-rotate(${(1 - p) * 120}deg) saturate(${1 + (1 - p) * 2})` };
      overlay = (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          {Array.from({ length: 6 }, (_, k) => (
            <div key={k} style={{ position: 'absolute', left: 0, right: 0, top: rnd(frame * 3 + k) * height, height: 8 + rnd(frame + k * 5) * 40, background: k % 2 ? 'rgba(255,0,80,0.45)' : 'rgba(0,240,255,0.45)', transform: `translateX(${j(k + 9)}px)`, mixBlendMode: 'screen', opacity: 1 - p }} />
          ))}
        </AbsoluteFill>
      );
    }
  }
  return (
    <AbsoluteFill>
      <AbsoluteFill style={style}>{children}</AbsoluteFill>
      {overlay}
      {sfx && <Sfx src={kind === 'glitch' ? sfx.tick : sfx.whoosh} at={0} volume={0.35} />}
    </AbsoluteFill>
  );
};
