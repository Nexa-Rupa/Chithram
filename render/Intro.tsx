import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { sceneFx, type RenderScene, type VideoProps } from '../shared/types.ts';
import { Captions, plain } from './common.tsx';
import { SceneTrack, clamp, rnd } from './kit.tsx';
import { Cursor, LogoMark, MeshBg, Sfx, ease, luma, partner, rgba, tween } from './fx.tsx';

// Channel Intro & Outro: channel openers, episode title cards, a subscribe reminder
// and an end screen with "watch next" slots.
const DISPLAY = "'Syne', 'Poppins', sans-serif";
const SANS = "'Space Grotesk', 'Inter', sans-serif";

/** Three colour bars sweeping across the frame (in, then out). */
const Bars: React.FC<{ colors: string[]; at: number; out?: boolean }> = ({ colors, at, out }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {colors.map((c, i) => {
        const p = tween(frame, at + i * 3, 14, ease.inOut);
        const x = out ? interpolate(p, [0, 1], [-1.6, 0.2]) : interpolate(p, [0, 1], [0.2, 1.8]);
        if ((!out && p >= 1) || (out && p <= 0)) return null;
        return <div key={i} style={{ position: 'absolute', top: -height, height: height * 3, left: x * width - width * 0.3, width: width * 0.55, background: c, transform: 'rotate(18deg)' }} />;
      })}
    </AbsoluteFill>
  );
};

/** Floating outline shapes. */
const Shapes: React.FC<{ color: string; seed: number }> = ({ color, seed }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: 9 }, (_, i) => {
        const r = (k: number) => rnd(seed * 31 + i * 5 + k);
        const x = r(1) * width, y = r(2) * height;
        const s = 30 + r(3) * 70;
        const kind = i % 3;
        const o = tween(frame, 8 + i * 2, 14);
        const rot = frame * (r(4) - 0.5) * 2;
        const fy = Math.sin(frame / 25 + i) * 12;
        return (
          <div key={i} style={{ position: 'absolute', left: x, top: y + fy, width: s, height: s, opacity: o * 0.5, transform: `rotate(${rot}deg) scale(${o})`, border: kind === 2 ? undefined : `5px solid ${color}`, borderRadius: kind === 0 ? '50%' : 8 }}>
            {kind === 2 && <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: s, lineHeight: `${s}px`, color, textAlign: 'center' }}>+</div>}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/** Rising words with a mask. */
const Rise: React.FC<{ text: string; at: number; size: number; color: string; font?: string; weight?: number }> = ({ text, at, size, color, font = DISPLAY, weight = 800 }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ fontFamily: font, fontWeight: weight, fontSize: size, lineHeight: 1.04, color, letterSpacing: '-0.02em' }}>
      {text.split(' ').map((w, i) => {
        const p = tween(frame, at + i * 3, 16, ease.out);
        return (
          <span key={i} style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', paddingBottom: '0.08em', marginRight: '0.24em' }}>
            <span style={{ display: 'inline-block', transform: `translateY(${(1 - p) * 110}%)` }}>{w}</span>
          </span>
        );
      })}
    </div>
  );
};

const SubscribeRow: React.FC<{ at: number; color: string; logo?: string; name: string; handle?: string; vertical: boolean; sfx?: Record<string, string> }> = ({ at, color, logo, name, handle, vertical, sfx }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const inP = spring({ frame: frame - at, fps, config: { damping: 14 } });
  const clickSub = at + 30;
  const clickBell = at + 52;
  const subbed = frame >= clickSub + 2;
  const bellOn = frame >= clickBell + 2;
  const ring = bellOn ? Math.sin((frame - clickBell) * 0.9) * 22 * Math.exp(-(frame - clickBell) / 14) : 0;
  const k = vertical ? 1.25 : 1;
  // cursor path: in from bottom right, to the button, then to the bell
  const btnX = 0.58, bellX = 0.83;
  const toBtn = tween(frame, at + 8, 20, ease.inOut);
  const toBell = tween(frame, clickSub + 6, 14, ease.inOut);
  const cx = interpolate(toBell, [0, 1], [interpolate(toBtn, [0, 1], [1.15, btnX]), bellX]);
  const cy = interpolate(toBtn, [0, 1], [1.6, 0.62]);
  const press = (t: number) => interpolate(frame, [t - 2, t, t + 6], [0, 1, 0], clamp);
  const { width: fw } = useVideoConfig();
  const W = Math.min(1100 * k, fw * 0.9);
  return (
    <div style={{ position: 'relative', width: W, transform: `translateY(${(1 - inP) * 120}px) scale(${0.9 + 0.1 * inP})`, opacity: inP }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 28 * k, background: 'rgba(255,255,255,0.96)', borderRadius: 999, padding: `${22 * k}px ${28 * k}px`, boxShadow: '0 30px 80px rgba(0,0,0,0.35)' }}>
        <LogoMark src={logo} name={name} color={color} size={96 * k} style={{ borderRadius: '50%', flex: 'none' }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 44 * k, color: '#111', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div>
          {handle && <div style={{ fontFamily: SANS, fontSize: 28 * k, color: '#666' }}>{handle}</div>}
        </div>
        <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 34 * k, padding: `${18 * k}px ${34 * k}px`, borderRadius: 999, background: subbed ? '#e8e8ee' : color, color: subbed ? '#333' : luma(color) > 0.6 ? '#111' : '#fff', transform: `scale(${1 - press(clickSub) * 0.08})`, display: 'flex', alignItems: 'center', gap: 12 }}>
          {subbed && <span>✓</span>}
          {subbed ? 'Subscribed' : 'Subscribe'}
        </div>
        <div style={{ width: 78 * k, height: 78 * k, borderRadius: '50%', background: bellOn ? color : '#e8e8ee', display: 'grid', placeItems: 'center', transform: `scale(${1 - press(clickBell) * 0.1})` }}>
          <svg width={40 * k} height={40 * k} viewBox="0 0 24 24" style={{ transform: `rotate(${ring}deg)`, transformOrigin: '50% 10%' }}>
            <path d="M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6zm-2 15a2 2 0 0 0 4 0" fill={bellOn ? '#fff' : '#333'} />
          </svg>
        </div>
      </div>
      <Cursor x={cx * W} y={cy * 140 * k} press={Math.max(press(clickSub), press(clickBell))} scale={k} />
      <Sfx src={sfx?.pop} at={at} volume={0.4} />
      <Sfx src={sfx?.click} at={clickSub} volume={0.8} />
      <Sfx src={sfx?.click} at={clickBell} volume={0.8} />
      <Sfx src={sfx?.chime} at={clickBell + 2} volume={0.45} />
    </div>
  );
};

const IntroScene: React.FC<{ scene: RenderScene; p: VideoProps; index: number }> = ({ scene, p, index }) => {
  const frame = useCurrentFrame();
  const { width, durationInFrames, fps } = useVideoConfig();
  const vertical = width < 1200;
  const color = p.brand ?? p.accent;
  const pal = partner(color);
  const fx = sceneFx('intro', scene.fx);
  const heading = plain(scene.heading);
  const lines = scene.lines.map(plain).filter((l) => l.trim());
  const say = scene.say?.trim() ?? '';
  const end = durationInFrames;
  const bars = [color, pal, '#ffffff'];
  const fade = interpolate(frame, [end - 8, end], [1, 0], clamp);

  if (fx === 'intro') {
    const logoS = spring({ frame: frame - 12, fps, config: { damping: 11, stiffness: 170 } });
    const big = vertical ? 120 : heading.length > 16 ? 118 : 150;
    return (
      <AbsoluteFill style={{ background: '#0c0a14', overflow: 'hidden' }}>
        <MeshBg base="#0c0a14" colors={[rgba(color, 0.8), rgba(pal, 0.6), rgba(color, 0.4)]} speed={1.2} />
        <Shapes color={rgba('#ffffff', 0.9)} seed={index + 2} />
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: 36, padding: 80, textAlign: 'center' }}>
          <div style={{ transform: `scale(${logoS}) rotate(${(1 - logoS) * -90}deg)` }}>
            <LogoMark src={p.logoUrl} name={heading || p.title} color={color} size={vertical ? 260 : 220} />
          </div>
          {heading && <Rise text={heading} at={18} size={big} color="#fff" />}
          {lines[0] && (
            <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: vertical ? 46 : 40, color: rgba('#ffffff', 0.85), letterSpacing: '0.04em', opacity: tween(frame, 30, 14) }}>
              {lines[0].slice(0, Math.round(interpolate(frame, [30, 30 + lines[0].length * 1.2], [0, lines[0].length], clamp)))}
            </div>
          )}
        </AbsoluteFill>
        <Bars colors={bars} at={0} />
        <Bars colors={bars} at={end - 16} out />
        <Captions scene={scene} vertical={vertical} />
        <Sfx src={p.sfx?.whoosh} at={-4} volume={0.5} />
        <Sfx src={p.sfx?.pop} at={12} volume={0.5} />
        <Sfx src={p.sfx?.whoosh} at={18} volume={0.3} />
        <Sfx src={p.sfx?.chime} at={30} volume={0.3} />
        <Sfx src={p.sfx?.whoosh} at={end - 18} volume={0.4} />
      </AbsoluteFill>
    );
  }

  if (fx === 'title') {
    const ul = tween(frame, 22, 18, ease.inOut);
    return (
      <AbsoluteFill style={{ background: `linear-gradient(135deg, ${color}, ${pal})`, overflow: 'hidden', opacity: fade }}>
        <div style={{ position: 'absolute', right: vertical ? -80 : 60, bottom: vertical ? 300 : -80, fontFamily: DISPLAY, fontWeight: 800, fontSize: vertical ? 520 : 600, color: rgba('#ffffff', 0.1), lineHeight: 1 }}>{say.match(/\d+/)?.[0] ?? String(index + 1).padStart(2, '0')}</div>
        <AbsoluteFill style={{ justifyContent: 'center', padding: vertical ? 80 : 140 }}>
          {say && (
            <div style={{ alignSelf: 'flex-start', fontFamily: SANS, fontWeight: 700, fontSize: vertical ? 38 : 32, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#111', background: '#fff', padding: '12px 22px', borderRadius: 999, marginBottom: 34, transform: `translateX(${(1 - tween(frame, 2, 14)) * -60}px)`, opacity: tween(frame, 2, 14) }}>
              {say}
            </div>
          )}
          <Rise text={heading} at={8} size={vertical ? 120 : 130} color="#fff" />
          <div style={{ height: 12, width: `${ul * (vertical ? 60 : 30)}%`, background: '#fff', borderRadius: 8, marginTop: 30 }} />
          {lines[0] && <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: vertical ? 46 : 40, color: rgba('#ffffff', 0.9), marginTop: 30, opacity: tween(frame, 28, 14) }}>{lines[0]}</div>}
        </AbsoluteFill>
        <Captions scene={scene} vertical={vertical} />
        <Sfx src={p.sfx?.whoosh} at={0} volume={0.45} />
        <Sfx src={p.sfx?.pop} at={22} volume={0.35} />
      </AbsoluteFill>
    );
  }

  if (fx === 'subscribe') {
    return (
      <AbsoluteFill style={{ background: '#0c0a14', overflow: 'hidden', opacity: fade }}>
        <MeshBg base="#0c0a14" colors={[rgba(color, 0.6), rgba(pal, 0.4)]} speed={0.8} />
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: 60 }}>
          {lines[0] && <Rise text={lines[0]} at={0} size={vertical ? 96 : 84} color="#fff" />}
          <SubscribeRow at={6} color={color} logo={p.logoUrl} name={heading || p.title} handle={say} vertical={vertical} sfx={p.sfx} />
        </AbsoluteFill>
        <Captions scene={scene} vertical={vertical} />
      </AbsoluteFill>
    );
  }

  // outro / end screen: two "watch next" slots and a subscribe circle. Leave them plain:
  // the video platform's own end-screen elements go on top of these spaces.
  const slot = (k: number) => {
    const s = spring({ frame: frame - 10 - k * 6, fps, config: { damping: 14 } });
    return (
      <div key={k} style={{ width: vertical ? width * 0.8 : width * 0.3, aspectRatio: '16 / 9', borderRadius: 24, border: `4px dashed ${rgba('#ffffff', 0.55)}`, background: rgba('#000000', 0.25), display: 'grid', placeItems: 'center', transform: `scale(${0.8 + 0.2 * s})`, opacity: s }}>
        <div style={{ textAlign: 'center' }}>
          <svg width={90} height={90} viewBox="0 0 24 24">
            <circle cx={12} cy={12} r={11} fill={rgba('#ffffff', 0.15)} />
            <path d="M10 8l6 4-6 4z" fill="#fff" />
          </svg>
          <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 30, color: rgba('#ffffff', 0.85), marginTop: 10 }}>{lines[k] ?? (k === 0 ? 'Watch next' : 'Best of the channel')}</div>
        </div>
      </div>
    );
  };
  const circle = spring({ frame: frame - 22, fps, config: { damping: 12 } });
  return (
    <AbsoluteFill style={{ background: '#0c0a14', overflow: 'hidden' }}>
      <MeshBg base="#0c0a14" colors={[rgba(color, 0.55), rgba(pal, 0.45), rgba(color, 0.3)]} speed={0.6} />
      <Shapes color={rgba('#ffffff', 0.7)} seed={9} />
      <div style={{ position: 'absolute', top: vertical ? 160 : 80, left: 0, right: 0, textAlign: 'center' }}>
        <Rise text={heading || 'Thanks for watching'} at={0} size={vertical ? 96 : 90} color="#fff" />
      </div>
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', flexDirection: vertical ? 'column' : 'row', gap: vertical ? 50 : 60, paddingTop: vertical ? 120 : 110 }}>
        {slot(0)}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22, transform: `scale(${circle})` }}>
          <div style={{ width: 250, height: 250, borderRadius: '50%', border: `6px solid #fff`, overflow: 'hidden', display: 'grid', placeItems: 'center', background: '#fff' }}>
            <LogoMark src={p.logoUrl} name={heading || p.title} color={color} size={p.logoUrl ? 190 : 250} />
          </div>
          <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 34, color: '#fff', background: color, padding: '12px 30px', borderRadius: 999 }}>Subscribe</div>
          {say && <div style={{ fontFamily: SANS, fontSize: 28, color: rgba('#ffffff', 0.75) }}>{say}</div>}
        </div>
        {slot(1)}
      </AbsoluteFill>
      <Captions scene={scene} vertical={vertical} />
      <Sfx src={p.sfx?.whoosh} at={0} volume={0.4} />
      <Sfx src={p.sfx?.pop} at={10} volume={0.35} />
      <Sfx src={p.sfx?.pop} at={16} volume={0.35} />
      <Sfx src={p.sfx?.chime} at={22} volume={0.3} />
      <div style={{ position: 'absolute', inset: 0, background: '#000', opacity: interpolate(frame, [end - 12, end], [0, 1], clamp), pointerEvents: 'none' }} />
    </AbsoluteFill>
  );
};

export const IntroVideo: React.FC<VideoProps> = (p) => <SceneTrack p={p} bg="#0c0a14" title={null} render={(s, i) => <IntroScene scene={s} p={p} index={i} />} />;
