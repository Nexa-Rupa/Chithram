import React from 'react';
import { Composition, type CalculateMetadataFunction } from 'remotion';
import { loadFont as loadPoppins } from '@remotion/google-fonts/Poppins';
import { loadFont as loadKalam } from '@remotion/google-fonts/Kalam';
import { loadFont as loadBaloo } from '@remotion/google-fonts/Baloo2';
import type { CastId, VideoProps } from '../shared/types.ts';
import { CaptionCtx, TITLE_FRAMES } from './common.tsx';
import { WhiteboardVideo } from './Whiteboard.tsx';
import { CartoonVideo } from './Cartoon.tsx';
import { TutorialVideo } from './Tutorial.tsx';
import { CollageVideo } from './Collage.tsx';
import { VintageVideo } from './Vintage.tsx';
import { NewsVideo } from './News.tsx';
import { StickmanVideo } from './Stickman.tsx';
import { StatsVideo } from './Stats.tsx';
import { Story3DVideo } from './Story3D.tsx';
import { DataChartsVideo } from './DataCharts.tsx';
import { UgcVideo } from './Ugc.tsx';
import { loadFont as loadInter } from '@remotion/google-fonts/Inter';
import { loadFont as loadMono } from '@remotion/google-fonts/JetBrainsMono';
import { loadFont as loadOswald } from '@remotion/google-fonts/Oswald';
import { loadFont as loadElite } from '@remotion/google-fonts/SpecialElite';
import { loadFont as loadLimelight } from '@remotion/google-fonts/Limelight';
import { loadFont as loadAnton } from '@remotion/google-fonts/Anton';
import { loadFont as loadTelugu } from '@remotion/google-fonts/NotoSansTelugu';
import { loadFont as loadDeva } from '@remotion/google-fonts/NotoSansDevanagari';
import { loadFont as loadTamil } from '@remotion/google-fonts/NotoSansTamil';

loadPoppins('normal', { weights: ['400', '600', '700', '800'], subsets: ['latin'] });
loadKalam('normal', { weights: ['400', '700'], subsets: ['latin'] });
loadBaloo('normal', { weights: ['600', '800'], subsets: ['latin'] });
loadInter('normal', { weights: ['600', '700', '800'], subsets: ['latin'] });
loadMono('normal', { weights: ['400'], subsets: ['latin'] });
loadOswald('normal', { weights: ['700'], subsets: ['latin'] });
loadElite('normal', { weights: ['400'], subsets: ['latin'] });
loadLimelight('normal', { weights: ['400'], subsets: ['latin'] });
loadAnton('normal', { weights: ['400'], subsets: ['latin'] });
loadTelugu('normal', { weights: ['600', '700'], subsets: ['telugu'] });
loadDeva('normal', { weights: ['600', '700'], subsets: ['devanagari'] });
loadTamil('normal', { weights: ['600', '700'], subsets: ['tamil'] });

const ENGINES = { whiteboard: WhiteboardVideo, cartoon: CartoonVideo, tutorial: TutorialVideo, collage: CollageVideo, vintage: VintageVideo, news: NewsVideo, stickman: StickmanVideo, stats: StatsVideo, story3d: Story3DVideo, charts: DataChartsVideo, ugc: UgcVideo };

const Video: React.FC<VideoProps> = (p) => {
  const Engine = ENGINES[p.style] ?? WhiteboardVideo;
  return (
    <CaptionCtx.Provider value={p.captions ?? 'classic'}>
      <Engine {...p} />
    </CaptionCtx.Provider>
  );
};

const calc: CalculateMetadataFunction<VideoProps> = ({ props }) => ({
  durationInFrames: TITLE_FRAMES + props.scenes.reduce((a, s) => a + s.durationInFrames, 0),
});

const sample: VideoProps = {
  style: 'whiteboard',
  format: '16:9',
  look: 'sketch',
  title: 'What is an API?',
  accent: '#E4572E',
  scenes: [
    { heading: 'A restaurant waiter', lines: ['You *order* from the waiter', 'Waiter talks to the kitchen', 'Food comes back to you'], narration: 'Think of a restaurant. You tell the waiter your order, the waiter tells the kitchen, and the food comes back to you.', speaker: 'arjun', say: 'Sir, where is the API here?', audioUrl: null, durationInFrames: 240 },
    { heading: 'Recap', lines: ['App = you', 'API = the *waiter*', 'Server = the kitchen'], narration: 'So the app is you, the API is the waiter, and the server is the kitchen.', audioUrl: null, durationInFrames: 200 },
  ],
};

export const Root: React.FC = () => (
  <>
    <Composition id="Landscape" component={Video} width={1920} height={1080} fps={30} durationInFrames={600} defaultProps={sample} calculateMetadata={calc} />
    <Composition id="Vertical" component={Video} width={1080} height={1920} fps={30} durationInFrames={600} defaultProps={{ ...sample, style: 'cartoon', format: '9:16', scenes: sample.scenes.map((s) => ({ ...s, cast: ['meera', 'arjun', 'bot'] as CastId[], setting: 'park' as const })) }} calculateMetadata={calc} />
  </>
);
