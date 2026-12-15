import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { sceneFx, type RenderScene, type VideoProps } from '../shared/types.ts';
import { plain } from './common.tsx';
import { SceneTrack, clamp, rnd } from './kit.tsx';
import { Dust, Flash, LogoMark, MeshBg, Sfx, Shockwave, Vignette, ease, partner, rgba, tween } from './fx.tsx';

// Logo Reveal: one hero moment per scene. The logo arrives with the chosen reveal,
// hits at HIT (impact + sting), then the brand name and tagline follow.
const HIT = 46;
const NAME = "'Syne', 'Poppins', sans-serif";

const Reveal: React.FC<{ fx: string; src?: string; name: string; color: string; size: number }> = ({ fx, src, name, color, size }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const mark = (extra?: React.CSSProperties) => <LogoMark src={src} name={name} color={color} size={size} style={extra} />;
  const settle = spring({ frame: frame - HIT, fps, config: { damping: 12, stiffness: 160 } });
  const pop = frame >= HIT ? 1 + 0.06 * Math.sin(Math.min(1, settle) * Math.PI) : 1;

  if (fx === 'assemble') {
    const N = 9;
    const tile = size / N;
    return (
      <div style={{ position: 'relative', width: size, height: size, transform: `scale(${pop})` }}>
        {Array.from({ length: N * N }, (_, k) => {
          const c = k % N, r = Math.floor(k / N);
          const start = 4 + rnd(k + 1) * 22;
          const p = tween(frame, start, HIT - start, ease.inOut);
          const ang = rnd(k + 7) * Math.PI * 2;
          const dist = size * (1.2 + rnd(k + 3) * 1.6);
          return (
            <div key={k} style={{ position: 'absolute', left: c * tile, top: r * tile, width: tile + 0.6, height: tile + 0.6, overflow: 'hidden', opacity: Math.min(1, p * 3), transform: `translate(${Math.cos(ang) * dist * (1 - p)}px, ${Math.sin(ang) * dist * (1 - p)}px) rotate(${(1 - p) * (rnd(k + 9) - 0.5) * 540}deg) scale(${0.3 + 0.7 * p})` }}>
              <div style={{ position: 'absolute', left: -c * tile, top: -r * tile }}>{mark()}</div>
            </div>
          );
        })}
      </div>
    );
  }

  if (fx === 'glitch') {
    const g = frame < HIT ? 1 : Math.max(0, 1 - (frame - HIT) / 6);
    const on = frame < 8 ? 0 : frame < HIT ? (rnd(Math.floor(frame / 2)) > 0.35 ? 1 : 0.15) : 1;
    const j = (k: number) => (rnd(frame * 13 + k) - 0.5) * size * 0.35 * g;
    return (
      <div style={{ position: 'relative', width: size, height: size, opacity: on, transform: `scale(${pop})` }}>
        {g > 0 && (
          <>
            <div style={{ position: 'absolute', inset: 0, transform: `translate(${j(1) * 0.4}px,0)`, mixBlendMode: 'screen', filter: 'sepia(1) saturate(8) hue-rotate(-50deg)', opacity: 0.8 }}>{mark()}</div>
            <div style={{ position: 'absolute', inset: 0, transform: `translate(${-j(2) * 0.4}px,0)`, mixBlendMode: 'screen', filter: 'sepia(1) saturate(8) hue-rotate(150deg)', opacity: 0.8 }}>{mark()}</div>
          </>
        )}
        {Array.from({ length: 8 }, (_, k) => (
          <div key={k} style={{ position: 'absolute', inset: 0, clipPath: `inset(${k * 12.5}% 0 ${100 - (k + 1) * 12.5}% 0)`, transform: `translateX(${j(k + 20)}px)` }}>
            {mark()}
          </div>
        ))}
      </div>
    );
  }

  if (fx === 'shine') {
    const s = tween(frame, 4, HIT - 4, ease.out);
    const sweep = interpolate(frame, [HIT - 4, HIT + 22], [-60, 160], clamp);
    const maskStyle: React.CSSProperties = src ? { WebkitMaskImage: `url(${src})`, WebkitMaskSize: 'contain', WebkitMaskRepeat: 'no-repeat', WebkitMaskPosition: 'center' } : { borderRadius: size * 0.28, overflow: 'hidden' };
    return (
      <div style={{ position: 'relative', width: size, height: size, opacity: s, transform: `scale(${(0.82 + 0.18 * s) * pop})`, filter: `blur(${(1 - s) * 12}px)` }}>
        {mark()}
        <div style={{ position: 'absolute', inset: 0, ...maskStyle }}>
          <div style={{ position: 'absolute', top: '-20%', bottom: '-20%', left: `${sweep}%`, width: '28%', transform: 'skewX(-20deg)', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.85), transparent)' }} />
        </div>
      </div>
    );
  }

  if (fx === 'burst') {
    const core = interpolate(frame, [4, HIT], [0, 1], clamp);
    const after = frame >= HIT;
    const s = tween(frame, HIT, 14, ease.out);
    return (
      <div style={{ position: 'relative', width: size, height: size, display: 'grid', placeItems: 'center' }}>
        <div style={{ position: 'absolute', width: size * 3.2, height: size * 3.2, borderRadius: '50%', background: `repeating-conic-gradient(from ${frame * 1.2}deg, ${rgba('#ffffff', 0.12)} 0deg 6deg, transparent 6deg 18deg)`, WebkitMaskImage: 'radial-gradient(circle, #000 15%, transparent 60%)', opacity: after ? 0.9 - s * 0.5 : core }} />
        {!after && <div style={{ position: 'absolute', width: 20 + core * size * 0.5, height: 20 + core * size * 0.5, borderRadius: '50%', background: `radial-gradient(circle, #fff 0%, ${rgba(color, 0.9)} 35%, transparent 70%)`, filter: 'blur(6px)' }} />}
        {after && <div style={{ transform: `scale(${1.35 - 0.35 * s})`, filter: `blur(${(1 - s) * 18}px) brightness(${1 + (1 - s) * 2})` }}>{mark()}</div>}
      </div>
    );
  }

  if (fx === 'split') {
    const p = tween(frame, 6, HIT - 6, ease.inOut);
    const off = (1 - p) * size * 1.4;
    const line = interpolate(frame, [4, HIT - 6, HIT + 6], [0, 1, 0], clamp);
    return (
      <div style={{ position: 'relative', width: size, height: size, transform: `scale(${pop})` }}>
        <div style={{ position: 'absolute', inset: 0, clipPath: 'inset(0 50% 0 0)', transform: `translateY(${-off}px)`, opacity: Math.min(1, p * 2) }}>{mark()}</div>
        <div style={{ position: 'absolute', inset: 0, clipPath: 'inset(0 0 0 50%)', transform: `translateY(${off}px)`, opacity: Math.min(1, p * 2) }}>{mark()}</div>
        <div style={{ position: 'absolute', left: '50%', top: '-40%', bottom: '-40%', width: 4, transform: 'translateX(-50%)', background: `linear-gradient(transparent, #fff, transparent)`, opacity: line, boxShadow: `0 0 30px ${color}` }} />
      </div>
    );
  }

  if (fx === 'extrude') {
    const spin = interpolate(tween(frame, 0, HIT + 10, ease.out), [0, 1], [-110, 0]);
    const tilt = interpolate(tween(frame, 0, HIT + 10, ease.out), [0, 1], [30, 0]);
    const o = tween(frame, 0, 12);
    return (
      <div style={{ perspective: size * 4 }}>
        <div style={{ position: 'relative', width: size, height: size, transformStyle: 'preserve-3d', transform: `rotateY(${spin}deg) rotateX(${tilt}deg) scale(${pop})`, opacity: o }}>
          {Array.from({ length: 16 }, (_, k) => (
            <div key={k} style={{ position: 'absolute', inset: 0, transform: `translateZ(${-k * 2.2}px)`, filter: k ? `brightness(${0.55 - k * 0.02})` : undefined }}>
              {mark()}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (fx === 'ink') {
    const p = tween(frame, 4, HIT - 2, ease.inOut);
    const pts = Array.from({ length: 48 }, (_, k) => {
      const a = (k / 48) * Math.PI * 2;
      const r = p * 78 * (1 + 0.12 * Math.sin(a * 5 + frame * 0.25) + 0.06 * Math.sin(a * 11 - frame * 0.4));
      return `${50 + Math.cos(a) * r}% ${50 + Math.sin(a) * r}%`;
    });
    return (
      <div style={{ position: 'relative', width: size, height: size, transform: `scale(${pop})` }}>
        {Array.from({ length: 7 }, (_, k) => {
          const a = rnd(k + 2) * Math.PI * 2;
          const d = interpolate(frame, [4 + k, HIT], [0, size * (0.5 + rnd(k) * 0.4)], clamp);
          const s = interpolate(frame, [4 + k, HIT - 6, HIT + 8], [0, 1, 0], clamp);
          return <div key={k} style={{ position: 'absolute', left: size / 2 + Math.cos(a) * d, top: size / 2 + Math.sin(a) * d, width: 18 + rnd(k + 5) * 30, height: 18 + rnd(k + 5) * 30, borderRadius: '50%', background: color, transform: `translate(-50%,-50%) scale(${s})` }} />;
        })}
        <div style={{ position: 'absolute', inset: 0, clipPath: `polygon(${pts.join(',')})` }}>{mark()}</div>
      </div>
    );
  }

  // orbit
  const conv = tween(frame, 0, HIT, ease.inOut);
  const s = tween(frame, HIT - 4, 12, ease.outBack);
  return (
    <div style={{ position: 'relative', width: size, height: size, display: 'grid', placeItems: 'center' }}>
      {[0, 1, 2].map((k) => {
        const r = size * (1.6 - conv * 1.05) * (1 + k * 0.18);
        return (
          <div key={k} style={{ position: 'absolute', width: r, height: r * 0.38, borderRadius: '50%', border: `3px solid ${k === 1 ? partner(color) : color}`, transform: `rotate(${k * 60 + frame * (2 + k)}deg)`, opacity: frame < HIT + 8 ? 1 : Math.max(0, 1 - (frame - HIT - 8) / 10) }}>
            <div style={{ position: 'absolute', left: '50%', top: -9, width: 16, height: 16, borderRadius: '50%', background: '#fff', boxShadow: `0 0 20px ${color}` }} />
          </div>
        );
      })}
      <div style={{ transform: `scale(${s})`, opacity: Math.min(1, s * 2) }}>{mark()}</div>
    </div>
  );
};

const LogoScene: React.FC<{ scene: RenderScene; p: VideoProps }> = ({ scene, p }) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const vertical = width < 1200;
  const color = p.brand ?? p.accent;
  const fx = sceneFx('logo', scene.fx);
  const name = plain(scene.heading).trim();
  const tagline = plain(scene.lines.find((l) => l.trim()) ?? '');
  const size = Math.round(Math.min(width, height) * (vertical ? 0.36 : 0.3));
  const row = !vertical && name.length > 0 && name.length <= 18;
  const nameIn = tween(frame, HIT + 8, 22, ease.out);
  const out = interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 0], clamp);
  const bg = '#07060d';
  const ink = '#fff';
  const glow = tween(frame, HIT, 20);
  const nameSize = vertical ? 96 : row ? 120 : 104;

  return (
    <AbsoluteFill style={{ background: bg, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, opacity: 0.55 }}>
        <MeshBg base={bg} colors={[rgba(color, 0.55), rgba(partner(color), 0.35), rgba(color, 0.25)]} speed={0.6} />
      </div>
      <Dust count={vertical ? 40 : 60} color={rgba('#ffffff', 0.9)} seed={3} speed={0.5} />
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', opacity: out }}>
        <div style={{ position: 'absolute', width: size * 2.4, height: size * 2.4, borderRadius: '50%', background: `radial-gradient(circle, ${rgba(color, 0.45)} 0%, transparent 62%)`, opacity: glow * (0.8 + 0.2 * Math.sin(frame / 10)) }} />
        <div style={{ display: 'flex', flexDirection: row ? 'row' : 'column', alignItems: 'center', gap: row ? 56 * nameIn : 40 }}>
          <Reveal fx={fx} src={p.logoUrl} name={name || p.title} color={color} size={size} />
          {name && (
            <div style={{ overflow: 'hidden', maxWidth: row ? nameIn * width * 0.6 : undefined, whiteSpace: 'nowrap' }}>
              <div style={{ fontFamily: NAME, fontWeight: 800, fontSize: nameSize, color: ink, letterSpacing: `${interpolate(nameIn, [0, 1], [0.5, -0.02])}em`, opacity: nameIn, transform: row ? undefined : `translateY(${(1 - nameIn) * 40}px)`, filter: `blur(${(1 - nameIn) * 8}px)`, lineHeight: 1 }}>{name}</div>
            </div>
          )}
        </div>
        {tagline && (
          <div style={{ position: 'absolute', top: '50%', marginTop: row ? size * 0.5 + 70 : size * 0.5 + (name ? nameSize + 110 : 70), width: '88%', textAlign: 'center', fontFamily: "'Space Grotesk', 'Inter', sans-serif", fontWeight: 500, fontSize: vertical ? 44 : 38, letterSpacing: '0.22em', textTransform: 'uppercase', color: rgba('#ffffff', 0.75), opacity: tween(frame, HIT + 24, 18), transform: `translateY(${(1 - tween(frame, HIT + 24, 18)) * 20}px)` }}>
            {tagline}
          </div>
        )}
        {scene.say?.trim() && (
          <div style={{ position: 'absolute', bottom: vertical ? 220 : 70, fontFamily: "'Space Grotesk', 'Inter', sans-serif", fontSize: vertical ? 34 : 28, color: rgba('#ffffff', 0.6), opacity: tween(frame, HIT + 36, 16) }}>{scene.say}</div>
        )}
      </AbsoluteFill>
      <Shockwave at={HIT} color={rgba('#ffffff', 0.8)} size={size * 3} />
      {(fx === 'burst' || fx === 'glitch') && <Flash at={HIT} dur={10} />}
      <Vignette strength={0.6} />
      {/* sound */}
      {['assemble', 'orbit', 'burst', 'extrude'].includes(fx) ? <Sfx src={p.sfx?.riser} at={HIT - 66} volume={0.45} /> : <Sfx src={p.sfx?.whoosh} at={HIT - 22} volume={0.5} />}
      {fx === 'glitch' && [10, 18, 27, 33, 40].map((t) => <Sfx key={t} src={p.sfx?.tick} at={t} volume={0.5} />)}
      <Sfx src={p.sfx?.impact} at={HIT - 1} volume={0.7} />
      <Sfx src={p.sfx?.sting} at={HIT - 1} volume={0.55} />
      {fx === 'shine' && <Sfx src={p.sfx?.shimmer} at={HIT - 2} volume={0.5} />}
      {name && <Sfx src={p.sfx?.whoosh} at={HIT + 4} volume={0.25} />}
    </AbsoluteFill>
  );
};

export const LogoVideo: React.FC<VideoProps> = (p) => <SceneTrack p={p} bg="#07060d" title={null} render={(s) => <LogoScene scene={s} p={p} />} />;
