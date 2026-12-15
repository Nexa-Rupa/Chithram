import React from 'react';
import { AbsoluteFill, Img, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { sceneFx, type RenderScene, type VideoProps } from '../shared/types.ts';
import { Captions, plain } from './common.tsx';
import { Grain, SceneTrack, clamp, f, speakFrames } from './kit.tsx';
import { Dust, Flare, Flash, LightLeak, Letterbox, MeshBg, Sfx, Vignette, ease, rgba, tween } from './fx.tsx';

// Cinematic Trailer: letterboxed, dark, slow push-ins, light leaks, anamorphic
// flares, deep booms and big serif titles.
const SERIF = f(`'Cinzel', 'Playfair Display'`);
const SANS = f(`'Space Grotesk', 'Inter'`);

/** Metallic title text with a moving sheen. */
const Metal: React.FC<{ text: string; size: number; at: number; sheenAt: number }> = ({ text, size, at, sheenAt }) => {
  const frame = useCurrentFrame();
  const p = tween(frame, at, 40, ease.out);
  const sheen = interpolate(frame, [sheenAt, sheenAt + 40], [-30, 130], clamp);
  return (
    <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: size, lineHeight: 1.05, textTransform: 'uppercase', textAlign: 'center', letterSpacing: `${interpolate(p, [0, 1], [0.6, 0.08])}em`, opacity: p, filter: `blur(${(1 - p) * 10}px)`, backgroundImage: `linear-gradient(100deg, #8d8da0 0%, #f4f4f8 ${sheen - 12}%, #ffffff ${sheen}%, #f4f4f8 ${sheen + 12}%, #a7a7b8 100%)`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', padding: '0 0.1em' }}>
      {text}
    </div>
  );
};

const TrailerScene: React.FC<{ scene: RenderScene; p: VideoProps; index: number }> = ({ scene, p, index }) => {
  const frame = useCurrentFrame();
  const { width, durationInFrames } = useVideoConfig();
  const vertical = width < 1200;
  const gold = p.brand ?? p.accent;
  const fx = sceneFx('trailer', scene.fx);
  const heading = plain(scene.heading);
  const lines = scene.lines.map(plain).filter((l) => l.trim());
  const end = durationInFrames;
  const fadeIn = tween(frame, 0, 10);
  const fadeOut = interpolate(frame, [end - 10, end], [1, 0], clamp);
  const push = interpolate(frame, [0, end], [1, 1.08]);
  const big = vertical ? 96 : 128;

  let body: React.ReactNode = null;
  let sound: React.ReactNode = null;

  if (fx === 'title') {
    body = (
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: 30, padding: 60 }}>
        <Metal text={heading || p.title} size={heading.length > 14 ? big * 0.8 : big} at={6} sheenAt={30} />
        {lines[0] && <div style={{ fontFamily: SANS, fontSize: vertical ? 34 : 28, letterSpacing: '0.5em', textTransform: 'uppercase', color: rgba('#ffffff', 0.7), opacity: tween(frame, 40, 20) }}>{lines[0]}</div>}
      </AbsoluteFill>
    );
    sound = (
      <>
        <Sfx src={p.sfx?.boom} at={4} volume={0.8} />
        <Sfx src={p.sfx?.shimmer} at={30} volume={0.4} />
      </>
    );
  } else if (fx === 'impact') {
    const s = tween(frame, 2, 8, ease.expo);
    const shake = Math.max(0, 1 - frame / 12) * 18;
    body = (
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', background: `radial-gradient(circle, ${rgba(gold, 0.25)} 0%, transparent 60%)` }}>
        <div style={{ fontFamily: SERIF, fontWeight: 900, fontSize: big * 1.4, textTransform: 'uppercase', color: '#fff', letterSpacing: '0.06em', transform: `scale(${1.5 - 0.5 * s}) translate(${Math.sin(frame * 3.1) * shake}px, ${Math.cos(frame * 2.7) * shake}px)`, opacity: s, textShadow: `0 0 40px ${rgba(gold, 0.6)}` }}>
          {heading || lines[0]}
        </div>
      </AbsoluteFill>
    );
    sound = (
      <>
        <Sfx src={p.sfx?.impact} at={1} volume={0.8} />
        <Sfx src={p.sfx?.boom} at={1} volume={0.7} />
      </>
    );
  } else if (fx === 'image') {
    const kb = interpolate(frame, [0, end], [1.12, 1.24]);
    body = (
      <AbsoluteFill>
        {scene.imageUrl ? (
          <AbsoluteFill style={{ overflow: 'hidden' }}>
            <Img src={scene.imageUrl} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${kb}) translateX(${interpolate(frame, [0, end], [-1.5, 1.5])}%)`, filter: 'contrast(1.12) saturate(0.85) brightness(0.85)' }} />
            <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,40,60,0.35), rgba(60,30,0,0.3))', mixBlendMode: 'overlay' }} />
          </AbsoluteFill>
        ) : (
          <MeshBg base="#030306" colors={[rgba(gold, 0.35), rgba('#2a6fdb', 0.35), rgba('#7a1f3d', 0.3)]} speed={0.4} />
        )}
        <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: vertical ? 420 : 190 }}>
          {(lines[0] || heading) && <div style={{ fontFamily: SERIF, fontSize: vertical ? 56 : 52, color: '#fff', letterSpacing: '0.14em', textTransform: 'uppercase', textAlign: 'center', opacity: tween(frame, 12, 20), textShadow: '0 4px 30px rgba(0,0,0,0.9)', maxWidth: '84%' }}>{lines[0] || heading}</div>}
        </AbsoluteFill>
      </AbsoluteFill>
    );
    sound = <Sfx src={p.sfx?.whoosh} at={0} volume={0.3} />;
  } else if (fx === 'date') {
    body = (
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: 26, padding: 60 }}>
        <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: vertical ? 40 : 34, letterSpacing: '0.6em', color: gold, opacity: tween(frame, 4, 16), textTransform: 'uppercase' }}>{scene.say?.trim() || 'Coming soon'}</div>
        <Metal text={heading || p.title} size={big * 0.85} at={10} sheenAt={34} />
        {lines.length > 0 && (
          <div style={{ marginTop: 30, maxWidth: vertical ? '90%' : '62%', fontFamily: f(`'Oswald'`), fontSize: vertical ? 24 : 20, lineHeight: 1.35, letterSpacing: '0.08em', textTransform: 'uppercase', color: rgba('#ffffff', 0.55), textAlign: 'center', transform: 'scaleY(1.25)', opacity: tween(frame, 30, 20) }}>
            {lines.join('   ')}
          </div>
        )}
      </AbsoluteFill>
    );
    sound = <Sfx src={p.sfx?.boom} at={8} volume={0.6} />;
  } else {
    // story lines, one at a time, spread across the scene
    const items = lines.length ? lines : [heading];
    const span = Math.max(speakFrames(scene), end - 10);
    const each = span / items.length;
    const k = Math.min(items.length - 1, Math.floor(frame / each));
    const local = frame - k * each;
    const o = interpolate(local, [0, 14, each - 12, each], [0, 1, 1, k === items.length - 1 ? 1 : 0], clamp);
    body = (
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: vertical ? 70 : 160 }}>
        <div style={{ fontFamily: SERIF, fontSize: vertical ? 66 : 72, lineHeight: 1.25, color: '#fff', letterSpacing: '0.12em', textTransform: 'uppercase', textAlign: 'center', opacity: o, filter: `blur(${(1 - o) * 6}px)`, transform: `scale(${1 + local * 0.0008})` }}>
          {items[k]}
        </div>
      </AbsoluteFill>
    );
    sound = items.map((_, i) => <Sfx key={i} src={p.sfx?.whoosh} at={i * each - 6} volume={0.22} />);
  }

  return (
    <AbsoluteFill style={{ background: '#030306', overflow: 'hidden', opacity: fadeIn * fadeOut }}>
      {fx !== 'image' && <MeshBg base="#030306" colors={[rgba(gold, 0.18), rgba('#1d4e89', 0.22), rgba('#3b0a1e', 0.2)]} speed={0.35} />}
      <AbsoluteFill style={{ transform: `scale(${push})` }}>{body}</AbsoluteFill>
      <Dust count={45} color={rgba('#ffe7b0', 0.9)} seed={index + 4} speed={0.35} />
      <LightLeak at={2} dur={Math.min(70, end)} color={gold} strength={fx === 'impact' ? 0.4 : 0.55} />
      {(fx === 'title' || fx === 'date') && <Flare at={24} dur={44} y={50} color="#a9d8ff" />}
      {fx === 'impact' && <Flash at={1} dur={10} />}
      <Vignette strength={0.85} />
      <Grain id={`tg${index}`} opacity={0.16} />
      {!vertical && <Letterbox ratio={2.39} />}
      <Captions scene={scene} vertical={vertical} bottom={vertical ? 300 : 150} />
      {sound}
    </AbsoluteFill>
  );
};

export const TrailerVideo: React.FC<VideoProps> = (p) => <SceneTrack p={p} bg="#030306" title={null} render={(s, i) => <TrailerScene scene={s} p={p} index={i} />} />;
