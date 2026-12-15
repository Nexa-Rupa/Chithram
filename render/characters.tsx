import React from 'react';
import { useCurrentFrame } from 'remotion';
import type { CastId, Expr } from '../shared/types.ts';

// Original Chithram cast: Meera, Arjun (kids) and Bot. Pure SVG, so they render anywhere.

const LOOKS = {
  meera: { skin: '#C98B5E', hair: '#2B1B14', shirt: '#FF7A59', pants: '#3D5A80', bow: '#FFD23F' },
  arjun: { skin: '#A86B43', hair: '#1C1310', shirt: '#2EC4B6', pants: '#2F3E46', bow: '' },
} as const;

const INK = '#1E1B2E';

function Mouth({ expr, open }: { expr: Expr; open: number }) {
  if (open > 0.15) {
    return <ellipse cx={0} cy={22} rx={11} ry={4 + open * 9} fill="#5B1E2D" stroke={INK} strokeWidth={3} />;
  }
  switch (expr) {
    case 'happy':
      return <path d="M -14 16 Q 0 34 14 16" fill="#5B1E2D" stroke={INK} strokeWidth={3} strokeLinejoin="round" />;
    case 'worried':
      return <path d="M -12 26 Q 0 16 12 26" fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />;
    case 'surprised':
      return <circle cx={0} cy={22} r={8} fill="#5B1E2D" stroke={INK} strokeWidth={3} />;
    default:
      return <path d="M -10 20 Q 0 27 10 20" fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />;
  }
}

function useBlink(seed: number) {
  const f = useCurrentFrame() + seed * 37;
  return f % 110 < 4 ? 0.1 : 1;
}

export const Kid: React.FC<{ who: 'meera' | 'arjun'; expr?: Expr; talking?: boolean; size?: number; wave?: boolean; flip?: boolean }> = ({
  who, expr = 'neutral', talking = false, size = 360, wave = false, flip = false,
}) => {
  const frame = useCurrentFrame();
  const c = LOOKS[who];
  const blink = useBlink(who === 'meera' ? 1 : 2);
  const open = talking ? Math.max(0, Math.sin(frame * 0.9) * 0.6 + Math.sin(frame * 0.37) * 0.4) : 0;
  const bob = Math.sin(frame / 9 + (who === 'meera' ? 0 : 2)) * 4 + (talking ? Math.sin(frame * 0.45) * 2 : 0);
  const armR = wave ? -120 + Math.sin(frame / 3) * 25 : expr === 'surprised' ? -40 : 10;
  const brow = expr === 'worried' ? 8 : expr === 'surprised' ? -8 : 0;
  return (
    <svg width={size} height={size * 1.5} viewBox="-150 -170 300 450" style={{ overflow: 'visible', transform: flip ? 'scaleX(-1)' : undefined }}>
      <g transform={`translate(0 ${bob})`}>
        {/* legs */}
        <rect x={-40} y={170} width={30} height={90} rx={12} fill={c.pants} stroke={INK} strokeWidth={5} />
        <rect x={10} y={170} width={30} height={90} rx={12} fill={c.pants} stroke={INK} strokeWidth={5} />
        <ellipse cx={-25} cy={262} rx={28} ry={14} fill={INK} />
        <ellipse cx={25} cy={262} rx={28} ry={14} fill={INK} />
        {/* arms */}
        <g transform={`rotate(-10 -62 70)`}>
          <rect x={-80} y={60} width={26} height={100} rx={13} fill={c.skin} stroke={INK} strokeWidth={5} />
        </g>
        <g transform={`rotate(${armR} 62 70)`}>
          <rect x={54} y={60} width={26} height={100} rx={13} fill={c.skin} stroke={INK} strokeWidth={5} />
        </g>
        {/* body */}
        <path d="M -62 70 Q -66 50 -40 45 L 40 45 Q 66 50 62 70 L 58 180 L -58 180 Z" fill={c.shirt} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <circle cx={0} cy={110} r={12} fill="#FFFFFF" opacity={0.85} />
        {/* neck + head */}
        <rect x={-16} y={20} width={32} height={34} fill={c.skin} stroke={INK} strokeWidth={5} />
        <circle cx={0} cy={-40} r={78} fill={c.skin} stroke={INK} strokeWidth={6} />
        {/* hair */}
        {who === 'meera' ? (
          <>
            <path d="M -80 -30 Q -90 -130 0 -122 Q 92 -128 82 -30 Q 60 -88 0 -86 Q -56 -88 -80 -30 Z" fill={c.hair} stroke={INK} strokeWidth={5} />
            <circle cx={-82} cy={-10} r={22} fill={c.hair} stroke={INK} strokeWidth={5} />
            <circle cx={82} cy={-10} r={22} fill={c.hair} stroke={INK} strokeWidth={5} />
            <path d="M 30 -122 l 26 -16 l 4 26 z M 30 -122 l -22 -20 l -6 26 z" fill={c.bow} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
          </>
        ) : (
          <path d="M -78 -40 Q -84 -126 -10 -124 Q 40 -140 70 -100 Q 92 -70 78 -40 L 60 -72 L 30 -84 L 0 -74 L -30 -86 L -60 -70 Z" fill={c.hair} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        )}
        {/* face */}
        <g transform="translate(0 -30)">
          <g transform={`translate(0 ${brow * 0.3})`}>
            <path d={`M -42 ${-34 + brow} L -18 ${-38}`} stroke={INK} strokeWidth={5} strokeLinecap="round" />
            <path d={`M 18 -38 L 42 ${-34 + brow}`} stroke={INK} strokeWidth={5} strokeLinecap="round" />
          </g>
          <ellipse cx={-28} cy={-12} rx={11} ry={13 * blink} fill={INK} />
          <ellipse cx={28} cy={-12} rx={11} ry={13 * blink} fill={INK} />
          <circle cx={-24} cy={-17} r={3.5} fill="#FFF" opacity={blink} />
          <circle cx={32} cy={-17} r={3.5} fill="#FFF" opacity={blink} />
          <ellipse cx={-48} cy={12} rx={11} ry={7} fill="#FF8A80" opacity={0.55} />
          <ellipse cx={48} cy={12} rx={11} ry={7} fill="#FF8A80" opacity={0.55} />
          <Mouth expr={expr} open={open} />
        </g>
      </g>
    </svg>
  );
};

export const Bot: React.FC<{ expr?: Expr; talking?: boolean; size?: number }> = ({ expr = 'happy', talking = false, size = 320 }) => {
  const frame = useCurrentFrame();
  const hover = Math.sin(frame / 12) * 10;
  const open = talking ? Math.abs(Math.sin(frame * 0.7)) : 0;
  const blink = useBlink(3);
  const glow = 0.6 + Math.sin(frame / 6) * 0.4;
  return (
    <svg width={size} height={size * 1.3} viewBox="-150 -170 300 390" style={{ overflow: 'visible' }}>
      <ellipse cx={0} cy={205} rx={70 - hover} ry={12} fill="#000" opacity={0.15} />
      <g transform={`translate(0 ${hover})`}>
        <line x1={0} y1={-120} x2={0} y2={-150} stroke={INK} strokeWidth={6} />
        <circle cx={0} cy={-156} r={12} fill="#FF5D8F" stroke={INK} strokeWidth={5} opacity={0.5 + glow * 0.5} />
        <rect x={-110} y={-122} width={220} height={160} rx={46} fill="#E8EEFF" stroke={INK} strokeWidth={6} />
        <rect x={-86} y={-98} width={172} height={110} rx={30} fill="#1E1B2E" />
        {expr === 'happy' && !talking ? (
          <>
            <path d="M -56 -46 q 16 -20 32 0" stroke="#5CF2C6" strokeWidth={8} fill="none" strokeLinecap="round" />
            <path d="M 24 -46 q 16 -20 32 0" stroke="#5CF2C6" strokeWidth={8} fill="none" strokeLinecap="round" />
          </>
        ) : (
          <>
            <ellipse cx={-40} cy={-50} rx={14} ry={16 * blink} fill="#5CF2C6" />
            <ellipse cx={40} cy={-50} rx={14} ry={16 * blink} fill="#5CF2C6" />
          </>
        )}
        <rect x={-26} y={-14 - open * 6} width={52} height={6 + open * 14} rx={5} fill="#5CF2C6" />
        <rect x={-80} y={46} width={160} height={120} rx={36} fill="#7C4DFF" stroke={INK} strokeWidth={6} />
        <circle cx={0} cy={100} r={20} fill="#FFD23F" stroke={INK} strokeWidth={5} />
        <rect x={-122} y={64} width={36} height={80} rx={18} fill="#E8EEFF" stroke={INK} strokeWidth={5} transform={`rotate(${talking ? Math.sin(frame / 4) * 12 : 8} -104 70)`} />
        <rect x={86} y={64} width={36} height={80} rx={18} fill="#E8EEFF" stroke={INK} strokeWidth={5} transform={`rotate(${talking ? -Math.sin(frame / 4) * 12 : -8} 104 70)`} />
      </g>
    </svg>
  );
};

export const Character: React.FC<{ who: CastId; expr?: Expr; talking?: boolean; size?: number; wave?: boolean; flip?: boolean }> = ({ who, ...rest }) =>
  who === 'bot' ? <Bot expr={rest.expr} talking={rest.talking} size={(rest.size ?? 360) * 0.9} /> : <Kid who={who} {...rest} />;
