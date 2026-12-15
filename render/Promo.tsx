import React from 'react';
import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { sceneFx, type RenderScene, type VideoProps } from '../shared/types.ts';
import { Captions, parseMarks, plain } from './common.tsx';
import { SceneTrack, beat, clamp, f } from './kit.tsx';
import { Cursor, LogoMark, MeshBg, Sfx, ease, luma, partner, rgba, tween } from './fx.tsx';

// Product Promo: a clean launch video. Device mock-ups show the user's screenshot
// (or a generated app screen), a cursor clicks, cards and numbers animate in.
const HEAD = f(`'Space Grotesk', 'Inter'`);
const BODY = f(`'Inter'`);
const INK = '#14121f';

/** A generic app screen built from the scene's lines, used when there is no screenshot. */
const FakeUI: React.FC<{ lines: string[]; title: string; color: string; target: number; pressed: boolean; button?: string }> = ({ lines, title, color, target, pressed, button }) => {
  const frame = useCurrentFrame();
  const items = (lines.length ? lines : ['Dashboard', 'Reports', 'Settings']).slice(0, 4);
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', background: '#f7f7fb', fontFamily: BODY }}>
      <div style={{ width: '22%', background: '#ffffff', borderRight: '1px solid #e7e7ef', padding: '4% 2.4%', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ width: 46, height: 46, borderRadius: 14, background: `linear-gradient(135deg, ${color}, ${partner(color)})` }} />
        {['Home', ...items.map((l) => plain(l).split(' ').slice(0, 2).join(' '))].map((l, i) => (
          <div key={i} style={{ fontSize: 22, fontWeight: 600, color: i === 0 ? color : '#6b6b80', background: i === 0 ? rgba(color, 0.1) : undefined, padding: '10px 14px', borderRadius: 10, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {l}
          </div>
        ))}
      </div>
      <div style={{ flex: 1, padding: '4% 4%', display: 'flex', flexDirection: 'column', gap: 26 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 40, color: INK }}>{title}</div>
          {button && <div style={{ fontWeight: 700, fontSize: 22, color: '#fff', background: color, padding: '12px 22px', borderRadius: 12 }}>{button}</div>}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22, flex: 1 }}>
          {items.map((l, i) => {
            const on = i === target;
            const bars = [0.5, 0.8, 0.35, 0.65, 0.9, 0.55];
            return (
              <div key={i} style={{ background: '#fff', borderRadius: 18, padding: 22, border: on && pressed ? `3px solid ${color}` : '1px solid #e7e7ef', boxShadow: on && pressed ? `0 18px 40px ${rgba(color, 0.25)}` : '0 6px 18px rgba(20,18,31,0.05)', transform: `scale(${on && pressed ? 1.03 : 1})`, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ fontWeight: 700, fontSize: 24, color: INK }}>
                  {parseMarks(l).map((pt, k) => (
                    <span key={k} style={pt.mark ? { color } : undefined}>
                      {pt.text}
                    </span>
                  ))}
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, flex: 1, minHeight: 60 }}>
                  {bars.map((h, k) => (
                    <div key={k} style={{ flex: 1, height: `${h * interpolate(frame, [6 + i * 4, 30 + i * 4], [0.1, 1], clamp) * 100}%`, borderRadius: 6, background: k === (i + 2) % 6 ? color : rgba(color, 0.22) }} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/** Laptop (landscape) or phone (vertical) frame around the screen. */
const Device: React.FC<{ vertical: boolean; w: number; children: React.ReactNode }> = ({ vertical, w, children }) =>
  vertical ? (
    <div style={{ position: 'relative', width: w, aspectRatio: '9 / 19', borderRadius: w * 0.12, background: '#111', padding: w * 0.035, boxShadow: '0 50px 120px rgba(20,18,31,0.35)' }}>
      <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: w * 0.09, overflow: 'hidden', background: '#fff' }}>{children}</div>
      <div style={{ position: 'absolute', top: w * 0.06, left: '50%', width: w * 0.28, height: w * 0.07, borderRadius: 999, background: '#111', transform: 'translateX(-50%)' }} />
    </div>
  ) : (
    <div style={{ width: w }}>
      <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 10', borderRadius: w * 0.025, background: '#141414', padding: w * 0.018, boxShadow: '0 50px 120px rgba(20,18,31,0.32)' }}>
        <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: w * 0.008, overflow: 'hidden', background: '#fff' }}>{children}</div>
      </div>
      <div style={{ width: '112%', marginLeft: '-6%', height: w * 0.028, background: 'linear-gradient(#d9d9e0, #a9a9b5)', borderRadius: `0 0 ${w * 0.03}px ${w * 0.03}px` }} />
    </div>
  );

/** Simple geometric icons (no product icons). */
const Icon: React.FC<{ k: number; color: string; size: number }> = ({ k, color, size }) => {
  const shapes = [
    <circle key="c" cx={12} cy={12} r={8} fill="none" stroke={color} strokeWidth={2.5} />,
    <rect key="r" x={4} y={4} width={16} height={16} rx={4} fill="none" stroke={color} strokeWidth={2.5} />,
    <path key="t" d="M12 4l8 15H4z" fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" />,
    <path key="s" d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.6 6.7 19.4l1.2-6L3.4 9.3l6-.7z" fill="none" stroke={color} strokeWidth={2.2} strokeLinejoin="round" />,
  ];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      {shapes[k % 4]}
    </svg>
  );
};

function parseNumber(line: string) {
  const m = plain(line).trim().match(/^([$₹€£]?)(\d[\d,]*(?:\.\d+)?)\s*(%|x|×|k|K|M|B|\+)?\s*(.*)$/);
  if (!m) return null;
  return { pre: m[1], value: Number(m[2].replace(/,/g, '')), dec: (m[2].split('.')[1] ?? '').length, suf: m[3] ?? '', label: m[4] };
}

const PromoScene: React.FC<{ scene: RenderScene; p: VideoProps; index: number }> = ({ scene, p, index }) => {
  const frame = useCurrentFrame();
  const { width, fps, durationInFrames } = useVideoConfig();
  const vertical = width < 1200;
  const color = p.brand ?? p.accent;
  const on = luma(color) > 0.6 ? INK : '#fff';
  const fx = sceneFx('promo', scene.fx);
  const heading = scene.heading;
  const lines = scene.lines.filter((l) => l.trim());
  const say = scene.say?.trim() ?? '';
  const titleIn = tween(frame, 0, 16, ease.out);
  const Title = ({ size = vertical ? 84 : 76, center = true }: { size?: number; center?: boolean }) => (
    <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: size, lineHeight: 1.08, color: INK, letterSpacing: '-0.03em', textAlign: center ? 'center' : 'left', opacity: titleIn, transform: `translateY(${(1 - titleIn) * 30}px)` }}>
      {parseMarks(heading).map((pt, k) => (
        <span key={k} style={pt.mark ? { color } : undefined}>
          {pt.text}
        </span>
      ))}
    </div>
  );
  const bg = (
    <div style={{ position: 'absolute', inset: 0, opacity: 0.5 }}>
      <MeshBg base="#f6f5fb" colors={[rgba(color, 0.35), rgba(partner(color), 0.3), rgba('#ffffff', 0.9)]} speed={0.5} />
    </div>
  );

  let body: React.ReactNode = null;
  let sound: React.ReactNode = null;

  if (fx === 'hero' || fx === 'screen') {
    const devW = vertical ? width * 0.62 : width * (fx === 'hero' ? 0.5 : 0.62);
    const rise = spring({ frame: frame - (fx === 'hero' ? 10 : 2), fps, config: { damping: 16, stiffness: 90 } });
    const target = Math.max(0, lines.findIndex((l) => /\*/.test(l)));
    const clickAt = Math.max(36, Math.round(durationInFrames * 0.42));
    const pressed = frame >= clickAt;
    const zoom = fx === 'screen' ? tween(frame, clickAt + 4, 24, ease.inOut) : 0;
    const zx = target % 2 === 0 ? 0.62 : 0.85;
    const zy = target < 2 ? 0.45 : 0.75;
    const cur = tween(frame, 12, clickAt - 12, ease.inOut);
    const press = interpolate(frame, [clickAt - 2, clickAt, clickAt + 8], [0, 1, 0], clamp);
    const screen = scene.imageUrl ? <Img src={scene.imageUrl} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }} /> : <FakeUI lines={lines} title={plain(heading) || p.title} color={color} target={target} pressed={pressed && fx === 'screen'} button={say || undefined} />;
    body = (
      <AbsoluteFill style={{ flexDirection: vertical ? 'column' : fx === 'hero' ? 'row' : 'column', justifyContent: 'center', alignItems: 'center', gap: vertical ? 60 : 50, padding: vertical ? '120px 60px' : '60px 110px' }}>
        {fx === 'hero' ? (
          <div style={{ flex: vertical ? 'none' : 1, display: 'flex', flexDirection: 'column', gap: 26, alignItems: vertical ? 'center' : 'flex-start' }}>
            <LogoMark src={p.logoUrl} name={plain(heading) || p.title} color={color} size={vertical ? 130 : 110} style={{ opacity: titleIn }} />
            <Title size={vertical ? 92 : 96} center={vertical} />
            {lines[0] && <div style={{ fontFamily: BODY, fontSize: vertical ? 40 : 34, color: '#4b4a5c', lineHeight: 1.4, textAlign: vertical ? 'center' : 'left', opacity: tween(frame, 10, 16) }}>{plain(lines[0])}</div>}
          </div>
        ) : (
          heading && <Title size={vertical ? 70 : 60} />
        )}
        <div style={{ perspective: 2000, transform: `scale(${1 + zoom * 0.9})`, transformOrigin: `${zx * 100}% ${zy * 100}%` }}>
          <div style={{ position: 'relative', transform: `translateY(${(1 - rise) * 500}px) rotateX(${(1 - rise) * 30 + (fx === 'hero' && !vertical ? 6 : 0)}deg) rotateY(${fx === 'hero' && !vertical ? -14 + Math.sin(frame / 40) * 2 : 0}deg)` }}>
            <Device vertical={vertical} w={devW}>{screen}</Device>
            {fx === 'screen' && <Cursor x={interpolate(cur, [0, 1], [devW * 1.1, devW * zx])} y={interpolate(cur, [0, 1], [devW * 0.9, devW * (vertical ? zy * 2 : zy * 0.62)])} press={press} scale={vertical ? 1.2 : 1} />}
          </div>
        </div>
      </AbsoluteFill>
    );
    sound = (
      <>
        <Sfx src={p.sfx?.whoosh} at={fx === 'hero' ? 6 : 0} volume={0.35} />
        {fx === 'screen' && <Sfx src={p.sfx?.click} at={clickAt} volume={0.8} />}
        {fx === 'screen' && <Sfx src={p.sfx?.whoosh} at={clickAt + 2} volume={0.2} />}
      </>
    );
  } else if (fx === 'features') {
    const items = lines.slice(0, 4);
    body = (
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: 60, padding: vertical ? '0 60px' : '0 110px' }}>
        <Title />
        <div style={{ display: 'grid', gridTemplateColumns: vertical ? '1fr' : `repeat(${Math.max(1, items.length)}, 1fr)`, gap: 28, width: '100%' }}>
          {items.map((l, i) => {
            const at = beat(scene, i, items.length, 12);
            const s = spring({ frame: frame - at, fps, config: { damping: 14 } });
            const [t, ...rest] = plain(l).split(/[:—–-]\s+/);
            return (
              <div key={i} style={{ background: '#fff', borderRadius: 28, padding: vertical ? '30px 34px' : '36px 32px', boxShadow: '0 20px 50px rgba(20,18,31,0.09)', border: '1px solid #ecebf3', transform: `perspective(1200px) rotateX(${(1 - s) * -50}deg) translateY(${(1 - s) * 60}px)`, opacity: s, display: 'flex', flexDirection: vertical ? 'row' : 'column', gap: 20, alignItems: vertical ? 'center' : 'flex-start' }}>
                <div style={{ width: 84, height: 84, borderRadius: 24, background: rgba(color, 0.12), display: 'grid', placeItems: 'center', flex: 'none' }}>
                  <Icon k={i} color={color} size={46} />
                </div>
                <div>
                  <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: vertical ? 44 : 36, color: INK, lineHeight: 1.15 }}>{t}</div>
                  {rest.length > 0 && <div style={{ fontFamily: BODY, fontSize: vertical ? 32 : 26, color: '#5b5a6e', marginTop: 8, lineHeight: 1.35 }}>{rest.join(' ')}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    );
    sound = items.map((_, i) => <Sfx key={i} src={p.sfx?.pop} at={beat(scene, i, items.length, 12)} volume={0.35} />);
  } else if (fx === 'stat') {
    const st = parseNumber(lines[0] ?? '') ?? { pre: '', value: 10, dec: 0, suf: 'x', label: plain(lines[0] ?? '') };
    const c = interpolate(frame, [8, 50], [0, st.value], { ...clamp, easing: ease.out });
    const ring = tween(frame, 8, 42, ease.out);
    const R = vertical ? 330 : 280;
    body = (
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: 40 }}>
        {heading && <Title size={vertical ? 64 : 56} />}
        <div style={{ position: 'relative', width: R * 2, height: R * 2, display: 'grid', placeItems: 'center' }}>
          <svg width={R * 2} height={R * 2} style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}>
            <circle cx={R} cy={R} r={R - 20} fill="none" stroke={rgba(color, 0.12)} strokeWidth={28} />
            <circle cx={R} cy={R} r={R - 20} fill="none" stroke={color} strokeWidth={28} strokeLinecap="round" strokeDasharray={`${2 * Math.PI * (R - 20) * ring * 0.82} 9999`} />
          </svg>
          <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: R * 0.62, color: INK, letterSpacing: '-0.04em' }}>
            {st.pre}
            {c.toLocaleString('en-IN', { minimumFractionDigits: st.dec, maximumFractionDigits: st.dec })}
            <span style={{ color }}>{st.suf}</span>
          </div>
        </div>
        {st.label && <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: vertical ? 44 : 38, color: '#4b4a5c', opacity: tween(frame, 30, 14), textAlign: 'center', maxWidth: '80%' }}>{st.label}</div>}
      </AbsoluteFill>
    );
    sound = <Sfx src={p.sfx?.riser} at={50 - 66} volume={0.3} />;
  } else if (fx === 'quote') {
    const words = (say || plain(heading)).split(/\s+/);
    const shown = Math.round(interpolate(frame, [10, 10 + words.length * 3], [0, words.length], clamp));
    const s = spring({ frame, fps, config: { damping: 16 } });
    const name = plain(lines[0] ?? '');
    body = (
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: vertical ? 60 : 160 }}>
        <div style={{ position: 'relative', background: '#fff', borderRadius: 40, padding: vertical ? '70px 56px' : '70px 80px', boxShadow: '0 40px 100px rgba(20,18,31,0.12)', transform: `scale(${0.9 + 0.1 * s})`, opacity: s, maxWidth: 1300 }}>
          <div style={{ position: 'absolute', top: -60, left: 60, fontFamily: 'Georgia, serif', fontSize: 240, lineHeight: 1, color }}>“</div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 26 }}>
            {[0, 1, 2, 3, 4].map((k) => (
              <svg key={k} width={44} height={44} viewBox="0 0 24 24" style={{ transform: `scale(${tween(frame, 6 + k * 3, 8, ease.outBack)})` }}>
                <path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.6 6.7 19.4l1.2-6L3.4 9.3l6-.7z" fill="#ffb400" />
              </svg>
            ))}
          </div>
          <div style={{ fontFamily: HEAD, fontWeight: 600, fontSize: vertical ? 54 : 52, lineHeight: 1.3, color: INK }}>
            {words.map((w, k) => (
              <span key={k} style={{ opacity: k < shown ? 1 : 0.12 }}>
                {w}{' '}
              </span>
            ))}
          </div>
          {name && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginTop: 40, opacity: tween(frame, 20, 14) }}>
              <div style={{ width: 76, height: 76, borderRadius: '50%', background: `linear-gradient(135deg, ${color}, ${partner(color)})`, color: on, display: 'grid', placeItems: 'center', fontFamily: HEAD, fontWeight: 700, fontSize: 34 }}>{name[0]}</div>
              <div>
                <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 32, color: INK }}>{name}</div>
                {lines[1] && <div style={{ fontFamily: BODY, fontSize: 26, color: '#6b6a7e' }}>{plain(lines[1])}</div>}
              </div>
            </div>
          )}
        </div>
      </AbsoluteFill>
    );
    sound = <Sfx src={p.sfx?.pop} at={2} volume={0.35} />;
  } else {
    // call to action
    const clickAt = Math.max(30, Math.round(durationInFrames * 0.55));
    const pulse = 1 + 0.04 * Math.sin(frame / 5);
    const press = interpolate(frame, [clickAt - 2, clickAt, clickAt + 8], [0, 1, 0], clamp);
    const cur = tween(frame, 14, clickAt - 14, ease.inOut);
    const ripple = tween(frame, clickAt, 20, ease.out);
    body = (
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: 40, padding: 80 }}>
        <LogoMark src={p.logoUrl} name={plain(heading) || p.title} color={color} size={vertical ? 170 : 140} style={{ transform: `scale(${spring({ frame, fps, config: { damping: 12 } })})` }} />
        <Title size={vertical ? 92 : 90} />
        <div style={{ position: 'relative' }}>
          {frame >= clickAt && <div style={{ position: 'absolute', inset: -30 * ripple, borderRadius: 999, border: `4px solid ${color}`, opacity: 1 - ripple }} />}
          <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: vertical ? 46 : 40, color: on, background: color, padding: vertical ? '28px 64px' : '24px 56px', borderRadius: 999, transform: `scale(${pulse * (1 - press * 0.08)})`, boxShadow: `0 20px 50px ${rgba(color, 0.4)}`, opacity: tween(frame, 8, 12) }}>{say || 'Get started'}</div>
          <Cursor x={interpolate(cur, [0, 1], [500, 260])} y={interpolate(cur, [0, 1], [320, 50])} press={press} scale={vertical ? 1.2 : 1} />
        </div>
        {lines[0] && <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: vertical ? 40 : 34, color: '#4b4a5c', opacity: tween(frame, 16, 14) }}>{plain(lines[0])}</div>}
      </AbsoluteFill>
    );
    sound = (
      <>
        <Sfx src={p.sfx?.pop} at={2} volume={0.4} />
        <Sfx src={p.sfx?.click} at={clickAt} volume={0.8} />
        <Sfx src={p.sfx?.chime} at={clickAt + 3} volume={0.4} />
      </>
    );
  }

  return (
    <AbsoluteFill style={{ background: '#f6f5fb', overflow: 'hidden' }}>
      {bg}
      {body}
      <Captions scene={scene} vertical={vertical} />
      {sound}
    </AbsoluteFill>
  );
};

export const PromoVideo: React.FC<VideoProps> = (p) => <SceneTrack p={p} bg="#f6f5fb" title={null} render={(s, i) => <PromoScene scene={s} p={p} index={i} />} />;
