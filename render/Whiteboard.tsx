import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { RenderScene, VideoProps } from '../shared/types.ts';
import { Captions, Mark, TITLE_FRAMES, TitleCard, parseMarks, plain } from './common.tsx';
import { Enter } from './fx.tsx';
import { Character } from './characters.tsx';

const SECTION = ['#E4572E', '#2E86AB', '#3BB273', '#7C4DFF', '#F18F01', '#C1121F'];
const INK = '#1E1B2E';

// Deterministic wobble so "sketch" boxes look hand drawn but never flicker.
function rnd(seed: number) {
  const x = Math.sin(seed * 999.13) * 43758.5453;
  return x - Math.floor(x);
}
function roughRect(w: number, h: number, seed: number, j = 6) {
  const p = (i: number) => (rnd(seed + i) - 0.5) * j;
  return `M ${p(1)} ${p(2)} L ${w + p(3)} ${p(4)} L ${w + p(5)} ${h + p(6)} L ${p(7)} ${h + p(8)} Z M ${p(9) + 4} ${p(10) + 3} L ${w + p(11) - 3} ${p(12) + 4}`;
}

/** Ellipse drawn around a highlighted phrase. */
const Circle: React.FC<{ color: string; at: number; sketch: boolean }> = ({ color, at, sketch }) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame - at, [0, 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  if (t <= 0) return null;
  return (
    <>
      <span style={{ position: 'absolute', inset: '8% -2%', background: color, opacity: 0.16 * t, borderRadius: 10, zIndex: -1 }} />
      <svg style={{ position: 'absolute', left: '-9%', top: '-22%', width: '118%', height: '144%', overflow: 'visible', pointerEvents: 'none' }} viewBox="0 0 100 100" preserveAspectRatio="none">
        <path
          d={sketch ? 'M 6 52 C 4 10, 96 6, 96 50 C 97 92, 8 96, 4 54 C 3 40, 20 22, 40 18' : 'M 50 4 C 100 4, 100 96, 50 96 C 0 96, 0 4, 50 4'}
          fill="none"
          stroke={color}
          strokeWidth={3.2}
          vectorEffect="non-scaling-stroke"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - t}
        />
      </svg>
    </>
  );
};

const BoardLine: React.FC<{ text: string; at: number; color: string; size: number; sketch: boolean; font: string }> = ({ text, at, color, size, sketch, font }) => {
  const frame = useCurrentFrame();
  const parts = parseMarks(text);
  const total = plain(text).length;
  const cps = 1.4; // characters per frame (fast "typing" like a teacher)
  const shown = Math.max(0, Math.floor((frame - at) * cps));
  if (frame < at) return <div style={{ height: size * 1.45 }} />;
  const doneAt = at + Math.ceil(total / cps);
  let used = 0;
  return (
    <div style={{ fontFamily: font, fontSize: size, color: INK, lineHeight: 1.45, fontWeight: sketch ? 700 : 600, whiteSpace: 'pre-wrap' }}>
      {parts.map((p, i) => {
        const vis = p.text.slice(0, Math.max(0, shown - used));
        used += p.text.length;
        if (!p.mark) return <span key={i}>{vis}</span>;
        return (
          <span key={i} style={{ position: 'relative', display: 'inline-block', color, zIndex: 0 }}>
            {vis}
            <Circle color={color} at={doneAt + 4} sketch={sketch} />
          </span>
        );
      })}
      {shown < total && <span style={{ opacity: frame % 16 < 8 ? 1 : 0, color }}>|</span>}
    </div>
  );
};

const BoardScene: React.FC<{ scene: RenderScene; index: number; total: number; p: VideoProps }> = ({ scene, index, total, p }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const vertical = width < height;
  const sketch = p.look === 'sketch';
  const color = SECTION[index % SECTION.length];
  const font = sketch ? 'Kalam, cursive' : 'Poppins, sans-serif';
  const isRecap = index === total - 1 && total > 2;
  const lines = scene.lines.slice(0, 5);
  const speak = scene.durationInFrames - 21;
  // lines appear spread across the first ~70% of the narration
  const lineAt = (i: number) => 14 + Math.round((i / Math.max(1, lines.length)) * speak * 0.7);
  const headIn = spring({ frame, fps, config: { damping: 200 } });
  const underline = interpolate(frame, [6, 22], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const loopT = interpolate(frame, [speak * 0.82, speak * 0.82 + 18], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const asker = scene.say && scene.speaker ? scene.speaker : null;
  const askIn = spring({ frame: frame - 4, fps, config: { damping: 12 } });
  const askOut = interpolate(frame, [Math.min(speak * 0.45, 110), Math.min(speak * 0.45, 110) + 10], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fs = vertical ? 64 : 60;
  const boxW = vertical ? 940 : 1500;

  return (
    <AbsoluteFill style={{ background: sketch ? '#FBF8F1' : '#FFFFFF' }}>
      {!sketch && (
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 44, background: '#F1F3F8', borderBottom: '2px solid #DDE1EA', display: 'flex', alignItems: 'center', gap: 14, paddingLeft: 24 }}>
          {SECTION.map((c) => (
            <div key={c} style={{ width: 22, height: 22, borderRadius: 4, background: c, outline: c === color ? `3px solid ${INK}` : 'none' }} />
          ))}
          <div style={{ marginLeft: 20, fontFamily: 'Poppins', fontSize: 18, color: '#6B7280' }}>
            board {index + 1} / {total}
          </div>
        </div>
      )}
      {sketch && (
        <svg width="100%" height="100%" style={{ position: 'absolute', opacity: 0.35 }}>
          <defs>
            <pattern id="dots" width="36" height="36" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.6" fill="#C9C2B0" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#dots)" />
        </svg>
      )}
      <Mark ink={INK} />
      <div style={{ position: 'absolute', left: vertical ? 70 : 150, top: vertical ? 260 : 110, width: boxW }}>
        <div style={{ opacity: headIn, transform: `translateY(${(1 - headIn) * 20}px)` }}>
          <div style={{ fontFamily: font, fontWeight: 800, fontSize: vertical ? 80 : 74, color }}>{plain(scene.heading)}</div>
          <svg width={boxW * 0.5} height={18} style={{ display: 'block', marginTop: 2 }}>
            <path d={`M 2 10 Q ${boxW * 0.12} 2 ${boxW * 0.25} 9 T ${boxW * 0.5 - 4} 8`} stroke={color} strokeWidth={7} fill="none" strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - underline} />
          </svg>
        </div>
        <div style={{ position: 'relative', marginTop: vertical ? 70 : 46, padding: isRecap ? '30px 40px' : 0 }}>
          {lines.map((l, i) => (
            <div key={i} style={{ display: 'flex', gap: 22, alignItems: 'baseline', marginBottom: vertical ? 34 : 18 }}>
              <div style={{ opacity: frame >= lineAt(i) ? 1 : 0, color, fontFamily: font, fontSize: fs, fontWeight: 800 }}>{isRecap ? `${i + 1}.` : '•'}</div>
              <BoardLine text={l} at={lineAt(i)} color={color} size={fs} sketch={sketch} font={font} />
            </div>
          ))}
          {isRecap && loopT > 0 && (
            <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }} viewBox={`0 0 ${boxW} 400`} preserveAspectRatio="none">
              <path d={roughRect(boxW, 400, 7, sketch ? 14 : 0)} fill="none" stroke={color} strokeWidth={6} vectorEffect="non-scaling-stroke" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - loopT} strokeLinecap="round" />
            </svg>
          )}
        </div>
      </div>
      {asker && askOut > 0 && (
        <div style={{ position: 'absolute', right: vertical ? 30 : 90, bottom: vertical ? 420 : 110, display: 'flex', alignItems: 'flex-end', gap: 10, transform: `translateY(${(1 - askIn) * 300}px)`, opacity: askOut }}>
          <div style={{ background: '#FFF7D6', border: `4px solid ${INK}`, borderRadius: 26, padding: '18px 26px', fontFamily: 'Poppins', fontWeight: 600, fontSize: vertical ? 40 : 34, maxWidth: vertical ? 560 : 520, marginBottom: vertical ? 300 : 250, color: INK, boxShadow: '6px 6px 0 #1E1B2E' }}>
            {scene.say}
          </div>
          <Character who={asker} expr="surprised" talking={frame < 60} size={vertical ? 300 : 240} />
        </div>
      )}
      {scene.audioUrl && <Audio src={scene.audioUrl} />}
      <Captions scene={scene} vertical={vertical} />
    </AbsoluteFill>
  );
};

export const WhiteboardVideo: React.FC<VideoProps> = (p) => {
  let at = TITLE_FRAMES;
  return (
    <AbsoluteFill style={{ background: '#fff' }}>
      <Sequence durationInFrames={TITLE_FRAMES}>
        <TitleCard title={p.title} accent={p.accent} kicker="Lecture" bg={p.look === 'sketch' ? '#FBF8F1' : '#FFFFFF'} ink={INK} font={p.look === 'sketch' ? 'Kalam, cursive' : 'Poppins, sans-serif'} />
      </Sequence>
      {p.scenes.map((s, i) => {
        const from = at;
        at += s.durationInFrames;
        return (
          <Sequence key={i} from={from} durationInFrames={s.durationInFrames}>
            <Enter kind={p.transition} index={i + 1} sfx={p.sfx}>
              <BoardScene scene={s} index={i} total={p.scenes.length} p={p} />
            </Enter>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
