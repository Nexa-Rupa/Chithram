import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { CastId, Expr, RenderScene, VideoProps } from '../shared/types.ts';
import { Captions, TitleCard, plain } from './common.tsx';
import { Grain, SceneTrack, clamp, f, ramp, rnd } from './kit.tsx';

// Stickman Story: line-art stick figures on notebook paper. Poses come from the
// scene's mood (expr), the speaker gestures while talking, props pop above heads.
const PAPER = '#FBFAF4';
const INK = '#1B1B1F';
const HAND = f(`'Kalam'`);
const TINT: Record<CastId, string> = { meera: '#F25C54', arjun: '#2A9D8F', bot: '#3A86FF' };

type Pose = { la: [number, number]; ra: [number, number]; ll: [number, number]; rl: [number, number]; lift: number; tilt: number };

/** Joint angles in degrees (0 = straight down, positive = towards the figure's right). */
function pose(expr: Expr, talking: boolean, t: number, walking: boolean): Pose {
  const s = Math.sin(t / 5);
  const legs: [[number, number], [number, number]] = walking ? [[22 * Math.sin(t / 3), 0], [-22 * Math.sin(t / 3), 0]] : [[-10, 0], [10, 0]];
  switch (expr) {
    case 'happy':
      return { la: [-150 + 10 * s, -20], ra: [150 - 10 * s, 20], ll: legs[0], rl: legs[1], lift: Math.abs(Math.sin(t / 4)) * 18, tilt: 0 };
    case 'worried':
      return { la: [-150, -120], ra: [16, 6], ll: legs[0], rl: legs[1], lift: 0, tilt: 4 * Math.sin(t / 2.5) };
    case 'surprised':
      return { la: [-110, -30], ra: [110, 30], ll: [-24, 0], rl: [24, 0], lift: Math.max(0, Math.sin(t / 6)) * 24, tilt: 0 };
    case 'talk':
      return talking
        ? { la: [-18, 6], ra: [80 + 26 * Math.sin(t / 3.5), 50 + 20 * s], ll: legs[0], rl: legs[1], lift: 0, tilt: 2 * s }
        : { la: [-18, 6], ra: [18, -6], ll: legs[0], rl: legs[1], lift: 0, tilt: 0 };
    default:
      return { la: [-16 + 3 * s, 8], ra: [16 - 3 * s, -8], ll: legs[0], rl: legs[1], lift: 0, tilt: s };
  }
}

const rad = (d: number) => (d * Math.PI) / 180;
/** Two-segment limb from (x,y): returns path. */
function limb(x: number, y: number, a1: number, a2: number, l1: number, l2: number) {
  const x1 = x + Math.sin(rad(a1)) * l1;
  const y1 = y + Math.cos(rad(a1)) * l1;
  const x2 = x1 + Math.sin(rad(a1 + a2)) * l2;
  const y2 = y1 + Math.cos(rad(a1 + a2)) * l2;
  return `M ${x} ${y} L ${x1} ${y1} L ${x2} ${y2}`;
}

const Face: React.FC<{ expr: Expr; talking: boolean; frame: number; bot: boolean }> = ({ expr, talking, frame, bot }) => {
  const blink = frame % 90 > 84;
  const mouthOpen = talking ? 3 + Math.abs(Math.sin(frame / 2.2)) * 7 : 0;
  const eyeY = 58;
  return (
    <g stroke={INK} strokeWidth={4} strokeLinecap="round" fill="none">
      {blink ? (
        <>
          <path d={`M 88 ${eyeY} h 8`} />
          <path d={`M 104 ${eyeY} h 8`} />
        </>
      ) : expr === 'surprised' ? (
        <>
          <circle cx={92} cy={eyeY} r={5} />
          <circle cx={108} cy={eyeY} r={5} />
        </>
      ) : (
        <>
          <circle cx={92} cy={eyeY} r={2.6} fill={INK} />
          <circle cx={108} cy={eyeY} r={2.6} fill={INK} />
        </>
      )}
      {expr === 'worried' && <path d="M 84 48 l 10 4 M 116 48 l -10 4" />}
      {mouthOpen > 0 ? (
        <ellipse cx={100} cy={74} rx={bot ? 8 : 6} ry={mouthOpen / 2} fill={INK} />
      ) : expr === 'worried' ? (
        <path d="M 90 78 q 10 -8 20 0" />
      ) : expr === 'surprised' ? (
        <circle cx={100} cy={76} r={5} />
      ) : (
        <path d="M 89 71 q 11 10 22 0" />
      )}
    </g>
  );
};

const Stick: React.FC<{ who: CastId; expr: Expr; talking: boolean; walking: boolean; height: number; flip: boolean; seed: number }> = ({ who, expr, talking, walking, height, flip, seed }) => {
  const frame = useCurrentFrame();
  const t = frame + seed * 13;
  const p = pose(expr, talking, t, walking);
  const bot = who === 'bot';
  const tint = TINT[who];
  const w = height * 0.5;
  return (
    <svg width={w} height={height} viewBox="0 0 200 400" style={{ overflow: 'visible', transform: `translateY(${-p.lift}px) ${flip ? 'scaleX(-1)' : ''}` }}>
      <g transform={`rotate(${p.tilt} 100 300)`}>
        {/* head */}
        {bot ? (
          <>
            <rect x={62} y={22} width={76} height={70} rx={14} fill="#fff" stroke={INK} strokeWidth={6} />
            <path d="M 100 22 V 4" stroke={INK} strokeWidth={5} />
            <circle cx={100} cy={2} r={7} fill={tint} stroke={INK} strokeWidth={4} />
          </>
        ) : (
          <circle cx={100} cy={60} r={38} fill="#fff" stroke={INK} strokeWidth={6} />
        )}
        {who === 'meera' && <path d="M 132 40 q 34 6 26 50" stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" />}
        {who === 'meera' && <circle cx={136} cy={38} r={7} fill={tint} stroke={INK} strokeWidth={3} />}
        {who === 'arjun' && <path d="M 66 46 q 10 -30 34 -24 q 4 -10 14 -4 q 18 2 20 26" stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />}
        <Face expr={expr} talking={talking} frame={t} bot={bot} />
        {/* body */}
        <path d="M 100 98 V 240" stroke={INK} strokeWidth={7} strokeLinecap="round" />
        {/* scarf / chest badge in the character's colour */}
        {bot ? <rect x={86} y={140} width={28} height={28} rx={6} fill={tint} stroke={INK} strokeWidth={4} /> : <path d="M 84 106 q 16 10 32 0 l 6 22 l -10 -6" stroke={tint} strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
        {/* limbs */}
        <g stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={limb(100, 120, p.la[0], p.la[1], 62, 58)} />
          <path d={limb(100, 120, p.ra[0], p.ra[1], 62, 58)} />
          <path d={limb(100, 240, p.ll[0], p.ll[1], 76, 72)} />
          <path d={limb(100, 240, p.rl[0], p.rl[1], 76, 72)} />
        </g>
      </g>
    </svg>
  );
};

/** Little doodle above a character's head. */
const Prop: React.FC<{ kind: 'q' | 'bang' | 'bulb' | 'heart'; at: number }> = ({ kind, at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - at, fps, config: { damping: 9 } });
  if (frame < at) return null;
  const bob = Math.sin(frame / 8) * 6;
  return (
    <svg width={90} height={110} viewBox="0 0 90 110" style={{ transform: `scale(${s}) translateY(${bob}px)`, overflow: 'visible' }}>
      <g stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {kind === 'q' && (
          <>
            <path d="M 25 30 q 0 -24 22 -24 q 22 0 22 22 q 0 16 -20 22 v 16" />
            <circle cx={49} cy={92} r={4} fill={INK} />
          </>
        )}
        {kind === 'bang' && (
          <>
            <path d="M 45 8 V 66" strokeWidth={9} />
            <circle cx={45} cy={92} r={6} fill={INK} />
          </>
        )}
        {kind === 'bulb' && (
          <>
            <path d="M 45 6 q 30 0 30 30 q 0 18 -16 30 v 12 h -28 v -12 q -16 -12 -16 -30 q 0 -30 30 -30 z" fill="#FFE066" />
            <path d="M 33 90 h 24 M 36 100 h 18" />
            <path d="M 4 24 l 8 4 M 86 24 l -8 4 M 45 -8 v 6" />
          </>
        )}
        {kind === 'heart' && <path d="M 45 90 C 0 60, 10 10, 45 34 C 80 10, 90 60, 45 90 Z" fill="#F25C54" />}
      </g>
    </svg>
  );
};

/** Hand-drawn wobbly bubble. */
const Bubble: React.FC<{ text: string; vertical: boolean; tailX: number; at: number }> = ({ text, vertical, tailX, at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - at, fps, config: { damping: 12 } });
  if (frame < at) return null;
  return (
    <div style={{ position: 'relative', transform: `scale(${0.8 + 0.2 * s})`, opacity: s }}>
      <div style={{ background: '#fff', border: `5px solid ${INK}`, borderRadius: '42% 38% 44% 36% / 50% 46% 54% 50%', padding: vertical ? '34px 46px' : '28px 44px', fontFamily: HAND, fontWeight: 700, fontSize: vertical ? 54 : 46, color: INK, textAlign: 'center', lineHeight: 1.2 }}>{text}</div>
      <svg width={60} height={60} viewBox="0 0 60 60" style={{ position: 'absolute', left: tailX, top: '100%', marginTop: -8 }}>
        <path d="M 6 2 Q 20 30 8 56 Q 34 36 48 2" fill="#fff" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        <rect x={6} y={-6} width={44} height={10} fill="#fff" />
      </svg>
    </div>
  );
};

const Page: React.FC<{ scene: RenderScene; index: number }> = ({ scene, index }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const vertical = width < 1200;
  const cast = (scene.cast?.length ? scene.cast : ['meera', 'arjun']).slice(0, 3) as CastId[];
  const speaker = cast.includes(scene.speaker as CastId) ? (scene.speaker as CastId) : cast[0];
  const label = plain(scene.lines.filter((l) => l.trim())[0] ?? '');
  const figH = vertical ? 620 : 470;
  const floorY = vertical ? height - 470 : height - 110;
  const xs = cast.map((_, i) => (width / (cast.length + 1)) * (i + 1));
  const enter = interpolate(frame, [0, 22], [1, 0], clamp); // walk-in on the first scene only
  const talkEnd = scene.durationInFrames - 22;
  const labelT = ramp(frame, 4, 18);
  const spkX = xs[cast.indexOf(speaker)];
  const bubbleW = vertical ? 900 : 860;
  const bubbleLeft = Math.min(width - bubbleW - 40, Math.max(40, spkX - bubbleW / 2));
  const propKind = (who: CastId): 'q' | 'bang' | 'bulb' | 'heart' | null => {
    const e = who === speaker ? scene.expr : null;
    if (e === 'worried') return 'q';
    if (e === 'surprised') return 'bang';
    if (e === 'happy') return who === 'bot' ? 'bulb' : 'heart';
    return null;
  };

  return (
    <AbsoluteFill style={{ background: PAPER, overflow: 'hidden' }}>
      {/* notebook rules + margin line */}
      <div style={{ position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(#DCE6F2 2px, transparent 2px)', backgroundSize: '100% 56px', opacity: 0.8 }} />
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: vertical ? 70 : 140, width: 3, background: '#F4B6B6' }} />
      {/* ground scribble */}
      <svg style={{ position: 'absolute', left: 0, top: floorY, width: '100%', height: 30 }} viewBox={`0 0 ${width} 30`} preserveAspectRatio="none">
        <path d={`M 20 10 ${Array.from({ length: 24 }, (_, i) => `L ${((i + 1) * (width - 40)) / 24 + 20} ${10 + (rnd(i + index) - 0.5) * 8}`).join(' ')}`} stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
      </svg>
      {/* handwritten label at the top */}
      {label && (
        <div style={{ position: 'absolute', left: vertical ? 110 : 190, top: vertical ? 150 : 52, fontFamily: HAND, fontWeight: 700, fontSize: vertical ? 64 : 56, color: INK, clipPath: `inset(0 ${(1 - labelT) * 100}% 0 0)` }}>
          {label}
          <svg width="100%" height={16} viewBox="0 0 100 16" preserveAspectRatio="none" style={{ display: 'block' }}>
            <path d="M 2 10 Q 30 2 60 9 T 98 7" stroke={TINT[speaker]} strokeWidth={5} fill="none" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
      )}
      {cast.map((who, i) => {
        const fromX = i < cast.length / 2 ? -300 : width + 300;
        const x = index === 0 ? interpolate(enter, [0, 1], [xs[i], fromX]) : xs[i];
        const talking = who === speaker && frame < talkEnd && frame > 6;
        const pk = propKind(who);
        return (
          <div key={who} style={{ position: 'absolute', left: x - (figH * 0.5) / 2, top: floorY - figH * 0.98 }}>
            {pk && (
              <div style={{ position: 'absolute', left: figH * 0.25 - 45, top: -110 }}>
                <Prop kind={pk} at={10} />
              </div>
            )}
            <Stick who={who} expr={who === speaker ? scene.expr ?? 'talk' : 'neutral'} talking={talking} walking={index === 0 && enter > 0.02} height={figH} flip={xs[i] > width / 2 && who !== 'bot'} seed={i + index} />
          </div>
        );
      })}
      {scene.say?.trim() && (
        <div style={{ position: 'absolute', left: bubbleLeft, top: vertical ? 300 : 150, width: bubbleW }}>
          <Bubble text={scene.say} vertical={vertical} tailX={Math.min(bubbleW - 90, Math.max(50, spkX - bubbleLeft - 20))} at={index === 0 ? 20 : 6} />
        </div>
      )}
      <Grain id={`sg${index}`} opacity={0.06} />
      <Captions scene={scene} vertical={vertical} bottom={vertical ? 250 : 30} />
    </AbsoluteFill>
  );
};

export const StickmanVideo: React.FC<VideoProps> = (p) => (
  <SceneTrack p={p} bg={PAPER} title={<TitleCard title={p.title} accent="#F25C54" kicker="A stick story" bg={PAPER} ink={INK} font={HAND} />} render={(s, i) => <Page scene={s} index={i} />} />
);
