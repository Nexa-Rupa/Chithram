import React from 'react';
import { AbsoluteFill, Composition, Sequence, useVideoConfig, type CalculateMetadataFunction } from 'remotion';
import { loadFont as loadPoppins } from '@remotion/google-fonts/Poppins';
import { loadFont as loadKalam } from '@remotion/google-fonts/Kalam';
import { loadFont as loadBaloo } from '@remotion/google-fonts/Baloo2';
import { ART_STYLES, type CastId, type StyleId, type VideoProps } from '../shared/types.ts';
import { CaptionCtx, titleFrames } from './common.tsx';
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
import { LogoVideo } from './Logo.tsx';
import { IntroVideo } from './Intro.tsx';
import { KineticVideo } from './Kinetic.tsx';
import { TrailerVideo } from './Trailer.tsx';
import { PromoVideo } from './Promo.tsx';
import { OverlayVideo } from './Overlay.tsx';
import { Clay3DVideo, ClaymationVideo, FlatScienceVideo, GlassVideo, IsometricVideo, NeonVideo } from './art/solid.tsx';
import { BauhausVideo, ChalkboardVideo, GouacheVideo, IsotypeVideo, MemphisVideo, NewsprintVideo, TarotVideo, ZineVideo } from './art/print.tsx';
import { loadFont as loadTilt } from '@remotion/google-fonts/TiltNeon';
import { loadFont as loadFraktur } from '@remotion/google-fonts/UnifrakturMaguntia';
import { loadFont as loadPlayfair } from '@remotion/google-fonts/PlayfairDisplay';
import { loadFont as loadJost } from '@remotion/google-fonts/Jost';
import { loadFont as loadJosefin } from '@remotion/google-fonts/JosefinSans';
import { loadFont as loadMarker } from '@remotion/google-fonts/PermanentMarker';
import { loadFont as loadSyne } from '@remotion/google-fonts/Syne';
import { loadFont as loadGrotesk } from '@remotion/google-fonts/SpaceGrotesk';
import { loadFont as loadArchivo } from '@remotion/google-fonts/ArchivoBlack';
import { loadFont as loadCinzel } from '@remotion/google-fonts/Cinzel';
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
loadSyne('normal', { weights: ['700', '800'], subsets: ['latin'] });
loadGrotesk('normal', { weights: ['500', '600', '700'], subsets: ['latin'] });
loadArchivo('normal', { weights: ['400'], subsets: ['latin'] });
loadCinzel('normal', { weights: ['400', '700', '900'], subsets: ['latin'] });
loadTilt('normal', { weights: ['400'], subsets: ['latin'] });
loadFraktur('normal', { weights: ['400'], subsets: ['latin'] });
loadPlayfair('normal', { weights: ['700', '900'], subsets: ['latin'] });
loadJost('normal', { weights: ['600', '700', '800'], subsets: ['latin'] });
loadJosefin('normal', { weights: ['700'], subsets: ['latin'] });
loadMarker('normal', { weights: ['400'], subsets: ['latin'] });

const ENGINES = { whiteboard: WhiteboardVideo, cartoon: CartoonVideo, tutorial: TutorialVideo, collage: CollageVideo, vintage: VintageVideo, news: NewsVideo, stickman: StickmanVideo, stats: StatsVideo, story3d: Story3DVideo, charts: DataChartsVideo, ugc: UgcVideo, logo: LogoVideo, intro: IntroVideo, kinetic: KineticVideo, trailer: TrailerVideo, promo: PromoVideo, overlay: OverlayVideo, isometric: IsometricVideo, flatscience: FlatScienceVideo, chalkboard: ChalkboardVideo, neon: NeonVideo, glass: GlassVideo, clay3d: Clay3DVideo, newsprint: NewsprintVideo, claymation: ClaymationVideo, zine: ZineVideo, isotype: IsotypeVideo, bauhaus: BauhausVideo, memphis: MemphisVideo, gouache: GouacheVideo, tarot: TarotVideo } satisfies Record<StyleId, React.FC<VideoProps>>;

/** Square and 4:5: the styles lay out on a larger canvas of the same shape, then it is scaled
 * down to the real frame, so their wide or tall layouts have the room they were designed for. */
// "wide" styles use their landscape layout on a 1440-wide canvas; the rest use their vertical layout.
const WIDE: Partial<Record<VideoProps['format'], StyleId[]>> = {
  '1:1': ['vintage', 'news', 'stats', 'story3d', 'charts', 'intro', 'promo', 'collage', ...ART_STYLES],
  '4:5': ['news', 'stats', 'story3d', 'charts', 'intro', 'promo', 'collage', ...ART_STYLES],
};
const DESIGN: Partial<Record<VideoProps['format'], [number, number]>> = { '1:1': [1440, 1440], '4:5': [1440, 1800] };

const Video: React.FC<VideoProps> = (p) => {
  const Engine = ENGINES[p.style] ?? WhiteboardVideo;
  const { width, height } = useVideoConfig();
  const body = (
    <CaptionCtx.Provider value={p.captions ?? 'classic'}>
      <Engine {...p} />
    </CaptionCtx.Provider>
  );
  const d = WIDE[p.format]?.includes(p.style) ? DESIGN[p.format] : undefined;
  if (!d || (d[0] === width && d[1] === height)) return body;
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: d[0], height: d[1], transform: `scale(${width / d[0]})`, transformOrigin: 'top left' }}>
        <Sequence width={d[0]} height={d[1]}>
          {body}
        </Sequence>
      </div>
    </AbsoluteFill>
  );
};

const calc: CalculateMetadataFunction<VideoProps> = ({ props }) => ({
  durationInFrames: titleFrames(props.style) + props.scenes.reduce((a, s) => a + s.durationInFrames, 0),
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
    <Composition id="Square" component={Video} width={1080} height={1080} fps={30} durationInFrames={600} defaultProps={{ ...sample, format: '1:1' }} calculateMetadata={calc} />
    <Composition id="Portrait" component={Video} width={1080} height={1350} fps={30} durationInFrames={600} defaultProps={{ ...sample, format: '4:5' }} calculateMetadata={calc} />
    <Composition id="Vertical" component={Video} width={1080} height={1920} fps={30} durationInFrames={600} defaultProps={{ ...sample, style: 'cartoon', format: '9:16', scenes: sample.scenes.map((s) => ({ ...s, cast: ['meera', 'arjun', 'bot'] as CastId[], setting: 'park' as const })) }} calculateMetadata={calc} />
  </>
);
