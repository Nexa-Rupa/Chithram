import React from 'react';
import { AbsoluteFill, Freeze, OffthreadVideo, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { FPS, type Expr, type RenderScene, type VideoProps } from '../shared/types.ts';
import { Captions, plain } from './common.tsx';
import { SceneTrack, beat, clamp, f, rnd } from './kit.tsx';

// UGC Reel: an illustrated creator talks straight to a phone camera in their
// room. Handheld shake, jump-cut zooms, hook text box, text stickers, a
// comment-reply card and a generic (unbranded) social overlay.
type Creator = 'meera' | 'arjun';
const LOOK: Record<Creator, { skin: string; skinDark: string; hair: string; top: string; topDark: string; handle: string }> = {
  meera: { skin: '#D9A07A', skinDark: '#C08662', hair: '#1E1412', top: '#B8A1FF', topDark: '#9A80F0', handle: 'meera.explains' },
  arjun: { skin: '#A86E4A', skinDark: '#8F5A39', hair: '#17100D', top: '#2E3A59', topDark: '#232D47', handle: 'arjun.builds' },
};
const UI = f(`'Poppins'`);

/** Is the voice speaking at this frame (uses word timings when present)? */
function speaking(scene: RenderScene | null, frame: number) {
  if (!scene || !scene.narration.trim()) return false;
  const t = frame / FPS;
  if (scene.words?.length) return scene.words.some((w) => t >= w.start - 0.03 && t <= w.end + 0.04);
  return frame > 4 && frame < scene.durationInFrames - 20;
}

const Room: React.FC = () => {
  const frame = useCurrentFrame();
  const glow = 0.75 + 0.25 * Math.sin(frame / 40);
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(#CDB8A6, #B59B86 70%, #8E7564)', filter: 'blur(7px)', transform: 'scale(1.14)' }}>
      {/* LED strip glow */}
      <div style={{ position: 'absolute', left: -100, right: -100, top: -40, height: 260, background: `radial-gradient(ellipse at 50% 0%, rgba(255,70,170,${0.75 * glow}), transparent 70%)` }} />
      {/* posters */}
      <div style={{ position: 'absolute', left: 90, top: 300, width: 230, height: 310, background: '#F3E9DC', border: '14px solid #2B2B2B' }}>
        <div style={{ position: 'absolute', left: 40, top: 50, width: 120, height: 120, borderRadius: '50%', background: '#FF7A59' }} />
        <div style={{ position: 'absolute', left: 30, bottom: 40, width: 150, height: 40, background: '#2E3A59' }} />
      </div>
      <div style={{ position: 'absolute', right: 110, top: 240, width: 200, height: 200, background: '#2E3A59', border: '12px solid #F3E9DC' }}>
        <div style={{ position: 'absolute', inset: 40, background: '#F4B400', transform: 'rotate(45deg)' }} />
      </div>
      {/* shelf + plant */}
      <div style={{ position: 'absolute', right: 40, top: 720, width: 330, height: 26, background: '#5B4636' }} />
      <div style={{ position: 'absolute', right: 120, top: 600, width: 120, height: 120, borderRadius: '50% 50% 10% 10%', background: '#3E8E5A' }} />
      <div style={{ position: 'absolute', right: 150, top: 690, width: 64, height: 34, background: '#D97B4F' }} />
      {/* warm lamp */}
      <div style={{ position: 'absolute', left: -80, top: 820, width: 420, height: 420, borderRadius: '50%', background: 'radial-gradient(rgba(255,214,140,0.85), transparent 65%)' }} />
      {/* string lights */}
      {Array.from({ length: 9 }, (_, i) => (
        <div key={i} style={{ position: 'absolute', left: 60 + i * 120, top: 150 + Math.sin(i * 0.9) * 26, width: 22, height: 22, borderRadius: '50%', background: '#FFE7A3', boxShadow: '0 0 30px 10px rgba(255,220,140,0.7)', opacity: 0.6 + 0.4 * Math.abs(Math.sin((frame + i * 13) / 25)) }} />
      ))}
    </AbsoluteFill>
  );
};

const Person: React.FC<{ who: Creator; expr: Expr; talk: boolean; gesture: number; seed: number }> = ({ who, expr, talk, gesture, seed }) => {
  const frame = useCurrentFrame();
  const t = frame + seed * 31;
  const c = LOOK[who];
  const open = talk ? 0.2 + 0.8 * Math.abs(Math.sin(t / 2.2)) * (0.6 + 0.4 * Math.abs(Math.sin(t / 5.3))) : 0;
  const blink = t % 110 > 104;
  const look = Math.sin(t / 47) * 4;
  const tilt = Math.sin(t / 23) * 2.2 + (expr === 'worried' ? 4 : 0);
  const nod = talk ? Math.sin(t / 4.2) * 5 : 0;
  const brow = expr === 'surprised' ? -16 : expr === 'happy' ? -6 : talk ? -Math.abs(Math.sin(t / 9)) * 6 : 0;
  const handY = interpolate(gesture, [0, 1], [1350, 900]);
  const wave = gesture > 0.9 ? Math.sin(t / 3) * 8 : 0;
  return (
    <svg viewBox="0 0 1000 1500" width={1080} height={1620} style={{ position: 'absolute', left: 0, top: 500, overflow: 'visible' }}>
      {/* hair behind */}
      {who === 'meera' && <path d="M 300 330 Q 280 120 500 100 Q 720 120 700 330 L 740 760 Q 500 820 260 760 Z" fill={c.hair} />}
      {/* body */}
      <path d="M 110 1500 Q 120 700 330 620 L 670 620 Q 870 700 890 1500 Z" fill={c.top} />
      <path d="M 330 620 Q 500 720 670 620 Q 640 600 500 600 Q 360 600 330 620 Z" fill={c.topDark} />
      <path d="M 440 680 L 430 860 M 560 680 L 570 860" stroke="#fff" strokeWidth={9} strokeLinecap="round" opacity={0.85} />
      {/* neck */}
      <rect x={445} y={470} width={110} height={170} rx={40} fill={c.skinDark} />
      <g transform={`translate(0 ${nod}) rotate(${tilt} 500 560)`}>
        {/* ears */}
        <ellipse cx={322} cy={340} rx={30} ry={46} fill={c.skinDark} />
        <ellipse cx={678} cy={340} rx={30} ry={46} fill={c.skinDark} />
        {who === 'meera' && (
          <>
            <circle cx={322} cy={396} r={11} fill="#F4C542" />
            <circle cx={678} cy={396} r={11} fill="#F4C542" />
          </>
        )}
        {/* head */}
        <ellipse cx={500} cy={320} rx={178} ry={208} fill={c.skin} />
        {/* hair front */}
        {who === 'meera' ? (
          <path d="M 318 300 Q 300 110 500 108 Q 700 112 684 310 Q 640 190 520 180 Q 440 230 330 330 Z" fill={c.hair} />
        ) : (
          <path d="M 322 290 Q 300 130 470 112 Q 560 90 640 140 Q 700 190 680 290 Q 650 210 600 200 Q 560 230 500 210 Q 430 240 380 215 Q 340 240 322 290 Z" fill={c.hair} />
        )}
        {/* brows */}
        <g transform={`translate(0 ${brow})`} stroke={c.hair} strokeWidth={13} strokeLinecap="round" fill="none">
          <path d={expr === 'worried' ? 'M 395 272 Q 430 262 468 280' : 'M 395 280 Q 430 262 468 274'} />
          <path d={expr === 'worried' ? 'M 532 280 Q 570 262 605 272' : 'M 532 274 Q 570 262 605 280'} />
        </g>
        {/* eyes */}
        {[432, 568].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy={330} rx={34} ry={blink ? 3 : expr === 'surprised' ? 30 : 25} fill="#fff" />
            {!blink && (
              <>
                <circle cx={x + look} cy={332} r={17} fill="#3A2418" />
                <circle cx={x + look} cy={332} r={9} fill="#120B08" />
                <circle cx={x + look + 6} cy={325} r={5} fill="#fff" />
              </>
            )}
          </g>
        ))}
        {/* nose + cheeks */}
        <path d="M 500 350 Q 488 400 502 410 Q 512 412 520 404" stroke={c.skinDark} strokeWidth={8} fill="none" strokeLinecap="round" />
        <ellipse cx={392} cy={410} rx={34} ry={18} fill="#FF7B7B" opacity={0.28} />
        <ellipse cx={608} cy={410} rx={34} ry={18} fill="#FF7B7B" opacity={0.28} />
        {/* mouth */}
        {open > 0.05 ? (
          <g>
            <path d={`M 450 450 Q 500 ${450 + 10 + open * 52} 550 450 Q 500 438 450 450 Z`} fill="#6B1F2A" />
            <path d="M 462 450 Q 500 444 538 450 L 534 458 Q 500 454 466 458 Z" fill="#fff" />
          </g>
        ) : expr === 'worried' ? (
          <path d="M 458 466 Q 500 444 542 466" stroke="#6B1F2A" strokeWidth={10} fill="none" strokeLinecap="round" />
        ) : (
          <path d="M 450 448 Q 500 492 550 448" stroke="#6B1F2A" strokeWidth={10} fill={expr === 'happy' ? '#6B1F2A' : 'none'} strokeLinecap="round" />
        )}
      </g>
      {/* gesturing hand */}
      {gesture > 0.01 && (
        <g transform={`translate(780 ${handY}) rotate(${-12 + wave})`}>
          <rect x={-70} y={0} width={140} height={160} rx={60} fill={c.skin} />
          {[-52, -18, 16, 50].map((x, i) => (
            <rect key={i} x={x - 15} y={-70 + Math.abs(i - 1.5) * 12} width={30} height={100} rx={15} fill={c.skin} />
          ))}
          <rect x={-110} y={40} width={70} height={30} rx={15} fill={c.skin} transform="rotate(-30 -75 55)" />
          <rect x={-90} y={150} width={180} height={300} rx={40} fill={c.top} />
        </g>
      )}
    </svg>
  );
};

const Icon: React.FC<{ d: string; label: string; fill?: boolean }> = ({ d, label, fill }) => (
  <div style={{ textAlign: 'center', color: '#fff', fontFamily: UI, fontWeight: 700, fontSize: 26, textShadow: '0 2px 8px rgba(0,0,0,0.6)' }}>
    <svg width={76} height={76} viewBox="0 0 24 24" style={{ filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.5))' }}>
      <path d={d} fill={fill ? '#fff' : 'none'} stroke="#fff" strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
    <div>{label}</div>
  </div>
);

const Overlay: React.FC<{ who: Creator; title: string; seed: number; handle?: string }> = ({ who, title, seed, handle: h }) => {
  const handle = h ?? LOOK[who].handle;
  const likes = (12 + Math.round(rnd(seed) * 80)) / 10;
  const tags = plain(title).toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter((w) => w.length > 3).slice(0, 2);
  return (
    <>
      <div style={{ position: 'absolute', right: 26, bottom: 430, display: 'flex', flexDirection: 'column', gap: 36 }}>
        <Icon fill d="M12 21s-7.5-4.6-9.5-9.2C1 8.3 3.3 5 6.6 5c2 0 3.6 1.1 5.4 3.1C13.8 6.1 15.4 5 17.4 5 20.7 5 23 8.3 21.5 11.8 19.5 16.4 12 21 12 21z" label={`${likes.toFixed(1)}K`} />
        <Icon d="M4 5h16v11H9l-5 4z" label={`${100 + Math.round(rnd(seed + 1) * 800)}`} />
        <Icon d="M4 12l16-8-6 16-3-6z" label="Share" />
        <Icon d="M6 3h12v18l-6-4-6 4z" label="Save" />
      </div>
      <div style={{ position: 'absolute', left: 40, right: 150, bottom: 150, color: '#fff', fontFamily: UI, textShadow: '0 2px 8px rgba(0,0,0,0.6)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontWeight: 700, fontSize: 34 }}>
          <div style={{ width: 70, height: 70, borderRadius: '50%', background: LOOK[who].top, border: '4px solid #fff', display: 'grid', placeItems: 'center', fontSize: 34 }}>{handle[0].toUpperCase()}</div>@{handle}
          <span style={{ border: '3px solid #fff', borderRadius: 12, padding: '4px 18px', fontSize: 26 }}>Follow</span>
        </div>
        <div style={{ fontWeight: 500, fontSize: 30, marginTop: 16, lineHeight: 1.3 }}>
          {plain(title)} {tags.map((t) => `#${t}`).join(' ')} #learn
        </div>
        <div style={{ fontWeight: 500, fontSize: 26, marginTop: 10, opacity: 0.9 }}>♪ original sound · {handle}</div>
      </div>
    </>
  );
};

const STICKERS = [
  { bg: '#FFE14D', ink: '#111' },
  { bg: '#111', ink: '#fff' },
  { bg: '#fff', ink: '#FF2D55' },
];

const Feed: React.FC<{ scene: RenderScene | null; index: number; title: string; hook: string; still?: boolean; handle?: string }> = ({ scene, index, title, hook, still, handle }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const who: Creator = scene?.speaker === 'arjun' ? 'arjun' : 'meera';
  const lines = scene ? scene.lines.filter((l) => l.trim()).slice(0, 3) : [];
  const beats = scene ? lines.map((_, i) => beat(scene, i, lines.length, 16)) : [];
  const lastPop = beats.filter((b) => b <= frame).pop();
  const punch = lastPop === undefined ? 0 : interpolate(frame - lastPop, [0, 3, 12], [0, 0.05, 0], clamp);
  const zoom = (index % 2 ? 1.13 : 1) + punch;
  const shakeX = Math.sin(frame / 17) * 5 + Math.sin(frame / 6.7) * 2;
  const shakeY = Math.cos(frame / 19) * 4 + Math.sin(frame / 8.3) * 2;
  const rot = Math.sin(frame / 29) * 0.45;
  const gStart = scene ? beat(scene, 0, 1, 20) : 9999;
  const gesture = scene && !scene.avatarUrl && (index % 2 === 0 || scene.expr === 'surprised') ? interpolate(frame, [gStart, gStart + 10, gStart + 46, gStart + 58], [0, 1, 1, 0], clamp) : 0;
  const hookS = spring({ frame: frame - 2, fps, config: { damping: 13 } });
  const sayS = spring({ frame: frame - 10, fps, config: { damping: 14 } });
  return (
    <AbsoluteFill style={{ background: '#A88F7B', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translate(${shakeX}px, ${shakeY}px) rotate(${rot}deg) scale(${zoom})`, transformOrigin: '50% 44%' }}>
        {scene?.avatarUrl ? (
          still ? (
            <Freeze frame={0}>
              <OffthreadVideo src={scene.avatarUrl} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </Freeze>
          ) : (
            <OffthreadVideo src={scene.avatarUrl} muted={!scene.avatarAudio} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          )
        ) : (
          <>
            <Room />
            <Person who={who} expr={scene?.expr ?? 'happy'} talk={speaking(scene, frame)} gesture={gesture} seed={index} />
          </>
        )}
        {/* soft ring-light vignette */}
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 42%, transparent 55%, rgba(0,0,0,0.35))' }} />
      </AbsoluteFill>
      {/* jump-cut flash */}
      <AbsoluteFill style={{ background: '#fff', opacity: interpolate(frame, [0, 4], [0.25, 0], clamp), pointerEvents: 'none' }} />
      {hook && (
        <div style={{ position: 'absolute', left: 70, right: 70, top: 230, display: 'flex', justifyContent: 'center' }}>
          <div style={{ background: '#fff', color: '#111', fontFamily: UI, fontWeight: 800, fontSize: 56, lineHeight: 1.18, padding: '18px 34px', borderRadius: 18, textAlign: 'center', transform: `scale(${0.6 + 0.4 * hookS})`, opacity: hookS, boxShadow: '0 8px 30px rgba(0,0,0,0.25)' }}>{plain(hook)}</div>
        </div>
      )}
      {scene?.say?.trim() && (
        <div style={{ position: 'absolute', left: 60, top: 440, maxWidth: 720, background: '#fff', borderRadius: 24, padding: '20px 28px', fontFamily: UI, transform: `translateX(${(1 - sayS) * -80}px)`, opacity: sayS, boxShadow: '0 8px 30px rgba(0,0,0,0.25)' }}>
          <div style={{ fontSize: 24, fontWeight: 600, color: '#777' }}>Reply to {['priya_k', 'rahul.dev', 'sneha_learns', 'karthik.t'][index % 4]}'s comment</div>
          <div style={{ fontSize: 38, fontWeight: 800, color: '#111', marginTop: 6, lineHeight: 1.2 }}>{scene.say}</div>
        </div>
      )}
      {lines.map((l, i) => {
        const at = beats[i];
        const until = i < lines.length - 1 ? beats[i + 1] : 1e9;
        if (frame < at || frame >= until) return null;
        const s = spring({ frame: frame - at, fps, config: { damping: 10, stiffness: 200 } });
        const st = STICKERS[(i + index) % STICKERS.length];
        return (
          <div key={i} style={{ position: 'absolute', top: 1130, left: 0, right: 0, display: 'flex', justifyContent: i % 2 ? 'flex-end' : 'flex-start', padding: '0 110px' }}>
            <div style={{ background: st.bg, color: st.ink, fontFamily: UI, fontWeight: 800, fontSize: 52, padding: '14px 30px', borderRadius: 14, transform: `scale(${s}) rotate(${i % 2 ? 4 : -4}deg)`, boxShadow: '0 10px 30px rgba(0,0,0,0.3)' }}>{plain(l)}</div>
          </div>
        );
      })}
      <Overlay who={who} title={title} seed={title.length} handle={handle} />
      {scene && <Captions scene={scene} vertical bottom={470} />}
    </AbsoluteFill>
  );
};

export const UgcVideo: React.FC<VideoProps> = (p) => {
  const first = p.scenes[0];
  const presenter = typeof p.presenter === 'string' ? p.presenter : '';
  const handle = presenter ? presenter.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '') || undefined : undefined;
  return (
    <SceneTrack
      p={p}
      bg="#000"
      title={<Feed scene={first ? { ...first, words: [], narration: '', lines: [], say: '', durationInFrames: 60 } : null} index={0} title={p.title} hook={p.title} still handle={handle} />}
      render={(s, i) => <Feed scene={s} index={i} title={p.title} hook={s.heading} handle={handle} />}
    />
  );
};
