import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { sceneFx, type RenderScene, type VideoProps } from '../shared/types.ts';
import { plain } from './common.tsx';
import { SceneTrack, clamp, f } from './kit.tsx';
import { Cursor, LogoMark, Sfx, ease, luma, partner, rgba, tween } from './fx.tsx';

// Overlay Pack: graphics with a transparent background, to put on top of the
// user's own footage in any editor. Each scene is one element that animates in,
// holds, and animates out.
const HEAD = f(`'Space Grotesk', 'Inter'`);
const OUT = 12;

const OverlayScene: React.FC<{ scene: RenderScene; p: VideoProps }> = ({ scene, p }) => {
  const frame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const vertical = width < 1200;
  const color = p.brand ?? p.accent;
  const on = luma(color) > 0.6 ? '#111' : '#fff';
  const fx = sceneFx('overlay', scene.fx);
  const heading = plain(scene.heading);
  const lines = scene.lines.map(plain).filter((l) => l.trim());
  const say = scene.say?.trim() ?? '';
  const end = durationInFrames;
  const inP = tween(frame, 0, 16, ease.out);
  const outP = tween(frame, end - OUT, OUT, ease.inOut);
  const k = vertical ? 1.15 : 1;
  const shadow = '0 10px 30px rgba(0,0,0,0.35)';

  let body: React.ReactNode = null;
  let sound: React.ReactNode = null;

  if (fx === 'lower-third') {
    const bar = tween(frame, 0, 12, ease.inOut);
    const name = tween(frame, 6, 14, ease.out);
    const title = tween(frame, 12, 14, ease.out);
    body = (
      <div style={{ position: 'absolute', left: vertical ? 60 : 110, bottom: vertical ? 420 : 120, transform: `translateX(${-outP * 120}px)`, opacity: 1 - outP }}>
        <div style={{ display: 'flex', alignItems: 'stretch' }}>
          <div style={{ width: 14 * k, background: color, transform: `scaleY(${bar})`, transformOrigin: 'bottom', borderRadius: 4 }} />
          <div style={{ overflow: 'hidden' }}>
            <div style={{ background: '#ffffff', padding: `${16 * k}px ${30 * k}px`, transform: `translateX(${(name - 1) * 100}%)`, boxShadow: shadow }}>
              <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 52 * k, color: '#111', whiteSpace: 'nowrap' }}>{heading}</div>
            </div>
            {lines[0] && (
              <div style={{ display: 'inline-block', background: color, padding: `${10 * k}px ${30 * k}px`, transform: `translateX(${(title - 1) * 100}%)` }}>
                <div style={{ fontFamily: HEAD, fontWeight: 500, fontSize: 32 * k, color: on, whiteSpace: 'nowrap', letterSpacing: '0.02em' }}>{lines[0]}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
    sound = <Sfx src={p.sfx?.whoosh} at={-6} volume={0.35} />;
  } else if (fx === 'callout') {
    const draw = tween(frame, 4, 18, ease.inOut);
    const cx = width * (vertical ? 0.5 : 0.62), cy = height * (vertical ? 0.42 : 0.42);
    const tx = vertical ? width * 0.12 : width * 0.68, ty = vertical ? height * 0.6 : height * 0.68;
    const len = Math.hypot(tx - cx, ty - cy);
    const box = tween(frame, 18, 12, ease.outBack);
    body = (
      <AbsoluteFill style={{ opacity: 1 - outP }}>
        <svg width={width} height={height} style={{ position: 'absolute', inset: 0 }}>
          <circle cx={cx} cy={cy} r={110 * k} fill="none" stroke={color} strokeWidth={10} strokeDasharray={`${2 * Math.PI * 110 * k * draw} 9999`} strokeLinecap="round" transform={`rotate(-90 ${cx} ${cy})`} style={{ filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.35))' }} />
          <line x1={cx + (tx - cx) * (110 * k / len)} y1={cy + (ty - cy) * (110 * k / len)} x2={cx + (tx - cx) * Math.max(110 * k / len, draw)} y2={cy + (ty - cy) * Math.max(110 * k / len, draw)} stroke={color} strokeWidth={8} strokeLinecap="round" />
        </svg>
        <div style={{ position: 'absolute', left: tx, top: ty, transform: `translate(${vertical ? 0 : -10}%, 0) scale(${box})`, transformOrigin: 'top left', background: color, color: on, borderRadius: 18, padding: `${18 * k}px ${28 * k}px`, boxShadow: shadow, maxWidth: vertical ? width * 0.76 : width * 0.3 }}>
          <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 44 * k, lineHeight: 1.15 }}>{heading}</div>
          {lines[0] && <div style={{ fontFamily: HEAD, fontSize: 28 * k, opacity: 0.85, marginTop: 6 }}>{lines[0]}</div>}
        </div>
      </AbsoluteFill>
    );
    sound = <Sfx src={p.sfx?.pop} at={18} volume={0.4} />;
  } else if (fx === 'subscribe') {
    const s = spring({ frame, fps, config: { damping: 13 } });
    const clickAt = 30;
    const subbed = frame >= clickAt + 2;
    const press = interpolate(frame, [clickAt - 2, clickAt, clickAt + 6], [0, 1, 0], clamp);
    const cur = tween(frame, 10, 20, ease.inOut);
    const W = 760 * k;
    body = (
      <div style={{ position: 'absolute', left: '50%', bottom: vertical ? 420 : 110, transform: `translateX(-50%) translateY(${(1 - s) * 200 + outP * 220}px)`, opacity: 1 - outP }}>
        <div style={{ position: 'relative', width: W, display: 'flex', alignItems: 'center', gap: 22 * k, background: 'rgba(255,255,255,0.97)', borderRadius: 999, padding: `${16 * k}px ${18 * k}px ${16 * k}px ${16 * k}px`, boxShadow: shadow }}>
          <LogoMark src={p.logoUrl} name={heading || p.title} color={color} size={78 * k} style={{ borderRadius: '50%', flex: 'none' }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 36 * k, color: '#111', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{heading || p.title}</div>
            {say && <div style={{ fontFamily: HEAD, fontSize: 24 * k, color: '#666' }}>{say}</div>}
          </div>
          <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 30 * k, padding: `${16 * k}px ${30 * k}px`, borderRadius: 999, background: subbed ? '#e7e7ee' : color, color: subbed ? '#333' : on, transform: `scale(${1 - press * 0.08})` }}>{subbed ? '✓ Subscribed' : lines[0] || 'Subscribe'}</div>
          <Cursor x={interpolate(cur, [0, 1], [W * 1.05, W * 0.84])} y={interpolate(cur, [0, 1], [180 * k, 60 * k])} press={press} scale={k} />
        </div>
      </div>
    );
    sound = (
      <>
        <Sfx src={p.sfx?.pop} at={0} volume={0.4} />
        <Sfx src={p.sfx?.click} at={clickAt} volume={0.8} />
      </>
    );
  } else if (fx === 'ticker') {
    const text = (lines.length ? lines : [heading]).join('   •   ');
    const slide = tween(frame, 0, 12, ease.out);
    const x = -(frame - 10) * 5.5 * k;
    const H = 84 * k;
    body = (
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: vertical ? 300 : 40, height: H, display: 'flex', transform: `translateY(${(1 - slide) * (H + 60) + outP * (H + 60)}px)`, boxShadow: shadow }}>
        <div style={{ flex: 'none', background: color, color: on, fontFamily: HEAD, fontWeight: 700, fontSize: 34 * k, letterSpacing: '0.1em', display: 'flex', alignItems: 'center', padding: `0 ${30 * k}px`, zIndex: 2 }}>{(say || heading || 'LIVE').toUpperCase()}</div>
        <div style={{ flex: 1, background: 'rgba(12,12,18,0.9)', overflow: 'hidden', display: 'flex', alignItems: 'center' }}>
          <div style={{ whiteSpace: 'nowrap', fontFamily: HEAD, fontWeight: 500, fontSize: 36 * k, color: '#fff', transform: `translateX(${x + width * 0.3}px)` }}>
            {text}   •   {text}   •   {text}
          </div>
        </div>
      </div>
    );
    sound = <Sfx src={p.sfx?.whoosh} at={-6} volume={0.3} />;
  } else if (fx === 'social') {
    const s = spring({ frame: frame - 2, fps, config: { damping: 14 } });
    const handle = say || heading;
    body = (
      <div style={{ position: 'absolute', right: vertical ? 60 : 90, top: vertical ? 200 : 80, transform: `translateX(${(1 - s) * 140 + outP * 160}%)`, opacity: 1 - outP, display: 'flex', alignItems: 'center', gap: 16 * k, background: 'rgba(255,255,255,0.96)', borderRadius: 999, padding: `${12 * k}px ${28 * k}px ${12 * k}px ${12 * k}px`, boxShadow: shadow }}>
        <div style={{ width: 64 * k, height: 64 * k, borderRadius: '50%', background: `linear-gradient(135deg, ${color}, ${partner(color)})`, color: '#fff', display: 'grid', placeItems: 'center', fontFamily: HEAD, fontWeight: 700, fontSize: 36 * k }}>@</div>
        <div>
          <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 34 * k, color: '#111' }}>{handle.startsWith('@') ? handle : `@${handle.replace(/\s+/g, '')}`}</div>
          {lines[0] && <div style={{ fontFamily: HEAD, fontSize: 22 * k, color: '#666' }}>{lines[0]}</div>}
        </div>
      </div>
    );
    sound = <Sfx src={p.sfx?.pop} at={2} volume={0.4} />;
  } else {
    // centred title
    body = (
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: 20, opacity: 1 - outP, transform: `scale(${1 + outP * 0.1})` }}>
        <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: (vertical ? 110 : 120) * (heading.length > 18 ? 0.75 : 1), color: '#fff', textAlign: 'center', letterSpacing: '-0.02em', textShadow: '0 8px 40px rgba(0,0,0,0.55)', padding: '0 60px' }}>
          {heading.split(' ').map((w, i) => {
            const pw = tween(frame, i * 3, 14, ease.out);
            return (
              <span key={i} style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', paddingBottom: '0.1em', marginRight: '0.24em' }}>
                <span style={{ display: 'inline-block', transform: `translateY(${(1 - pw) * 110}%)` }}>{w}</span>
              </span>
            );
          })}
        </div>
        <div style={{ height: 8, width: `${tween(frame, 10, 16, ease.inOut) * (vertical ? 50 : 22)}%`, background: color, borderRadius: 6 }} />
        {lines[0] && <div style={{ fontFamily: HEAD, fontWeight: 500, fontSize: 40 * k, color: '#fff', textShadow: '0 4px 20px rgba(0,0,0,0.6)', opacity: tween(frame, 16, 14) }}>{lines[0]}</div>}
      </AbsoluteFill>
    );
    sound = <Sfx src={p.sfx?.whoosh} at={-8} volume={0.35} />;
  }

  return (
    <AbsoluteFill style={{ opacity: inP > 0 ? 1 : 0 }}>
      {body}
      {sound}
      <Sfx src={p.sfx?.whoosh} at={end - OUT - 6} volume={0.2} />
    </AbsoluteFill>
  );
};

// Without transparency (the app's preview) the elements sit on a soft grey stand-in for footage.
export const OverlayVideo: React.FC<VideoProps> = (p) => <SceneTrack p={p} bg="linear-gradient(135deg, #3a3d4a, #22242c)" title={null} render={(s) => <OverlayScene scene={s} p={p} />} />;
