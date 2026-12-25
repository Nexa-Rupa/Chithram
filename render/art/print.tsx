// Illustrated styles made of paper, ink, chalk and paint: Chalkboard, Newsprint, Punk Zine,
// ISOTYPE, Bauhaus, Memphis, Gouache and Tarot.
import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { clamp, f, ramp, rnd } from '../kit.tsx';
import { Flat, Lines, iconParts, mainHue, natural, type Hues, type Tones } from './icons.tsx';
import { Full, Svg, bounce, headPath, illustrated, linkBox, mid, smooth, textCss, useDefId, type Skin } from './stage.tsx';

const pick = <T,>(a: T[], i: number) => a[((i % a.length) + a.length) % a.length];
const same = (c: string): Tones => ({ a: c, b: c, c: c, d: c, w: c });

/** Still paper or pigment texture laid over the picture. */
const Texture: React.FC<{ W: number; H: number; freq: number | string; color: string; amount: number; seed?: number; blend?: React.CSSProperties['mixBlendMode'] }> = ({ W, H, freq, color, amount, seed = 4, blend = 'multiply' }) => {
  const id = useDefId();
  return (
    <Full W={W} H={H} style={{ mixBlendMode: blend, pointerEvents: 'none' }}>
      <filter id={id} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency={freq} numOctaves={3} seed={seed} result="n" />
        <feColorMatrix in="n" values={`0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${amount * 3} 0 0 0 ${-amount}`} result="m" />
        <feFlood floodColor={color} /><feComposite in2="m" operator="in" />
      </filter>
      <rect width={W} height={H} filter={`url(#${id})`} />
    </Full>
  );
};
/** Wobbles edges so shapes look printed, cut or brushed by hand. */
const Rough: React.FC<{ id: string; scale: number; freq?: number; seed?: number }> = ({ id, scale, freq = 0.04, seed = 1 }) => (
  <filter id={id} x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency={freq} numOctaves={3} seed={seed} result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale={scale} xChannelSelector="R" yChannelSelector="G" /></filter>
);

// ============================================================ CHALKBOARD LESSON
const CHALK = ['#F6F3E8', '#FFE28A', '#F9A8B4', '#9FD8F0', '#B9E6A5'];
const CHALK_HUE: Hues = { r: '#F9A8B4', o: '#FFC58F', y: '#FFE28A', g: '#B9E6A5', b: '#9FD8F0', p: '#D3BDF5' };
const chalkFilter = (id: string, scale = 3) => (
  <filter id={id} x="-15%" y="-15%" width="130%" height="130%">
    <feTurbulence type="fractalNoise" baseFrequency={0.7} numOctaves={2} seed={3} result="n" />
    <feDisplacementMap in="SourceGraphic" in2="n" scale={scale} result="g" />
    <feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 -5 0 0 3.35" result="m" />
    <feComposite in="g" in2="m" operator="in" />
  </filter>
);
const chalkSkin: Skin = {
  Bg: ({ W, H, index }) => {
    const id = useDefId();
    const fr = W < 1200 ? 34 : 38;
    return (
      <AbsoluteFill style={{ background: '#2E4F42' }}>
        <Full W={W} H={H}>
          <defs><filter id={id} x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="34 12" /></filter></defs>
          <rect width={W} height={H} fill="#2C4C3F" />
          {/* wiped-off chalk from the last lesson */}
          <g filter={`url(#${id})`}>
            {Array.from({ length: 9 }, (_, i) => {
              const x = rnd(i * 3 + index * 17 + 40) * W;
              const y = rnd(i * 5 + index * 11 + 60) * H;
              return <path key={i} d={`M${x - 260} ${y}q130 ${-70 + rnd(i) * 140} 260 0t260 0`} stroke="#DDE8DA" strokeOpacity={0.1} strokeWidth={70} fill="none" strokeLinecap="round" />;
            })}
          </g>
        </Full>
        <Texture W={W} H={H} freq={0.9} color="#fff" amount={0.32} blend="soft-light" />
        <AbsoluteFill style={{ boxShadow: `inset 0 0 0 ${fr}px #9A6A3C, inset 0 0 0 ${fr + 5}px #6E4722, inset 0 0 90px ${fr}px rgba(0,0,0,0.45)` }} />
        <AbsoluteFill style={{ boxShadow: 'inset 0 0 0 7px #B98650' }} />
        {/* oak tray with chalk and duster */}
        <div style={{ position: 'absolute', left: '7%', right: '7%', bottom: 0, height: fr + 12, background: 'linear-gradient(#C08C55, #8A5A30)', borderRadius: '8px 8px 0 0', boxShadow: '0 -6px 14px rgba(0,0,0,0.35)' }}>
          {[0, 1, 2, 3].map((i) => <div key={i} style={{ position: 'absolute', left: `${8 + i * 6.5}%`, top: -13, width: W * 0.045, height: 15, borderRadius: 8, background: pick(CHALK, i), boxShadow: 'inset 0 -4px 4px rgba(0,0,0,0.18)' }} />)}
          <div style={{ position: 'absolute', right: '9%', top: -32, width: 170, height: 34, borderRadius: 6, background: 'linear-gradient(#5B7FA6 45%, #D9D4C4 46%)' }} />
        </div>
      </AbsoluteFill>
    );
  },
  Art: ({ name, size, at, i, big }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const hue = mainHue(name);
    const c = hue ? CHALK_HUE[hue] : pick(CHALK, i + (big ? 0 : 1));
    const tones: Tones = { ...natural(name, CHALK_HUE, { a: '', b: c === '#F6F3E8' ? '#FFE28A' : c, c: pick(CHALK, i + 2), d: '#F6F3E8', w: '#F6F3E8' }), a: '#F6F3E8' };
    const draw = ramp(frame, at + 2, big ? 34 : 24);
    const hid = useDefId();
    return (
      <Svg size={size} pad={5}>
        <defs>{chalkFilter(id, 1.8)}<pattern id={hid} width={5} height={5} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width={5} height={5} fill="#2D4E41" /><path d="M0 2.5H5" stroke={c} strokeWidth={1.7} strokeOpacity={0.42} /></pattern></defs>
        <g filter={`url(#${id})`}><Lines name={name} tones={tones} width={big ? 2.2 : 3} draw={draw} fill={`url(#${hid})`} /></g>
      </Svg>
    );
  },
  Panel: ({ w, h, i, at, kind, children }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const p = ramp(frame, at, 16);
    return (
      <>
        <Full W={w} H={h}>
          <defs>{chalkFilter(id, 4)}</defs>
          <g filter={`url(#${id})`}>
            {kind === 'item'
              ? <path d={`M12 16Q${w / 2} 4 ${w - 10} 14Q${w - 4} ${h / 2} ${w - 14} ${h - 10}Q${w / 2} ${h + 2} 14 ${h - 14}Q2 ${h / 2} 14 8`} fill="none" stroke="#F6F3E8" strokeOpacity={0.75} strokeWidth={5} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} />
              : <path d={`M6 ${h / 2}l16 16l26 -40`} transform="translate(-8 0)" fill="none" stroke={pick(CHALK, i + 1)} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} />}
          </g>
        </Full>
        <div style={{ paddingLeft: kind === 'text' ? 44 : 0 }}>{children}</div>
      </>
    );
  },
  Link: (l) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const p = ramp(frame, l.at, 12);
    const m = mid(l);
    return (
      <Full W={1} H={1}>
        <defs><filter id={id} filterUnits="userSpaceOnUse" {...linkBox(l)}><feTurbulence type="fractalNoise" baseFrequency={0.7} numOctaves={2} seed={3} result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale={4} /></filter></defs>
        <g filter={`url(#${id})`} fill="none" stroke="#FFE28A" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round">
          <path d={`M${l.x1} ${l.y1}Q${m.x + (l.y2 - l.y1) * 0.18} ${m.y - (l.x2 - l.x1) * 0.18} ${l.x2} ${l.y2}`} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} />
          {l.arrow && p > 0.9 && <path d={headPath(l, 24)} />}
        </g>
      </Full>
    );
  },
  Heading: ({ text, size, center, look }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const t = text.replace(/\*/g, '');
    const p = ramp(frame, 3, 24);
    const line = ramp(frame, 26, 12);
    return (
      <div style={{ position: 'relative' }}>
        <svg width={0} height={0} style={{ position: 'absolute' }}><defs>{chalkFilter(id, 4)}</defs></svg>
        <div style={{ filter: `url(#${id})`, ...textCss(look, size), textAlign: center ? 'center' : 'left', textWrap: 'balance' as never, clipPath: `inset(-20% ${(1 - p) * 100}% -20% 0)` }}>
          {text.split(/(\*[^*]+\*)/).map((s, i) => <span key={i} style={{ color: s.startsWith('*') ? '#FFE28A' : undefined }}>{s.replace(/\*/g, '')}</span>)}
        </div>
        <svg style={{ position: 'absolute', left: '4%', bottom: -20, width: '92%', height: 20, overflow: 'visible', filter: `url(#${id})`, clipPath: `inset(-20px ${(1 - line) * 100}% -20px 0)` }} viewBox="0 0 100 20" preserveAspectRatio="none"><path d="M0 12Q30 2 55 10T100 7" fill="none" stroke="#F9A8B4" strokeWidth={6} vectorEffect="non-scaling-stroke" strokeLinecap="round" /></svg>
        {/* the stick of chalk doing the writing */}
        {p < 1 && t && <div style={{ position: 'absolute', left: `${p * 100}%`, top: `${38 + Math.sin(frame * 1.5) * 24}%`, width: 92, height: 20, borderRadius: 10, background: 'linear-gradient(#fff, #D8D3C2)', transform: 'rotate(38deg)', transformOrigin: 'left center', boxShadow: '8px 12px 14px rgba(0,0,0,0.35)' }} />}
      </div>
    );
  },
  head: { font: f(`'Kalam'`), color: '#F6F3E8', weight: 700, lineHeight: 1.14, cw: 0.53 },
  label: { font: f(`'Kalam'`), color: '#F6F3E8', weight: 700, lineHeight: 1.18, cw: 0.52 },
  number: { font: f(`'Kalam'`), color: '#FFE28A', weight: 700, cw: 0.6 },
  tag: { fontFamily: f(`'Kalam'`), fontWeight: 700, color: '#9FD8F0', fontSize: 36 },
  mark: { color: '#FFE28A' },
  enter: (t) => ({ opacity: Math.min(1, t / 8) }),
  Wipe: ({ p, W, H, dir }) => (
    // a wet sponge sweeps the board clean
    <div style={{ position: 'absolute', top: 0, height: H, width: W * 1.3, left: dir === 'out' ? -W * 1.3 + p * W * 1.3 : (1 - p) * W * 1.3, background: 'linear-gradient(90deg, rgba(38,66,55,0), #264237 12%, #264237 88%, rgba(38,66,55,0))' }} />
  ),
};

// ============================================================ VINTAGE NEWSPRINT
const NEWS_INK = '#231D17';
const RED_PENCIL = '#C5281C';
const newsSkin: Skin = {
  pale: true,
  Bg: ({ W, H, index }) => {
    const id = useDefId();
    const phone = W < 1200;
    const top = phone ? 130 : 62;
    return (
      <AbsoluteFill style={{ background: '#E6D7B2' }}>
        <Full W={W} H={H}>
          <defs><pattern id={id} width={300} height={18} patternUnits="userSpaceOnUse"><path d="M0 5H282" stroke={NEWS_INK} strokeWidth={4} strokeDasharray="38 7 60 6 22 8 71 7 45 9" /></pattern></defs>
          {/* columns of small print at the edges of the sheet */}
          {[0, 1].map((k) => <rect key={k} x={k ? W - (phone ? 46 : 92) : phone ? -20 : -200} y={top + 40} width={phone ? 66 : 292} height={H} fill={`url(#${id})`} opacity={0.26} />)}
          <g stroke={NEWS_INK} fill="none">
            <path d={`M${phone ? 46 : 104} ${top}H${W - (phone ? 46 : 104)}`} strokeWidth={6} />
            <path d={`M${phone ? 46 : 104} ${top + 9}H${W - (phone ? 46 : 104)}`} strokeWidth={2} />
          </g>
          <g fill={NEWS_INK} fontFamily="'UnifrakturMaguntia'" fontSize={phone ? 46 : 38} textAnchor="middle"><text x={W / 2} y={top - 16}>The Daily Explainer</text></g>
          <g fill={NEWS_INK} fontFamily="'Playfair Display'" fontWeight={700} fontSize={phone ? 22 : 20}>
            <text x={phone ? 50 : 108} y={top - 16}>No. {index + 2}</text>
            <text x={W - (phone ? 50 : 108)} y={top - 16} textAnchor="end">Page {index + 2}</text>
          </g>
        </Full>
        <Texture W={W} H={H} freq={0.01} color="#8A5F22" amount={0.13} />
        <Texture W={W} H={H} freq={0.8} color="#5B4320" amount={0.17} seed={8} />
        {/* fold down the middle of the sheet */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: 60, marginTop: -30, background: 'linear-gradient(rgba(70,45,10,0), rgba(70,45,10,0.16) 50%, rgba(255,250,225,0.35) 52%, rgba(255,250,225,0))' }} />
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(96,58,12,0.42) 110%)' }} />
      </AbsoluteFill>
    );
  },
  Art: ({ name, size, at, i, big }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const p = smooth(frame - at, 12);
    const n = big ? 2.3 : 3.2;
    const dot = (k: string, r: number) => <pattern id={`${id}${k}`} width={n} height={n} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width={n} height={n} fill="#EFE3C4" /><circle cx={n / 2} cy={n / 2} r={r * n} fill={NEWS_INK} /></pattern>;
    const tones: Tones = { a: `url(#${id}m)`, b: `url(#${id}l)`, c: `url(#${id}h)`, d: NEWS_INK, w: '#F3E9CF' };
    return (
      <Svg size={size} pad={5} style={{ opacity: p }}>
        <defs>{dot('l', 0.24)}{dot('m', 0.42)}{dot('h', 0.58)}<Rough id={`${id}r`} scale={1.4} freq={0.25} /></defs>
        <rect x={0} y={0} width={100} height={100} fill="#EFE3C4" stroke={NEWS_INK} strokeWidth={1.2} />
        {/* engraved sky behind the subject */}
        <path d={Array.from({ length: 15 }, (_, k) => `M3 ${6 + k * 6.3}H97`).join('')} stroke={NEWS_INK} strokeWidth={0.55} opacity={0.5} />
        <g filter={`url(#${id}r)`} transform={`translate(${big ? 11 : 12} ${big ? 11 : 12}) scale(${big ? 0.78 : 0.76})`}><Flat name={name} tones={tones} outline={{ color: NEWS_INK, width: 1.7 }} /></g>
        <rect x={0} y={0} width={100} height={100} fill="#E6D7B2" opacity={1 - p} />
        {!big && <text x={97} y={105.4} textAnchor="end" fontSize={4.6} fontFamily="'Playfair Display'" fill={NEWS_INK}>FIG. {i + 1}</text>}
      </Svg>
    );
  },
  Panel: ({ w, h, i, at, kind, children }) => {
    const frame = useCurrentFrame();
    const p = ramp(frame, at, 14);
    return (
      <>
        <Full W={w} H={h}>
          <g stroke={NEWS_INK}>
            <path d={`M0 0H${w * p}`} strokeWidth={5} /><path d={`M0 8H${w * p}`} strokeWidth={1.5} />
            <path d={`M0 ${h}H${w * p}`} strokeWidth={2} />
            {kind === 'item' && i > 0 && h > w && <path d={`M-20 0V${h * p}`} strokeWidth={1.5} />}
          </g>
        </Full>
        {children}
      </>
    );
  },
  Link: (l) => {
    const frame = useCurrentFrame();
    const p = ramp(frame, l.at, 12);
    const m = mid(l);
    return (
      <Full W={1} H={1}>
        <g fill="none" stroke={RED_PENCIL} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" opacity={0.85}>
          <path d={`M${l.x1} ${l.y1}Q${m.x + (l.y2 - l.y1) * 0.25} ${m.y - (l.x2 - l.x1) * 0.25} ${l.x2} ${l.y2}`} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} />
          {l.arrow && p > 0.9 && <path d={headPath(l, 24)} />}
        </g>
      </Full>
    );
  },
  Mark: ({ children, at }) => {
    const frame = useCurrentFrame();
    const p = ramp(frame, at + 10, 16);
    return (
      <span style={{ position: 'relative', display: 'inline-block' }}>
        {children}
        <svg style={{ position: 'absolute', left: '-9%', top: '-12%', width: '118%', height: '126%', overflow: 'visible', clipPath: `inset(-12px ${(1 - p) * 110 - 10}% -12px -12px)` }} viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="M12 58C2 16 92 -4 97 46C100 96 14 104 4 60C2 36 24 14 52 9" fill="none" stroke={RED_PENCIL} strokeOpacity={0.85} strokeWidth={6} vectorEffect="non-scaling-stroke" strokeLinecap="round" />
        </svg>
      </span>
    );
  },
  head: { font: f(`'Playfair Display'`), color: NEWS_INK, weight: 900, lineHeight: 1.08, cw: 0.56 },
  label: { font: f(`'Playfair Display'`), color: NEWS_INK, weight: 700, lineHeight: 1.2, cw: 0.53 },
  number: { font: f(`'Playfair Display'`), color: NEWS_INK, weight: 900, cw: 0.6 },
  tag: { fontFamily: f(`'Playfair Display'`), fontWeight: 900, color: '#EFE3C4', background: NEWS_INK, padding: '4px 22px', letterSpacing: 3, textTransform: 'uppercase', fontSize: 26 },
  mark: {},
  enter: (t) => ({ opacity: Math.min(1, t / 6), transform: `translateY(${(1 - smooth(t, 12)) * 18}px)` }),
  camera: (t) => `scale(${1 + t * 0.012})`,
  Wipe: ({ p, W, H, dir }) => (
    // the page turns
    <div style={{ position: 'absolute', top: 0, height: H, width: W, left: dir === 'out' ? (1 - p) * W : -(1 - p) * W, background: 'linear-gradient(90deg, #B99F68, #E6D7B2 9%, #DCCBA2 88%, #A88C54)', boxShadow: '0 0 60px rgba(40,20,0,0.5)' }} />
  ),
};

// ============================================================ PUNK ZINE COLLAGE
const PINK = '#FF2E88';
const torn = (seed: number, amp = 2.2, n = 18) => {
  const e = (k: number) => rnd(seed + k) * amp;
  const a: string[] = [];
  for (let i = 0; i <= n; i++) a.push(`${(i / n) * 100}% ${e(i)}%`);
  for (let i = 0; i <= n; i++) a.push(`${100 - e(i + 40) * 0.5}% ${(i / n) * 100}%`);
  for (let i = n; i >= 0; i--) a.push(`${(i / n) * 100}% ${100 - e(i + 80)}%`);
  for (let i = n; i >= 0; i--) a.push(`${e(i + 120) * 0.5}% ${(i / n) * 100}%`);
  return `polygon(${a.join(',')})`;
};
const RANSOM = [
  { fontFamily: `'Anton'`, background: '#111', color: '#fff' }, { fontFamily: `'Special Elite'`, background: '#fff', color: '#111' },
  { fontFamily: `'Playfair Display'`, fontWeight: 900, background: PINK, color: '#111' }, { fontFamily: `'Archivo Black'`, background: '#E9E6DE', color: '#111' },
  { fontFamily: `'Oswald'`, fontWeight: 700, background: '#111', color: PINK }, { fontFamily: `'UnifrakturMaguntia'`, background: '#fff', color: '#111' }, { fontFamily: `'Permanent Marker'`, background: '#D9D5CB', color: '#111' },
] as const;
const zineSkin: Skin = {
  pale: true,
  hold: 3.75,
  Bg: ({ W, H, index }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const k = Math.floor(frame / 8);
    return (
      <AbsoluteFill style={{ background: '#D6D3CB', overflow: 'hidden' }}>
        <Full W={W} H={H}>
          <defs><pattern id={id} width={16} height={16} patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx={8} cy={8} r={4.6} fill="#111" /></pattern></defs>
          <g opacity={0.9}>
            <path d={index % 2 ? `M${W * 0.62} 0H${W}V${H * 0.5}L${W * 0.8} ${H * 0.42}Z` : `M0 ${H * 0.5}L${W * 0.24} ${H * 0.62}L${W * 0.4} ${H}H0Z`} fill={PINK} />
            <path d={index % 2 ? `M0 ${H * 0.66}L${W * 0.22} ${H * 0.74}L${W * 0.3} ${H}H0Z` : `M${W * 0.7} 0H${W}V${H * 0.38}L${W * 0.86} ${H * 0.3}Z`} fill={`url(#${id})`} />
          </g>
          {/* marker scribbles */}
          <path d={`M${W * 0.02} ${H * 0.1}l60 -40l-20 70l70 -50l-20 70l70 -40`} fill="none" stroke="#111" strokeWidth={9} strokeLinejoin="round" />
          <path d={`M${W * 0.94} ${H * 0.86}l70 90M${W * 0.94 + 70} ${H * 0.86}l-70 90`} stroke="#111" strokeWidth={14} strokeLinecap="round" />
        </Full>
        <AbsoluteFill style={{ transform: `translate(${(rnd(k) - 0.5) * 6}px, ${(rnd(k + 9) - 0.5) * 6}px)` }}><Texture W={W} H={H} freq={0.6} color="#111" amount={0.24} seed={3} /></AbsoluteFill>
      </AbsoluteFill>
    );
  },
  Over: ({ W, H }) => {
    const frame = useCurrentFrame();
    const k = Math.floor(frame / 8);
    return (
      <Full W={W} H={H} style={{ opacity: 0.55, pointerEvents: 'none' }}>
        {Array.from({ length: 34 }, (_, i) => <circle key={i} cx={rnd(i * 3 + (k % 5)) * W} cy={rnd(i * 7 + (k % 5) * 3) * H} r={1 + rnd(i) * 3} fill="#111" />)}
        <path d={`M${W * (0.2 + rnd(k) * 0.6)} 0V${H}`} stroke="#111" strokeWidth={1.4} opacity={0.35} />
      </Full>
    );
  },
  Art: ({ name, size, at, i, big }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const k = Math.floor(frame / 8) + i;
    const rot = (rnd(i + 5) - 0.5) * 12 + (rnd(k) - 0.5) * 2.4;
    const ink: Tones = { a: '#141414', b: `url(#${id})`, c: '#fff', d: '#fff', w: '#fff' };
    const s = bounce(frame - at, 7, 2);
    return (
      <Svg size={size} pad={8} style={{ transform: `rotate(${rot}deg) scale(${1.5 - 0.5 * s})`, opacity: frame - at < 1 ? 0 : 1 }}>
        <defs><pattern id={id} width={3.4} height={3.4} patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width={3.4} height={3.4} fill="#fff" /><circle cx={1.7} cy={1.7} r={1.15} fill="#141414" /></pattern><Rough id={`${id}r`} scale={2.2} freq={0.09} seed={1 + (k % 3)} /></defs>
        <g filter={`url(#${id}r)`}>
          {/* white paper left around the cut-out, then a misregistered pink pass */}
          <g transform="translate(1.6 2.6)"><Flat name={name} tones={same('rgba(0,0,0,0.4)')} outline={{ color: 'rgba(0,0,0,0.12)', width: 9 }} /></g>
          <Flat name={name} tones={same('#fff')} outline={{ color: '#fff', width: big ? 8 : 9 }} />
          <g transform="translate(-3 2.4)"><Flat name={name} tones={same(PINK)} /></g>
          <g style={{ mixBlendMode: 'multiply' }}><Flat name={name} tones={ink} outline={{ color: '#141414', width: 1.6 }} /></g>
        </g>
      </Svg>
    );
  },
  Panel: ({ w, h, i, kind, children }) => {
    const frame = useCurrentFrame();
    const k = Math.floor(frame / 15) + i;
    const pink = kind === 'text' && i % 3 === 1;
    return (
      <div style={{ position: 'absolute', inset: 0, transform: `rotate(${(rnd(i + 21) - 0.5) * 4 + (rnd(k) - 0.5) * 0.9}deg)` }}>
        <div style={{ position: 'absolute', inset: 0, transform: 'translate(9px, 12px)', background: 'rgba(0,0,0,0.42)', clipPath: torn(i * 31 + 7, 400 / Math.max(200, h)) }} />
        <div style={{ position: 'absolute', inset: 0, background: pink ? PINK : '#FBFAF6', clipPath: torn(i * 31 + 7, 400 / Math.max(200, h)) }} />
        {children}
        {/* black tape or a staple */}
        {i % 2 === 0
          ? <div style={{ position: 'absolute', left: w * 0.5 - 70, top: -18, width: 140, height: 36, background: 'rgba(17,17,17,0.88)', transform: `rotate(${(rnd(i + 2) - 0.5) * 12}deg)`, clipPath: torn(i + 60, 9, 8) }} />
          : <div style={{ position: 'absolute', left: 34, top: 14, width: 54, height: 13, border: '5px solid #555', borderBottom: 'none', transform: 'rotate(-14deg)' }} />}
      </div>
    );
  },
  Link: (l) => {
    const frame = useCurrentFrame();
    const p = Math.min(1, Math.floor((frame - l.at) / 3) / 3);
    return (
      <Full W={1} H={1}>
        <g fill="none" stroke="#111" strokeWidth={14} strokeLinejoin="round" strokeLinecap="square">
          <path d={`M${l.x1} ${l.y1}L${l.x1 + (l.x2 - l.x1) * p} ${l.y1 + (l.y2 - l.y1) * p}`} />
          {l.arrow && p === 1 && <path d={headPath(l, 32)} />}
        </g>
      </Full>
    );
  },
  Heading: ({ text, size, center }) => {
    const frame = useCurrentFrame();
    let n = 0;
    const s = size * 0.8;
    const indic = /[\u0900-\u0DFF]/.test(text);
    const step = Math.min(1.1, 26 / Math.max(1, text.length)); // long headings still finish in about a second
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: center ? 'center' : 'flex-start', gap: `${s * 0.1}px ${s * 0.34}px`, lineHeight: 1 }}>
        {text.replace(/\*/g, '').split(/\s+/).map((w, wi) => (
          <span key={wi} style={{ display: 'flex', alignItems: 'center' }}>
            {/* Indian scripts join letters, so those words are cut out whole */}
            {(indic ? [w] : [...w]).map((ch, i) => {
              const k = n++;
              if (frame < 2 + k * step) return <span key={i} style={{ width: s * 0.6 }} />;
              const st = pick([...RANSOM], Math.floor(rnd(k * 7 + wi) * 97));
              const j = Math.floor(frame / 15);
              return <span key={i} style={{ ...st, fontFamily: f(st.fontFamily), fontSize: s * (0.86 + rnd(k) * 0.26), padding: `${s * 0.06}px ${s * 0.09}px`, transform: `rotate(${(rnd(k + 3) - 0.5) * 13 + (rnd(k + j) - 0.5) * 3}deg) translateY(${(rnd(k + 8) - 0.5) * s * 0.14}px)`, boxShadow: '3px 5px 0 rgba(0,0,0,0.32)', textTransform: rnd(k + 5) > 0.35 ? 'uppercase' : 'none' }}>{ch}</span>;
            })}
          </span>
        ))}
      </div>
    );
  },
  head: { font: f(`'Archivo Black'`), color: '#111', upper: true, lineHeight: 1.2, cw: 0.58 },
  label: { font: f(`'Special Elite'`), color: '#111', weight: 400, lineHeight: 1.2, cw: 0.57 },
  number: { font: f(`'Archivo Black'`), color: '#111', weight: 400, shadow: `-9px 7px 0 ${PINK}`, cw: 0.72 },
  tag: { fontFamily: f(`'Permanent Marker'`), color: '#111', fontSize: 38, transform: 'rotate(-2deg)' },
  mark: { background: '#111', color: '#fff', padding: '0 10px' },
  enter: (t, i) => ({ opacity: t < 1 ? 0 : 1, transform: `scale(${1 + 0.35 * (1 - smooth(t, 6))}) rotate(${(1 - smooth(t, 6)) * (i % 2 ? 9 : -9)}deg)` }),
  Wipe: ({ p, W, H, dir }) => (
    <>
      {[0, 1, 2].map((i) => {
        const q = Math.max(0, Math.min(1, p * 1.8 - i * 0.4));
        return q > 0 && <div key={i} style={{ position: 'absolute', left: '-6%', width: '112%', top: (H / 3) * i - 30, height: H / 3 + 60, background: ['#111', PINK, '#FBFAF6'][i], clipPath: torn(i * 9 + 4, 8), transform: `translateX(${(1 - q) * W * 1.15 * (i % 2 === (dir === 'in' ? 0 : 1) ? 1 : -1)}px) rotate(${(i - 1) * 1.6}deg)` }} />;
      })}
    </>
  ),
};

// ============================================================ ISOTYPE PICTOGRAMS
// Flat repeated figures. Quantities are shown by counting figures, never by stretching one.
const ISOT = ['#C2351F', '#1F2A2E', '#C98A1B', '#2F6B7E', '#5C7D36'];
/** "71%", "7 in 10", "3 of 5" -> how many of the ten figures are filled. */
export function share(text: string | undefined): { filled: number; of: number; key: string } | null {
  if (!text) return null;
  const pc = text.match(/(\d+(?:\.\d+)?)\s*%/);
  if (pc && Number(pc[1]) <= 100) return { filled: Number(pc[1]) / 10, of: 10, key: 'Each figure is 10%' };
  const r = text.match(/\b(\d+)\s+(?:in|of|out of)\s+(?:every\s+)?(\d+)\b/i);
  if (r && Number(r[2]) <= 12 && Number(r[2]) > 1 && Number(r[1]) <= Number(r[2])) return { filled: Number(r[1]), of: Number(r[2]), key: '' };
  return null;
}
const isotypeSkin: Skin = {
  pale: true,
  center: false,
  Bg: ({ W, H, index, title }) => (
    <AbsoluteFill style={{ background: '#EFE6D0' }}>
      <Full W={W} H={H}>
        <rect width={W < 1200 ? 26 : 44} height={H} fill={pick(ISOT, index)} />
        <g stroke="#1F2A2E" fill="none">
          <path d={`M${W < 1200 ? 64 : 120} ${W < 1200 ? 146 : 66}H${W - (W < 1200 ? 64 : 120)}`} strokeWidth={8} />
          {!title && <path d={`M${W < 1200 ? 64 : 120} ${W < 1200 ? 456 : H > 1300 ? 350 : 280}H${W - (W < 1200 ? 64 : 120)}`} strokeWidth={2.5} />}
        </g>
      </Full>
      <Texture W={W} H={H} freq={0.7} color="#7A6236" amount={0.13} />
    </AbsoluteFill>
  ),
  Art: ({ name, size, at, i, big, text }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const hue = mainHue(name);
    const c = hue === 'g' ? ISOT[4] : hue === 'b' ? ISOT[3] : hue === 'y' || hue === 'o' ? ISOT[2] : hue === 'r' ? ISOT[0] : pick(ISOT, i);
    const paper = '#EFE6D0';
    const sil = (x: string): Tones => ({ a: x, b: x, c: x, d: x === c && c !== ISOT[1] ? ISOT[1] : paper, w: paper });
    // the outline keeps light parts readable on the paper
    const line = (x: string) => ({ color: x, width: 3 });
    const q = share(text);
    const off = '#CBBE9F';
    if (q) {
      const cols = q.of <= 4 ? 2 : q.of <= 6 ? 3 : q.of <= 9 ? 3 : 4;
      const rows = Math.ceil(q.of / cols);
      const cell = 100 / Math.max(cols, rows);
      return (
        <Svg size={size} pad={2}>
          <defs>{Array.from({ length: q.of }, (_, k) => <clipPath key={k} id={`${id}${k}`}><rect x={0} y={-5} width={100 * Math.max(0, Math.min(1, q.filled - k))} height={110} /></clipPath>)}</defs>
          {Array.from({ length: q.of }, (_, k) => {
            const st = at + 4 + k * 3;
            if (frame < st) return null;
            const x = (k % cols) * cell + (100 - cols * cell) / 2;
            const y = Math.floor(k / cols) * cell + (100 - rows * cell) / 2;
            return <g key={k} transform={`translate(${x + cell * 0.07} ${y + cell * 0.07}) scale(${(cell * 0.86) / 100})`}><Flat name={name} tones={sil(off)} outline={line(off)} />{frame > st + 3 && <g clipPath={`url(#${id}${k})`}><Flat name={name} tones={sil(c)} outline={line(c)} /></g>}</g>;
          })}
          {q.key && <text x={0} y={104} fontSize={6.4} fontFamily="'Jost'" fontWeight={600} fill="#1F2A2E">{q.key}</text>}
        </Svg>
      );
    }
    // stamped down in two hard steps
    const t = frame - at;
    return (
      <Svg size={size} pad={big ? 6 : 4} style={{ transform: `scale(${t < 3 ? 1.12 : 1})`, opacity: t < 3 ? 0.55 : 1 }}>
        <defs><Rough id={id} scale={0.9} freq={0.3} /></defs>
        <g filter={`url(#${id})`}><Flat name={name} tones={sil(c)} outline={line(c)} /></g>
      </Svg>
    );
  },
  Panel: ({ w, h, i, at, kind, children }) => {
    const frame = useCurrentFrame();
    const p = ramp(frame, at, 10);
    return (
      <>
        <Full W={w} H={h}>
          <path d={`M0 ${h}H${w * p}`} stroke="#1F2A2E" strokeWidth={4} />
          {kind === 'text' && <rect x={0} y={h * 0.5 - 13} width={26} height={26} fill={pick(ISOT, i)} />}
        </Full>
        <div style={{ paddingLeft: kind === 'text' ? 34 : 0 }}>{children}</div>
      </>
    );
  },
  Link: (l) => {
    const frame = useCurrentFrame();
    if (!l.arrow) return <Full W={1} H={1}><path d={`M${l.x1} ${l.y1}L${l.x2} ${l.y2}`} stroke="#1F2A2E" strokeWidth={4} /></Full>;
    const on = Math.min(3, Math.floor((frame - l.at) / 3));
    const a = (Math.atan2(l.y2 - l.y1, l.x2 - l.x1) * 180) / Math.PI;
    const m = mid(l);
    return <Full W={1} H={1}><g transform={`translate(${m.x} ${m.y}) rotate(${a})`}>{on > 0 && <path d="M-34 -9H4V-26L34 0L4 26V9H-34Z" fill="#1F2A2E" />}</g></Full>;
  },
  head: { font: f(`'Jost'`), color: '#1F2A2E', weight: 800, lineHeight: 1.04, cw: 0.54 },
  label: { font: f(`'Jost'`), color: '#1F2A2E', weight: 600, lineHeight: 1.14, cw: 0.52 },
  number: { font: f(`'Jost'`), color: '#C2351F', weight: 800, cw: 0.6 },
  tag: { fontFamily: f(`'Jost'`), fontWeight: 700, color: '#C2351F', fontSize: 32 },
  mark: { color: '#C2351F' },
  enter: (t) => ({ opacity: t < 2 ? 0 : 1 }),
  Wipe: ({ p, W, H, index, dir }) => {
    const n = 8;
    return (
      <Full W={W} H={H}>
        {Array.from({ length: n }, (_, i) => (Math.floor(p * n + 0.001) > (dir === 'out' ? i : n - 1 - i) ? <rect key={i} x={(W / n) * i - 1} width={W / n + 2} height={H} fill={pick(ISOT, index)} /> : null))}
      </Full>
    );
  },
};

// ============================================================ BAUHAUS POSTER
const BAU = { red: '#D8351E', blue: '#1D4E9E', yellow: '#EFB21A', ink: '#1B1917', paper: '#EDE2C8' };
const BAU_C = [BAU.red, BAU.blue, BAU.yellow];
const bauhausSkin: Skin = {
  pale: true,
  center: false,
  Bg: ({ W, H, index, dur }) => {
    const frame = useCurrentFrame();
    const t = frame / dur;
    const m = Math.max(W, H);
    const v = ((index % 3) + 3) % 3;
    const g = smooth(frame, 26);
    const edge = W < H * 1.15 ? 0.965 : 0.86;
    return (
      <AbsoluteFill style={{ background: BAU.paper }}>
        <Full W={W} H={H} style={{ transform: `translateX(${-t * 36}px)` }}>
          <g opacity={0.93}>
            {v === 0 && <><circle cx={W * 0.96} cy={H * 0.12} r={m * 0.17 * g} fill={BAU.yellow} /><rect x={W * 0.72} y={-m * 0.2} width={34} height={m * 1.5} fill={BAU.ink} transform={`rotate(${24 * g} ${W * 0.8} ${H * 0.4})`} /><path d={`M${-W * 0.05} ${H * 1.03}V${H - m * 0.24 * g}L${m * 0.24 * g} ${H * 1.03}Z`} fill={BAU.blue} /></>}
            {v === 1 && <><rect x={W * edge} y={0} width={W * 0.2} height={H * g} fill={BAU.red} /><circle cx={W * edge} cy={H * 0.86} r={m * 0.1 * g} fill={BAU.ink} /><path d={`M${W * edge} ${H * 0.86 - m * 0.1 * g}a${m * 0.1 * g} ${m * 0.1 * g} 0 0 1 0 ${m * 0.2 * g}Z`} fill={BAU.yellow} /></>}
            {v === 2 && <>{[0, 1, 2, 3].map((k) => <path key={k} d={`M${W * 1.02} ${H * 0.02 + k * 0}A${m * (0.3 - k * 0.06) * g} ${m * (0.3 - k * 0.06) * g} 0 0 0 ${W * 1.02 - m * (0.3 - k * 0.06) * g} ${-10}H${W * 1.05}Z`} fill={[BAU.blue, BAU.paper, BAU.red, BAU.ink][k]} />)}<rect x={0} y={H * 0.93} width={W * 0.6 * g} height={H * 0.1} fill={BAU.yellow} /></>}
          </g>
        </Full>
        <Texture W={W} H={H} freq={0.014} color="#9A7430" amount={0.07} />
        <Texture W={W} H={H} freq={0.75} color="#5F4A22" amount={0.14} seed={9} />
      </AbsoluteFill>
    );
  },
  Art: ({ name, size, at, i, big }) => {
    const frame = useCurrentFrame();
    const t = frame - at;
    const s = ((i % 3) + 3) % 3;
    const c = pick(BAU_C, i);
    const on = c === BAU.yellow ? BAU.ink : BAU.paper;
    const tones: Tones = { a: on, b: c === BAU.red ? BAU.yellow : c === BAU.blue ? BAU.yellow : BAU.red, c: c === BAU.red ? BAU.ink : BAU.red, d: c === BAU.yellow ? BAU.paper : BAU.ink, w: c === BAU.yellow ? BAU.paper : '#FFFDF4' };
    const turn = (1 - smooth(t, 20)) * -90;
    const k = 0.56;
    return (
      <Svg size={size} pad={big ? 2 : 1}>
        <g transform={`rotate(${turn} 50 50) scale(1)`}>
          {s === 0 && <circle cx={50} cy={50} r={50 * smooth(t, 14)} fill={c} />}
          {s === 1 && <rect x={3} y={3} width={94} height={94} fill={c} opacity={Math.min(1, t / 4)} />}
          {s === 2 && <path d="M0 100V0A100 100 0 0 1 100 100Z" fill={c} opacity={Math.min(1, t / 4)} />}
          {big && <path d="M-4 104L104 -4" stroke={BAU.ink} strokeWidth={1.6} />}
        </g>
        {t > 6 && <g transform={s === 2 ? 'translate(10 40) scale(0.52)' : `translate(${50 - 50 * k} ${50 - 50 * k}) scale(${k})`} opacity={Math.min(1, (t - 6) / 5)}><Flat name={name} tones={tones} /></g>}
      </Svg>
    );
  },
  Panel: ({ w, h, i, at, kind, children }) => {
    const frame = useCurrentFrame();
    const p = smooth(frame - at, 16);
    return (
      <>
        <Full W={w} H={h}>
          <rect width={w * p} height={h} fill={BAU.paper} opacity={0.9} />
          <rect width={w * p} height={10} fill={BAU.ink} />
          {kind === 'text' && <rect y={0} width={26} height={h * p} fill={pick(BAU_C, i)} />}
          {kind === 'item' && <rect x={0} y={h - 16} width={w * p} height={16} fill={pick(BAU_C, i)} />}
        </Full>
        <div style={{ paddingLeft: kind === 'text' ? 26 : 0 }}>{children}</div>
      </>
    );
  },
  Link: (l) => {
    const frame = useCurrentFrame();
    const p = smooth(frame - l.at, 12);
    const a = (Math.atan2(l.y2 - l.y1, l.x2 - l.x1) * 180) / Math.PI;
    const len = Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
    return (
      <Full W={1} H={1}>
        <g transform={`translate(${l.x1} ${l.y1}) rotate(${a})`}>
          <rect x={0} y={-5} width={len * p} height={10} fill={BAU.ink} />
          {l.arrow && p > 0.8 && <path d={`M${len - 36} -28L${len} 0L${len - 36} 28Z`} fill={BAU.red} />}
        </g>
      </Full>
    );
  },
  head: { font: f(`'Jost'`), color: BAU.ink, weight: 800, lineHeight: 0.98, spacing: -1.5, cw: 0.56 },
  label: { font: f(`'Jost'`), color: BAU.ink, weight: 700, lineHeight: 1.12, cw: 0.53 },
  number: { font: f(`'Jost'`), color: BAU.red, weight: 800, spacing: -6, cw: 0.62 },
  tag: { fontFamily: f(`'Jost'`), fontWeight: 700, color: BAU.paper, background: BAU.ink, padding: '4px 20px' },
  mark: { color: BAU.red },
  enter: (t, i) => ({ transform: `translate${i % 2 ? 'Y' : 'X'}(${(1 - smooth(t, 18)) * (i % 2 ? 90 : -90)}px)`, opacity: Math.min(1, t / 5) }),
  camera: (t) => `translateX(${interpolate(t, [0, 1], [16, -16])}px)`,
  Wipe: ({ p, W, H, index, dir }) => {
    // a quarter circle swings across the sheet
    const r = Math.hypot(W, H) * 1.02;
    const x = dir === 'out' ? 0 : W;
    const y = dir === 'out' ? H : 0;
    return <Full W={W} H={H}><circle cx={x} cy={y} r={r * p} fill={pick(BAU_C, index)} /><circle cx={x} cy={y} r={r * p * 0.72} fill={BAU.ink} /><circle cx={x} cy={y} r={r * Math.max(0, p * 1.7 - 0.7)} fill={pick(BAU_C, index + 1)} /></Full>;
  },
};

// ============================================================ MEMPHIS GROUP
const MEM_BG = ['#FFC8DD', '#B9F0E1', '#FFE99A', '#CDC4FF'];
const MEM = ['#FF5C8A', '#19B5A5', '#FFB800', '#5B4BFF', '#FF7A3D'];
const MEM_HUE: Hues = { r: '#FF4F6D', o: '#FF7A3D', y: '#FFB800', g: '#19B57C', b: '#2F8BFF', p: '#8A5BFF' };
const memphisSkin: Skin = {
  pale: true,
  Bg: ({ W, H, index }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const shape = (k: number, i: number, x: number, y: number) => {
      const c = pick(MEM, i + index);
      const r = frame * (i % 2 ? 0.5 : -0.5) + i * 40;
      const s = bounce(frame - i * 2, 14);
      const tr = `translate(${x} ${y + Math.sin(frame / 18 + i) * 10}) rotate(${r}) scale(${Math.max(0, s)})`;
      const o = { stroke: '#161616', strokeWidth: 7, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
      return (
        <g key={`${k}-${i}`} transform={tr}>
          {k === 0 && <path d="M-80 0l27 -32l27 32l27 -32l27 32l27 -32" fill="none" stroke="#161616" strokeWidth={12} strokeLinejoin="round" />}
          {k === 1 && <path d="M0 -58L54 40H-54Z" fill={c} {...o} />}
          {k === 2 && <><circle r={46} fill={c} {...o} /><circle r={17} fill="#fff" {...o} /></>}
          {k === 3 && <path d="M-54 0a54 54 0 0 1 108 0Z" fill={c} {...o} />}
          {k === 4 && <path d="M-70 0q18 -44 35 0t35 0t35 0t35 0" fill="none" stroke={c} strokeWidth={16} strokeLinecap="round" />}
          {k === 5 && <path d="M-14 -46h28v32h32v28h-32v32h-28v-32h-32v-28h32Z" fill={c} {...o} />}
        </g>
      );
    };
    return (
      <AbsoluteFill style={{ background: pick(MEM_BG, index) }}>
        <Full W={W} H={H}>
          <defs>
            <pattern id={id} width={230} height={230} patternUnits="userSpaceOnUse">
              {Array.from({ length: 13 }, (_, i) => <path key={i} transform={`translate(${rnd(i + 1) * 210} ${rnd(i + 30) * 210}) rotate(${rnd(i) * 360}) scale(${0.7 + rnd(i + 7) * 0.6})`} d={i % 3 ? 'M0 0L18 6L12 20L-5 14Z' : 'M-12 0h24'} fill={i % 3 ? pick([...MEM, '#161616', '#fff'], i) : 'none'} stroke={i % 3 ? 'none' : '#161616'} strokeWidth={6} strokeLinecap="round" />)}
            </pattern>
          </defs>
          <rect width={W} height={H} fill={`url(#${id})`} opacity={0.55} />
          {[[0.03, 0.12], [0.97, 0.14], [0.01, 0.62], [0.99, 0.6], [0.05, 0.95], [0.94, 0.94]].map(([x, y], i) => shape((i + index + 6) % 6, i, W * x, H * y))}
        </Full>
      </AbsoluteFill>
    );
  },
  Art: ({ name, size, at, i, big }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const t = frame - at;
    const c = pick(MEM, i);
    const tones = natural(name, MEM_HUE, { a: pick(MEM, i + 1), b: pick(MEM, i + 2), c: pick(MEM, i + 3), d: '#161616', w: '#FFFFFF' });
    const s = Math.max(0.01, bounce(t - 2, 16, 2.8));
    const wig = Math.sin(t / 5) * 9 * Math.exp(-Math.max(0, t - 6) / 16) + Math.sin((frame + i * 20) / 16) * 2;
    return (
      <Svg size={size} pad={6}>
        <defs><pattern id={id} width={9} height={9} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width={9} height={9} fill={pick(MEM_BG, i + 1)} />{i % 2 ? <circle cx={4.5} cy={4.5} r={1.9} fill="#161616" /> : <rect width={4} height={9} fill={c} />}</pattern></defs>
        {big && <><circle cx={54} cy={55} r={48} fill="#161616" /><circle cx={49} cy={49} r={48} fill={`url(#${id})`} stroke="#161616" strokeWidth={2.4} /></>}
        <g transform={`translate(50 50) rotate(${wig}) scale(${s * (big ? 0.7 : 0.92)}) translate(-50 -50)`}>
          <g transform="translate(5 5)"><Flat name={name} tones={same('#161616')} outline={{ color: '#161616', width: 3 }} /></g>
          <Flat name={name} tones={tones} outline={{ color: '#161616', width: big ? 3 : 3.4 }} />
        </g>
      </Svg>
    );
  },
  Panel: ({ i, kind, children }) => <div style={{ position: 'absolute', inset: 0, background: kind === 'text' ? pick(['#fff', '#FFF3C4', '#E6FBF5'], i) : '#fff', border: '7px solid #161616', borderRadius: [0, 44, 0, 90][i % 4] / (kind === 'text' ? 1.5 : 1), boxShadow: `16px 16px 0 ${pick(MEM, i)}, 16px 16px 0 7px #161616`, margin: '0 14px 14px 0' }}><div style={{ transform: 'translate(-14px, -14px)' }}>{children}</div></div>,
  Link: (l) => {
    const frame = useCurrentFrame();
    const p = bounce(frame - l.at, 12);
    const a = (Math.atan2(l.y2 - l.y1, l.x2 - l.x1) * 180) / Math.PI;
    const m = mid(l);
    return <Full W={1} H={1}><g transform={`translate(${m.x} ${m.y}) rotate(${a}) scale(${p})`}>{l.arrow ? <path d="M-40 -13H2V-32L42 0L2 32V13H-40Z" fill="#FFB800" stroke="#161616" strokeWidth={7} strokeLinejoin="round" /> : <path d="M-44 0l15 -20l15 20l15 -20l15 20l15 -20l13 18" fill="none" stroke="#161616" strokeWidth={10} strokeLinejoin="round" strokeLinecap="round" />}</g></Full>;
  },
  head: { font: f(`'Archivo Black'`), color: '#161616', weight: 400, lineHeight: 1.06, shadow: '4px 4px 0 #fff, 8px 8px 0 #FF5C8A', cw: 0.63 },
  label: { font: f(`'Archivo Black'`), color: '#161616', weight: 400, lineHeight: 1.14, cw: 0.67 },
  number: { font: f(`'Archivo Black'`), color: '#5B4BFF', weight: 400, shadow: '6px 6px 0 #161616', cw: 0.74 },
  tag: { fontFamily: f(`'Archivo Black'`), color: '#161616', background: '#FFB800', border: '5px solid #161616', padding: '4px 20px', transform: 'rotate(-2deg)' },
  mark: { color: '#5B4BFF' },
  enter: (t, i) => ({ transform: `translateY(${(1 - bounce(t, 18, 2.4)) * 160}px) rotate(${(1 - smooth(t, 16)) * (i % 2 ? 9 : -9)}deg)`, opacity: Math.min(1, t / 4) }),
  Wipe: ({ p, W, H, dir }) => {
    const n = 7;
    const L = W + H;
    return (
      <Full W={W} H={H}>
        {Array.from({ length: n }, (_, i) => {
          const q = Math.max(0, Math.min(1, p * 1.9 - (i / n) * 0.9));
          const w = L / n + 2;
          return q > 0 && <path key={i} transform={`translate(${(L / n) * i} ${dir === 'out' ? (1 - q) * H : -(1 - q) * H})`} d={`M0 0H${w}L${w - H} ${H}H${-H}Z`} fill={pick([...MEM, '#161616', '#fff'], i)} />;
        })}
      </Full>
    );
  },
};

// ============================================================ GOUACHE TRAVEL POSTER
const GOU = [
  { sky: ['#F2B37A', '#F6CF9B', '#F9E3BE'], sun: '#E8623A', far: '#8FA6A8', mid: '#4F7F7B', near: '#234E52', ink: '#17383D', pop: '#C94A2B' },
  { sky: ['#7FB7BE', '#A9D0CB', '#DCE8D2'], sun: '#F7EAC2', far: '#7F9C8B', mid: '#4D7B55', near: '#26492F', ink: '#1C3A28', pop: '#D1762B' },
  { sky: ['#3C4A7A', '#7A6B99', '#D58F8C'], sun: '#F6D79A', far: '#5C5A86', mid: '#3B3E68', near: '#20254A', ink: '#1C2044', pop: '#C24F5A' },
  { sky: ['#E9C46A', '#F1D793', '#F8E9C0'], sun: '#D9532C', far: '#D79A5B', mid: '#B5653A', near: '#6E3426', ink: '#4A2219', pop: '#1F7A74' },
];
const GOU_HUE: Hues = { r: '#C2412D', o: '#D1762B', y: '#E5A62F', g: '#4A8554', b: '#3F7FA0', p: '#8A5A8C' };
const Brush: React.FC<{ id: string; scale: number; seed?: number }> = ({ id, scale, seed = 5 }) => (
  <filter id={id} x="-6%" y="-10%" width="112%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.09" numOctaves={3} seed={seed} result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale={scale} xChannelSelector="R" yChannelSelector="G" /></filter>
);
const gouacheSkin: Skin = {
  Bg: ({ W, H, index, dur }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const g = pick(GOU, index);
    const t = frame / dur;
    const m = Math.max(W, H);
    const x = index % 2 ? 0.22 : 0.78;
    const hills = (seed: number, y: number, amp: number) => {
      const n = 6;
      let d = `M-60 ${H * y}`;
      for (let i = 0; i <= n; i++) d += `Q${((i + 0.5) / n) * W * 1.1 - 60} ${H * y - amp * H * (0.3 + rnd(seed + i))} ${((i + 1) / n) * W * 1.1 - 60} ${H * (y + 0.02 * rnd(seed + i + 9))}`;
      return `${d}V${H + 60}H-60Z`;
    };
    return (
      <AbsoluteFill style={{ background: g.sky[2] }}>
        <Full W={W} H={H}>
          <defs><Brush id={id} scale={26} seed={3 + index + 1} /></defs>
          <g filter={`url(#${id})`}>
            <rect x={-60} y={-60} width={W + 120} height={H * 0.3 + 60} fill={g.sky[0]} />
            <rect x={-60} y={H * 0.27} width={W + 120} height={H * 0.24} fill={g.sky[1]} />
            <circle cx={W * x} cy={H * 0.4 + t * 14} r={m * 0.15} fill={g.sun} />
            <rect x={W * x - m * 0.24} y={H * 0.44} width={m * 0.36} height={16} rx={8} fill={g.sky[2]} transform={`translate(${t * 40} 0)`} />
            <rect x={W * x - m * 0.08} y={H * 0.36} width={m * 0.3} height={12} rx={6} fill={g.sky[2]} transform={`translate(${-t * 30} 0)`} />
          </g>
          <g filter={`url(#${id})`}><path d={hills(index * 7 + 1, 0.72, 0.24)} fill={g.far} transform={`translate(${-t * 12} 0)`} /></g>
          <g filter={`url(#${id})`}><path d={hills(index * 7 + 20, 0.84, 0.15)} fill={g.mid} transform={`translate(${-t * 26} 0)`} /></g>
          <g filter={`url(#${id})`}><path d={hills(index * 7 + 40, 0.96, 0.1)} fill={g.near} transform={`translate(${-t * 44} 0)`} /></g>
        </Full>
        <Texture W={W} H={H} freq="0.006 0.35" color="#fff" amount={0.3} blend="soft-light" />
      </AbsoluteFill>
    );
  },
  Over: ({ W, H }) => (
    <>
      <Texture W={W} H={H} freq={0.55} color="#4A3420" amount={0.2} seed={12} />
      {/* cream poster margin */}
      <AbsoluteFill style={{ boxShadow: `inset 0 0 0 ${W < 1200 ? 26 : 30}px #F6EBD3` }} />
    </>
  ),
  Art: ({ name, size, at, i, big }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const g = pick(GOU, i);
    const p = smooth(frame - at, 18);
    const tones = natural(name, GOU_HUE, { a: g.pop, b: g.mid, c: '#E9B44C', d: g.ink, w: '#BFD2CB' });
    const lift: Tones = { a: '#fff', b: '#fff', c: '#fff', d: 'transparent', w: 'transparent' };
    return (
      <Svg size={size} pad={5}>
        <defs>
          <filter id={id} x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.05 0.12" numOctaves={3} seed={i + 2} result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale={big ? 3.6 : 4} /></filter>
          {/* strokes of paint laid on from the left */}
          <clipPath id={`${id}c`}>{Array.from({ length: 6 }, (_, k) => <rect key={k} x={-8} y={-6 + k * 19} width={118 * Math.max(0, Math.min(1, p * 1.7 - k * 0.12))} height={19.6} />)}</clipPath>
          <clipPath id={`${id}h`}><path d="M-10 -10H70L20 110H-10Z" /></clipPath>
        </defs>
        <g clipPath={`url(#${id}c)`}><g filter={`url(#${id})`}>
          {big && <circle cx={50} cy={50} r={52} fill="#FBF1DA" />}
          <g transform={big ? 'translate(15 15) scale(0.7)' : undefined}>
            <Flat name={name} tones={tones} />
            <g clipPath={`url(#${id}h)`} opacity={0.18}><Flat name={name} tones={lift} /></g>
          </g>
        </g></g>
      </Svg>
    );
  },
  Panel: ({ w, h, i, at, children }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const p = smooth(frame - at, 14);
    return (
      <>
        <Full W={w} H={h}><defs><Brush id={id} scale={15} seed={i + 6} /></defs><g filter={`url(#${id})`}><rect width={w * p} height={h} fill="#FBF1DA" /></g></Full>
        {children}
      </>
    );
  },
  Link: (l) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const p = smooth(frame - l.at, 12);
    return (
      <Full W={1} H={1}>
        <defs><filter id={id} filterUnits="userSpaceOnUse" {...linkBox(l)}><feTurbulence type="fractalNoise" baseFrequency={0.06} numOctaves={3} seed={4} result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale={9} /></filter></defs>
        <g filter={`url(#${id})`} fill="none" stroke="#FBF1DA" strokeWidth={15} strokeLinecap="round" strokeLinejoin="round"><path d={`M${l.x1} ${l.y1}L${l.x1 + (l.x2 - l.x1) * p} ${l.y1 + (l.y2 - l.y1) * p + 0.5}`} />{l.arrow && p > 0.9 && <path d={headPath(l, 28)} />}</g>
      </Full>
    );
  },
  Heading: ({ text, size, center, look }) => {
    const frame = useCurrentFrame();
    const p = smooth(frame - 2, 16);
    return <div style={{ ...textCss(look, size), textAlign: center ? 'center' : 'left', textWrap: 'balance' as never, opacity: p, transform: `scale(${1.12 - 0.12 * p})`, WebkitTextStroke: `${size * 0.17}px #17383D`, paintOrder: 'stroke fill' }}>{text.split(/(\*[^*]+\*)/).map((s, i) => <span key={i} style={{ color: s.startsWith('*') ? '#F7C65B' : undefined }}>{s.replace(/\*/g, '')}</span>)}</div>;
  },
  head: { font: f(`'Josefin Sans'`), color: '#FBF1DA', weight: 700, upper: true, lineHeight: 1.08, spacing: 1, cw: 0.55 },
  label: { font: f(`'Josefin Sans'`), color: '#17383D', weight: 700, lineHeight: 1.14, cw: 0.53 },
  loose: { stroke: '#17383D' },
  number: { font: f(`'Josefin Sans'`), color: '#FBF1DA', weight: 700, spacing: 8, stroke: '#17383D', cw: 0.62 },
  tag: { fontFamily: f(`'Josefin Sans'`), fontWeight: 700, color: '#17383D', background: '#F7C65B', padding: '9px 26px 4px' },
  mark: { color: '#C94A2B' },
  enter: (t) => ({ opacity: Math.min(1, t / 6), transform: `translateY(${(1 - smooth(t, 18)) * 30}px)` }),
  Wipe: ({ p, W, H, dir }) => {
    const id = useDefId();
    const n = 6;
    // broad strokes of cream paint
    return (
      <Full W={W} H={H}>
        <defs><Brush id={id} scale={40} /></defs>
        <g filter={`url(#${id})`}>{Array.from({ length: n }, (_, i) => {
          const q = Math.max(0, Math.min(1, p * 1.6 - (i / n) * 0.6));
          const left = (i % 2 === 0) === (dir === 'out');
          return q > 0 && <rect key={i} x={left ? -80 : W + 80 - (W + 160) * q} y={(H / n) * i - 24} width={(W + 160) * q} height={H / n + 48} fill="#F6EBD3" />;
        })}</g>
      </Full>
    );
  },
};

// ============================================================ TAROT CARD
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const FOIL = 'linear-gradient(115deg, #8C6420 0%, #F6DE9A 22%, #B98A34 42%, #FFF0B8 58%, #A87A28 78%, #EBCB7A 100%)';
const TAROT_INK = '#2A1B3D';
const TAROT_C = ['#8E2B3C', '#24506B', '#5B3A78', '#2F6650'];
const TAROT_HUE: Hues = { r: '#9A2C3A', o: '#B5622B', y: '#C99A3E', g: '#2F6650', b: '#24607F', p: '#5B3A78' };
const tarotSkin: Skin = {
  Bg: ({ W, H, index }) => {
    const frame = useCurrentFrame();
    const r = Math.min(W, H) * 0.47;
    return (
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 42%, #4A1C4F 0%, #2A1038 48%, #12071C 100%)' }}>
        <Texture W={W} H={H} freq="0.5 0.9" color="#fff" amount={0.24} blend="soft-light" />
        <Full W={W} H={H} style={{ opacity: 0.32 }}>
          <g transform={`translate(${W / 2} ${H * 0.52}) rotate(${frame * 0.12 + index * 20})`} fill="none" stroke="#E3BE6A" strokeWidth={2.5}>
            <circle r={r} /><circle r={r * 0.93} /><circle r={r * 0.62} strokeDasharray="4 14" />
            {Array.from({ length: 12 }, (_, i) => <g key={i} transform={`rotate(${i * 30})`}><path d={`M0 ${-r * 0.93}V${-r}`} /><path d={`M0 ${-r * 0.62}L${r * 0.05} ${-r * 0.74}L0 ${-r * 0.9}L${-r * 0.05} ${-r * 0.74}Z`} /></g>)}
          </g>
        </Full>
        <Full W={W} H={H}>
          {Array.from({ length: 42 }, (_, i) => {
            const s = (0.5 + rnd(i * 5) * 0.9) * (0.6 + 0.4 * Math.sin(frame / 15 + i));
            return <path key={i} transform={`translate(${rnd(i * 3 + 1 + index) * W} ${rnd(i * 7 + 2 + index) * H}) scale(${s})`} d="M0 -9L2 -2L9 0L2 2L0 9L-2 2L-9 0L-2 -2Z" fill="#F3D88F" opacity={0.75} />;
          })}
        </Full>
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 50%, rgba(5,0,10,0.75) 110%)' }} />
      </AbsoluteFill>
    );
  },
  Art: ({ name, size, at, i, solo }) => {
    const frame = useCurrentFrame();
    const id = useDefId();
    const tones = natural(name, TAROT_HUE, { a: pick(TAROT_C, i), b: '#C99A3E', c: '#D9B45A', d: TAROT_INK, w: '#FBF0D2' });
    const p = smooth(frame - at - 6, 20);
    const pic = (
      <Svg size={solo ? size * 0.62 : size} pad={solo ? 10 : 20}>
        <defs><pattern id={id} width={2.6} height={2.6} patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><path d="M0 1.3H2.6" stroke={TAROT_INK} strokeWidth={0.5} opacity={0.65} /></pattern><clipPath id={`${id}c`}><rect x={50} y={-10} width={70} height={120} /></clipPath></defs>
        <g transform={`rotate(${frame * 0.15} 50 50)`} stroke="#B98A34" strokeWidth={1.1}>{Array.from({ length: 28 }, (_, k) => { const a = (k / 28) * Math.PI * 2; const r2 = 50 + (k % 2 ? 4 : 11) * p; return <path key={k} d={`M${50 + Math.cos(a) * 48} ${50 + Math.sin(a) * 48}L${50 + Math.cos(a) * r2} ${50 + Math.sin(a) * r2}`} />; })}</g>
        <circle cx={50} cy={50} r={47} fill="#F6E3B4" stroke="#B98A34" strokeWidth={1.4} />
        <g transform="translate(18 18) scale(0.64)">
          <Flat name={name} tones={tones} outline={{ color: TAROT_INK, width: 1.9 }} />
          <g clipPath={`url(#${id}c)`}>{iconParts(name).map((q, k) => !q.s && <path key={k} d={q.d} fill={`url(#${id})`} />)}</g>
        </g>
      </Svg>
    );
    if (!solo) return pic;
    // the single large picture is dealt as a full card
    const w = size * 0.7;
    const flip = interpolate(frame - at, [0, 20], [180, 0], clamp);
    return (
      <div style={{ width: size, height: size, display: 'grid', placeItems: 'center', perspective: 1600 }}>
        <div style={{ position: 'relative', width: w, height: size, transform: `rotateY(${flip + Math.sin(frame / 40) * 5}deg) rotateZ(${Math.sin(frame / 50 + i) * 1.4}deg)` }}>
          <CardFace w={w} h={size} label={pick(ROMAN, i)} back={flip > 90}>{pic}</CardFace>
        </div>
      </div>
    );
  },
  Panel: ({ w, h, i, at, kind, row, children }) => {
    const frame = useCurrentFrame();
    if (kind === 'text') {
      return (
        <div style={{ position: 'absolute', inset: 0, padding: 4, background: FOIL, borderRadius: 12, boxShadow: '0 14px 30px rgba(0,0,0,0.45)' }}>
          <div style={{ position: 'absolute', inset: 4, borderRadius: 9, background: 'linear-gradient(#F7E9C6, #E9D3A0)' }} />
          <div style={{ position: 'absolute', inset: 11, borderRadius: 5, border: '1.5px solid #A87A28' }} />
          <div style={{ position: 'relative', margin: -4 }}>{children}</div>
        </div>
      );
    }
    const flip = row ? 0 : interpolate(frame - at, [0, 18], [180, 0], clamp);
    return (
      <div style={{ position: 'absolute', inset: 0, perspective: 1800 }}>
        <div style={{ position: 'absolute', inset: 0, transform: `rotateY(${flip}deg) rotateZ(${(rnd(i + 4) - 0.5) * (row ? 0 : 3)}deg)` }}>
          <CardFace w={w} h={h} label={row ? '' : pick(ROMAN, i)} back={flip > 90}>{children}</CardFace>
        </div>
      </div>
    );
  },
  Link: (l) => {
    const frame = useCurrentFrame();
    const p = smooth(frame - l.at, 14);
    const m = mid(l);
    return (
      <Full W={1} H={1} style={{ filter: 'drop-shadow(0 0 8px #F3D88F)' }}>
        <path d={`M${l.x1} ${l.y1}L${l.x1 + (l.x2 - l.x1) * p} ${l.y1 + (l.y2 - l.y1) * p}`} stroke="#F3D88F" strokeWidth={4} strokeDasharray="2 12" strokeLinecap="round" />
        <path transform={`translate(${m.x} ${m.y}) scale(${p * 2.4}) rotate(${frame})`} d="M0 -9L2 -2L9 0L2 2L0 9L-2 2L-9 0L-2 -2Z" fill="#FFF0B8" />
        {l.arrow && p > 0.9 && <path d={headPath(l, 18)} fill="none" stroke="#F3D88F" strokeWidth={4} strokeLinecap="round" />}
      </Full>
    );
  },
  Heading: ({ text, size, center, look }) => {
    const frame = useCurrentFrame();
    const p = smooth(frame - 2, 20);
    return (
      <div style={{ ...textCss(look, size), textAlign: center ? 'center' : 'left', textWrap: 'balance' as never, opacity: p, transform: `scale(${1.1 - 0.1 * p})`, backgroundImage: FOIL, backgroundSize: '220% 100%', backgroundPosition: `${100 - ((frame * 0.8) % 100)}% 0`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', filter: 'drop-shadow(0 3px 2px rgba(0,0,0,0.6))' }}>{text.replace(/\*/g, '')}</div>
    );
  },
  head: { font: f(`'Cinzel'`), color: '#F3D88F', weight: 700, lineHeight: 1.12, spacing: 2, cw: 0.64 },
  label: { font: f(`'Cinzel'`), color: TAROT_INK, weight: 700, lineHeight: 1.16, cw: 0.72 },
  number: { font: f(`'Cinzel'`), color: '#F3D88F', weight: 900, shadow: '0 0 40px rgba(243,216,143,0.5), 0 5px 0 #7A5518', cw: 0.7 },
  tag: { fontFamily: f(`'Cinzel'`), fontWeight: 700, color: '#F3D88F', letterSpacing: 4 },
  mark: { color: '#8E2B3C' },
  // dealt from a deck off the lower edge
  enter: (t, i) => ({ transform: `translate(${(1 - smooth(t, 16)) * (i % 2 ? 500 : -500)}px, ${(1 - smooth(t, 16)) * 500}px) rotate(${(1 - smooth(t, 16)) * (i % 2 ? 60 : -60)}deg)`, opacity: Math.min(1, t / 3) }),
  Wipe: ({ p, W, H, dir }) => (
    <div style={{ position: 'absolute', left: 0, top: dir === 'out' ? (1 - p) * H : -(1 - p) * H, width: W, height: H, background: 'repeating-linear-gradient(90deg, #5A1030 0 60px, #7A1B42 90px, #3E0A22 130px, #5A1030 160px)', borderBottom: '14px solid #D9B45A', borderTop: '14px solid #D9B45A' }} />
  ),
};
/** Aged card with a gold foil border; `back` shows the patterned reverse. */
const CardFace: React.FC<{ w: number; h: number; label: string; back?: boolean; children: React.ReactNode }> = ({ w, h, label, back, children }) => {
  const id = useDefId();
  const r = Math.min(30, h * 0.08);
  return (
    <div style={{ position: 'absolute', inset: 0, borderRadius: r, background: FOIL, boxShadow: '0 26px 50px rgba(0,0,0,0.55)' }}>
      {back ? (
        <svg width={w} height={h} style={{ position: 'absolute', inset: 0 }}>
          <defs><pattern id={id} width={44} height={44} patternUnits="userSpaceOnUse"><rect width={44} height={44} fill="#3B1650" /><path d="M22 4L28 16L40 22L28 28L22 40L16 28L4 22L16 16Z" fill="none" stroke="#D9B45A" strokeWidth={2} /></pattern></defs>
          <rect x={8} y={8} width={w - 16} height={h - 16} rx={r - 6} fill={`url(#${id})`} />
        </svg>
      ) : (
        <>
          <div style={{ position: 'absolute', inset: 7, borderRadius: r - 5, background: 'radial-gradient(ellipse at center, #FAEECB 40%, #DFC48A 115%)' }} />
          <div style={{ position: 'absolute', inset: 16, borderRadius: Math.max(4, r - 12), border: '2.5px solid #A87A28' }} />
          {label && <div style={{ position: 'absolute', left: 0, right: 0, top: 22, textAlign: 'center', fontFamily: `'Cinzel'`, fontWeight: 700, fontSize: Math.max(18, Math.min(34, h * 0.06)), color: '#8C6420' }}>{label}</div>}
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>{children}</div>
        </>
      )}
    </div>
  );
};

export const ChalkboardVideo = illustrated(chalkSkin);
export const NewsprintVideo = illustrated(newsSkin);
export const ZineVideo = illustrated(zineSkin);
export const IsotypeVideo = illustrated(isotypeSkin);
export const BauhausVideo = illustrated(bauhausSkin);
export const MemphisVideo = illustrated(memphisSkin);
export const GouacheVideo = illustrated(gouacheSkin);
export const TarotVideo = illustrated(tarotSkin);
