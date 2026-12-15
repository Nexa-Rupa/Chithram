import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { RenderScene, VideoProps } from '../shared/types.ts';
import { Captions, parseMarks, plain } from './common.tsx';
import { SceneTrack, beat, clamp, f, ramp } from './kit.tsx';

// Regional News Reel: fast, vertical-first. Breaking label, slamming headline,
// numbered fact cards, a live ticker of every headline. Indian scripts supported.
const NAVY = '#0A0F24';
const RED = '#E11D2E';
const GOLD = '#FFC233';
const WHITE = '#FFFFFF';
const HEAD = f(`'Anton'`);
const SANS = f(`'Inter'`);

const Backdrop: React.FC<{ index: number }> = ({ index }) => {
  const frame = useCurrentFrame();
  const shift = (frame * 2.2) % 120;
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at ${index % 2 ? '80%' : '20%'} 20%, #1C2A66 0%, ${NAVY} 60%)` }} />
      <div style={{ position: 'absolute', inset: -120, opacity: 0.08, background: `repeating-linear-gradient(135deg, ${WHITE} 0 2px, transparent 2px 60px)`, transform: `translateX(${shift}px)` }} />
      <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.18 }}>
        <defs>
          <pattern id={`dots${index}`} width="26" height="26" patternUnits="userSpaceOnUse">
            <circle cx="3" cy="3" r="2.2" fill="#6E86FF" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#dots${index})`} />
      </svg>
    </>
  );
};

const TopBar: React.FC<{ label: string; vertical: boolean }> = ({ label, vertical }) => {
  const frame = useCurrentFrame();
  const live = frame % 30 < 18;
  const s = ramp(frame, 0, 8);
  return (
    <div style={{ position: 'absolute', left: vertical ? 50 : 80, right: vertical ? 50 : 80, top: vertical ? 120 : 50, display: 'flex', alignItems: 'center', gap: 18, transform: `translateY(${(1 - s) * -40}px)`, opacity: s }}>
      <div style={{ background: RED, color: WHITE, fontFamily: HEAD, fontSize: vertical ? 46 : 36, padding: '6px 22px', letterSpacing: 2, textTransform: 'uppercase', transform: 'skewX(-8deg)' }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: WHITE, fontFamily: SANS, fontWeight: 800, fontSize: vertical ? 30 : 24, letterSpacing: 3 }}>
        <span style={{ width: 16, height: 16, borderRadius: 8, background: live ? RED : '#5A1018', boxShadow: live ? `0 0 14px ${RED}` : 'none' }} />
        LIVE
      </div>
      <div style={{ marginLeft: 'auto', fontFamily: SANS, fontWeight: 800, fontSize: vertical ? 28 : 22, color: GOLD, letterSpacing: 4 }}>CHITHRAM NEWS</div>
    </div>
  );
};

const Headline: React.FC<{ text: string; vertical: boolean }> = ({ text, vertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 4, fps, config: { damping: 12, stiffness: 170 } });
  const wipe = ramp(frame, 2, 10);
  const len = plain(text).length;
  const size = vertical ? (len > 40 ? 84 : len > 24 ? 100 : 120) : len > 40 ? 76 : 96;
  return (
    <div style={{ position: 'relative', clipPath: `inset(0 ${(1 - wipe) * 100}% 0 0)` }}>
      <div style={{ background: WHITE, padding: vertical ? '26px 34px' : '22px 34px', borderLeft: `16px solid ${RED}`, boxShadow: '0 20px 50px rgba(0,0,0,0.4)' }}>
        <div style={{ fontFamily: HEAD, fontSize: size, lineHeight: 1.08, color: NAVY, textTransform: 'uppercase', transform: `scale(${interpolate(s, [0, 1], [1.12, 1])})`, transformOrigin: 'left center' }}>
          {parseMarks(text).map((p, i) => (
            <span key={i} style={p.mark ? { color: RED } : undefined}>
              {p.text}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

const Fact: React.FC<{ text: string; n: number; at: number; vertical: boolean }> = ({ text, n, at, vertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - at, fps, config: { damping: 15 } });
  if (frame < at) return null;
  return (
    <div style={{ display: 'flex', alignItems: 'stretch', marginBottom: vertical ? 22 : 18, transform: `translateX(${(1 - s) * 220}px)`, opacity: s }}>
      <div style={{ flex: 'none', width: vertical ? 92 : 76, background: GOLD, color: NAVY, fontFamily: HEAD, fontSize: vertical ? 56 : 46, display: 'grid', placeItems: 'center' }}>{n}</div>
      <div style={{ flex: 1, background: 'rgba(255,255,255,0.09)', borderTop: '2px solid rgba(255,255,255,0.14)', padding: vertical ? '22px 28px' : '18px 26px', fontFamily: SANS, fontWeight: 700, fontSize: vertical ? 44 : 36, color: WHITE, lineHeight: 1.3 }}>
        {parseMarks(text).map((p, i) => (
          <span key={i} style={p.mark ? { color: GOLD } : undefined}>
            {p.text}
          </span>
        ))}
      </div>
    </div>
  );
};

const Ticker: React.FC<{ items: string[]; vertical: boolean; offset: number }> = ({ items, vertical, offset }) => {
  const frame = useCurrentFrame();
  const one = items.map((t) => plain(t).toUpperCase()).join('   ●   ') + '   ●   ';
  // repeat enough copies to always fill the bar, scroll by exactly one copy's width
  const charW = vertical ? 19 : 15;
  const copyW = one.length * charW;
  const copies = Math.ceil(2400 / copyW) + 1;
  const x = -(((frame + offset) * 4) % copyW);
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: vertical ? 150 : 0, height: vertical ? 84 : 64, background: GOLD, display: 'flex', alignItems: 'center', overflow: 'hidden' }}>
      <div style={{ flex: 'none', height: '100%', background: RED, color: WHITE, fontFamily: HEAD, fontSize: vertical ? 40 : 32, display: 'grid', placeItems: 'center', padding: '0 26px', zIndex: 1, letterSpacing: 2 }}>LATEST</div>
      <div style={{ whiteSpace: 'nowrap', fontFamily: SANS, fontWeight: 800, fontSize: vertical ? 34 : 27, color: NAVY, transform: `translateX(${x + 40}px)` }}>
        {one.repeat(copies)}
      </div>
    </div>
  );
};

const Story: React.FC<{ scene: RenderScene; index: number; headlines: string[]; offset: number }> = ({ scene, index, headlines, offset }) => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  const vertical = width < 1200;
  const facts = scene.lines.filter((l) => l.trim()).slice(0, 4);
  const flash = interpolate(frame, [0, 6], [0.5, 0], clamp);
  return (
    <AbsoluteFill style={{ background: NAVY, overflow: 'hidden' }}>
      <Backdrop index={index} />
      <TopBar label={scene.say?.trim() || (index === 0 ? 'Breaking' : 'Explained')} vertical={vertical} />
      <div style={{ position: 'absolute', left: vertical ? 50 : 80, right: vertical ? 50 : undefined, width: vertical ? undefined : 900, top: vertical ? 260 : 170 }}>
        <Headline text={scene.heading} vertical={vertical} />
      </div>
      <div style={{ position: 'absolute', left: vertical ? 50 : 1040, right: vertical ? 50 : 80, top: vertical ? 760 : 190 }}>
        {facts.map((t, i) => (
          <Fact key={i} text={t} n={i + 1} at={beat(scene, i, facts.length, 20)} vertical={vertical} />
        ))}
      </div>
      <Ticker items={headlines} vertical={vertical} offset={offset} />
      <div style={{ position: 'absolute', inset: 0, background: WHITE, opacity: flash, pointerEvents: 'none' }} />
      <Captions scene={scene} vertical={vertical} bottom={vertical ? 270 : 90} />
    </AbsoluteFill>
  );
};

const Title: React.FC<{ title: string }> = ({ title }) => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  const vertical = width < 1200;
  return (
    <AbsoluteFill style={{ background: NAVY, overflow: 'hidden' }}>
      <Backdrop index={0} />
      <TopBar label="Breaking" vertical={vertical} />
      <AbsoluteFill style={{ justifyContent: 'center', padding: vertical ? 50 : 120, opacity: interpolate(frame, [50, 60], [1, 0], clamp) }}>
        <Headline text={title} vertical={vertical} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const NewsVideo: React.FC<VideoProps> = (p) => {
  const headlines = p.scenes.map((s) => s.heading);
  let offset = 0;
  const offsets = p.scenes.map((s) => {
    const o = offset;
    offset += s.durationInFrames;
    return o;
  });
  return <SceneTrack p={p} bg={NAVY} title={<Title title={p.title} />} render={(s, i) => <Story scene={s} index={i} headlines={headlines} offset={offsets[i]} />} />;
};
