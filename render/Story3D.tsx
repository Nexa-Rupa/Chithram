import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { CastId, Expr, RenderScene, VideoProps } from '../shared/types.ts';
import { Captions, TitleCard, plain } from './common.tsx';
import { SceneTrack, clamp, f, ramp, rnd } from './kit.tsx';

// 3D Story Short: an original blocky toy world built from CSS 3D boxes, with a
// slow orbiting camera. Meera, Arjun and Bot as chunky block characters.
type Setting = NonNullable<RenderScene['setting']>;
const ROUND = f(`'Baloo Two'`);

function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${c(n >> 16)}, ${c((n >> 8) & 255)}, ${c(n & 255)})`;
}

const P3: React.CSSProperties = { position: 'absolute', transformStyle: 'preserve-3d' };

/** Axis-aligned box. (x, y, z) is the bottom-centre (or top-centre with hang). y is up. */
const Box: React.FC<{ w: number; h: number; d: number; x?: number; y?: number; z?: number; color: string; hang?: boolean; front?: React.ReactNode; top?: string }> = ({ w, h, d, x = 0, y = 0, z = 0, color, hang, front, top }) => {
  const face = (extra: React.CSSProperties, k: number, children?: React.ReactNode): React.ReactElement => (
    <div style={{ position: 'absolute', backfaceVisibility: 'hidden', background: shade(color, k), outline: `1px solid ${shade(color, k * 0.92)}`, ...extra }}>{children}</div>
  );
  return (
    <div style={{ ...P3, width: w, height: h, transform: `translate3d(${x - w / 2}px, ${hang ? -y : -y - h}px, ${z}px)` }}>
      {face({ width: w, height: h, transform: `translateZ(${d / 2}px)` }, 1, front)}
      {face({ width: w, height: h, transform: `rotateY(180deg) translateZ(${d / 2}px)` }, 0.7)}
      {face({ width: d, height: h, left: (w - d) / 2, transform: `rotateY(90deg) translateZ(${w / 2}px)` }, 0.82)}
      {face({ width: d, height: h, left: (w - d) / 2, transform: `rotateY(-90deg) translateZ(${w / 2}px)` }, 0.88)}
      <div style={{ position: 'absolute', width: w, height: d, top: (h - d) / 2, background: top ?? shade(color, 1.12), transform: `rotateX(90deg) translateZ(${h / 2}px)`, backfaceVisibility: 'hidden' }} />
    </div>
  );
};

/** A pivot: children rotate around (x, y, z). */
const Pivot: React.FC<{ x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; children: React.ReactNode }> = ({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, children }) => (
  <div style={{ ...P3, transform: `translate3d(${x}px, ${-y}px, ${z}px) rotateY(${ry}deg) rotateX(${rx}deg) rotateZ(${rz}deg)` }}>{children}</div>
);

const LOOK: Record<CastId, { skin: string; shirt: string; pants: string; hair: string }> = {
  meera: { skin: '#E0A878', shirt: '#FF7A59', pants: '#3D5A80', hair: '#2B1B14' },
  arjun: { skin: '#B97A4E', shirt: '#2EC4B6', pants: '#2F3E46', hair: '#1C1310' },
  bot: { skin: '#D9DEE8', shirt: '#9AA6BD', pants: '#6B778F', hair: '#3A86FF' },
};

const FaceArt: React.FC<{ who: CastId; expr: Expr; talking: boolean; frame: number }> = ({ who, expr, talking, frame }) => {
  const blink = frame % 96 > 90;
  const open = talking ? 6 + Math.abs(Math.sin(frame / 2.3)) * 14 : 0;
  const eye = (left: number) => (
    <div style={{ position: 'absolute', left, top: 40, width: 16, height: blink ? 3 : expr === 'surprised' ? 22 : 16, borderRadius: 8, background: who === 'bot' ? '#7CF5FF' : '#1A1210' }} />
  );
  return (
    <div style={{ position: 'absolute', inset: who === 'bot' ? 10 : 0, background: who === 'bot' ? '#151A2B' : 'transparent', borderRadius: 8 }}>
      {eye(who === 'bot' ? 22 : 28)}
      {eye(who === 'bot' ? 62 : 72)}
      {who !== 'bot' && <div style={{ position: 'absolute', left: 18, top: 64, width: 14, height: 8, borderRadius: 4, background: 'rgba(255,120,120,0.5)' }} />}
      {who !== 'bot' && <div style={{ position: 'absolute', left: 84, top: 64, width: 14, height: 8, borderRadius: 4, background: 'rgba(255,120,120,0.5)' }} />}
      <div
        style={{
          position: 'absolute',
          left: who === 'bot' ? 34 : 44,
          top: who === 'bot' ? 62 : 74,
          width: who === 'bot' ? 32 : 28,
          height: open || (expr === 'worried' ? 6 : 10),
          borderRadius: open ? 10 : expr === 'worried' ? '10px 10px 0 0' : '0 0 14px 14px',
          background: who === 'bot' ? '#7CF5FF' : '#5A1E1E',
        }}
      />
    </div>
  );
};

const Blocky: React.FC<{ who: CastId; expr: Expr; talking: boolean; seed: number; wave: boolean }> = ({ who, expr, talking, seed, wave }) => {
  const frame = useCurrentFrame();
  const t = frame + seed * 17;
  const c = LOOK[who];
  const bot = who === 'bot';
  const bounce = talking ? Math.abs(Math.sin(t / 5)) * 10 : expr === 'happy' ? Math.abs(Math.sin(t / 7)) * 14 : 0;
  const armSwing = talking ? 30 + Math.sin(t / 4) * 25 : 0;
  const leftArm = wave ? -150 + Math.sin(t / 3) * 25 : expr === 'happy' ? -140 : expr === 'surprised' ? -100 : 6;
  const rightArm = expr === 'worried' ? 150 : expr === 'surprised' ? 100 : expr === 'happy' ? 140 : armSwing;
  const headTilt = talking ? Math.sin(t / 6) * 6 : expr === 'worried' ? 8 : 0;
  return (
    <Pivot y={bounce}>
      {/* legs */}
      <Box w={30} h={70} d={30} x={-20} color={c.pants} />
      <Box w={30} h={70} d={30} x={20} color={c.pants} />
      {/* body */}
      <Box w={92} h={90} d={52} y={70} color={c.shirt} front={bot ? <div style={{ position: 'absolute', left: 34, top: 28, width: 24, height: 24, borderRadius: 12, background: '#7CF5FF' }} /> : undefined} />
      {/* arms pivot at shoulders */}
      <Pivot x={-58} y={152} rz={leftArm}>
        <Box w={24} h={74} d={26} hang color={c.shirt} />
        <Box w={22} h={20} d={22} y={-74} hang color={c.skin} />
      </Pivot>
      <Pivot x={58} y={152} rz={rightArm}>
        <Box w={24} h={74} d={26} hang color={c.shirt} />
        <Box w={22} h={20} d={22} y={-74} hang color={c.skin} />
      </Pivot>
      {/* head */}
      <Pivot y={162} rz={headTilt}>
        <Box w={116} h={110} d={100} color={c.skin} front={<FaceArt who={who} expr={expr} talking={talking} frame={t} />} />
        {bot ? (
          <>
            <Box w={8} h={36} d={8} y={110} color="#6B778F" />
            <Box w={22} h={22} d={22} y={144} color={c.hair} />
          </>
        ) : (
          <>
            <Box w={122} h={26} d={106} y={104} color={c.hair} />
            <Box w={122} h={50} d={20} y={58} z={-46} color={c.hair} />
            {who === 'meera' && <Box w={36} h={26} d={26} x={56} y={120} color="#FFD23F" />}
          </>
        )}
      </Pivot>
    </Pivot>
  );
};

const SKY: Record<Setting, [string, string]> = {
  park: ['#7EC8FF', '#CFEFFF'],
  classroom: ['#F6E7C8', '#FFF6E2'],
  home: ['#F4D9C6', '#FFF1E6'],
  city: ['#FFB38A', '#FFE3C2'],
  space: ['#0B0F2E', '#27306B'],
};
const GROUND: Record<Setting, [string, string]> = {
  park: ['#7BC96F', '#6AB85F'],
  classroom: ['#C79A6B', '#B98B5D'],
  home: ['#D7B48E', '#C9A57F'],
  city: ['#9AA0AA', '#8C929C'],
  space: ['#8C8FA3', '#7E8196'],
};

/** Set dressing per setting, laid out around the stage. */
const SetPieces: React.FC<{ setting: Setting; seed: number }> = ({ setting, seed }) => {
  const r = (i: number) => rnd(seed * 7 + i);
  if (setting === 'park')
    return (
      <>
        {[-620, -460, 480, 640, -260, 300].map((x, i) => (
          <Pivot key={i} x={x} z={-260 - r(i) * 300}>
            <Box w={34} h={110} d={34} color="#8B5A2B" />
            <Box w={150 + r(i + 9) * 40} h={140} d={150} y={100} color={i % 2 ? '#3FA34D' : '#4CB85A'} />
          </Pivot>
        ))}
        <Pivot x={-700} z={120}>
          <Box w={80} h={40} d={80} color="#F7D774" />
        </Pivot>
      </>
    );
  if (setting === 'city')
    return (
      <>
        {[-760, -560, -360, 360, 560, 760, -160, 160].map((x, i) => (
          <Pivot key={i} x={x} z={-520 - (i % 3) * 80}>
            <Box
              w={170}
              h={260 + r(i) * 320}
              d={150}
              color={['#5C6B8A', '#7A86A8', '#4A5878', '#8B95B5'][i % 4]}
              front={<div style={{ position: 'absolute', inset: 18, backgroundImage: 'linear-gradient(rgba(255,230,150,0.85) 18px, transparent 18px), linear-gradient(90deg, transparent 0 22px, rgba(0,0,0,0.0) 22px)', backgroundSize: '44px 44px', opacity: 0.8 }} />}
            />
          </Pivot>
        ))}
      </>
    );
  if (setting === 'space')
    return (
      <>
        {[-560, 520, -300, 680].map((x, i) => (
          <Pivot key={i} x={x} z={-200 - r(i) * 300}>
            <Box w={90 + r(i) * 80} h={40 + r(i + 3) * 60} d={90} color="#6F7287" />
          </Pivot>
        ))}
        <Pivot x={620} z={-420}>
          <Box w={70} h={170} d={70} color="#E8ECF5" />
          <Box w={40} h={60} d={40} y={170} color="#FF5D5D" />
        </Pivot>
      </>
    );
  if (setting === 'classroom')
    return (
      <>
        <Pivot z={-560}>
          <Box w={760} h={300} d={30} y={120} color="#2E5E4E" front={<div style={{ position: 'absolute', inset: 16, border: '10px solid #8B5A2B' }} />} />
        </Pivot>
        {[-520, 520].map((x, i) => (
          <Pivot key={i} x={x} z={-160}>
            <Box w={160} h={80} d={100} color="#B5835A" />
          </Pivot>
        ))}
      </>
    );
  return (
    <>
      <Pivot x={-560} z={-380}>
        <Box w={300} h={70} d={130} color="#E06C75" />
        <Box w={300} h={90} d={40} y={70} z={-45} color="#C95B64" />
      </Pivot>
      <Pivot x={560} z={-300}>
        <Box w={60} h={200} d={60} color="#8B5A2B" />
        <Box w={130} h={90} d={130} y={200} color="#FFE8A3" />
      </Pivot>
    </>
  );
};

const Bubble: React.FC<{ text: string; vertical: boolean; at: number; tail: number; tint: string }> = ({ text, vertical, at, tail, tint }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - at, fps, config: { damping: 11 } });
  if (frame < at) return null;
  return (
    <div style={{ position: 'relative', transform: `scale(${0.7 + 0.3 * s})`, opacity: s }}>
      <div style={{ background: '#fff', borderRadius: 40, padding: vertical ? '30px 42px' : '24px 40px', fontFamily: ROUND, fontWeight: 800, fontSize: vertical ? 58 : 48, color: '#1E1B2E', textAlign: 'center', lineHeight: 1.15, boxShadow: `0 10px 0 ${tint}`, border: '5px solid #1E1B2E' }}>{text}</div>
      <svg width={64} height={70} viewBox="0 0 64 70" style={{ position: 'absolute', left: tail - 32, top: '100%', marginTop: 4 }}>
        <path d="M 6 0 L 58 0 L 30 66 Z" fill="#fff" stroke="#1E1B2E" strokeWidth={5} strokeLinejoin="round" />
        <rect x={4} y={-8} width={56} height={10} fill="#fff" />
      </svg>
    </div>
  );
};

const World: React.FC<{ scene: RenderScene; index: number }> = ({ scene, index }) => {
  const frame = useCurrentFrame();
  const { width, fps } = useVideoConfig();
  const vertical = width < 1200;
  const setting: Setting = scene.setting ?? 'park';
  const cast = (scene.cast?.length ? scene.cast : ['meera', 'arjun']).slice(0, 3) as CastId[];
  const speaker = cast.includes(scene.speaker as CastId) ? (scene.speaker as CastId) : cast[0];
  const spacing = vertical ? 200 : 250;
  const xs = cast.map((_, i) => (i - (cast.length - 1) / 2) * spacing);
  const spkX = xs[cast.indexOf(speaker)];
  const talkEnd = scene.durationInFrames - 20;
  // camera: push in on the scene start, slow orbit, drift towards the speaker
  const push = spring({ frame, fps, config: { damping: 20 } });
  const orbit = Math.sin((frame + index * 40) / 90) * 14 + (index % 2 ? -8 : 8);
  const focus = interpolate(frame, [0, 30], [0, -spkX * 0.35], clamp);
  const scale = (vertical ? 1.12 : 1.05) * (0.92 + push * 0.08);
  const label = plain(scene.lines.filter((l) => l.trim())[0] ?? '');
  const [sky1, sky2] = SKY[setting];
  const [g1, g2] = GROUND[setting];

  return (
    <AbsoluteFill style={{ background: `linear-gradient(${sky1}, ${sky2})`, overflow: 'hidden' }}>
      {setting === 'space' &&
        Array.from({ length: 50 }, (_, i) => (
          <div key={i} style={{ position: 'absolute', left: `${rnd(i) * 100}%`, top: `${rnd(i + 50) * 55}%`, width: 3 + rnd(i + 9) * 3, height: 3 + rnd(i + 9) * 3, borderRadius: '50%', background: '#fff', opacity: 0.4 + 0.6 * Math.abs(Math.sin((frame + i * 9) / 20)) }} />
        ))}
      {setting === 'park' &&
        [0, 1, 2].map((i) => (
          <div key={i} style={{ position: 'absolute', top: 90 + i * 70, left: ((frame * (0.6 + i * 0.2) + i * 600) % (width + 400)) - 300, width: 240, height: 70, borderRadius: 40, background: 'rgba(255,255,255,0.85)' }} />
        ))}
      {/* the 3D stage */}
      <div style={{ position: 'absolute', inset: 0, perspective: 1500, perspectiveOrigin: '50% 35%' }}>
        <div style={{ ...P3, left: '50%', top: vertical ? '66%' : '70%', transform: `scale(${scale}) rotateX(-14deg) rotateY(${orbit}deg) translateX(${focus}px)` }}>
          {/* ground */}
          <div style={{ position: 'absolute', width: 2600, height: 2000, left: -1300, top: -1000, transform: 'rotateX(90deg)', backgroundImage: `repeating-conic-gradient(${g1} 0 25%, ${g2} 0 50%)`, backgroundSize: '160px 160px' }} />
          <SetPieces setting={setting} seed={index} />
          {cast.map((who, i) => {
            const talking = who === speaker && frame > 6 && frame < talkEnd;
            const turn = who === speaker ? 0 : xs[i] < spkX ? 24 : -24;
            const hop = index === 0 ? interpolate(frame, [i * 6, i * 6 + 14], [180, 0], clamp) : 0;
            return (
              <Pivot key={who} x={xs[i]} y={hop} ry={turn}>
                {/* blob shadow */}
                <div style={{ position: 'absolute', width: 150, height: 110, left: -75, top: -55, borderRadius: '50%', background: 'rgba(0,0,0,0.22)', transform: 'rotateX(90deg) translateZ(1px)' }} />
                <Blocky who={who} expr={who === speaker ? scene.expr ?? 'talk' : 'happy'} talking={talking} seed={i + index} wave={index === 0 && i === 0 && frame < 50} />
              </Pivot>
            );
          })}
        </div>
      </div>
      {label && (
        <div style={{ position: 'absolute', left: '50%', top: vertical ? 170 : 40, transform: `translateX(-50%) scale(${ramp(frame, 2, 10)})`, background: '#1E1B2E', color: '#FFD23F', fontFamily: ROUND, fontWeight: 800, fontSize: vertical ? 46 : 36, padding: '10px 30px', borderRadius: 999, whiteSpace: 'nowrap' }}>{label}</div>
      )}
      {scene.say?.trim() &&
        (() => {
          // approximate screen x of the speaker (ignores the small orbit)
          const sx = width / 2 + (spkX + focus) * scale;
          const bw = vertical ? width - 120 : 1040;
          const bl = vertical ? 60 : Math.min(width - bw - 60, Math.max(60, sx - bw / 2));
          return (
            <div style={{ position: 'absolute', left: bl, width: bw, top: vertical ? 300 : 110 }}>
              <Bubble text={scene.say} vertical={vertical} at={index === 0 ? 22 : 8} tail={Math.min(bw - 50, Math.max(50, sx - bl))} tint={LOOK[speaker].shirt} />
            </div>
          );
        })()}
      <Captions scene={scene} vertical={vertical} bottom={vertical ? 230 : 36} />
    </AbsoluteFill>
  );
};

export const Story3DVideo: React.FC<VideoProps> = (p) => (
  <SceneTrack p={p} bg="#7EC8FF" title={<TitleCard title={p.title} accent="#FF7A59" kicker="3D story" bg="#CFEFFF" ink="#1E1B2E" font={ROUND} />} render={(s, i) => <World scene={s} index={i} />} />
);
