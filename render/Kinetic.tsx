import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { FPS, sceneFx, type RenderScene, type VideoProps } from '../shared/types.ts';
import { plain } from './common.tsx';
import { SceneTrack, clamp, f, rnd, speakFrames } from './kit.tsx';
import { Sfx, ease, luma, partner, scramble, tween } from './fx.tsx';

// Kinetic Typography: the narration itself is the picture. Every word appears on
// the frame it is spoken (real word timings from the voice / whisper.cpp).
const HEAVY = f(`'Archivo Black', 'Anton'`);
const MONO = f(`'JetBrains Mono', 'Space Grotesk'`);
const GROTESK = f(`'Space Grotesk', 'Inter'`);

type TW = { text: string; at: number; end: number; hot: boolean };

function timedWords(scene: RenderScene): TW[] {
  const hot = new Set(
    scene.lines
      .flatMap((l) => plain(l).toLowerCase().split(/\s+/))
      .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ''))
      .filter(Boolean),
  );
  const isHot = (w: string) => hot.has(w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''));
  if (scene.words?.length) return scene.words.map((w) => ({ text: w.text, at: Math.round(w.start * FPS), end: Math.round(w.end * FPS), hot: isHot(w.text) }));
  const ws = scene.narration.split(/\s+/).filter(Boolean);
  const per = speakFrames(scene) / Math.max(1, ws.length);
  return ws.map((w, i) => ({ text: w, at: Math.round(i * per), end: Math.round((i + 1) * per), hot: isHot(w) }));
}

/** Group words into short lines: break after punctuation or every few words. */
function phrases(words: TW[], max: number) {
  const out: TW[][] = [];
  let cur: TW[] = [];
  for (const w of words) {
    cur.push(w);
    if (cur.length >= max || /[.,!?;:]$/.test(w.text)) {
      out.push(cur);
      cur = [];
    }
  }
  if (cur.length) out.push(cur);
  return out;
}

const PALETTES = (brand: string) => {
  const pr = partner(brand);
  return [
    { bg: '#0b0b10', ink: '#ffffff', hot: brand },
    { bg: brand, ink: luma(brand) > 0.6 ? '#111111' : '#ffffff', hot: luma(brand) > 0.6 ? '#ffffff' : '#111111' },
    { bg: '#f3efe6', ink: '#111111', hot: brand },
    { bg: pr, ink: luma(pr) > 0.6 ? '#111111' : '#ffffff', hot: '#0b0b10' },
  ];
};

const KineticScene: React.FC<{ scene: RenderScene; p: VideoProps; index: number }> = ({ scene, p, index }) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const vertical = width < 1200;
  const brand = p.brand ?? p.accent;
  const pal = PALETTES(brand)[index % 4];
  const fx = sceneFx('kinetic', scene.fx);
  const words = timedWords(scene);
  const drift = interpolate(frame, [0, durationInFrames], [1, 1.05]);
  const label = plain(scene.heading);
  const base = vertical ? 118 : 120;

  let body: React.ReactNode = null;

  if (fx === 'slam') {
    let i = 0;
    for (let k = 0; k < words.length; k++) if (words[k].at <= frame) i = k;
    const w = words[i];
    const t = frame - w.at;
    const s = tween(frame, w.at, 6, ease.out);
    const flip = w.hot && t >= 0;
    const shake = w.hot ? Math.max(0, 1 - t / 8) * 14 : 0;
    const size = Math.min(base * 2.4, (width * 0.86) / Math.max(3, w.text.length * 0.62));
    body = (
      <AbsoluteFill style={{ background: flip ? pal.hot : undefined, justifyContent: 'center', alignItems: 'center' }}>
        <div style={{ fontFamily: HEAVY, fontSize: size, textTransform: 'uppercase', color: flip ? pal.bg : pal.ink, transform: `translate(${(rnd(frame) - 0.5) * shake}px, ${(rnd(frame + 3) - 0.5) * shake}px) scale(${2.2 - 1.2 * s}) rotate(${(i % 2 ? 1 : -1) * (1 - s) * 8}deg)`, filter: `blur(${(1 - s) * 10}px)`, opacity: Math.min(1, s * 1.6), whiteSpace: 'nowrap' }}>
          {w.text}
        </div>
      </AbsoluteFill>
    );
  } else if (fx === 'stack' || fx === 'scramble') {
    const lines = phrases(words, fx === 'stack' ? 3 : 4);
    let li = 0;
    for (let k = 0; k < lines.length; k++) if (lines[k][0].at <= frame) li = k;
    const show = lines.slice(Math.max(0, li - 3), li + 1);
    body = (
      <AbsoluteFill style={{ justifyContent: 'center', padding: vertical ? '0 70px' : '0 160px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {show.map((line, k) => {
            const age = show.length - 1 - k; // 0 = current line
            const scale = age === 0 ? 1 : Math.max(0.4, 0.62 - age * 0.08);
            const enter = tween(frame, line[0].at - 2, 8, ease.out);
            return (
              <div key={line[0].at} style={{ fontFamily: fx === 'scramble' ? MONO : HEAVY, fontSize: (fx === 'scramble' ? base * 0.72 : base) * scale, lineHeight: 1.04, textTransform: fx === 'scramble' ? undefined : 'uppercase', color: pal.ink, opacity: age === 0 ? 1 : Math.max(0.2, 0.55 - age * 0.12), transform: age === 0 ? `translateY(${(1 - enter) * 40}px)` : undefined, transition: 'none' }}>
                {line.map((w, j) => {
                  const p = tween(frame, w.at, 6, ease.outBack);
                  const visible = frame >= w.at - 1;
                  const txt = fx === 'scramble' ? scramble(w.text, interpolate(frame, [w.at, w.at + 9], [0, 1], clamp), w.at) : w.text;
                  return (
                    <span key={j} style={{ display: 'inline-block', marginRight: '0.28em', opacity: visible ? 1 : 0, transform: fx === 'stack' ? `scale(${0.6 + 0.4 * p})` : undefined, transformOrigin: 'left bottom', color: w.hot ? pal.hot : undefined, fontSize: w.hot && age === 0 ? '1.18em' : undefined, background: w.hot && fx === 'scramble' ? pal.hot : undefined, ...(w.hot && fx === 'scramble' ? { color: pal.bg, padding: '0 10px' } : {}) }}>
                      {txt}
                    </span>
                  );
                })}
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    );
  } else if (fx === 'rise') {
    const PAGE = vertical ? 9 : 14;
    let wi = 0;
    for (let k = 0; k < words.length; k++) if (words[k].at <= frame) wi = k;
    const page = Math.floor(wi / PAGE);
    const pw = words.slice(page * PAGE, page * PAGE + PAGE);
    body = (
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: vertical ? '0 60px' : '0 140px' }}>
        <div style={{ fontFamily: GROTESK, fontWeight: 700, fontSize: base * 0.8, lineHeight: 1.12, color: pal.ink, textAlign: 'center', letterSpacing: '-0.02em' }}>
          {pw.map((w, j) => {
            const p = tween(frame, w.at - 2, 10, ease.out);
            return (
              <span key={j} style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', marginRight: '0.26em', paddingBottom: '0.1em' }}>
                <span style={{ display: 'inline-block', transform: `translateY(${(1 - p) * 105}%)`, color: w.hot ? pal.hot : undefined, fontStyle: w.hot ? 'italic' : undefined }}>{w.text}</span>
              </span>
            );
          })}
        </div>
      </AbsoluteFill>
    );
  } else {
    // typewriter: letters appear across each word's spoken time
    const text = words.map((w) => {
      const n = w.text.length;
      const shown = Math.round(interpolate(frame, [w.at, Math.max(w.at + 1, Math.min(w.end, w.at + n * 2))], [0, n], clamp));
      return { ...w, shown: frame < w.at ? 0 : shown };
    });
    const visible = text.filter((w) => w.shown > 0);
    const tail = visible.slice(-(vertical ? 22 : 34));
    body = (
      <AbsoluteFill style={{ justifyContent: 'center', padding: vertical ? '0 70px' : '0 180px' }}>
        <div style={{ fontFamily: MONO, fontSize: base * 0.52, lineHeight: 1.5, color: pal.ink }}>
          {tail.map((w, j) => (
            <span key={j} style={{ background: w.hot && w.shown === w.text.length ? `linear-gradient(transparent 55%, ${pal.hot} 55%)` : undefined }}>
              {w.text.slice(0, w.shown)}{' '}
            </span>
          ))}
          <span style={{ display: 'inline-block', width: '0.55em', height: '1.1em', background: pal.hot, verticalAlign: 'text-bottom', opacity: Math.floor(frame / 15) % 2 ? 0.2 : 1 }} />
        </div>
      </AbsoluteFill>
    );
  }

  const ticks = fx === 'type' ? words.filter((_, i) => i % 2 === 0) : fx === 'slam' ? words : [];
  return (
    <AbsoluteFill style={{ background: pal.bg, overflow: 'hidden' }}>
      <svg style={{ position: 'absolute', inset: 0, opacity: 0.07 }} width={width} height={height}>
        {Array.from({ length: 24 }, (_, i) => (
          <line key={i} x1={0} x2={width} y1={(i * height) / 24 + ((frame * 0.6) % (height / 24))} y2={(i * height) / 24 + ((frame * 0.6) % (height / 24))} stroke={pal.ink} strokeWidth={1} />
        ))}
      </svg>
      <AbsoluteFill style={{ transform: `scale(${drift}) rotate(${(index % 2 ? 1 : -1) * 0.6}deg)` }}>{body}</AbsoluteFill>
      {label && (
        <div style={{ position: 'absolute', left: vertical ? 70 : 90, top: vertical ? 120 : 64, fontFamily: GROTESK, fontWeight: 700, fontSize: vertical ? 30 : 24, letterSpacing: '0.2em', textTransform: 'uppercase', color: pal.ink, opacity: 0.6 }}>
          {String(index + 1).padStart(2, '0')} — {label}
        </div>
      )}
      {ticks.map((w, i) => (
        <Sfx key={i} src={fx === 'slam' ? (w.hot ? p.sfx?.impact : p.sfx?.tick) : p.sfx?.tick} at={w.at} volume={fx === 'slam' ? (w.hot ? 0.35 : 0.25) : 0.15} />
      ))}
    </AbsoluteFill>
  );
};

export const KineticVideo: React.FC<VideoProps> = (p) => <SceneTrack p={p} bg="#0b0b10" title={null} render={(s, i) => <KineticScene scene={s} p={p} index={i} />} />;
