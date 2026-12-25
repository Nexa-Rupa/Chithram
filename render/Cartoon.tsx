import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { CastId, RenderScene, VideoProps } from '../shared/types.ts';
import { Captions, Mark, TITLE_FRAMES, TitleCard, plain } from './common.tsx';
import { Enter } from './fx.tsx';
import { Character } from './characters.tsx';

const INK = '#1E1B2E';

const Backdrop: React.FC<{ setting: RenderScene['setting'] }> = ({ setting = 'park' }) => {
  const frame = useCurrentFrame();
  const drift = (frame * 0.4) % 2400;
  if (setting === 'space') {
    return (
      <AbsoluteFill style={{ background: 'radial-gradient(circle at 30% 20%, #3A2C7A, #120E2E 70%)' }}>
        {Array.from({ length: 70 }).map((_, i) => (
          <div key={i} style={{ position: 'absolute', left: `${(i * 37) % 100}%`, top: `${(i * 53) % 70}%`, width: 4 + (i % 3) * 2, height: 4 + (i % 3) * 2, borderRadius: 9, background: '#fff', opacity: 0.4 + 0.6 * Math.abs(Math.sin(frame / 20 + i)) }} />
        ))}
        <div style={{ position: 'absolute', right: '8%', top: '10%', width: 220, height: 220, borderRadius: '50%', background: '#FF9E6D', border: `8px solid ${INK}` }} />
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '24%', background: '#6E5BA8', borderTop: `8px solid ${INK}` }} />
      </AbsoluteFill>
    );
  }
  const sky = setting === 'classroom' || setting === 'home' ? '#FFF1D6' : 'linear-gradient(#8FD3FF, #DDF3FF)';
  const ground = setting === 'classroom' ? '#C98F5A' : setting === 'home' ? '#E3B587' : setting === 'city' ? '#9AA5B1' : '#7BD389';
  return (
    <AbsoluteFill style={{ background: sky }}>
      {(setting === 'park' || setting === 'city') &&
        [0, 1, 2].map((i) => (
          <div key={i} style={{ position: 'absolute', top: 80 + i * 70, left: ((i * 800 + drift) % 2400) - 300, width: 260, height: 80, borderRadius: 60, background: '#fff', opacity: 0.9 }} />
        ))}
      {setting === 'park' && (
        <>
          {[8, 78, 92].map((x, i) => (
            <div key={i} style={{ position: 'absolute', left: `${x}%`, bottom: '22%' }}>
              <div style={{ width: 40, height: 180, background: '#8B5A3C', border: `6px solid ${INK}`, margin: '0 auto' }} />
              <div style={{ position: 'absolute', bottom: 150, left: -110, width: 260, height: 220, borderRadius: '50%', background: '#3BB273', border: `6px solid ${INK}` }} />
            </div>
          ))}
        </>
      )}
      {setting === 'city' &&
        [0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} style={{ position: 'absolute', bottom: '22%', left: `${i * 17}%`, width: '14%', height: 300 + ((i * 97) % 260), background: ['#FFB4A2', '#B5E2FA', '#F9DC5C', '#C3B1E1'][i % 4], border: `6px solid ${INK}`, borderBottom: 'none' }} />
        ))}
      {setting === 'classroom' && (
        <div style={{ position: 'absolute', top: '10%', left: '50%', transform: 'translateX(-50%)', width: '56%', height: '34%', background: '#2F5D50', border: `12px solid #8B5A3C`, borderRadius: 10, outline: `5px solid ${INK}` }} />
      )}
      {setting === 'home' && (
        <div style={{ position: 'absolute', top: '10%', right: '12%', width: 360, height: 300, background: '#9ED8FF', border: `10px solid #fff`, outline: `6px solid ${INK}` }} />
      )}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '24%', background: ground, borderTop: `8px solid ${INK}` }} />
    </AbsoluteFill>
  );
};

const Stage: React.FC<{ scene: RenderScene; index: number; p: VideoProps }> = ({ scene, index }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const vertical = width < height;
  const cast: CastId[] = (scene.cast?.length ? scene.cast : [scene.speaker ?? 'meera']).slice(0, 3) as CastId[];
  if (scene.speaker && !cast.includes(scene.speaker)) cast.push(scene.speaker);
  const speak = scene.durationInFrames - 21;
  const zoom = interpolate(frame, [0, scene.durationInFrames], [1, 1.07]);
  const enter = spring({ frame, fps, config: { damping: 15 } });
  const bubble = spring({ frame: frame - 8, fps, config: { damping: 11 } });
  const size = vertical ? (cast.length > 2 ? 340 : 440) : 330;
  const slot = (i: number) => {
    const n = cast.length;
    return ((i + 1) / (n + 1)) * width;
  };
  const speakerIdx = Math.max(0, cast.indexOf(scene.speaker ?? cast[0]));
  const caption = plain(scene.lines?.[0] ?? scene.heading);
  const bubbleW = vertical ? 760 : 660;
  const bubbleLeft = Math.min(Math.max(slot(speakerIdx) - bubbleW / 2, 40), width - bubbleW - 40);
  const tailX = Math.min(Math.max(slot(speakerIdx) - bubbleLeft - 28, 40), bubbleW - 100);

  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: `${slot(speakerIdx)}px 70%` }}>
        <Backdrop setting={scene.setting} />
        {cast.map((who, i) => {
          const talking = who === scene.speaker && frame < speak;
          const x = slot(i);
          const fromSide = (i < cast.length / 2 ? -1 : 1) * 600 * (1 - enter) * (index === 0 ? 1 : 0.2);
          return (
            <div key={who} style={{ position: 'absolute', left: x - size / 2 + fromSide, bottom: vertical ? height * 0.13 : height * 0.06, width: size }}>
              <Character who={who} expr={who === scene.speaker ? (talking ? scene.expr ?? 'talk' : scene.expr ?? 'happy') : 'happy'} talking={talking} size={size} flip={x > width / 2 && who !== 'bot'} wave={index === 0 && i === 0 && frame < 40} />
            </div>
          );
        })}
      </AbsoluteFill>
      {scene.say && (
        <div
          style={{
            position: 'absolute',
            left: bubbleLeft,
            top: vertical ? height * 0.32 : height * 0.1,
            width: bubbleW,
            transform: `scale(${bubble})`,
            transformOrigin: 'bottom center',
            background: '#fff',
            border: `6px solid ${INK}`,
            borderRadius: 40,
            padding: vertical ? '30px 40px' : '24px 34px',
            fontFamily: '"Baloo Two", sans-serif',
            fontWeight: 800,
            fontSize: vertical ? 58 : 48,
            color: INK,
            lineHeight: 1.12,
            textAlign: 'center',
            boxShadow: `10px 10px 0 ${INK}`,
          }}
        >
          {scene.say}
          {/* tail points at the speaker */}
          <div style={{ position: 'absolute', bottom: -44, left: tailX, width: 0, height: 0, borderLeft: '28px solid transparent', borderRight: '28px solid transparent', borderTop: `44px solid ${INK}` }} />
        </div>
      )}
      <div style={{ position: 'absolute', top: vertical ? 120 : 34, left: 40, background: '#FFD23F', border: `5px solid ${INK}`, borderRadius: 16, padding: '8px 22px', fontFamily: '"Baloo Two", sans-serif', fontWeight: 800, fontSize: vertical ? 44 : 34, color: INK, transform: `rotate(-2deg) translateX(${(1 - enter) * -400}px)` }}>
        {caption}
      </div>
      <Mark ink={INK} />
      {scene.audioUrl && <Audio src={scene.audioUrl} />}
      <Captions scene={scene} vertical={vertical} bottom={vertical ? 70 : 36} />
    </AbsoluteFill>
  );
};

export const CartoonVideo: React.FC<VideoProps> = (p) => {
  let at = TITLE_FRAMES;
  return (
    <AbsoluteFill style={{ background: "#FFF1D6" }}>
      <Sequence durationInFrames={TITLE_FRAMES}>
        <TitleCard title={p.title} accent={p.accent} kicker="A Chithram cartoon" bg="#FFF1D6" ink={INK} font={'"Baloo Two", sans-serif'} />
      </Sequence>
      {p.scenes.map((s, i) => {
        const from = at;
        at += s.durationInFrames;
        return (
          <Sequence key={i} from={from} durationInFrames={s.durationInFrames}>
            <Enter kind={p.transition} index={i + 1} sfx={p.sfx}>
              <Stage scene={s} index={i} p={p} />
            </Enter>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
