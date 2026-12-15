import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { RenderScene, VideoProps } from '../shared/types.ts';
import { Captions } from './common.tsx';
import { Chart, FX_ORDER, FxText, KIND_LABEL, parseChart, type ChartTheme } from './charts.tsx';
import { SceneTrack, beat, clamp, f, speakFrames } from './kit.tsx';

// Data & Charts Explainer: clean editorial data-journalism look. Each scene is
// a headline (with a rotating text effect) and one animated chart.
const BG = '#F6F4EF';
export const DATA_THEME: ChartTheme = {
  ink: '#14213D',
  muted: '#6B7280',
  grid: 'rgba(20,33,61,0.12)',
  soft: '#BAC4DA',
  colors: ['#3D5AFE', '#FF6B35', '#00B894', '#F4B400', '#E84393', '#7C4DFF'],
  font: f(`'Inter'`),
  numFont: f(`'Oswald'`),
};
const HEAD = f(`'Poppins'`);

const Page: React.FC<{ scene: RenderScene; index: number }> = ({ scene, index }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const vertical = width < 1200;
  const spec = parseChart(scene.lines);
  const fx = FX_ORDER[index % FX_ORDER.length];
  const padX = vertical ? 80 : 120;
  const start = 26;
  const n = spec?.items.length ?? 1;
  const step = Math.round(Math.max(6, Math.min(40, (speakFrames(scene) * 0.6 - start) / Math.max(1, n))));
  const chartTop = vertical ? 640 : 330;
  const chartW = width - padX * 2;
  const chartH = vertical ? 900 : 620;
  const enter = interpolate(frame, [0, 14], [60, 0], { ...clamp });
  const facts = spec ? [] : scene.lines.filter((l) => l.trim()).slice(0, 4);
  const accent = DATA_THEME.colors[index % 3 === 1 ? 1 : 0];

  return (
    <AbsoluteFill style={{ background: BG, overflow: 'hidden' }}>
      {/* faint dot grid */}
      <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(20,33,61,0.09) 2px, transparent 2px)', backgroundSize: '44px 44px' }} />
      <div style={{ position: 'absolute', left: padX, right: padX, top: vertical ? 200 : 70, transform: `translateX(${enter}px)`, opacity: interpolate(frame, [0, 8], [0, 1], clamp) }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontFamily: DATA_THEME.font, fontWeight: 800, fontSize: vertical ? 28 : 24, letterSpacing: 4, color: accent, textTransform: 'uppercase', marginBottom: 18 }}>
          <span style={{ width: 40, height: 6, background: accent, borderRadius: 3 }} />
          {String(index + 1).padStart(2, '0')} · {spec ? KIND_LABEL[spec.kind] : 'Key facts'}
        </div>
        <FxText text={scene.heading} fx={fx} start={4} size={vertical ? 80 : 72} color={DATA_THEME.ink} accent={accent} font={HEAD} />
      </div>
      <div style={{ position: 'absolute', left: padX, top: chartTop, width: chartW, height: chartH, display: 'flex', alignItems: vertical ? 'flex-start' : 'center' }}>
        {spec ? (
          <Chart spec={spec} theme={{ ...DATA_THEME, colors: index % 3 === 1 ? [DATA_THEME.colors[1], ...DATA_THEME.colors.filter((_, i) => i !== 1)] : DATA_THEME.colors }} w={chartW} h={chartH} start={start} step={step} vertical={vertical} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 34 }}>
            {facts.map((l, i) => {
              const at = beat(scene, i, facts.length, start);
              return frame < at ? null : (
                <div key={i} style={{ display: 'flex', gap: 26, alignItems: 'baseline' }}>
                  <div style={{ fontFamily: DATA_THEME.numFont, fontWeight: 700, fontSize: vertical ? 60 : 52, color: DATA_THEME.colors[i % DATA_THEME.colors.length] }}>{String(i + 1).padStart(2, '0')}</div>
                  <FxText text={l} fx="rise" start={at} size={vertical ? 48 : 44} weight={600} color={DATA_THEME.ink} accent={accent} font={DATA_THEME.font} lineHeight={1.25} />
                </div>
              );
            })}
          </div>
        )}
      </div>
      {scene.say?.trim() && (
        <div style={{ position: 'absolute', right: vertical ? undefined : padX, left: vertical ? padX : undefined, top: vertical ? height - 330 : 78, fontFamily: DATA_THEME.font, fontWeight: 600, fontSize: vertical ? 26 : 22, color: DATA_THEME.muted, opacity: interpolate(frame, [20, 32], [0, 1], clamp) }}>{scene.say}</div>
      )}
      <Captions scene={scene} vertical={vertical} bottom={vertical ? 170 : 30} />
    </AbsoluteFill>
  );
};

const Title: React.FC<{ title: string }> = ({ title }) => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  const vertical = width < 1200;
  const bars = [0.35, 0.6, 0.45, 0.8, 1];
  return (
    <AbsoluteFill style={{ background: DATA_THEME.ink, padding: vertical ? 80 : 140, justifyContent: 'center', opacity: interpolate(frame, [50, 60], [1, 0], clamp) }}>
      <div style={{ position: 'absolute', right: vertical ? 80 : 140, bottom: vertical ? 260 : 120, display: 'flex', alignItems: 'flex-end', gap: 18, height: 260 }}>
        {bars.map((b, i) => (
          <div key={i} style={{ width: 46, borderRadius: '10px 10px 0 0', background: i === bars.length - 1 ? '#F4B400' : 'rgba(255,255,255,0.22)', height: 260 * b * interpolate(frame, [6 + i * 4, 26 + i * 4], [0, 1], clamp) }} />
        ))}
      </div>
      <div style={{ fontFamily: DATA_THEME.font, fontWeight: 800, letterSpacing: 6, fontSize: 26, color: '#F4B400', marginBottom: 24 }}>DATA STORY</div>
      <FxText text={title} fx="drop" start={4} size={vertical ? 110 : 104} color="#fff" accent="#F4B400" font={HEAD} />
    </AbsoluteFill>
  );
};

export const DataChartsVideo: React.FC<VideoProps> = (p) => <SceneTrack p={p} bg={BG} title={<Title title={p.title} />} render={(s, i) => <Page scene={s} index={i} />} />;
