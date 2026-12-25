import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { FPS, NO_TITLE, type CaptionStyle, type RenderScene, type StyleId } from '../shared/types.ts';

export const TITLE_FRAMES = 60;
/** Title-card length for a style (some styles open straight into scene 1). */
export const titleFrames = (style: StyleId) => (NO_TITLE.includes(style) ? 0 : TITLE_FRAMES);

/** Split "a *b* c" into parts with highlight flags. */
export function parseMarks(text: string) {
  const parts: { text: string; mark: boolean }[] = [];
  text.split(/(\*[^*]+\*)/g).forEach((p) => {
    if (!p) return;
    if (p.startsWith('*') && p.endsWith('*')) parts.push({ text: p.slice(1, -1), mark: true });
    else parts.push({ text: p, mark: false });
  });
  return parts;
}
export const plain = (t: string) => t.replace(/\*/g, '');

/** Caption look for the whole video (set once in Root from the project). */
export const CaptionCtx = React.createContext<CaptionStyle>('classic');
const CAP_FONT = "Poppins, 'Noto Sans Telugu', 'Noto Sans Devanagari', 'Noto Sans Tamil', sans-serif";

/** Word captions: real timings from the voice engine when present, else spread evenly. */
export const Captions: React.FC<{ scene: RenderScene; vertical: boolean; dark?: boolean; pale?: boolean; bottom?: number }> = ({ scene, vertical, dark, pale, bottom }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const look = React.useContext(CaptionCtx);
  if (look === 'none') return null;
  const timed = scene.words?.length ? scene.words : null;
  const words = timed ? timed.map((w) => w.text) : scene.narration.split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  const speakFrames = timed ? Math.ceil(timed[timed.length - 1].end * FPS) : Math.max(1, scene.durationInFrames - Math.round(0.7 * FPS));
  const per = speakFrames / words.length;
  let idx: number;
  let wordStart: number; // frame the current word starts
  if (timed) {
    const t = frame / FPS;
    idx = 0;
    for (let i = 0; i < timed.length; i++) if (timed[i].start <= t) idx = i;
    wordStart = Math.round(timed[idx].start * FPS);
  } else {
    idx = Math.min(words.length - 1, Math.floor(frame / per));
    wordStart = Math.round(idx * per);
  }
  if (frame > speakFrames + 6) return null;
  const pad = bottom ?? (vertical ? 300 : 56);

  if (look === 'bold') {
    // one or two words at a time, huge, popping in
    const CH = 2;
    const start = Math.floor(idx / CH) * CH;
    const chunk = words.slice(start, start + CH);
    const pop = spring({ frame: frame - Math.round(timed ? timed[start].start * FPS : start * per), fps, config: { damping: 10, stiffness: 220 } });
    return (
      <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: pad + (vertical ? 60 : 10), pointerEvents: 'none' }}>
        <div style={{ fontFamily: CAP_FONT, fontWeight: 800, fontSize: vertical ? 104 : 78, textTransform: 'uppercase', color: '#fff', textAlign: 'center', lineHeight: 1.05, transform: `scale(${0.7 + pop * 0.3})`, WebkitTextStroke: vertical ? '10px #111' : '8px #111', paintOrder: 'stroke fill', maxWidth: '90%' }}>
          {chunk.map((w, i) => (
            <span key={i} style={{ color: start + i === idx ? '#FFE14D' : '#fff' }}>
              {w}{' '}
            </span>
          ))}
        </div>
      </AbsoluteFill>
    );
  }

  const CH = vertical ? 4 : 7;
  const start = Math.floor(idx / CH) * CH;
  const chunk = words.slice(start, start + CH);

  if (look === 'minimal') {
    return (
      <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: pad, pointerEvents: 'none' }}>
        <div style={{ fontFamily: CAP_FONT, fontWeight: 600, fontSize: vertical ? 46 : 36, color: pale ? '#1E1B2E' : '#fff', textShadow: pale ? '0 0 10px rgba(255,255,255,0.95), 0 0 4px rgba(255,255,255,0.95)' : '0 2px 10px rgba(0,0,0,0.85), 0 0 2px rgba(0,0,0,0.9)', maxWidth: '84%', textAlign: 'center', lineHeight: 1.3 }}>{chunk.join(' ')}</div>
      </AbsoluteFill>
    );
  }

  if (look === 'karaoke') {
    // words fill with colour as they are spoken
    const wordEnd = timed ? Math.round(timed[idx].end * FPS) : Math.round((idx + 1) * per);
    const fill = interpolate(frame, [wordStart, Math.max(wordStart + 1, wordEnd)], [0, 100], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    return (
      <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: pad, pointerEvents: 'none' }}>
        <div style={{ background: 'rgba(12,10,24,0.72)', padding: vertical ? '16px 28px' : '12px 26px', borderRadius: 999, fontFamily: CAP_FONT, fontWeight: 800, fontSize: vertical ? 54 : 40, maxWidth: '88%', textAlign: 'center', lineHeight: 1.25 }}>
          {chunk.map((w, i) => {
            const k = start + i;
            const p = k < idx ? 100 : k > idx ? 0 : fill;
            return (
              <span key={i} style={{ backgroundImage: `linear-gradient(90deg, #5CF2C2 ${p}%, rgba(255,255,255,0.55) ${p}%)`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
                {w}{' '}
              </span>
            );
          })}
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: pad, pointerEvents: 'none' }}>
      <div
        style={{
          background: dark ? 'rgba(255,255,255,0.92)' : 'rgba(20,18,36,0.86)',
          color: dark ? '#1E1B2E' : '#fff',
          padding: vertical ? '18px 30px' : '12px 28px',
          borderRadius: 18,
          fontFamily: CAP_FONT,
          fontWeight: 600,
          fontSize: vertical ? 54 : 40,
          maxWidth: '86%',
          textAlign: 'center',
          lineHeight: 1.25,
        }}
      >
        {chunk.map((w, i) => (
          <span key={i} style={{ color: start + i === idx ? '#FFC23F' : undefined }}>
            {w}{' '}
          </span>
        ))}
      </div>
    </AbsoluteFill>
  );
};

export const TitleCard: React.FC<{ title: string; accent: string; kicker: string; bg: string; ink: string; font: string }> = ({ title, accent, kicker, bg, ink, font }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 14 } });
  const out = interpolate(frame, [TITLE_FRAMES - 10, TITLE_FRAMES], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const vertical = width < 1200;
  return (
    <AbsoluteFill style={{ background: bg, justifyContent: 'center', alignItems: 'center', opacity: out }}>
      <div style={{ transform: `scale(${0.85 + s * 0.15})`, opacity: s, textAlign: 'center', padding: 80 }}>
        <div style={{ fontFamily: 'Poppins, sans-serif', fontWeight: 700, fontSize: vertical ? 40 : 30, letterSpacing: 6, color: accent, textTransform: 'uppercase' }}>{kicker}</div>
        <div style={{ fontFamily: font, fontWeight: 700, fontSize: vertical ? 104 : 96, color: ink, lineHeight: 1.1, marginTop: 20, maxWidth: vertical ? 900 : 1500 }}>{title}</div>
        <div style={{ height: 10, width: interpolate(s, [0, 1], [0, 260]), background: accent, borderRadius: 6, margin: '36px auto 0' }} />
      </div>
    </AbsoluteFill>
  );
};

/** Small corner watermark. */
export const Mark: React.FC<{ ink: string }> = ({ ink }) => (
  <div style={{ position: 'absolute', right: 34, top: 26, fontFamily: 'Poppins, sans-serif', fontWeight: 700, fontSize: 24, color: ink, opacity: 0.45, letterSpacing: 1 }}>
    chithram
  </div>
);
