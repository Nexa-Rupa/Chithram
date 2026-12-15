import React from 'react';
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { parseMarks, plain } from './common.tsx';
import { clamp } from './kit.tsx';

// Chithram's own animated charts and text effects (written from scratch).
// A scene opts in by starting its lines with a chart tag, e.g.
//   #bar %            <- kind, then optional unit
//   India: 68
//   China: 64
// Kinds: bar, hbar, line, donut, pie, progress, compare, timeline.

export type ChartKind = 'bar' | 'hbar' | 'line' | 'donut' | 'pie' | 'progress' | 'compare' | 'timeline';
export interface ChartItem { label: string; value: number; decimals: number; text: string }
export interface ChartSpec { kind: ChartKind; unit: string; items: ChartItem[] }
export interface ChartTheme { ink: string; muted: string; grid: string; soft: string; colors: string[]; font: string; numFont: string }

export const CHART_KINDS: ChartKind[] = ['bar', 'hbar', 'line', 'donut', 'pie', 'progress', 'compare', 'timeline'];
export const KIND_LABEL: Record<ChartKind, string> = { bar: 'Bar chart', hbar: 'Ranking', line: 'Trend', donut: 'Share', pie: 'Share', progress: 'Progress', compare: 'Head to head', timeline: 'Timeline' };

export function parseChart(lines: string[]): ChartSpec | null {
  const clean = lines.map((l) => plain(l).trim()).filter(Boolean);
  const m = clean[0]?.match(/^#\s*(hbar|bar|line|donut|pie|progress|compare|timeline)\b\s*(.*)$/i);
  if (!m) return null;
  const kind = m[1].toLowerCase() as ChartKind;
  const items = clean.slice(1).map((l) => {
    const mm = l.match(/^(.+?)\s*[:=]\s*(.+)$/);
    const label = (mm ? mm[1] : l).trim();
    const text = (mm ? mm[2] : '').trim();
    const num = text.replace(/,/g, '').match(/-?\d+(?:\.(\d+))?/);
    return { label, text, value: num ? Number(num[0]) : NaN, decimals: num?.[1]?.length ?? 0 };
  });
  if (kind === 'timeline') return items.length ? { kind, unit: '', items: items.slice(0, 6) } : null;
  const numeric = items.filter((i) => Number.isFinite(i.value));
  if (!numeric.length) return null;
  return { kind, unit: m[2].trim(), items: numeric.slice(0, kind === 'compare' ? 2 : kind === 'progress' ? 4 : 8) };
}

const PREFIX = ['$', '₹', '€', '£'];
export function fmtVal(n: number, d: number, unit: string) {
  const s = n.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
  if (!unit) return s;
  if (PREFIX.includes(unit)) return unit + s;
  return unit.length <= 2 ? s + unit : `${s} ${unit}`;
}

const ease = Easing.out(Easing.cubic);
const grow = (frame: number, at: number, dur = 28) => interpolate(frame, [at, at + dur], [0, 1], { ...clamp, easing: ease });

type P = { spec: ChartSpec; theme: ChartTheme; w: number; h: number; start: number; step: number; vertical: boolean };

const Bars: React.FC<P> = ({ spec, theme, w, h, start, step }) => {
  const frame = useCurrentFrame();
  const items = spec.items;
  const n = items.length;
  const max = Math.max(...items.map((i) => i.value), 0) || 1;
  const labelH = 90;
  const valH = 70;
  const plotH = h - labelH - valH;
  const gap = Math.min(48, (w / n) * 0.28);
  const bw = (w - gap * (n - 1)) / n;
  const top = items.findIndex((i) => i.value === max);
  const fs = Math.max(22, Math.min(34, bw / 5));
  return (
    <div style={{ position: 'relative', width: w, height: h }}>
      {[0.25, 0.5, 0.75, 1].map((g) => (
        <div key={g} style={{ position: 'absolute', left: 0, right: 0, top: valH + plotH * (1 - g), borderTop: `2px dashed ${theme.grid}`, opacity: grow(frame, start - 12, 14) }} />
      ))}
      <div style={{ position: 'absolute', left: 0, width: w, top: valH + plotH, height: 4, background: theme.ink, borderRadius: 2, transform: `scaleX(${grow(frame, start - 14, 18)})`, transformOrigin: 'left' }} />
      {items.map((it, i) => {
        const at = start + i * step;
        const t = grow(frame, at, 30);
        const bh = Math.max(0, plotH * (it.value / max) * t);
        const x = i * (bw + gap);
        const hot = i === top;
        return (
          <React.Fragment key={i}>
            <div style={{ position: 'absolute', left: x, width: bw, top: valH + plotH - bh, height: bh, background: hot ? theme.colors[0] : theme.soft, borderRadius: '14px 14px 0 0' }} />
            {frame >= at && (
              <div style={{ position: 'absolute', left: x - 20, width: bw + 40, top: valH + plotH - bh - 58, textAlign: 'center', fontFamily: theme.numFont, fontWeight: 700, fontSize: Math.min(48, bw / 3), color: hot ? theme.colors[0] : theme.ink }}>
                {fmtVal(it.value * t, it.decimals, spec.unit)}
              </div>
            )}
            <div style={{ position: 'absolute', left: x - 10, width: bw + 20, top: valH + plotH + 16, textAlign: 'center', fontFamily: theme.font, fontWeight: 700, fontSize: fs, lineHeight: 1.15, color: theme.ink, opacity: grow(frame, at - 6, 10) }}>{it.label}</div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

const HBars: React.FC<P> = ({ spec, theme, w, h, start, step, vertical }) => {
  const frame = useCurrentFrame();
  const items = spec.items;
  const n = items.length;
  const max = Math.max(...items.map((i) => i.value), 0) || 1;
  const rowH = Math.min(vertical ? 120 : 96, h / n);
  const labW = w * (vertical ? 0.34 : 0.26);
  const barMax = w - labW - (vertical ? 190 : 210);
  const top = items.findIndex((i) => i.value === max);
  const fs = Math.min(vertical ? 40 : 34, rowH * 0.36);
  return (
    <div style={{ position: 'relative', width: w, height: rowH * n }}>
      {items.map((it, i) => {
        const at = start + i * step;
        const t = grow(frame, at, 30);
        const hot = i === top;
        const slide = spring({ frame: frame - at + 4, fps: 30, config: { damping: 16 } });
        return (
          <div key={i} style={{ position: 'absolute', left: 0, top: i * rowH, height: rowH, width: w, display: 'flex', alignItems: 'center', opacity: Math.min(1, slide * 1.4), transform: `translateX(${(1 - slide) * -40}px)` }}>
            <div style={{ width: labW, paddingRight: 24, textAlign: 'right', fontFamily: theme.font, fontWeight: 700, fontSize: fs, color: theme.ink, lineHeight: 1.1 }}>{it.label}</div>
            <div style={{ height: rowH * 0.6, width: Math.max(6, barMax * (it.value / max) * t), background: hot ? theme.colors[0] : theme.soft, borderRadius: '0 12px 12px 0' }} />
            <div style={{ marginLeft: 18, fontFamily: theme.numFont, fontWeight: 700, fontSize: fs * 1.25, color: hot ? theme.colors[0] : theme.ink }}>{fmtVal(it.value * t, it.decimals, spec.unit)}</div>
          </div>
        );
      })}
    </div>
  );
};

const Line: React.FC<P> = ({ spec, theme, w, h, start, step }) => {
  const frame = useCurrentFrame();
  const items = spec.items;
  const n = items.length;
  const padX = 60;
  const padT = 80;
  const padB = 80;
  const vals = items.map((i) => i.value);
  const lo = Math.min(0, ...vals);
  const hi = Math.max(...vals) || 1;
  const X = (i: number) => padX + (n === 1 ? (w - 2 * padX) / 2 : ((w - 2 * padX) * i) / (n - 1));
  const Y = (v: number) => padT + (h - padT - padB) * (1 - (v - lo) / (hi - lo || 1));
  const d = items.map((it, i) => `${i ? 'L' : 'M'} ${X(i)} ${Y(it.value)}`).join(' ');
  const dur = Math.max(30, step * (n - 1) + 20);
  const t = interpolate(frame, [start, start + dur], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const id = `lg${Math.round(w)}${n}`;
  return (
    <svg width={w} height={h} style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={theme.colors[0]} stopOpacity={0.28} />
          <stop offset="1" stopColor={theme.colors[0]} stopOpacity={0} />
        </linearGradient>
        <clipPath id={`${id}c`}>
          <rect x={0} y={-100} width={padX + (w - 2 * padX) * t} height={h + 200} />
        </clipPath>
      </defs>
      {[0, 0.5, 1].map((g) => (
        <line key={g} x1={0} x2={w} y1={padT + (h - padT - padB) * g} y2={padT + (h - padT - padB) * g} stroke={theme.grid} strokeWidth={2} strokeDasharray="8 10" opacity={grow(frame, start - 12, 14)} />
      ))}
      <path d={`${d} L ${X(n - 1)} ${h - padB} L ${X(0)} ${h - padB} Z`} fill={`url(#${id})`} clipPath={`url(#${id}c)`} />
      <path d={d} fill="none" stroke={theme.colors[0]} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - t} />
      {items.map((it, i) => {
        const frac = n === 1 ? 0 : i / (n - 1);
        const on = interpolate(t, [frac - 0.02, frac + 0.04], [0, 1], clamp);
        const last = i === n - 1;
        return (
          <g key={i} opacity={on}>
            <circle cx={X(i)} cy={Y(it.value)} r={last ? 18 : 12} fill="#fff" stroke={theme.colors[0]} strokeWidth={7} />
            <text x={X(i)} y={Y(it.value) - 32} textAnchor="middle" fontFamily={theme.numFont} fontWeight={700} fontSize={last ? 50 : 36} fill={last ? theme.colors[0] : theme.ink}>
              {fmtVal(it.value, it.decimals, spec.unit)}
            </text>
          </g>
        );
      })}
      {items.map((it, i) => (
        <text key={i} x={X(i)} y={h - padB + 50} textAnchor="middle" fontFamily={theme.font} fontWeight={700} fontSize={30} fill={theme.muted} opacity={grow(frame, start - 8, 12)}>
          {it.label}
        </text>
      ))}
    </svg>
  );
};

const Donut: React.FC<P & { pie?: boolean }> = ({ spec, theme, w, h, start, step, vertical, pie }) => {
  const frame = useCurrentFrame();
  const items = spec.items;
  const total = items.reduce((a, b) => a + Math.max(0, b.value), 0) || 1;
  const size = vertical ? Math.min(w * 0.78, h * 0.6) : Math.min(h, w * 0.46);
  const r = size / 2 - 10;
  const sw = pie ? r : r * 0.36;
  const rr = pie ? r / 2 : r - sw / 2;
  const C = 2 * Math.PI * rr;
  const big = items.reduce((a, b, i) => (b.value > items[a].value ? i : a), 0);
  let acc = 0;
  const spin = interpolate(frame, [start - 10, start + 30], [-40, 0], { ...clamp, easing: ease });
  return (
    <div style={{ width: w, height: h, display: 'flex', flexDirection: vertical ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: vertical ? 40 : 90 }}>
      <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
        <svg width={size} height={size} style={{ transform: `rotate(${spin}deg)` }}>
          {!pie && <circle cx={size / 2} cy={size / 2} r={rr} fill="none" stroke={theme.grid} strokeWidth={sw} />}
          {items.map((it, i) => {
            const frac = Math.max(0, it.value) / total;
            const t = grow(frame, start + i * step, 26);
            const off = acc;
            acc += frac;
            return (
              <circle key={i} cx={size / 2} cy={size / 2} r={rr} fill="none" stroke={theme.colors[i % theme.colors.length]} strokeWidth={sw} strokeDasharray={`${Math.max(0, frac * t * C - (pie ? 0 : 4))} ${C}`} transform={`rotate(${off * 360 - 90} ${size / 2} ${size / 2})`} />
            );
          })}
        </svg>
        {!pie && (
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeContent: 'center', textAlign: 'center', opacity: grow(frame, start + big * step + 10, 12) }}>
            <div style={{ fontFamily: theme.numFont, fontWeight: 700, fontSize: size * 0.17, color: theme.colors[big % theme.colors.length], lineHeight: 1 }}>{Math.round((items[big].value / total) * 100)}%</div>
            <div style={{ fontFamily: theme.font, fontWeight: 700, fontSize: Math.max(22, size * 0.055), color: theme.ink, marginTop: 8, maxWidth: size * 0.5 }}>{items[big].label}</div>
          </div>
        )}
      </div>
      <div style={vertical ? { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px 40px' } : { display: 'flex', flexDirection: 'column', gap: 22 }}>
        {items.map((it, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 18, opacity: grow(frame, start + i * step, 12), fontFamily: theme.font, fontWeight: 700, fontSize: vertical ? 36 : 34, color: theme.ink }}>
            <div style={{ width: 28, height: 28, borderRadius: 8, background: theme.colors[i % theme.colors.length], flex: 'none' }} />
            <span>{it.label}</span>
            <span style={{ fontFamily: theme.numFont, color: theme.muted }}>{spec.unit ? fmtVal(it.value, it.decimals, spec.unit) : `${Math.round((it.value / total) * 100)}%`}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const Rings: React.FC<P> = ({ spec, theme, w, h, start, step, vertical }) => {
  const frame = useCurrentFrame();
  const items = spec.items;
  const n = items.length;
  const cols = vertical && n > 2 ? 2 : n;
  const rows = Math.ceil(n / cols);
  const size = Math.min((w - (cols - 1) * 50) / cols, (h - (rows - 1) * 60) / rows - 70, 380);
  const sw = size * 0.12;
  const r = size / 2 - sw / 2;
  const C = 2 * Math.PI * r;
  return (
    <div style={{ width: w, height: h, display: 'grid', gridTemplateColumns: `repeat(${cols}, ${size}px)`, justifyContent: 'center', alignContent: 'center', gap: '60px 50px' }}>
      {items.map((it, i) => {
        const at = start + i * step;
        const t = grow(frame, at, 36);
        const pct = Math.max(0, Math.min(100, it.value));
        const col = theme.colors[i % theme.colors.length];
        return (
          <div key={i} style={{ textAlign: 'center', opacity: grow(frame, at - 6, 10) }}>
            <div style={{ position: 'relative', width: size, height: size }}>
              <svg width={size} height={size}>
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={theme.grid} strokeWidth={sw} />
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={col} strokeWidth={sw} strokeLinecap="round" strokeDasharray={`${(pct / 100) * t * C} ${C}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
              </svg>
              <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontFamily: theme.numFont, fontWeight: 700, fontSize: size * 0.24, color: theme.ink }}>{fmtVal(it.value * t, it.decimals, spec.unit || '%')}</div>
            </div>
            <div style={{ fontFamily: theme.font, fontWeight: 700, fontSize: Math.max(24, Math.min(36, size * 0.11)), color: theme.ink, marginTop: 16 }}>{it.label}</div>
          </div>
        );
      })}
    </div>
  );
};

const Compare: React.FC<P> = ({ spec, theme, w, h, start, step, vertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const [a, b] = [spec.items[0], spec.items[1] ?? { label: '', value: 0, decimals: 0, text: '' }];
  const max = Math.max(a.value, b.value) || 1;
  const vs = spring({ frame: frame - start - 6, fps, config: { damping: 8 } });
  const side = (it: ChartItem, i: number) => {
    const at = start + i * Math.max(step, 14);
    const t = grow(frame, at, 34);
    const win = it.value === max;
    const col = win ? theme.colors[0] : theme.soft;
    const barH = (h - 260) * (it.value / max) * t;
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: h, opacity: grow(frame, at - 6, 10) }}>
        <div style={{ fontFamily: theme.numFont, fontWeight: 700, fontSize: vertical ? 110 : 96, color: win ? theme.colors[0] : theme.ink, lineHeight: 1 }}>{fmtVal(it.value * t, it.decimals, spec.unit)}</div>
        <div style={{ width: '62%', height: barH, background: col, borderRadius: '18px 18px 0 0', marginTop: 20 }} />
        <div style={{ fontFamily: theme.font, fontWeight: 800, fontSize: vertical ? 40 : 36, color: theme.ink, marginTop: 18, textAlign: 'center', minHeight: 50 }}>{it.label}</div>
      </div>
    );
  };
  return (
    <div style={{ position: 'relative', width: w, height: h, display: 'flex', gap: 40 }}>
      {side(a, 0)}
      {side(b, 1)}
      <div style={{ position: 'absolute', left: w / 2 - 60, top: h * 0.3, width: 120, height: 120, borderRadius: '50%', background: theme.ink, color: '#fff', display: 'grid', placeItems: 'center', fontFamily: theme.numFont, fontWeight: 700, fontSize: 52, transform: `scale(${vs}) rotate(${(1 - vs) * -90}deg)` }}>VS</div>
    </div>
  );
};

const Timeline: React.FC<P> = ({ spec, theme, w, h, start, step, vertical }) => {
  const frame = useCurrentFrame();
  const items = spec.items;
  const n = items.length;
  const dur = Math.max(30, step * (n - 1) + 24);
  const t = grow(frame, start, dur);
  if (vertical) {
    const rowH = Math.min(170, h / n);
    return (
      <div style={{ position: 'relative', width: w, height: rowH * n }}>
        <div style={{ position: 'absolute', left: 30, top: 20, width: 6, borderRadius: 3, background: theme.ink, height: (rowH * n - 40) * t }} />
        {items.map((it, i) => {
          const on = grow(frame, start + i * step, 14);
          return (
            <div key={i} style={{ position: 'absolute', left: 0, top: i * rowH, height: rowH, display: 'flex', gap: 34, opacity: on, transform: `translateX(${(1 - on) * 30}px)` }}>
              <div style={{ width: 66, height: 66, borderRadius: '50%', background: theme.colors[i % theme.colors.length], border: '8px solid #fff', boxShadow: `0 0 0 4px ${theme.ink}`, flex: 'none' }} />
              <div>
                <div style={{ fontFamily: theme.numFont, fontWeight: 700, fontSize: 52, color: theme.colors[i % theme.colors.length], lineHeight: 1 }}>{it.label}</div>
                <div style={{ fontFamily: theme.font, fontWeight: 600, fontSize: 36, color: theme.ink, marginTop: 8, maxWidth: w - 120, lineHeight: 1.2 }}>{it.text}</div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }
  const gap = w / n;
  const lineY = h * 0.36;
  return (
    <div style={{ position: 'relative', width: w, height: h }}>
      <div style={{ position: 'absolute', left: gap / 2, top: lineY - 3, height: 6, borderRadius: 3, background: theme.ink, width: (w - gap) * t }} />
      {items.map((it, i) => {
        const on = grow(frame, start + i * step, 14);
        const cx = gap * (i + 0.5);
        return (
          <div key={i} style={{ position: 'absolute', left: cx - gap / 2, width: gap, top: 0, textAlign: 'center', opacity: on }}>
            <div style={{ fontFamily: theme.numFont, fontWeight: 700, fontSize: 56, color: theme.colors[i % theme.colors.length], height: lineY - 50, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', transform: `translateY(${(1 - on) * 20}px)` }}>{it.label}</div>
            <div style={{ width: 54, height: 54, margin: '10px auto 0', borderRadius: '50%', background: theme.colors[i % theme.colors.length], border: '7px solid #fff', boxShadow: `0 0 0 4px ${theme.ink}`, transform: `scale(${on})` }} />
            <div style={{ fontFamily: theme.font, fontWeight: 600, fontSize: n > 4 ? 28 : 32, color: theme.ink, margin: '26px 14px 0', lineHeight: 1.25 }}>{it.text}</div>
          </div>
        );
      })}
    </div>
  );
};

export const Chart: React.FC<P> = (p) => {
  switch (p.spec.kind) {
    case 'bar':
      return <Bars {...p} />;
    case 'hbar':
      return <HBars {...p} />;
    case 'line':
      return <Line {...p} />;
    case 'donut':
      return <Donut {...p} />;
    case 'pie':
      return <Donut {...p} pie />;
    case 'progress':
      return <Rings {...p} />;
    case 'compare':
      return <Compare {...p} />;
    default:
      return <Timeline {...p} />;
  }
};

// ---------- text effects ----------

export type TextFx = 'rise' | 'sweep' | 'type' | 'blur' | 'drop' | 'punch';
export const FX_ORDER: TextFx[] = ['rise', 'sweep', 'type', 'blur', 'drop', 'punch'];

export const FxText: React.FC<{ text: string; fx: TextFx; start?: number; size: number; color: string; accent: string; font: string; weight?: number; upper?: boolean; lineHeight?: number }> = ({ text, fx, start = 0, size, color, accent, font, weight = 800, upper, lineHeight = 1.08 }) => {
  const frame = useCurrentFrame() - start;
  const { fps } = useVideoConfig();
  const parts = parseMarks(text);
  const words: { w: string; mark: boolean }[] = [];
  parts.forEach((p) => p.text.split(/\s+/).filter(Boolean).forEach((w) => words.push({ w, mark: p.mark })));
  const base: React.CSSProperties = { fontFamily: font, fontWeight: weight, fontSize: size, lineHeight, color, textTransform: upper ? 'uppercase' : undefined };

  if (fx === 'type') {
    const full = words.map((x) => x.w).join(' ');
    const shown = Math.max(0, Math.floor(frame * 1.6));
    let k = 0;
    return (
      <div style={base}>
        {words.map((x, i) => {
          const s = k;
          k += x.w.length + 1;
          const vis = x.w.slice(0, Math.max(0, shown - s));
          return (
            <span key={i} style={{ color: x.mark ? accent : color }}>
              {vis}
              {shown > s + x.w.length && i < words.length - 1 ? ' ' : ''}
            </span>
          );
        })}
        <span style={{ display: 'inline-block', width: size * 0.08, height: size * 0.9, marginLeft: 6, verticalAlign: '-0.1em', background: accent, opacity: shown < full.length || Math.floor(frame / 15) % 2 === 0 ? 1 : 0 }} />
      </div>
    );
  }

  if (fx === 'blur' || fx === 'drop') {
    let c = 0;
    return (
      <div style={base}>
        {words.map((x, i) => (
          <span key={i} style={{ display: 'inline-block', whiteSpace: 'nowrap', color: x.mark ? accent : color }}>
            {[...x.w].map((ch, j) => {
              const at = c++ * (fx === 'blur' ? 1.1 : 1.6);
              if (fx === 'blur') {
                const t = interpolate(frame, [at, at + 12], [0, 1], clamp);
                return (
                  <span key={j} style={{ display: 'inline-block', opacity: t, filter: `blur(${(1 - t) * 14}px)` }}>
                    {ch}
                  </span>
                );
              }
              const s = spring({ frame: frame - at, fps, config: { damping: 11, stiffness: 180 } });
              return (
                <span key={j} style={{ display: 'inline-block', opacity: Math.min(1, s * 2), transform: `translateY(${-(1 - s) * size * 0.8}px) rotate(${(1 - s) * -18}deg)` }}>
                  {ch}
                </span>
              );
            })}
            {i < words.length - 1 ? ' ' : ''}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div style={base}>
      {words.map((x, i) => {
        const at = i * (fx === 'punch' ? 4 : 3);
        const s = spring({ frame: frame - at, fps, config: fx === 'punch' ? { damping: 9, stiffness: 220 } : { damping: 15 } });
        const sweepT = interpolate(frame, [words.length * 3 + 6, words.length * 3 + 20], [0, 1], { ...clamp, easing: ease });
        const style: React.CSSProperties =
          fx === 'punch'
            ? { opacity: Math.min(1, s * 2), transform: `scale(${1.7 - 0.7 * s})` }
            : { opacity: Math.min(1, s * 1.5), transform: `translateY(${(1 - s) * size * 0.55}px)` };
        const mark: React.CSSProperties =
          fx === 'sweep' && x.mark
            ? { color, backgroundImage: `linear-gradient(${accent}, ${accent})`, backgroundRepeat: 'no-repeat', backgroundPosition: '0 88%', backgroundSize: `${sweepT * 100}% 38%` }
            : { color: x.mark ? accent : color };
        return (
          <React.Fragment key={i}>
            <span style={{ display: 'inline-block', ...style, ...mark }}>{x.w}</span>
            {i < words.length - 1 ? ' ' : ''}
          </React.Fragment>
        );
      })}
    </div>
  );
};
