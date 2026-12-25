// Illustrated styles with depth: Isometric Pastel, Flat-Vector Science, Glassmorphism,
// Soft 3D Clay, Claymation Set and Neon Sign.
import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { clamp, f, rnd } from '../kit.tsx';
import { Flat, Lines, iconParts, mainHue, natural, shade, type Hues, type Tones } from './icons.tsx';
import { Full, Svg, bounce, headPath, illustrated, linkBox, mid, smooth, useDefId, type Skin } from './stage.tsx';

const pick = <T,>(a: T[], i: number) => a[((i % a.length) + a.length) % a.length];

// ============================================================ ISOMETRIC PASTEL
// Thick tiles on a 30-degree floor, pictures standing up as extruded cut-outs.
const ISO = [
  { top: '#FFD3C2', l: '#F2A58C', r: '#E48A70', ink: '#C4553A', tones: { a: '#F2785C', b: '#3E8E8C', c: '#FFC14D', d: '#3B3560', w: '#FFF6EC' } },
  { top: '#C9E8DF', l: '#8FCBBB', r: '#73B5A4', ink: '#2B7D6B', tones: { a: '#2FA58D', b: '#F2A03D', c: '#F2785C', d: '#2F3A5F', w: '#F4FFFB' } },
  { top: '#D5D3F7', l: '#A7A2E6', r: '#8D87D6', ink: '#5A51B5', tones: { a: '#6F66D9', b: '#F08BA9', c: '#FFC14D', d: '#2F2A5C', w: '#F8F7FF' } },
  { top: '#FFE7AE', l: '#F2C763', r: '#DFAF45', ink: '#A87412', tones: { a: '#E8A21C', b: '#4B7BD1', c: '#E8604C', d: '#4A3A1C', w: '#FFFBEF' } },
];
const ISO_HUE: Hues = { r: '#EE6352', o: '#F2914A', y: '#FFC23C', g: '#3DAF7C', b: '#4C9BE0', p: '#8C7BEA' };
const IsoBlock: React.FC<{ x: number; y: number; r: number; h: number; c: { top: string; l: string; r: string } }> = ({ x, y, r, h, c }) => {
  const k = r * 0.5;
  return (
    <g>
      <path d={`M${x - r} ${y}L${x} ${y + k}V${y + k + h}L${x - r} ${y + h}Z`} fill={c.l} />
      <path d={`M${x + r} ${y}L${x} ${y + k}V${y + k + h}L${x + r} ${y + h}Z`} fill={c.r} />
      <path d={`M${x} ${y - k}L${x + r} ${y}L${x} ${y + k}L${x - r} ${y}Z`} fill={c.top} />
    </g>
  );
};
const isometricSkin: Skin = {
  pale: true,
  Bg: ({ W, H, index }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const drift = frame * 0.35 + index * 90;
    const s = 110;
    return (
      <AbsoluteFill style={{ background: 'linear-gradient(160deg, #EAF1FF 0%, #F6EEFB 55%, #FFEFE6 100%)' }}>
        <Full W={W} H={H}>
          <pattern id={id} width={s * 2} height={s} patternUnits="userSpaceOnUse" patternTransform={`translate(${drift} ${drift / 2})`}>
            <path d={`M0 ${s / 2}L${s} 0L${s * 2} ${s / 2}L${s} ${s}Z`} fill="none" stroke="#B9BEE6" strokeOpacity={0.4} strokeWidth={2} />
          </pattern>
          <rect width={W} height={H} fill={`url(#${id})`} />
          {Array.from({ length: 12 }, (_, i) => {
            const edge = i % 2 ? W - rnd(i + 2) * W * 0.045 : rnd(i + 5) * W * 0.045;
            const y = H * (0.12 + rnd(i * 3 + index + 9) * 0.86);
            const hh = 30 + rnd(i * 7) * 90;
            const up = smooth(frame - i * 2, 22);
            return <g key={i} opacity={0.75}><IsoBlock x={edge} y={y - hh * up} r={34 + rnd(i) * 26} h={hh * up} c={pick(ISO, i + index + 4)} /></g>;
          })}
        </Full>
      </AbsoluteFill>
    );
  },
  Art: ({ name, size, at, i, big }) => {
    const frame = useCurrentFrame();
    const c = pick(ISO, i);
    const t = frame - at;
    const drop = 1 - bounce(t - 5, 16);
    const bob = Math.sin((frame + i * 20) / 22) * 1.2;
    const tones = natural(name, ISO_HUE, c.tones);
    const side: Tones = { a: shade(tones.a), b: shade(tones.b), c: shade(tones.c), d: '#25214A', w: c.l };
    // the picture stands on the tile, sheared 30 degrees, with stacked copies behind it as thickness
    const m = (dx: number) => `translate(${24 + dx} ${15 - dx * 0.5 - drop * 60 + bob}) matrix(0.56 0.29 0 0.62 0 0)`;
    const depth = big ? 9 : 7;
    return (
      <Svg size={size} pad={0}>
        <IsoBlock x={50} y={66} r={46} h={12} c={c} />
        <ellipse cx={52} cy={70} rx={24} ry={10} fill={c.r} opacity={0.5 * Math.min(1, Math.max(0, t / 14))} />
        <g opacity={t < 4 ? 0 : 1}>
          {Array.from({ length: depth }, (_, k) => <g key={k} transform={m(depth - k)}><Flat name={name} tones={side} outline={{ color: side.a, width: 1 }} /></g>)}
          <g transform={m(0)}><Flat name={name} tones={tones} /></g>
        </g>
      </Svg>
    );
  },
  Panel: ({ w, h, i, kind, children }) => {
    if (kind === 'item') return <>{children}</>;
    const c = pick(ISO, i);
    return (
      <>
        <Full W={w} H={h}>
          <path d={`M0 ${h}l18 14H${w + 18}L${w} ${h}Z`} fill={c.l} />
          <path d={`M${w} 0l18 14V${h + 14}L${w} ${h}Z`} fill={c.r} />
          <rect width={w} height={h} fill="#fff" />
          <rect width={14} height={h} fill={c.l} />
        </Full>
        {children}
      </>
    );
  },
  Link: (l) => {
    const frame = useCurrentFrame();
    const p = smooth(frame - l.at, 14);
    return (
      <Full W={1} H={1}>
        <line x1={l.x1} y1={l.y1} x2={l.x1 + (l.x2 - l.x1) * p} y2={l.y1 + (l.y2 - l.y1) * p} stroke="#8D87D6" strokeWidth={8} strokeLinecap="round" strokeDasharray="2 18" strokeDashoffset={-frame * 0.8} />
        {l.arrow && p > 0.9 && <path d={headPath(l, 24)} fill="none" stroke="#5A51B5" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />}
      </Full>
    );
  },
  head: { font: f(`'Baloo Two'`), color: '#2F2A5C', weight: 800, lineHeight: 1.05, cw: 0.52 },
  label: { font: f(`'Baloo Two'`), color: '#2F2A5C', weight: 600, lineHeight: 1.12, cw: 0.5 },
  number: { font: f(`'Baloo Two'`), color: '#F2785C', weight: 800, shadow: '3px 2px 0 #C4553A, 6px 4px 0 #C4553A, 9px 6px 0 #C4553A', cw: 0.58 },
  tag: { fontFamily: f(`'Baloo Two'`), fontWeight: 800, color: '#fff', background: '#6F66D9', padding: '5px 24px', borderRadius: 8 },
  mark: { color: '#D9573A' },
  enter: (t) => ({ transform: `translateY(${(1 - bounce(t, 16, 1.2)) * 90}px)`, opacity: Math.min(1, t / 6) }),
  camera: (t, i) => `translate(${interpolate(t, [0, 1], i % 2 ? [-12, 12] : [12, -12])}px, ${interpolate(t, [0, 1], [6, -6])}px)`,
  Wipe: ({ p, W, H, dir }) => {
    // floor tiles flip up across the frame
    const s = 240;
    const cols = Math.ceil(W / s) + 2;
    const rows = Math.ceil(H / (s / 2)) + 2;
    return (
      <Full W={W} H={H}>
        {Array.from({ length: cols * rows }, (_, k) => {
          const c = k % cols;
          const r = Math.floor(k / cols);
          const d = (c / cols + r / rows) / 2;
          const q = Math.max(0, Math.min(1, p * 2 - (dir === 'in' ? d : 1 - d)));
          if (!q) return null;
          const x = c * s + (r % 2 ? s / 2 : 0) - s / 2;
          const y = (r * s) / 2 - s / 4;
          const a = (s / 2 + 2) * q;
          return <path key={k} d={`M${x} ${y - a / 2 - 1}L${x + a} ${y}L${x} ${y + a / 2 + 1}L${x - a} ${y}Z`} fill={pick(ISO, c + r * 2).top} />;
        })}
      </Full>
    );
  },
};

// ============================================================ FLAT-VECTOR SCIENCE
// Deep space gradients, discs with crescent shadows, parallax stars, slow pull-back.
const SCI = ['#FF8A5B', '#35C9C1', '#FFD166', '#8F7BFF', '#FF6B8B', '#6BCB77'];
const SCI_DARK = ['#D9613A', '#1E9A9A', '#E3A83B', '#6C57DB', '#D9476C', '#469E57'];
const SCI_HUE: Hues = { r: SCI[4], o: SCI[0], y: SCI[2], g: SCI[5], b: '#4FA8F5', p: SCI[3] };
const SCI_BG = [['#1B1450', '#4A2A86', '#C2507F'], ['#0B2447', '#14507A', '#22A6A1'], ['#1D1147', '#3B2A8C', '#6A5CE0'], ['#2A1140', '#7A2B66', '#F0805E']];
const scienceSkin: Skin = {
  Bg: ({ W, H, index, dur }) => {
    const frame = useCurrentFrame();
    const [a, b, c] = pick(SCI_BG, index);
    const id = useDefId();
    const t = frame / dur;
    const big = Math.max(W, H);
    const right = index % 2 === 0;
    const px = right ? W * 0.97 : W * 0.03;
    const py = H * 1.1;
    const pr = big * 0.19 * (1.12 - 0.12 * t);
    return (
      <AbsoluteFill style={{ background: `linear-gradient(170deg, ${a} 0%, ${b} 62%, ${c} 125%)` }}>
        <Full W={W} H={H}>
          {[0, 1, 2].map((layer) => (
            <g key={layer} transform={`translate(${-t * (14 + layer * 26)} ${-t * (6 + layer * 12)}) scale(${1.06 - t * 0.02 * (layer + 1)})`}>
              {Array.from({ length: 38 }, (_, i) => {
                const r = 1.6 + layer * 1.3 + rnd(i * 3 + layer) * 1.6;
                const tw = 0.45 + 0.5 * Math.abs(Math.sin(frame / 24 + i * 1.7));
                return <circle key={i} cx={rnd(i * 7 + layer * 131 + 1) * W * 1.05} cy={rnd(i * 11 + layer * 57 + 2) * H} r={r} fill="#fff" opacity={tw} />;
              })}
            </g>
          ))}
          <clipPath id={id}><circle cx={px} cy={py} r={pr} /></clipPath>
          <circle cx={px} cy={py} r={pr * 1.16} fill="#fff" opacity={0.05} />
          <circle cx={px} cy={py} r={pr * 1.34} fill="#fff" opacity={0.04} />
          <circle cx={px} cy={py} r={pr} fill={pick(SCI, index + 3)} />
          <g clipPath={`url(#${id})`}>
            {[0.3, 0.55, 0.8].map((q, i) => <circle key={i} cx={px + (right ? -1 : 1) * pr * (0.62 - i * 0.24)} cy={py - pr * (0.42 + ((i * 0.31) % 0.4))} r={pr * (0.16 - i * 0.03)} fill={pick(SCI_DARK, index + 3)} opacity={q} />)}
            <circle cx={px + (right ? -0.34 : 0.34) * pr} cy={py - pr * 0.2} r={pr * 1.12} fill="none" stroke={pick(SCI_DARK, index + 3)} strokeWidth={pr * 0.5} opacity={0.35} />
          </g>
        </Full>
      </AbsoluteFill>
    );
  },
  Art: ({ name, size, at, i, big }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const t = frame - at;
    const hue = mainHue(name);
    const col = hue ? SCI_HUE[hue] : pick(SCI, i);
    const dark = shade(col, 0.82);
    const float = Math.sin((frame + i * 31) / 26) * 2;
    const tones: Tones = { ...natural(name, SCI_HUE, { a: '', b: pick(SCI, i + 2), c: pick(SCI, i + 1), d: '#2A1B5E', w: '#C4E4FA' }), a: '#FFF4E3' };
    if (tones.b === col) tones.b = '#FFD9A8';
    const dim: Tones = { a: '#DCCBE4', b: shade(tones.b, 0.84), c: shade(tones.c, 0.84), d: '#1A1040', w: '#9CC4E0' };
    const k = big ? 0.62 : 0.6;
    return (
      <Svg size={size} pad={6}>
        <circle cx={50} cy={50} r={54 * smooth(t, 18)} fill={col} opacity={0.18} />
        <circle cx={50} cy={50} r={46 * bounce(t, 16, 1.3)} fill={col} />
        <clipPath id={`${id}o`}><circle cx={50} cy={50} r={46} /></clipPath>
        <g clipPath={`url(#${id}o)`}>
          <path d="M0 0H100V100H0ZM88 34a46 46 0 1 1-92 0a46 46 0 1 1 92 0Z" fillRule="evenodd" fill={dark} opacity={Math.min(1, Math.max(0, (t - 8) / 8))} />
        </g>
        {big && [0, 1].map((o) => {
          const a = frame / (38 + o * 17) + o * 2.4;
          return <circle key={o} cx={50 + Math.cos(a) * 52} cy={50 + Math.sin(a) * 52} r={3.4 - o} fill="#fff" />;
        })}
        <clipPath id={`${id}s`}><rect x={52} y={-10} width={70} height={120} transform="rotate(18 50 50)" /></clipPath>
        <g transform={`translate(${50 - 50 * k} ${50 - 50 * k + float}) scale(${k * Math.max(0.01, bounce(t - 5, 16))})`}>
          <Flat name={name} tones={tones} />
          <g clipPath={`url(#${id}s)`}><Flat name={name} tones={dim} /></g>
        </g>
      </Svg>
    );
  },
  Panel: ({ h, i, kind, children }) =>
    kind === 'item' ? <>{children}</> : (
      <div style={{ position: 'absolute', inset: 0, borderRadius: h / 2, background: 'rgba(16,8,52,0.55)' }}>
        <div style={{ position: 'absolute', left: -14, top: h / 2 - 14, width: 28, height: 28, borderRadius: 14, background: pick(SCI, i) }} />
        {children}
      </div>
    ),
  Link: (l) => {
    const frame = useCurrentFrame();
    const p = smooth(frame - l.at, 16);
    const m = mid(l);
    const vertical = Math.abs(l.x2 - l.x1) < 4;
    const q = l.arrow && !vertical ? { x: m.x, y: m.y - 46 } : m;
    const run = ((frame - l.at) % 40) / 40;
    const pt = (u: number) => ({ x: (1 - u) ** 2 * l.x1 + 2 * u * (1 - u) * q.x + u * u * l.x2, y: (1 - u) ** 2 * l.y1 + 2 * u * (1 - u) * q.y + u * u * l.y2 });
    const dot = pt(run);
    return (
      <Full W={1} H={1}>
        <path d={`M${l.x1} ${l.y1}Q${q.x} ${q.y} ${l.x2} ${l.y2}`} fill="none" stroke="#fff" strokeOpacity={0.6 * p} strokeWidth={4} strokeDasharray="3 13" strokeLinecap="round" />
        <circle cx={dot.x} cy={dot.y} r={8} fill="#FFD166" opacity={p} />
      </Full>
    );
  },
  head: { font: f('Poppins'), color: '#FFFFFF', weight: 800, lineHeight: 1.1, cw: 0.58 },
  label: { font: f('Poppins'), color: '#FFFFFF', weight: 700, lineHeight: 1.18, cw: 0.57 },
  number: { font: f('Poppins'), color: '#FFD166', weight: 800, cw: 0.64 },
  tag: { fontFamily: f('Poppins'), fontWeight: 700, color: '#1B1450', background: '#FFD166', padding: '6px 24px', borderRadius: 40 },
  mark: { color: '#FFD166' },
  enter: (t) => ({ transform: `scale(${0.7 + 0.3 * bounce(t, 16, 1.4)})`, opacity: Math.min(1, t / 6) }),
  camera: (t) => `scale(${1.045 - 0.045 * smooth(t, 1)})`,
  Wipe: ({ p, W, H, index }) => {
    const r = Math.hypot(W, H) / 2;
    // rings closing in on the centre
    return (
      <Full W={W} H={H}>
        {[0, 1, 2].map((i) => {
          const q = Math.max(0, Math.min(1, p * 1.5 - i * 0.25));
          return <circle key={i} cx={W / 2} cy={H / 2} r={r * (1 - q / 2) + 4} fill="none" stroke={i === 2 ? pick(SCI_BG, index)[1] : pick(SCI, index + i)} strokeWidth={r * q + (q ? 8 : 0)} />;
        })}
      </Full>
    );
  },
};

// ============================================================ GLASSMORPHISM
const GLASS = ['#7C5CFF', '#FF6FB1', '#22C3E6', '#FFB347'];
const GLASS_HUE: Hues = { r: '#FF5C7A', o: '#FF9A4D', y: '#FFC93D', g: '#3DDC97', b: '#35B6FF', p: '#8E6BFF' };
const glassCard: React.CSSProperties = {
  background: 'linear-gradient(135deg, rgba(255,255,255,0.36), rgba(255,255,255,0.12) 60%, rgba(255,255,255,0.2))',
  border: '1.5px solid rgba(255,255,255,0.5)',
  boxShadow: '0 24px 60px rgba(28,14,84,0.28), inset 0 1px 0 rgba(255,255,255,0.7)', overflow: 'hidden',
};
/** Drifting colour behind the glass. `frosted` draws the same scene out of focus, for use inside a panel. */
const Backdrop: React.FC<{ W: number; H: number; index: number; frosted?: boolean }> = ({ W, H, index, frosted }) => {
  const frame = useCurrentFrame();
  const m = Math.max(W, H);
  const blobs = [['#6A3DF0', 0.12, 0.2, 0.42], ['#FF5FA2', 0.86, 0.24, 0.34], ['#12B5E5', 0.72, 0.88, 0.44], ['#FF9F45', 0.2, 0.92, 0.3], ['#3E7BFF', 0.5, 0.5, 0.26]] as const;
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(135deg, #4527A8, #2B4FC9)' }}>
      {blobs.map(([c, x, y, r], i) => {
        const a = frame / 60 + i * 1.8 + index;
        const s = m * r;
        return <div key={i} style={{ position: 'absolute', left: x * W - s / 2 + Math.cos(a) * 70, top: y * H - s / 2 + Math.sin(a * 0.8) * 60, width: s, height: s, borderRadius: '50%', background: frosted ? `radial-gradient(circle, ${c} 20%, ${c}99 45%, ${c}00 71%)` : `radial-gradient(circle at 35% 30%, ${c}, ${c}cc 52%, ${c}00 72%)` }} />;
      })}
      {/* spheres that slide behind the panels and go soft there */}
      {[0, 1, 2, 3].map((i) => {
        const s = 110 + rnd(i + 4) * 150;
        const g = frosted ? s * 0.22 : 0;
        const left = (i % 2 ? W * (0.97 - rnd(i * 5 + index + 2) * 0.07) : W * (0.03 + rnd(i * 5 + index + 2) * 0.07)) - s / 2;
        const top = H * ((i < 2 ? 0.3 : 0.62) + rnd(i * 9 + index + 3) * 0.14) + Math.sin(frame / 34 + i) * 26;
        return <div key={i} style={{ position: 'absolute', left: left - g, top: top - g, width: s + g * 2, height: s + g * 2, borderRadius: '50%', background: frosted ? `radial-gradient(circle, ${pick(GLASS, i)}ee 20%, ${pick(GLASS, i + 1)}88 48%, ${pick(GLASS, i + 1)}00 71%)` : `radial-gradient(circle at 32% 26%, #fff, ${pick(GLASS, i)} 34%, ${pick(GLASS, i + 1)} 100%)` }} />;
      })}
    </AbsoluteFill>
  );
};
const glassSkin: Skin = {
  Bg: Backdrop,
  Art: ({ name, size, at, i, big, solo }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const t = frame - at;
    const hue = mainHue(name);
    const c = hue ? GLASS_HUE[hue] : pick(GLASS, i);
    const tones: Tones = { a: `url(#${id})`, b: '#FFFFFFB0', c: '#FFE08A', d: 'rgba(38,20,104,0.88)', w: '#FFFFFF' };
    const box = size * (big ? 0.96 : 0.92);
    return (
      <div style={{ width: size, height: size, display: 'grid', placeItems: 'center', transform: `translateY(${Math.sin((frame + i * 25) / 28) * (big ? 9 : 4)}px)` }}>
        <div style={{ ...glassCard, position: 'relative', width: box, height: box, borderRadius: box * 0.24, display: 'grid', placeItems: 'center', background: `linear-gradient(145deg, rgba(255,255,255,0.55), ${c}55 70%)${solo ? ', linear-gradient(135deg, #6E5BEAee, #4A6BE6ee)' : ''}` }}>
          <div style={{ transform: `scale(${bounce(t - 4, 16)})` }}>
            <Svg size={box * 0.66}>
              <defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="100"><stop offset="0.05" stopColor="#fff" /><stop offset="1" stopColor={c} /></linearGradient></defs>
              <Flat name={name} tones={tones} />
            </Svg>
          </div>
          <div style={{ position: 'absolute', top: '-30%', bottom: '-30%', left: `${interpolate(t, [10, 34], [-60, 140], clamp)}%`, width: '26%', background: 'rgba(255,255,255,0.45)', filter: 'blur(10px)', transform: 'rotate(20deg)' }} />
        </div>
      </div>
    );
  },
  Panel: ({ x, y, index, children }) => {
    const { width: W, height: H } = useVideoConfig();
    return (
      <div style={{ ...glassCard, position: 'absolute', inset: 0, borderRadius: 34, background: 'none' }}>
        <div style={{ position: 'absolute', left: -x, top: -y, width: W, height: H }}><Backdrop W={W} H={H} index={index} frosted /></div>
        <AbsoluteFill style={{ background: glassCard.background }} />
        {children}
      </div>
    );
  },
  Link: (l) => {
    const frame = useCurrentFrame();
    const p = smooth(frame - l.at, 14);
    return (
      <Full W={1} H={1}>
        <line x1={l.x1} y1={l.y1} x2={l.x1 + (l.x2 - l.x1) * p} y2={l.y1 + (l.y2 - l.y1) * p} stroke="#fff" strokeOpacity={0.85} strokeWidth={5} strokeLinecap="round" />
        {l.arrow && p > 0.9 ? <path d={headPath(l, 20)} fill="none" stroke="#fff" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" /> : <circle cx={l.x1 + (l.x2 - l.x1) * p} cy={l.y1 + (l.y2 - l.y1) * p} r={9} fill="#fff" />}
      </Full>
    );
  },
  head: { font: f('Inter'), color: '#FFFFFF', weight: 800, lineHeight: 1.08, spacing: -1.5, shadow: '0 4px 30px rgba(28,14,84,0.45)', cw: 0.6 },
  label: { font: f('Inter'), color: '#FFFFFF', weight: 700, lineHeight: 1.2, shadow: '0 2px 12px rgba(28,14,84,0.45)', cw: 0.57 },
  number: { font: f('Inter'), color: '#FFFFFF', weight: 800, spacing: -4, shadow: '0 10px 50px rgba(28,14,84,0.5)', cw: 0.66 },
  tag: { fontFamily: f('Inter'), fontWeight: 700, color: '#fff', padding: '8px 26px', borderRadius: 40, background: 'rgba(255,255,255,0.22)', border: '1.5px solid rgba(255,255,255,0.5)' },
  mark: { color: '#FFE08A' },
  enter: (t, i) => ({ ...(t < 18 ? { transform: `translateY(${(1 - smooth(t, 18)) * 70}px) rotate(${(1 - smooth(t, 18)) * (i % 2 ? -3 : 3)}deg)` } : null), ...(t < 8 ? { opacity: t / 8 } : null) }),
  Wipe: ({ p, W, H }) => <AbsoluteFill style={{ width: W, height: H, background: `rgba(106,78,232,${p})` }} />,
};

// ============================================================ CLAY (shared material)
/** Rounded lighting for a clay-like surface, from the shape's own outline. */
const ClayFilter: React.FC<{ id: string; soft: number; rough?: number; seed?: number; shine?: number; /** for parts of a picture; a straight stem has no width for a percentage region */ icon?: boolean }> = ({ id, soft, rough = 0, seed = 1, shine = 0.55, icon }) => (
  <filter id={id} {...(icon ? { filterUnits: 'userSpaceOnUse' as const, x: -14, y: -14, width: 128, height: 128 } : { x: '-25%', y: '-25%', width: '150%', height: '150%' })} colorInterpolationFilters="sRGB">
    {rough > 0 && <feTurbulence type="fractalNoise" baseFrequency={0.035} numOctaves={2} seed={seed} result="n" />}
    {rough > 0 ? <feDisplacementMap in="SourceGraphic" in2="n" scale={rough} result="g" /> : <feOffset in="SourceGraphic" result="g" />}
    <feGaussianBlur in="g" stdDeviation={soft} result="b" />
    <feDiffuseLighting in="b" surfaceScale={soft * 1.15} diffuseConstant={1.08} lightingColor="#fff" result="d"><feDistantLight azimuth={235} elevation={54} /></feDiffuseLighting>
    <feComposite in="d" in2="g" operator="in" result="dl" />
    <feBlend in="g" in2="dl" mode="multiply" result="lit" />
    <feSpecularLighting in="b" surfaceScale={soft} specularConstant={shine} specularExponent={18} lightingColor="#fff" result="s"><feDistantLight azimuth={235} elevation={48} /></feSpecularLighting>
    <feComposite in="s" in2="g" operator="in" result="sp" />
    <feComposite in="lit" in2="sp" operator="arithmetic" k2={1} k3={0.7} result="o" />
    <feComposite in="o" in2="g" operator="in" />
  </filter>
);
const ClayIcon: React.FC<{ name: Parameters<typeof iconParts>[0]; tones: Tones; filter: string }> = ({ name, tones, filter }) => (
  <>
    {/* each piece is lit on its own, so it reads as a separate lump pressed onto the one below */}
    {iconParts(name).map((q, i) => (
      <g key={i} filter={filter}>
        <path d={q.d} fill={q.s ? 'none' : tones[q.t]} stroke={tones[q.t]} strokeWidth={q.s ? q.s + 3 : 4} strokeLinecap="round" strokeLinejoin="round" />
      </g>
    ))}
  </>
);

// ============================================================ SOFT 3D CLAY
const PUFF = [
  { bg: ['#FFE0EC', '#FFC4DA'], tones: { a: '#FF7FA8', b: '#7FC8FF', c: '#FFD36B', d: '#6A5B9A', w: '#FFFFFF' } },
  { bg: ['#DDF0FF', '#BFE0FF'], tones: { a: '#5FB2FF', b: '#FFC46B', c: '#FF8FB0', d: '#4C5F96', w: '#FFFFFF' } },
  { bg: ['#E2F7E6', '#C2ECCB'], tones: { a: '#62CF8D', b: '#FFD36B', c: '#FF9A7A', d: '#3F7A63', w: '#FFFFFF' } },
  { bg: ['#ECE4FF', '#D4C6FF'], tones: { a: '#A78BFA', b: '#FF9FC2', c: '#FFD36B', d: '#5A4A98', w: '#FFFFFF' } },
];
const PUFF_HUE: Hues = { r: '#FF7285', o: '#FFA463', y: '#FFD04F', g: '#62CF8D', b: '#5FB2FF', p: '#A78BFA' };
const clay3dSkin: Skin = {
  pale: true,
  Bg: ({ W, H, index }) => {
    const frame = useCurrentFrame();
    const p = pick(PUFF, index);
    return (
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 30%, #fff 0%, ${p.bg[0]} 45%, ${p.bg[1]} 100%)` }}>
        {Array.from({ length: 7 }, (_, i) => {
          const s = 70 + rnd(i + 11) * 140;
          const c = pick([p.tones.a, p.tones.b, p.tones.c], i);
          const x = i % 2 ? W - s * (0.4 + rnd(i) * 0.2) : s * (rnd(i * 3) * 0.2 - 0.6);
          return <div key={i} style={{ position: 'absolute', left: x, top: H * ((i + 0.3) / 7) + Math.sin(frame / 30 + i * 2) * 18, width: s, height: s, borderRadius: '50%', opacity: 0.8, background: c, boxShadow: `inset ${-s * 0.12}px ${-s * 0.14}px ${s * 0.28}px rgba(60,20,90,0.24), inset ${s * 0.1}px ${s * 0.1}px ${s * 0.22}px rgba(255,255,255,0.65), 0 ${s * 0.16}px ${s * 0.3}px rgba(90,60,140,0.2)` }} />;
        })}
      </AbsoluteFill>
    );
  },
  Art: ({ name, size, at, i, big }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const t = frame - at;
    const s = bounce(t - 3, 20, 2.6);
    const squash = 1 + Math.sin(Math.max(0, t - 8) / 3) * 0.1 * Math.exp(-Math.max(0, t - 8) / 8);
    const lift = Math.sin((frame + i * 23) / 20) * (big ? 2.4 : 1.6);
    return (
      <Svg size={size} pad={10}>
        <defs><ClayFilter id={id} soft={3.2} icon /></defs>
        <ellipse cx={50} cy={103} rx={32 - lift} ry={5} fill="#5B3F8C" opacity={0.2 * Math.min(1, s)} />
        <g transform={`translate(50 ${50 + lift}) rotate(${Math.sin((frame + i * 40) / 34) * 4}) scale(${Math.max(0.01, s) * squash * 0.94} ${Math.max(0.01, s) * (2 - squash) * 0.94}) translate(-50 -50)`}>
          <ClayIcon name={name} tones={natural(name, PUFF_HUE, pick(PUFF, i).tones)} filter={`url(#${id})`} />
        </g>
      </Svg>
    );
  },
  Panel: ({ h, i, kind, children }) => (
    <div style={{ position: 'absolute', inset: 0, borderRadius: Math.min(60, h * 0.4), background: '#FFFFFF', boxShadow: `inset -8px -12px 24px ${pick(PUFF, i).tones.a}44, inset 8px 8px 18px #fff, 0 22px 44px rgba(100,70,150,0.2)` }}>
      {kind === 'text' && <div style={{ position: 'absolute', left: -16, top: h / 2 - 24, width: 48, height: 48, borderRadius: 24, background: pick(PUFF, i).tones.a, boxShadow: 'inset -6px -7px 12px rgba(60,20,90,0.25), inset 5px 5px 10px rgba(255,255,255,0.6), 0 6px 12px rgba(100,70,150,0.25)' }} />}
      {children}
    </div>
  ),
  Link: (l) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const p = bounce(frame - l.at, 14, 1.2);
    return (
      <Full W={1} H={1}>
        <defs><filter id={id} filterUnits="userSpaceOnUse" {...linkBox(l)}><feGaussianBlur in="SourceAlpha" stdDeviation={5} result="b" /><feSpecularLighting in="b" surfaceScale={5} specularConstant={0.6} specularExponent={12} lightingColor="#fff" result="s"><feDistantLight azimuth={235} elevation={50} /></feSpecularLighting><feComposite in="s" in2="SourceAlpha" operator="in" result="q" /><feComposite in="SourceGraphic" in2="q" operator="arithmetic" k2={1} k3={0.7} /></filter></defs>
        <g filter={`url(#${id})`}>
          <path d={`M${l.x1} ${l.y1}L${l.x1 + (l.x2 - l.x1) * p} ${l.y1 + (l.y2 - l.y1) * p + 0.1}`} stroke="#FFB84D" strokeWidth={20} strokeLinecap="round" fill="none" />
          {l.arrow && p > 0.85 && <path d={headPath(l, 30)} fill="none" stroke="#FFB84D" strokeWidth={20} strokeLinecap="round" strokeLinejoin="round" />}
        </g>
      </Full>
    );
  },
  head: { font: f(`'Baloo Two'`), color: '#4A3B82', weight: 800, lineHeight: 1.04, shadow: '0 3px 0 #fff, 0 8px 18px rgba(100,70,150,0.25)', cw: 0.52 },
  label: { font: f(`'Baloo Two'`), color: '#4A3B82', weight: 600, lineHeight: 1.12, cw: 0.5 },
  number: { font: f(`'Baloo Two'`), color: '#FF6F9C', weight: 800, shadow: '0 -3px 0 #FFB3CB, 0 5px 0 #D94F80, 0 18px 26px rgba(200,60,120,0.35)', cw: 0.58 },
  tag: { fontFamily: f(`'Baloo Two'`), fontWeight: 800, color: '#fff', background: '#A78BFA', padding: '5px 26px', borderRadius: 40, boxShadow: 'inset -3px -5px 9px rgba(60,20,120,0.3), inset 3px 3px 7px rgba(255,255,255,0.5)' },
  mark: { color: '#E8508A' },
  enter: (t) => ({ transform: `scale(${0.4 + 0.6 * bounce(t, 20, 2.4)})`, opacity: Math.min(1, t / 5) }),
  Wipe: ({ p, W, H, index }) => {
    const r = Math.hypot(W, H);
    return (
      <Full W={W} H={H}>
        {Array.from({ length: 9 }, (_, i) => (
          <circle key={i} cx={W * ((i % 3) / 2)} cy={H * (Math.floor(i / 3) / 2)} r={r * 0.36 * Math.max(0, Math.min(1, p * 1.7 - (i % 4) * 0.2))} fill={pick(PUFF, index + (i % 3)).tones.a} />
        ))}
      </Full>
    );
  },
};

// ============================================================ CLAYMATION SET
// Waxy plasticine on a tabletop set, filmed at twelve drawings a second.
const PLAST = [
  { sky: '#7CC3D9', hill: '#6BA547', hill2: '#4F8A3A', tones: { a: '#E2472F', b: '#F2B01E', c: '#3E7FC1', d: '#3A2A22', w: '#F7EBD5' } },
  { sky: '#F2C46D', hill: '#C9693B', hill2: '#A64E2B', tones: { a: '#3E7FC1', b: '#E2472F', c: '#F2B01E', d: '#33261F', w: '#F7EBD5' } },
  { sky: '#B7A3D6', hill: '#4E9E8F', hill2: '#387B72', tones: { a: '#F2A01E', b: '#5B9E3D', c: '#E2472F', d: '#33261F', w: '#F7EBD5' } },
  { sky: '#F0A58F', hill: '#D9B25A', hill2: '#B98F3C', tones: { a: '#4E9E48', b: '#8A55B5', c: '#F2B01E', d: '#33261F', w: '#F7EBD5' } },
];
const PLAST_HUE: Hues = { r: '#E2472F', o: '#E8792B', y: '#F2B01E', g: '#4E9E48', b: '#3E7FC1', p: '#8A55B5' };
/** Fingerprint ridges pressed into the clay. */
const Prints: React.FC<{ seed: number }> = ({ seed }) => (
  <g opacity={0.2} fill="none" stroke="#000" strokeWidth={0.7}>
    {[0, 1].map((k) => {
      const x = 28 + rnd(seed + k * 7) * 44;
      const y = 28 + rnd(seed + k * 13 + 3) * 44;
      return <g key={k} transform={`rotate(${rnd(seed + k) * 180} ${x} ${y})`}>{[2, 4, 6, 8].map((r) => <path key={r} d={`M${x - r} ${y + 4}a${r} ${r * 1.4} 0 0 1 ${2 * r} 0`} />)}</g>;
    })}
  </g>
);
const claymationSkin: Skin = {
  hold: 2.5,
  Bg: ({ W, H, index }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const p = pick(PLAST, index);
    const seed = 3 + (Math.floor(frame / 5) % 3);
    const table = H * 0.86;
    return (
      <AbsoluteFill style={{ background: p.sky }}>
        <Full W={W} H={H}>
          <defs>
            <filter id={id} x="-5%" y="-10%" width="110%" height="120%">
              <feTurbulence type="fractalNoise" baseFrequency={0.012} numOctaves={2} seed={seed} result="n" />
              <feDisplacementMap in="SourceGraphic" in2="n" scale={16} result="g" />
              <feGaussianBlur in="g" stdDeviation={12} result="b" />
              <feSpecularLighting in="b" surfaceScale={9} specularConstant={0.45} specularExponent={14} lightingColor="#fff" result="s"><feDistantLight azimuth={240} elevation={48} /></feSpecularLighting>
              <feComposite in="s" in2="g" operator="in" result="q" />
              <feComposite in="g" in2="q" operator="arithmetic" k2={1} k3={0.5} />
            </filter>
          </defs>
          <g filter={`url(#${id})`}>
            <path d={`M${W * 0.08} ${H * 0.2}q30 -50 80 -20q60 -40 90 20q50 10 20 44h-190q-40 -20 0 -44Z`} fill="#F7EBD5" />
            <path d={`M${W * 0.78} ${H * 0.12}q30 -50 80 -20q60 -40 90 20q50 10 20 44h-190q-40 -20 0 -44Z`} fill="#F7EBD5" />
          </g>
          <path filter={`url(#${id})`} d={`M-40 ${H * 0.72}Q${W * 0.22} ${H * 0.54} ${W * 0.5} ${H * 0.7}T${W + 40} ${H * 0.62}V${H + 40}H-40Z`} fill={p.hill2} />
          <path filter={`url(#${id})`} d={`M-40 ${H * 0.82}Q${W * 0.3} ${H * 0.7} ${W * 0.62} ${H * 0.8}T${W + 40} ${H * 0.76}V${H + 40}H-40Z`} fill={p.hill} />
          <rect y={table} width={W} height={H - table} fill="#A9713F" />
          {Array.from({ length: 5 }, (_, i) => <path key={i} d={`M0 ${table + 8 + i * (H - table) * 0.22}q${W / 4} ${10 - i * 3} ${W / 2} 0t${W / 2} 0`} stroke="#7E4F27" strokeWidth={3} fill="none" opacity={0.5} />)}
          <rect y={table} width={W} height={9} fill="#D09A62" />
        </Full>
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 45% 35%, rgba(255,244,214,0.35), transparent 50%, rgba(30,14,6,0.4) 105%)' }} />
      </AbsoluteFill>
    );
  },
  Art: ({ name, size, at, i, big }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const t = frame - at;
    const seed = 1 + ((Math.floor(frame / 2.5) + i) % 4);
    // rolls up from a ball of clay
    const grow = smooth(t, 14);
    const tones = natural(name, PLAST_HUE, pick(PLAST, i).tones);
    const clip = useDefId();
    return (
      <Svg size={size} pad={9}>
        <defs>
          <ClayFilter id={id} soft={2.1} rough={big ? 4 : 4.6} seed={seed} shine={0.4} icon />
          <clipPath id={clip}>{iconParts(name).filter((q) => !q.s).map((q, k) => <path key={k} d={q.d} />)}</clipPath>
        </defs>
        <ellipse cx={54} cy={101} rx={38 * grow} ry={5} fill="#2A1408" opacity={0.3} />
        {grow < 0.75 && <circle cx={50} cy={60} r={30 - grow * 18} fill={tones.a} filter={`url(#${id})`} />}
        {grow > 0.35 && (
          <g transform={`translate(50 98) rotate(${(rnd(Math.floor(frame / 5) + i) - 0.5) * 2}) scale(${0.4 + grow * 0.56} ${0.3 + grow * 0.66}) translate(-50 -98)`}>
            <ClayIcon name={name} tones={tones} filter={`url(#${id})`} />
            <g clipPath={`url(#${clip})`}><Prints seed={i * 5 + 2} /></g>
          </g>
        )}
      </Svg>
    );
  },
  Panel: ({ w, h, i, children }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const seed = 2 + ((Math.floor(frame / 5) + i) % 3);
    return (
      <>
        <Full W={w} H={h}>
          <defs>
            <filter id={id} x="-8%" y="-12%" width="116%" height="130%">
              <feTurbulence type="fractalNoise" baseFrequency={0.018} numOctaves={2} seed={seed} result="n" />
              <feDisplacementMap in="SourceGraphic" in2="n" scale={13} result="g" />
              <feGaussianBlur in="g" stdDeviation={7} result="b" />
              <feSpecularLighting in="b" surfaceScale={7} specularConstant={0.5} specularExponent={16} lightingColor="#fff" result="s"><feDistantLight azimuth={235} elevation={46} /></feSpecularLighting>
              <feComposite in="s" in2="g" operator="in" result="q" />
              <feComposite in="g" in2="q" operator="arithmetic" k2={1} k3={0.42} />
            </filter>
          </defs>
          <rect x={10} y={16} width={w} height={h} rx={34} fill="#1E0D05" opacity={0.28} />
          <g filter={`url(#${id})`}>
            <rect width={w} height={h} rx={34} fill={pick(PLAST, i).tones.a} />
            <rect x={13} y={13} width={w - 26} height={h - 26} rx={26} fill="#F4E3C4" />
          </g>
        </Full>
        {children}
      </>
    );
  },
  Link: (l) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const n = 4;
    const k = Math.floor((frame - l.at) / 3);
    return (
      <Full W={1} H={1}>
        <defs><ClayFilter id={id} soft={4} shine={0.4} /></defs>
        {Array.from({ length: n }, (_, i) => i <= k && <circle key={i} filter={`url(#${id})`} cx={l.x1 + ((l.x2 - l.x1) * (i + 0.5)) / n} cy={l.y1 + ((l.y2 - l.y1) * (i + 0.5)) / n} r={l.arrow ? 6 + i * 3 : 9} fill="#E2472F" />)}
      </Full>
    );
  },
  Heading: ({ text, size, center, look }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const cols = ['#E2472F', '#F2B01E', '#F7EBD5', '#3E7FC1', '#F7EBD5'];
    let n = 0;
    const words = text.replace(/\*/g, '').split(/\s+/);
    return (
      <div style={{ fontFamily: look.font, fontWeight: 800, fontSize: size, lineHeight: 1.08, textAlign: center ? 'center' : 'left', filter: `url(#${id})`, textWrap: 'balance' as never }}>
        <svg width={0} height={0} style={{ position: 'absolute' }}><defs><ClayFilter id={id} soft={3} rough={5} seed={1 + (Math.floor(frame / 5) % 3)} shine={0.4} /></defs></svg>
        {words.map((w, i) => {
          const at = 2 + n++ * 4;
          const s = bounce(frame - at, 10, 2.2);
          return <React.Fragment key={i}><span style={{ display: 'inline-block', color: cols[i % cols.length], WebkitTextStroke: `${size * 0.16}px #33261F`, paintOrder: 'stroke fill', transform: `translateY(${(1 - s) * -80}px) rotate(${(rnd(i + 3) - 0.5) * 7}deg)`, opacity: frame >= at ? 1 : 0 }}>{w}</span>{' '}</React.Fragment>;
        })}
      </div>
    );
  },
  head: { font: f(`'Baloo Two'`), color: '#F7EBD5', weight: 800, lineHeight: 1.08, cw: 0.58 },
  label: { font: f(`'Baloo Two'`), color: '#33261F', weight: 800, lineHeight: 1.1, cw: 0.54 },
  loose: { stroke: '#33261F' },
  number: { font: f(`'Baloo Two'`), color: '#F2B01E', weight: 800, shadow: '0 4px 0 #33261F, 4px 0 0 #33261F, -4px 0 0 #33261F, 0 -4px 0 #33261F, 0 14px 0 #33261F', cw: 0.6 },
  tag: { fontFamily: f(`'Baloo Two'`), fontWeight: 800, color: '#33261F', background: '#F2B01E', padding: '4px 24px', borderRadius: '18px 22px 16px 24px', boxShadow: 'inset -3px -5px 8px rgba(80,30,0,0.35), 3px 6px 0 rgba(30,14,6,0.3)' },
  mark: { color: '#C93A22' },
  enter: (t, i) => ({ transform: `translateY(${(1 - bounce(t, 13, 1.5)) * 140}px) rotate(${(rnd(i + 2) - 0.5) * 2.4}deg)`, opacity: t < 2 ? 0 : 1 }),
};

// ============================================================ NEON SIGN AT NIGHT
const NEON = ['#FF3D8B', '#2DE2FF', '#FFC53D', '#9B6BFF', '#3DFFA2', '#FF6A3D'];
const NEON_HUE: Hues = { r: '#FF4D6A', o: '#FF8A3D', y: '#FFC53D', g: '#3DFFA2', b: '#2DE2FF', p: '#B07BFF' };
const glow = (c: string, k = 1) => `0 0 ${4 * k}px #fff, 0 0 ${12 * k}px ${c}, 0 0 ${28 * k}px ${c}, 0 0 ${64 * k}px ${c}`;
/** Tube switching on: a few stutters, then steady with a rare dip. */
const flicker = (t: number, i: number) => {
  if (t < 0) return 0.12;
  if (t < 12) return [0.9, 0.2, 0.2, 1, 0.3, 0.15, 0.9, 1, 0.4, 1, 0.8, 1][Math.floor(t)];
  return rnd(Math.floor(t / 2) + i * 71) > 0.985 ? 0.6 : 1;
};
const neonSkin: Skin = {
  Bg: ({ W, H, index }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const floor = W < 1200 ? H - 330 : H - 130;
    const on = flicker(frame - 4, index + 3);
    const a = pick(NEON, index);
    const b = pick(NEON, index + 1);
    return (
      <AbsoluteFill style={{ background: '#160F1F' }}>
        <Full W={W} H={H}>
          <defs>
            <pattern id={id} width={148} height={96} patternUnits="userSpaceOnUse">
              <rect width={148} height={96} fill="#120B18" />
              {[[2, 2, 144], [-72, 50, 144], [76, 50, 144]].map(([x, y, w], i) => <rect key={i} x={x} y={y} width={w} height={44} rx={3} fill={['#33222F', '#2C1D2C', '#3A2632'][i]} />)}
              <path d="M10 14h40M90 30h30M20 64h30M100 82h34" stroke="#4A3140" strokeWidth={2} opacity={0.6} />
            </pattern>
          </defs>
          <rect width={W} height={floor} fill={`url(#${id})`} />
        </Full>
        <AbsoluteFill style={{ height: floor, background: `radial-gradient(ellipse 60% 55% at 50% 16%, ${a}66, transparent 70%), radial-gradient(ellipse 70% 60% at 50% 72%, ${b}4d, transparent 75%)`, opacity: on, mixBlendMode: 'screen' }} />
        <AbsoluteFill style={{ height: floor, background: 'radial-gradient(ellipse at 50% 45%, transparent 40%, rgba(5,2,10,0.85) 100%)' }} />
        {/* wet pavement with stretched reflections */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: floor, bottom: 0, background: 'linear-gradient(#0B0711, #17101F)', overflow: 'hidden', borderTop: '6px solid #08050C' }}>
          {Array.from({ length: 9 }, (_, i) => (
            <div key={i} style={{ position: 'absolute', left: `${6 + i * 10.5}%`, top: -10, width: 60 + rnd(i) * 110, height: '120%', background: `linear-gradient(${pick(NEON, index + (i % 3))}, transparent)`, opacity: (0.32 + rnd(i + 3) * 0.3) * on, filter: 'blur(16px)', transform: `translateX(${Math.sin(frame / 14 + i * 2) * 7}px) skewX(${Math.sin(frame / 20 + i) * 4}deg)` }} />
          ))}
          {Array.from({ length: 6 }, (_, i) => {
            const k = ((frame + i * 11) % 44) / 44;
            return <div key={i} style={{ position: 'absolute', left: `${10 + rnd(i * 3 + 1) * 80}%`, top: `${20 + rnd(i * 5) * 60}%`, width: 110 * k, height: 22 * k, marginLeft: -55 * k, borderRadius: '50%', border: '2px solid rgba(200,220,255,0.5)', opacity: 1 - k }} />;
          })}
        </div>
      </AbsoluteFill>
    );
  },
  Over: ({ W, H }) => {
    const frame = useCurrentFrame();
    return (
      <Full W={W} H={H} style={{ opacity: 0.22 }}>
        {Array.from({ length: 46 }, (_, i) => {
          const y = ((rnd(i * 3) * H + frame * (34 + rnd(i) * 18)) % (H + 80)) - 80;
          return <line key={i} x1={rnd(i * 7 + 1) * W} y1={y} x2={rnd(i * 7 + 1) * W - 5} y2={y + 46} stroke="#CFE2FF" strokeWidth={2} />;
        })}
      </Full>
    );
  },
  Art: ({ name, size, at, i, big }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const on = flicker(frame - at - 3, i);
    const c = pick(NEON, i);
    const mk = (x: string): Tones => ({ a: x, b: x, c: x, d: x, w: x });
    const tint = natural(name, NEON_HUE, { a: c, b: pick(NEON, i + 1), c: pick(NEON, i + 2), d: '#CFE6FF', w: '#FFF3DC' });
    const w = big ? 2.4 : 3;
    return (
      <Svg size={size} pad={8}>
        <defs><filter id={id} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation={big ? 3.4 : 4} /></filter></defs>
        {/* mounting posts and the unlit tube */}
        {[[22, 22], [78, 22], [22, 80], [78, 80]].map(([x, y], k) => <circle key={k} cx={x} cy={y} r={1.6} fill="#5B4A58" />)}
        <g transform="translate(1.6 2.4)" opacity={0.5}><Lines name={name} tones={mk('#050208')} width={w} /></g>
        <Lines name={name} tones={mk('#5C4B63')} width={w} fill="#170F1E" />
        <g opacity={on}>
          <g filter={`url(#${id})`}><Lines name={name} tones={tint} width={w * 2.6} /></g>
          <Lines name={name} tones={tint} width={w} />
          <Lines name={name} tones={mk('#FFFFFF')} width={w * 0.36} />
        </g>
      </Svg>
    );
  },
  Panel: ({ i, at, kind, children }) => {
    const frame = useCurrentFrame();
    const on = flicker(frame - at, i + 5);
    const c = pick(NEON, i);
    return (
      <div style={{ position: 'absolute', inset: 0, borderRadius: 26, background: 'rgba(12,7,18,0.72)' }}>
        <div style={{ position: 'absolute', inset: 10, borderRadius: 18, border: `4px solid ${kind === 'text' ? '#fff' : c}`, borderColor: `color-mix(in srgb, ${c} 45%, #fff)`, boxShadow: `0 0 10px ${c}, 0 0 34px ${c}, inset 0 0 10px ${c}, inset 0 0 34px ${c}88`, opacity: 0.15 + on * 0.85 }} />
        {children}
      </div>
    );
  },
  Link: (l) => {
    const frame = useCurrentFrame();
    const c = '#FFC53D';
    const step = Math.floor(frame / 5) % 3;
    return (
      <Full W={1} H={1} style={{ filter: `drop-shadow(0 0 8px ${c}) drop-shadow(0 0 20px ${c})` }}>
        {[0, 1, 2].map((k) => {
          const u = (k + 0.7) / 3;
          const x = l.x1 + (l.x2 - l.x1) * u;
          const y = l.y1 + (l.y2 - l.y1) * u;
          const a = (Math.atan2(l.y2 - l.y1, l.x2 - l.x1) * 180) / Math.PI;
          return l.arrow ? <path key={k} transform={`translate(${x} ${y}) rotate(${a})`} d="M-8 -15L8 0L-8 15" fill="none" stroke="#FFF1C9" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" opacity={k === step ? 1 : 0.25} /> : <circle key={k} cx={x} cy={y} r={6} fill="#FFF1C9" opacity={k === step ? 1 : 0.35} />;
        })}
      </Full>
    );
  },
  Heading: ({ text, size, center, look }) => {
    const frame = useCurrentFrame();
    let k = 0;
    return (
      <div style={{ fontFamily: look.font, fontWeight: 400, fontSize: size, lineHeight: 1.12, textAlign: center ? 'center' : 'left', textWrap: 'balance' as never }}>
        {text.split(/(\*[^*]+\*)/).filter(Boolean).map((part, j) => {
          const c = part.startsWith('*') ? '#FFC53D' : '#FF3D8B';
          return part.replace(/\*/g, '').split(/(\s+)/).map((w, i) => {
            if (!w.trim()) return <span key={`${j}-${i}`}>{w}</span>;
            const on = flicker(frame - 2 - k++ * 3, k);
            return <span key={`${j}-${i}`} style={{ color: on > 0.5 ? '#FFF4F8' : '#6A5468', textShadow: on > 0.5 ? glow(c) : 'none' }}>{w}</span>;
          });
        })}
      </div>
    );
  },
  head: { font: f(`'Tilt Neon'`), color: '#fff', weight: 400, lineHeight: 1.12, cw: 0.54 },
  label: { font: f(`'Tilt Neon'`), color: '#FFF6EA', weight: 400, lineHeight: 1.18, shadow: '0 0 14px rgba(255,220,240,0.55)', cw: 0.53 },
  number: { font: f(`'Tilt Neon'`), color: '#EFFFFF', weight: 400, shadow: glow('#2DE2FF', 1.5), cw: 0.6 },
  tag: { fontFamily: f(`'Tilt Neon'`), color: '#EFFFFF', textShadow: glow('#2DE2FF', 0.6), border: '3px solid #BFF6FF', boxShadow: '0 0 14px #2DE2FF, inset 0 0 10px #2DE2FF', padding: '4px 22px', borderRadius: 10 },
  mark: { color: '#FFE9B0', textShadow: glow('#FFC53D', 0.5) },
  enter: (t) => ({ opacity: Math.min(1, t / 3) }),
  camera: (t) => `scale(${1 + t * 0.018})`,
  Wipe: ({ p, dir }) => <AbsoluteFill style={{ background: '#060309', opacity: dir === 'out' ? (p > 0.75 ? 1 : p > 0.5 ? 0.35 : p > 0.25 ? 0.75 : 0.2) : p }} />,
};

export const IsometricVideo = illustrated(isometricSkin);
export const FlatScienceVideo = illustrated(scienceSkin);
export const GlassVideo = illustrated(glassSkin);
export const Clay3DVideo = illustrated(clay3dSkin);
export const ClaymationVideo = illustrated(claymationSkin);
export const NeonVideo = illustrated(neonSkin);
