import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { RenderScene, VideoProps } from '../shared/types.ts';
import { Captions, Mark, TitleCard, parseMarks, plain } from './common.tsx';
import { SceneTrack, beat, clamp, f, ramp, speakFrames } from './kit.tsx';

// Motion Tutorial: dark course slides, bullet builds, code typed on screen.
const BG = '#0B1530';
const PANEL = '#111E40';
const INK = '#EAF0FF';
const ACCENTS = ['#4F8CFF', '#22C3A6', '#FFB547', '#FF6B8B', '#A78BFA'];
const SANS = f('Inter');
const MONO = `'JetBrains Mono', monospace`;

const KW = /\b(def|return|if|else|elif|for|while|in|import|from|class|function|const|let|var|async|await|new|print|True|False|None|null|true|false|try|except|catch|with|as|lambda|public|static|void|int|string)\b/;

/** Tiny syntax colouring: comments, strings, numbers, keywords. */
function colorize(line: string) {
  const out: { t: string; c: string }[] = [];
  const re = /(#.*$|\/\/.*$)|("[^"]*"|'[^']*')|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_]\w*\b)|(\s+|.)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    if (m[1]) out.push({ t: m[1], c: '#6E7FA8' });
    else if (m[2]) out.push({ t: m[2], c: '#7EE0B0' });
    else if (m[3]) out.push({ t: m[3], c: '#FFB547' });
    else if (m[4]) out.push({ t: m[4], c: KW.test(m[4]) ? '#FF7AA8' : '#D6E2FF' });
    else out.push({ t: m[5], c: INK });
  }
  return out;
}

const Code: React.FC<{ code: string; at: number; until: number; size: number }> = ({ code, at, until, size }) => {
  const frame = useCurrentFrame();
  const total = code.length;
  const shown = Math.floor(interpolate(frame, [at, Math.max(at + 10, until)], [0, total], clamp));
  let left = shown;
  const lines = code.split('\n');
  const enter = ramp(frame, at - 10, 14);
  return (
    <div style={{ background: '#070E22', border: '1px solid #24345F', borderRadius: 20, boxShadow: '0 30px 80px rgba(0,0,0,0.45)', overflow: 'hidden', opacity: enter, transform: `translateY(${(1 - enter) * 30}px)` }}>
      <div style={{ display: 'flex', gap: 10, padding: '16px 20px', borderBottom: '1px solid #1B2A52' }}>
        {['#FF5F57', '#FEBC2E', '#28C840'].map((c) => (
          <span key={c} style={{ width: 14, height: 14, borderRadius: 7, background: c }} />
        ))}
      </div>
      <div style={{ padding: '22px 28px', fontFamily: MONO, fontSize: size, lineHeight: 1.6, whiteSpace: 'pre' }}>
        {lines.map((ln, i) => {
          const vis = ln.slice(0, Math.max(0, left));
          left -= ln.length + 1;
          const typing = left < 0 && left > -ln.length - 2;
          return (
            <div key={i} style={{ display: 'flex' }}>
              <span style={{ color: '#3C4E7E', width: size * 1.8, flex: 'none' }}>{i + 1}</span>
              <span>
                {colorize(vis).map((tok, j) => (
                  <span key={j} style={{ color: tok.c }}>
                    {tok.t}
                  </span>
                ))}
                {typing && frame % 20 < 12 && <span style={{ background: '#4F8CFF', width: size * 0.55, height: size * 1.1, display: 'inline-block', verticalAlign: 'middle' }} />}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const Bullet: React.FC<{ text: string; at: number; color: string; n: number; size: number }> = ({ text, at, color, n, size }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - at, fps, config: { damping: 16 } });
  if (frame < at) return null;
  const hl = ramp(frame, at + 8, 14);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 22, opacity: s, transform: `translateX(${(1 - s) * -40}px)`, marginBottom: size * 0.7 }}>
      <div style={{ flex: 'none', width: size * 1.5, height: size * 1.5, borderRadius: size * 0.4, background: `${color}22`, border: `2px solid ${color}`, color, display: 'grid', placeItems: 'center', fontFamily: SANS, fontWeight: 800, fontSize: size * 0.7, marginTop: size * 0.05 }}>{n}</div>
      <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: size, color: INK, lineHeight: 1.35 }}>
        {parseMarks(text).map((p, i) =>
          p.mark ? (
            <span key={i} style={{ position: 'relative', color: '#fff', padding: '0 6px' }}>
              <span style={{ position: 'absolute', left: 0, right: 0, top: '12%', bottom: '8%', background: color, borderRadius: 8, transform: `scaleX(${hl})`, transformOrigin: 'left', zIndex: 0, opacity: 0.9 }} />
              <span style={{ position: 'relative' }}>{p.text}</span>
            </span>
          ) : (
            <span key={i}>{p.text}</span>
          ),
        )}
      </div>
    </div>
  );
};

const Slide: React.FC<{ scene: RenderScene; index: number; total: number }> = ({ scene, index, total }) => {
  const frame = useCurrentFrame();
  const { width, fps } = useVideoConfig();
  const vertical = width < 1200;
  const color = ACCENTS[index % ACCENTS.length];
  const lines = scene.lines.filter((l) => l.trim());
  const code = (scene.code ?? '').replace(/\t/g, '  ').trimEnd();
  const hasCode = code.trim().length > 0;
  const head = spring({ frame, fps, config: { damping: 15 } });
  const speak = speakFrames(scene);
  const bulletAt = (i: number) => beat(scene, i, lines.length, 16);
  const codeAt = hasCode ? Math.min(speak * 0.35, bulletAt(lines.length - 1) + 20) : 0;
  const tipAt = Math.round(speak * 0.55);
  const fs = vertical ? 48 : hasCode ? 40 : 50;
  const drift = interpolate(frame, [0, scene.durationInFrames], [0, -40]);

  return (
    <AbsoluteFill style={{ background: BG, overflow: 'hidden' }}>
      {/* moving grid + glow */}
      <svg style={{ position: 'absolute', inset: -80, width: 'calc(100% + 160px)', height: 'calc(100% + 160px)', transform: `translate(${drift}px, ${drift / 2}px)`, opacity: 0.5 }}>
        <defs>
          <pattern id={`g${index}`} width="64" height="64" patternUnits="userSpaceOnUse">
            <path d="M 64 0 L 0 0 0 64" fill="none" stroke="#1A2A55" strokeWidth="1.5" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#g${index})`} />
      </svg>
      <div style={{ position: 'absolute', width: 900, height: 900, borderRadius: '50%', background: color, filter: 'blur(220px)', opacity: 0.22, right: -300, top: -350 }} />
      <Mark ink={INK} />

      {/* chapter progress */}
      <div style={{ position: 'absolute', left: vertical ? 70 : 110, top: vertical ? 150 : 64, display: 'flex', gap: 10, alignItems: 'center' }}>
        <span style={{ fontFamily: SANS, fontWeight: 800, fontSize: 22, color, letterSpacing: 3 }}>{String(index + 1).padStart(2, '0')}</span>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} style={{ width: i === index ? 46 : 18, height: 8, borderRadius: 4, background: i <= index ? color : '#23335E' }} />
        ))}
      </div>

      <div
        style={{
          position: 'absolute',
          left: vertical ? 70 : 110,
          right: vertical ? 70 : 110,
          top: vertical ? 230 : 130,
          display: 'flex',
          flexDirection: vertical || !hasCode ? 'column' : 'row',
          gap: vertical ? 50 : 70,
        }}
      >
        <div style={{ flex: hasCode && !vertical ? '0 0 46%' : '1 1 auto' }}>
          <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: vertical ? 76 : hasCode ? 62 : 76, color: INK, lineHeight: 1.1, letterSpacing: -1, opacity: head, transform: `translateY(${(1 - head) * 24}px)` }}>{plain(scene.heading)}</div>
          <div style={{ height: 6, width: 140 * head, background: color, borderRadius: 3, margin: '26px 0 40px' }} />
          {lines.map((l, i) => (
            <Bullet key={i} text={l} at={bulletAt(i)} color={color} n={i + 1} size={fs} />
          ))}
        </div>
        {hasCode && (
          <div style={{ flex: '1 1 auto', minWidth: 0, marginTop: vertical ? 0 : 20 }}>
            <Code code={code} at={codeAt} until={codeAt + Math.min(speak * 0.5, code.length * 1.2)} size={vertical ? 30 : 28} />
          </div>
        )}
      </div>

      {scene.say?.trim() && frame >= tipAt && (
        <div
          style={{
            position: 'absolute',
            left: vertical ? 70 : 110,
            bottom: vertical ? 440 : 150,
            maxWidth: vertical ? 940 : 1100,
            display: 'flex',
            gap: 18,
            alignItems: 'center',
            background: PANEL,
            border: `2px solid ${color}`,
            borderRadius: 18,
            padding: '18px 26px',
            opacity: ramp(frame, tipAt, 10),
            transform: `translateY(${(1 - ramp(frame, tipAt, 10)) * 20}px)`,
          }}
        >
          <span style={{ fontFamily: SANS, fontWeight: 800, fontSize: 22, letterSpacing: 2, color: BG, background: color, borderRadius: 8, padding: '6px 12px' }}>TIP</span>
          <span style={{ fontFamily: SANS, fontWeight: 600, fontSize: vertical ? 36 : 30, color: INK }}>{scene.say}</span>
        </div>
      )}
      <Captions scene={scene} vertical={vertical} dark />
    </AbsoluteFill>
  );
};

export const TutorialVideo: React.FC<VideoProps> = (p) => (
  <SceneTrack p={p} bg={BG} title={<TitleCard title={p.title} accent="#4F8CFF" kicker="Tutorial" bg={BG} ink={INK} font={SANS} />} render={(s, i) => <Slide scene={s} index={i} total={p.scenes.length} />} />
);
