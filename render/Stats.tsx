import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { RenderScene, VideoProps } from '../shared/types.ts';
import { Captions, parseMarks, plain } from './common.tsx';
import { SceneTrack, beat, clamp, f, speakFrames } from './kit.tsx';
import { Chart, parseChart } from './charts.tsx';

// Stats & Top-10 Short: bold colour fields, the hook pops in word by word,
// numbers count up, list items stack in with rank chips.
const PALETTES = [
  { bg: '#FF4D2E', ink: '#FFFFFF', pop: '#111111', card: '#FFFFFF', cardInk: '#111111' },
  { bg: '#111111', ink: '#FFFFFF', pop: '#C6FF3D', card: '#1E1E1E', cardInk: '#FFFFFF' },
  { bg: '#2F5BFF', ink: '#FFFFFF', pop: '#FFE14D', card: '#FFFFFF', cardInk: '#111111' },
  { bg: '#FFE14D', ink: '#111111', pop: '#FF4D2E', card: '#111111', cardInk: '#FFFFFF' },
  { bg: '#16C47F', ink: '#08261A', pop: '#FFFFFF', card: '#08261A', cardInk: '#FFFFFF' },
];
const HEAD = f(`'Anton'`);
const SANS = f(`'Inter'`);

/** "71% of Earth is water" / "1.4 billion | people" -> { value: 71, suffix: '%', label } */
function parseStat(line: string) {
  const t = plain(line).trim();
  const m = t.match(/^([$₹€£]?)(\d[\d,]*(?:\.\d+)?)\s*(%|x|×|k|K|M|B|cr|crore|lakh|million|billion|trillion|km|kg|°C|years?|days?|hours?)?\s*(?:[|:–—-]\s*)?(.*)$/);
  if (!m) return null;
  const value = Number(m[2].replace(/,/g, ''));
  if (!Number.isFinite(value)) return null;
  const decimals = (m[2].split('.')[1] ?? '').length;
  return { prefix: m[1], value, decimals, suffix: m[3] ? (m[3].length > 2 ? ` ${m[3]}` : m[3]) : '', label: m[4] };
}

function fmt(n: number, decimals: number) {
  return n.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

const Hook: React.FC<{ text: string; color: string; pop: string; size: number }> = ({ text, color, pop, size }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  let k = 0;
  return (
    <div style={{ fontFamily: HEAD, fontSize: size, lineHeight: 1.02, color, textTransform: 'uppercase', letterSpacing: 0.5 }}>
      {parseMarks(text).flatMap((part, pi) =>
        part.text.split(/(\s+)/).map((w, wi) => {
          if (!w.trim()) return <span key={`${pi}-${wi}`}>{w}</span>;
          const at = 2 + k++ * 4;
          const s = spring({ frame: frame - at, fps, config: { damping: 9, stiffness: 200 } });
          return (
            <span key={`${pi}-${wi}`} style={{ display: 'inline-block', transform: `translateY(${(1 - s) * 60}px) scale(${0.6 + 0.4 * s})`, opacity: Math.min(1, s * 1.5), color: part.mark ? pop : color }}>
              {w}
            </span>
          );
        }),
      )}
    </div>
  );
};

const StatCard: React.FC<{ line: string; at: number; pal: (typeof PALETTES)[number]; vertical: boolean; big: boolean }> = ({ line, at, pal, vertical, big }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - at, fps, config: { damping: 14 } });
  if (frame < at) return null;
  const st = parseStat(line)!;
  const count = interpolate(frame, [at, at + 36], [0, st.value], { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 3) });
  return (
    <div style={{ background: pal.card, color: pal.cardInk, borderRadius: 28, padding: vertical ? '30px 40px' : '26px 36px', marginBottom: 24, transform: `translateY(${(1 - s) * 80}px) rotate(${(1 - s) * -4}deg)`, opacity: s, boxShadow: '0 18px 40px rgba(0,0,0,0.22)' }}>
      <div style={{ fontFamily: HEAD, fontSize: big ? (vertical ? 190 : 150) : vertical ? 120 : 96, lineHeight: 1, color: pal.card === '#FFFFFF' ? pal.bg : pal.pop }}>
        {st.prefix}
        {fmt(count, st.decimals)}
        {st.suffix}
      </div>
      {st.label && <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: vertical ? 44 : 36, marginTop: 10, lineHeight: 1.25 }}>{st.label}</div>}
    </div>
  );
};

const RankItem: React.FC<{ line: string; rank: number; at: number; pal: (typeof PALETTES)[number]; vertical: boolean }> = ({ line, rank, at, pal, vertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - at, fps, config: { damping: 13 } });
  if (frame < at) return null;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 24, background: pal.card, color: pal.cardInk, borderRadius: 22, padding: vertical ? '22px 30px' : '18px 28px', marginBottom: 20, transform: `translateX(${(1 - s) * 160}px)`, opacity: s, boxShadow: '0 12px 30px rgba(0,0,0,0.18)' }}>
      <div style={{ flex: 'none', width: vertical ? 96 : 80, height: vertical ? 96 : 80, borderRadius: '50%', background: pal.pop, color: pal.pop === '#FFFFFF' || pal.pop === '#FFE14D' || pal.pop === '#C6FF3D' ? '#111' : '#fff', fontFamily: HEAD, fontSize: vertical ? 54 : 44, display: 'grid', placeItems: 'center' }}>{rank}</div>
      <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: vertical ? 48 : 38, lineHeight: 1.2 }}>
        {parseMarks(line).map((p, i) => (
          <span key={i} style={p.mark ? { textDecoration: `underline 6px ${pal.pop}`, textUnderlineOffset: 8 } : undefined}>
            {p.text}
          </span>
        ))}
      </div>
    </div>
  );
};

const Card: React.FC<{ scene: RenderScene; index: number; total: number }> = ({ scene, index, total }) => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  const vertical = width < 1200;
  const pal = PALETTES[index % PALETTES.length];
  const lines = scene.lines.filter((l) => l.trim()).slice(0, 5);
  const stats = lines.map(parseStat);
  const allStats = lines.length > 0 && stats.every(Boolean);
  const chart = parseChart(scene.lines);
  const dark = pal.card !== '#FFFFFF';
  const chartW = vertical ? width - 140 - 60 : (width - 220) * 0.54 - 80 - 60;
  const chartH = vertical ? 760 : 640;
  const wipe = interpolate(frame, [0, 10], [100, 0], clamp);
  const hookLen = plain(scene.heading).length;
  const hookSize = vertical ? (hookLen > 30 ? 104 : hookLen > 18 ? 128 : 160) : hookLen > 30 ? 92 : 120;
  const firstAt = 8 + plain(scene.heading).split(/\s+/).length * 4 + 6;
  // ranked lists count down: last line is #1 if the heading says "top"
  const countdown = /\btop\b/i.test(scene.heading);

  return (
    <AbsoluteFill style={{ background: pal.bg, overflow: 'hidden', clipPath: `inset(0 0 0 ${wipe}%)` }}>
      <div style={{ position: 'absolute', right: vertical ? 60 : 60, bottom: vertical ? 260 : -60, fontFamily: HEAD, fontSize: vertical ? 700 : 640, lineHeight: 1, color: pal.ink, opacity: 0.07 }}>{index + 1}</div>
      <div style={{ position: 'absolute', left: vertical ? 70 : 110, top: vertical ? 120 : 60, fontFamily: SANS, fontWeight: 800, fontSize: 26, letterSpacing: 4, color: pal.ink, opacity: 0.75 }}>
        {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
      </div>
      <div style={{ position: 'absolute', left: vertical ? 70 : 110, right: vertical ? 70 : 110, top: vertical ? 200 : 120, display: 'flex', flexDirection: vertical ? 'column' : 'row', gap: vertical ? 60 : 80, alignItems: vertical ? 'stretch' : 'flex-start' }}>
        <div style={{ flex: vertical ? 'none' : '0 0 46%' }}>
          <Hook text={scene.heading} color={pal.ink} pop={pal.pop} size={hookSize} />
          {scene.say?.trim() && frame > firstAt && (
            <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: vertical ? 30 : 24, color: pal.ink, opacity: 0.75 * interpolate(frame, [firstAt, firstAt + 10], [0, 1], clamp), marginTop: 26 }}>{scene.say}</div>
          )}
        </div>
        <div style={{ flex: 1 }}>
          {chart && (
            <div style={{ background: pal.card, borderRadius: 28, padding: 30, boxShadow: '0 18px 40px rgba(0,0,0,0.22)', opacity: interpolate(frame, [firstAt - 8, firstAt], [0, 1], clamp) }}>
              <Chart
                spec={chart}
                theme={{ ink: pal.cardInk, muted: dark ? '#9CA3AF' : '#6B7280', grid: dark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.1)', soft: dark ? '#4A4F5C' : '#D3D6DE', colors: [pal.card === '#FFFFFF' ? pal.bg : pal.pop, '#3D5AFE', '#00B894', '#F4B400', '#E84393', '#7C4DFF'], font: SANS, numFont: HEAD }}
                w={chartW}
                h={chartH}
                start={firstAt}
                step={Math.round(Math.max(6, Math.min(36, (speakFrames(scene) * 0.6 - firstAt) / Math.max(1, chart.items.length))))}
                vertical={vertical}
              />
            </div>
          )}
          {!chart && lines.map((l, i) =>
            allStats || stats[i] ? (
              <StatCard key={i} line={l} at={Math.max(firstAt, beat(scene, i, lines.length, firstAt))} pal={pal} vertical={vertical} big={lines.length === 1} />
            ) : (
              <RankItem key={i} line={l} rank={countdown ? lines.length - i : i + 1} at={Math.max(firstAt, beat(scene, i, lines.length, firstAt))} pal={pal} vertical={vertical} />
            ),
          )}
        </div>
      </div>
      <Captions scene={scene} vertical={vertical} bottom={vertical ? 200 : 40} />
    </AbsoluteFill>
  );
};

const Title: React.FC<{ title: string }> = ({ title }) => {
  const { width } = useVideoConfig();
  const vertical = width < 1200;
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#111', justifyContent: 'center', padding: vertical ? 70 : 140, opacity: interpolate(frame, [50, 60], [1, 0], clamp) }}>
      <Hook text={title} color="#fff" pop="#C6FF3D" size={vertical ? 150 : 140} />
    </AbsoluteFill>
  );
};

export const StatsVideo: React.FC<VideoProps> = (p) => (
  <SceneTrack p={p} bg="#111" title={<Title title={p.title} />} render={(s, i) => <Card scene={s} index={i} total={p.scenes.length} />} />
);
