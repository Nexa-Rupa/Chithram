import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { RenderScene, VideoProps } from '../shared/types.ts';
import { parseMarks, plain } from './common.tsx';
import { Grain, SceneTrack, beat, clamp, f, ramp, rnd, speakFrames } from './kit.tsx';

// Paper Collage: warm paper, cut-out notes with tape, slamming headlines with a
// highlighter swipe, self-drawing red marks, typewriter tags. The headlines carry
// the words, so there are no burned-in captions.
const PAPER = '#EDE3CF';
const INK = '#1F1A14';
const RED = '#D2342B';
const HI = '#FFD84A';
const HEAD = f(`'Oswald'`);
const TYPE = `'Special Elite', monospace`;
const NOTE_TINTS = ['#FFFDF6', '#F7F0DC', '#E9F1F7', '#FBEDE6'];

const Paper: React.FC<{ id: string }> = ({ id }) => (
  <>
    <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
      <filter id={`paper${id}`}>
        <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves={4} seed={7} />
        <feColorMatrix values="0 0 0 0 0.45  0 0 0 0 0.36  0 0 0 0 0.22  0 0 0 0.16 0" />
      </filter>
      <rect width="100%" height="100%" fill={PAPER} />
      <rect width="100%" height="100%" filter={`url(#paper${id})`} />
    </svg>
    <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at center, transparent 55%, rgba(60,40,15,0.35) 100%)' }} />
  </>
);

const Tape: React.FC<{ rot: number; x: string; w?: number }> = ({ rot, x, w = 130 }) => (
  <div style={{ position: 'absolute', top: -20, left: x, width: w, height: 38, background: 'rgba(240,226,180,0.82)', transform: `rotate(${rot}deg)`, boxShadow: '0 1px 2px rgba(0,0,0,0.12)', clipPath: 'polygon(2% 0, 98% 6%, 100% 100%, 0 94%)' }} />
);

/** Headline that slams in, with a highlighter swipe behind *marked* words. */
const Slam: React.FC<{ text: string; size: number }> = ({ text, size }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 4, fps, config: { damping: 11, stiffness: 180 } });
  const swipe = ramp(frame, 14, 10);
  const parts = text.includes('*') ? parseMarks(text) : [{ text, mark: true }];
  return (
    <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: size, lineHeight: 1.02, color: INK, textTransform: 'uppercase', letterSpacing: -1, transform: `scale(${interpolate(s, [0, 1], [1.7, 1])})`, transformOrigin: 'left center', opacity: Math.min(1, s * 2) }}>
      {parts.map((p, i) =>
        p.mark ? (
          <span key={i} style={{ position: 'relative', display: 'inline' }}>
            <span style={{ position: 'absolute', left: -8, right: -8, top: '38%', bottom: '2%', background: HI, transform: `scaleX(${swipe}) rotate(-1deg)`, transformOrigin: 'left', zIndex: 0 }} />
            <span style={{ position: 'relative' }}>{p.text}</span>
          </span>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </div>
  );
};

const Note: React.FC<{ text: string; at: number; i: number; seed: number; size: number; width: number }> = ({ text, at, i, seed, size, width }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - at, fps, config: { damping: 13 } });
  if (frame < at) return null;
  const rot = (rnd(seed + i) - 0.5) * 5;
  const circle = ramp(frame, at + 16, 16);
  const hasMark = text.includes('*');
  return (
    <div style={{ position: 'relative', width, marginBottom: 34, transform: `rotate(${rot}deg) translateY(${(1 - s) * 60}px) scale(${0.9 + s * 0.1})`, opacity: s }}>
      <Tape rot={(rnd(seed + i + 9) - 0.5) * 10} x={`${30 + rnd(seed + i + 3) * 40}%`} />
      <div style={{ background: NOTE_TINTS[i % NOTE_TINTS.length], border: '10px solid #fff', boxShadow: '0 14px 30px rgba(50,30,10,0.28), 0 2px 4px rgba(0,0,0,0.15)', padding: '22px 30px', fontFamily: f(`'Inter'`), fontWeight: 600, fontSize: size, color: INK, lineHeight: 1.3 }}>
        {parseMarks(text).map((p, j) =>
          p.mark ? (
            <span key={j} style={{ position: 'relative', whiteSpace: 'nowrap' }}>
              {p.text}
              <svg style={{ position: 'absolute', left: '-12%', top: '-35%', width: '124%', height: '170%', overflow: 'visible' }} viewBox="0 0 100 100" preserveAspectRatio="none">
                <path d="M 8 55 C 4 12, 95 6, 96 48 C 98 92, 10 98, 5 58 C 3 42, 22 20, 46 16" fill="none" stroke={RED} strokeWidth={3.4} vectorEffect="non-scaling-stroke" strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - circle} />
              </svg>
            </span>
          ) : (
            <span key={j}>{p.text}</span>
          ),
        )}
      </div>
      {!hasMark && i === 0 && circle > 0 && (
        <svg style={{ position: 'absolute', right: -110, top: 10, width: 120, height: 90, overflow: 'visible' }} viewBox="0 0 120 90">
          <path d="M 110 10 C 80 0, 40 20, 18 60 M 18 60 L 16 38 M 18 60 L 40 54" fill="none" stroke={RED} strokeWidth={5} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - circle} />
        </svg>
      )}
    </div>
  );
};

const Board: React.FC<{ scene: RenderScene; index: number; total: number }> = ({ scene, index, total }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const vertical = width < 1200;
  // square and 4:5 canvases: headline on top, notes panel underneath
  const stacked = !vertical && width < 1700;
  const lines = scene.lines.filter((l) => l.trim()).slice(0, 4);
  const speak = speakFrames(scene);
  const drift = interpolate(frame, [0, scene.durationInFrames], [1.0, 1.05], clamp);
  const pan = interpolate(frame, [0, scene.durationInFrames], [index % 2 ? 14 : -14, index % 2 ? -14 : 14], clamp);
  const enter = ramp(frame, 0, 10);
  const tagAt = Math.round(speak * 0.5);
  const headSize = vertical ? (plain(scene.heading).length > 22 ? 96 : 120) : plain(scene.heading).length > 28 ? 92 : 116;

  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: PAPER }}>
      <AbsoluteFill style={{ transform: `scale(${drift}) translateX(${pan}px)`, opacity: enter }}>
        <Paper id={String(index)} />
        <div style={{ position: 'absolute', left: vertical ? 70 : 110, top: vertical ? 200 : stacked ? 110 : 150, width: vertical ? 940 : stacked ? width - 220 : 820 }}>
          <div style={{ fontFamily: TYPE, fontSize: 26, color: RED, letterSpacing: 3, marginBottom: 18 }}>
            {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </div>
          <Slam text={scene.heading} size={headSize} />
        </div>
        {/* graph-paper panel that grows with the notes on it */}
        <div style={{ position: 'absolute', right: vertical ? 50 : 120, top: vertical ? 760 : stacked ? Math.round(height * 0.42) : 190, width: vertical ? 980 : stacked ? width - 240 : 820, padding: vertical ? '70px 50px 40px' : '64px 60px 30px', transform: `rotate(${index % 2 ? 1.2 : -1.2}deg)`, background: '#F8F6EE', backgroundImage: 'linear-gradient(#cfd8e6 1px, transparent 1px), linear-gradient(90deg, #cfd8e6 1px, transparent 1px)', backgroundSize: '36px 36px', boxShadow: '0 10px 26px rgba(50,30,10,0.18)', opacity: ramp(frame, beat(scene, 0, lines.length, 22), 8), display: lines.length && frame >= beat(scene, 0, lines.length, 22) ? 'block' : 'none' }}>
          {lines.map((l, i) => (
            <Note key={i} text={l} at={beat(scene, i, lines.length, 22)} i={i} seed={index * 10} size={vertical ? 44 : 38} width={vertical ? 880 : stacked ? width - 360 : 700} />
          ))}
        </div>
        {scene.say?.trim() && frame >= tagAt && (
          <div style={{ position: 'absolute', left: vertical ? 80 : 120, bottom: vertical ? 220 : 130, transform: `rotate(-3deg) scale(${0.9 + ramp(frame, tagAt, 8) * 0.1})`, opacity: ramp(frame, tagAt, 8), background: '#FFFDF6', border: `3px solid ${INK}`, padding: '12px 22px', fontFamily: TYPE, fontSize: vertical ? 40 : 34, color: INK, boxShadow: '4px 4px 0 rgba(31,26,20,0.85)', maxWidth: vertical ? 900 : 700 }}>
            {scene.say}
          </div>
        )}
      </AbsoluteFill>
      <Grain id={`cg${index}`} opacity={0.16} />
    </AbsoluteFill>
  );
};

const Title: React.FC<{ title: string }> = ({ title }) => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  const vertical = width < 1200;
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <Paper id="t" />
      <AbsoluteFill style={{ justifyContent: 'center', padding: vertical ? 80 : 160, opacity: interpolate(frame, [50, 60], [1, 0], clamp) }}>
        <div style={{ fontFamily: TYPE, fontSize: 30, color: RED, letterSpacing: 4, marginBottom: 24 }}>EXPLAINED</div>
        <Slam text={title} size={vertical ? 120 : 140} />
      </AbsoluteFill>
      <Grain id="cgt" opacity={0.16} />
    </AbsoluteFill>
  );
};

export const CollageVideo: React.FC<VideoProps> = (p) => (
  <SceneTrack p={p} bg={PAPER} title={<Title title={p.title} />} render={(s, i) => <Board scene={s} index={i} total={p.scenes.length} />} />
);
