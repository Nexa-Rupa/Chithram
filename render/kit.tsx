import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, useCurrentFrame } from 'remotion';
import { FPS, type RenderScene, type VideoProps } from '../shared/types.ts';
import { titleFrames } from './common.tsx';
import { Enter } from './fx.tsx';

/** Indian-script fallbacks, so Telugu/Hindi/Tamil text renders in every style. */
export const INDIC = `'Noto Sans Telugu', 'Noto Sans Devanagari', 'Noto Sans Tamil'`;
export const f = (primary: string) => `${primary}, ${INDIC}, sans-serif`;

export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** Title card, then every scene in order with its narration audio. */
export const SceneTrack: React.FC<{ p: VideoProps; title: React.ReactNode; bg: string; render: (s: RenderScene, i: number) => React.ReactNode }> = ({ p, title, bg, render }) => {
  const T = titleFrames(p.style);
  let at = T;
  return (
    <AbsoluteFill style={{ background: p.transparent ? undefined : bg }}>
      {T > 0 && <Sequence durationInFrames={T}>{title}</Sequence>}
      {p.scenes.map((s, i) => {
        const from = at;
        at += s.durationInFrames;
        return (
          <Sequence key={i} from={from} durationInFrames={s.durationInFrames}>
            <Enter kind={p.transition} index={T > 0 ? i + 1 : i} sfx={p.sfx}>
              {render(s, i)}
            </Enter>
            {s.audioUrl && <Audio src={s.audioUrl} />}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

/** Frames the voice is actually speaking in this scene. */
export function speakFrames(s: RenderScene) {
  if (s.words?.length) return Math.ceil(s.words[s.words.length - 1].end * FPS);
  return Math.max(30, s.durationInFrames - Math.round(0.7 * FPS));
}

/** When item i of n should appear: spread across the first ~70% of the speech. */
export function beat(s: RenderScene, i: number, n: number, start = 14) {
  if (n <= 1) return start;
  const span = Math.max(10, speakFrames(s) * 0.7 - start);
  return Math.round(start + (span * i) / (n - 1));
}

/** Animated film grain (SVG noise, new seed every 2 frames). */
export const Grain: React.FC<{ opacity?: number; id: string }> = ({ opacity = 0.12, id }) => {
  const frame = useCurrentFrame();
  return (
    <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', mixBlendMode: 'multiply', opacity }}>
      <filter id={id}>
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={Math.floor(frame / 2) % 50} stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter={`url(#${id})`} />
    </svg>
  );
};

/** 0→1 over `dur` frames starting at `at`. */
export function ramp(frame: number, at: number, dur = 12) {
  return interpolate(frame, [at, at + dur], [0, 1], clamp);
}

/** Deterministic pseudo-random in [0,1). */
export function rnd(seed: number) {
  const x = Math.sin(seed * 999.13) * 43758.5453;
  return x - Math.floor(x);
}
