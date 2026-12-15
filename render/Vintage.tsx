import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { CastId, RenderScene, VideoProps } from '../shared/types.ts';
import { Captions, plain } from './common.tsx';
import { Character } from './characters.tsx';
import { Grain, SceneTrack, clamp, f, ramp, rnd } from './kit.tsx';

// Vintage 2D: 1930s cartoon. Black-and-white ink, flicker, grain, scratches,
// iris in/out, art-deco title cards and characters bouncing on the beat.
const CREAM = '#F3EAD3';
const BLACK = '#141110';
const DECO = f(`'Limelight'`);
const TYPE = `'Special Elite', monospace`;
const CARD = 42; // title-card frames at the start of each scene

const FILM = 'grayscale(1) sepia(0.35) contrast(1.25) brightness(1.03)';

/** Projector flicker, dust and scratches. */
const Projector: React.FC<{ seed: number }> = ({ seed }) => {
  const frame = useCurrentFrame();
  const flick = 0.06 + rnd(frame * 1.7 + seed) * 0.06;
  const scratches = [0, 1, 2].filter((i) => rnd(Math.floor(frame / 3) * 3.1 + i + seed) > 0.72);
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: BLACK, opacity: flick, pointerEvents: 'none' }} />
      {scratches.map((i) => (
        <div key={i} style={{ position: 'absolute', top: 0, bottom: 0, width: 2, left: `${rnd(Math.floor(frame / 3) + i * 7 + seed) * 100}%`, background: 'rgba(20,17,16,0.5)' }} />
      ))}
      {[0, 1, 2, 3].map((i) => {
        const r = rnd(frame * 0.37 + i * 11 + seed);
        return r > 0.6 ? <div key={`d${i}`} style={{ position: 'absolute', left: `${rnd(frame + i) * 100}%`, top: `${rnd(frame * 2 + i) * 100}%`, width: 3 + r * 6, height: 3 + r * 4, borderRadius: '50%', background: BLACK, opacity: 0.6 }} /> : null;
      })}
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at center, transparent 50%, rgba(20,17,16,0.75) 100%)', pointerEvents: 'none' }} />
      <Grain id={`vg${seed}`} opacity={0.22} />
    </>
  );
};

/** Iris: a circle that opens at the start and closes at the end. */
function iris(frame: number, dur: number, w: number, h: number) {
  const full = Math.hypot(w, h) / 2;
  const open = interpolate(frame, [0, 12], [0, full], clamp);
  const close = interpolate(frame, [dur - 12, dur], [full, 0], clamp);
  return `circle(${Math.min(open, close)}px at 50% 50%)`;
}

const DecoFrame: React.FC<{ children: React.ReactNode; vertical: boolean }> = ({ children, vertical }) => (
  <AbsoluteFill style={{ background: BLACK, justifyContent: 'center', alignItems: 'center' }}>
    <div style={{ position: 'relative', width: vertical ? 900 : 1400, padding: vertical ? '90px 60px' : '80px 120px', border: `6px solid ${CREAM}`, outline: `2px solid ${CREAM}`, outlineOffset: 14, textAlign: 'center' }}>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} style={{ position: 'absolute', width: 46, height: 46, border: `4px solid ${CREAM}`, borderRadius: '50%', [i < 2 ? 'top' : 'bottom']: -26, [i % 2 ? 'right' : 'left']: -26, background: BLACK }} />
      ))}
      {children}
    </div>
  </AbsoluteFill>
);

const Stage: React.FC<{ scene: RenderScene; index: number }> = ({ scene, index }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const vertical = width < 1200;
  const cast = (scene.cast?.length ? scene.cast : ['meera', 'arjun']).slice(0, 3) as CastId[];
  const local = frame - CARD;
  const size = vertical ? 400 : 330;
  const floorY = vertical ? height - 520 : height - 150;
  const talking = local > 0 && local < scene.durationInFrames - CARD - 20;
  const bubbleIn = spring({ frame: local - 6, fps, config: { damping: 12 } });
  const speakerIdx = Math.max(0, cast.indexOf(scene.speaker ?? cast[0]));
  const xs = cast.map((_, i) => (width / (cast.length + 1)) * (i + 1));
  const sx = xs[speakerIdx];
  const bubbleW = vertical ? 840 : 820;
  const bubbleLeft = Math.min(width - bubbleW - 40, Math.max(40, sx - bubbleW / 2));

  return (
    <AbsoluteFill style={{ background: CREAM }}>
      {/* stage: backdrop stripes, floor, curtains */}
      <div style={{ position: 'absolute', inset: 0, background: `repeating-linear-gradient(90deg, #E6DBC0 0 60px, #EFE5CC 60px 120px)` }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: floorY, bottom: 0, background: '#CDBF9F', borderTop: `8px solid ${BLACK}` }} />
      {[0, 1].map((side) => (
        <svg key={side} style={{ position: 'absolute', top: 0, [side ? 'right' : 'left']: 0, height: '100%', width: vertical ? 160 : 240, transform: side ? 'scaleX(-1)' : undefined }} viewBox="0 0 240 1000" preserveAspectRatio="none">
          <path d="M0 0 H240 C 200 200, 230 300, 150 520 C 110 640, 160 820, 120 1000 H0 Z" fill="#3A302A" stroke={BLACK} strokeWidth={6} />
          {[40, 90, 140].map((x) => (
            <path key={x} d={`M${x} 0 C ${x - 20} 300, ${x + 10} 600, ${x - 30} 1000`} stroke={BLACK} strokeWidth={4} fill="none" opacity={0.5} />
          ))}
        </svg>
      ))}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 70, background: '#3A302A', borderBottom: `6px solid ${BLACK}`, clipPath: 'polygon(0 0,100% 0,100% 70%,95% 100%,90% 70%,85% 100%,80% 70%,75% 100%,70% 70%,65% 100%,60% 70%,55% 100%,50% 70%,45% 100%,40% 70%,35% 100%,30% 70%,25% 100%,20% 70%,15% 100%,10% 70%,5% 100%,0 70%)' }} />

      {/* rubber-hose bounce: everybody bobs on a shared beat, speaker squashes harder */}
      {cast.map((who, i) => {
        const beat = Math.sin((frame + i * 6) / 6);
        const isSpk = i === speakerIdx;
        const bob = Math.abs(beat) * (isSpk ? 26 : 14);
        const squash = 1 + (isSpk ? 0.06 : 0.03) * beat;
        return (
          <div key={who} style={{ position: 'absolute', left: xs[i] - size / 2, top: floorY - size * 1.02 - bob, width: size, transform: `scale(${1 / squash}, ${squash})`, transformOrigin: 'bottom center', filter: FILM }}>
            <Character who={who} expr={isSpk ? (talking ? scene.expr ?? 'talk' : 'happy') : 'happy'} talking={isSpk && talking} size={size} flip={xs[i] > width / 2 && who !== 'bot'} wave={index === 0 && i === 0 && local < 40} />
          </div>
        );
      })}

      {scene.say?.trim() && local > 0 && (
        <div style={{ position: 'absolute', left: bubbleLeft, top: vertical ? 260 : 120, width: bubbleW, opacity: bubbleIn, transform: `scale(${0.85 + bubbleIn * 0.15})` }}>
          <div style={{ background: '#FFFBEF', border: `6px solid ${BLACK}`, borderRadius: 60, padding: vertical ? '30px 40px' : '26px 40px', fontFamily: TYPE, fontSize: vertical ? 50 : 44, color: BLACK, textAlign: 'center', lineHeight: 1.25 }}>{scene.say}</div>
          <svg style={{ position: 'absolute', left: Math.min(bubbleW - 80, Math.max(40, sx - bubbleLeft - 30)), top: '100%', marginTop: -6 }} width={70} height={70} viewBox="0 0 70 70">
            <path d="M5 0 L60 0 L22 64 Z" fill="#FFFBEF" stroke={BLACK} strokeWidth={6} strokeLinejoin="round" />
            <rect x={0} y={-8} width={70} height={10} fill="#FFFBEF" />
          </svg>
        </div>
      )}
    </AbsoluteFill>
  );
};

const Reel: React.FC<{ scene: RenderScene; index: number }> = ({ scene, index }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const vertical = width < 1200;
  const card = scene.lines.filter((l) => l.trim())[0];
  const cardOut = ramp(frame, CARD - 8, 8);
  return (
    <AbsoluteFill style={{ background: BLACK }}>
      <AbsoluteFill style={{ clipPath: iris(frame, scene.durationInFrames, width, height) }}>
        <Stage scene={scene} index={index} />
      </AbsoluteFill>
      {frame < CARD && (
        <AbsoluteFill style={{ opacity: 1 - cardOut }}>
          <DecoFrame vertical={vertical}>
            <div style={{ fontFamily: DECO, fontSize: vertical ? 88 : 84, color: CREAM, lineHeight: 1.1 }}>{plain(scene.heading)}</div>
            {card && <div style={{ fontFamily: TYPE, fontSize: vertical ? 42 : 38, color: CREAM, marginTop: 30, opacity: 0.85 }}>{plain(card)}</div>}
          </DecoFrame>
        </AbsoluteFill>
      )}
      <Projector seed={index} />
      {frame >= CARD && <Captions scene={scene} vertical={vertical} />}
    </AbsoluteFill>
  );
};

const Title: React.FC<{ title: string }> = ({ title }) => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  const vertical = width < 1200;
  const s = ramp(frame, 0, 14);
  return (
    <AbsoluteFill style={{ background: BLACK }}>
      <AbsoluteFill style={{ opacity: s * interpolate(frame, [50, 60], [1, 0], clamp) }}>
        <DecoFrame vertical={vertical}>
          <div style={{ fontFamily: TYPE, fontSize: 30, color: CREAM, letterSpacing: 8, opacity: 0.8 }}>CHITHRAM PICTURES PRESENTS</div>
          <div style={{ fontFamily: DECO, fontSize: vertical ? 104 : 110, color: CREAM, lineHeight: 1.08, marginTop: 30 }}>{title}</div>
        </DecoFrame>
      </AbsoluteFill>
      <Projector seed={99} />
    </AbsoluteFill>
  );
};

export const VintageVideo: React.FC<VideoProps> = (p) => (
  <SceneTrack p={p} bg={BLACK} title={<Title title={p.title} />} render={(s, i) => <Reel scene={s} index={i} />} />
);
