// Shared between the API server, the web app and the Remotion engines.

export type StyleId = 'whiteboard' | 'cartoon' | 'tutorial' | 'collage' | 'vintage' | 'news' | 'stickman' | 'stats' | 'story3d' | 'charts' | 'ugc' | 'logo' | 'intro' | 'kinetic' | 'trailer' | 'promo' | 'overlay' | ArtStyleId;

/** Illustrated explainer styles: they share pictures and layouts (render/art) and differ in material and motion. */
export const ART_STYLES = ['isometric', 'flatscience', 'chalkboard', 'neon', 'glass', 'clay3d', 'newsprint', 'claymation', 'zine', 'isotype', 'bauhaus', 'memphis', 'gouache', 'tarot'] as const;
export type ArtStyleId = (typeof ART_STYLES)[number];
export const isArtStyle = (s: StyleId): s is ArtStyleId => (ART_STYLES as readonly string[]).includes(s);

/** How one scene hands over to the next. 'cut' keeps each style's own entrance. */
export type Transition = 'cut' | 'fade' | 'slide' | 'zoom' | 'whip' | 'flash' | 'glitch' | 'iris' | 'wipe';
export const TRANSITIONS: { id: Transition; name: string }[] = [
  { id: 'cut', name: 'Style default' },
  { id: 'fade', name: 'Fade' },
  { id: 'slide', name: 'Slide' },
  { id: 'zoom', name: 'Zoom through' },
  { id: 'whip', name: 'Whip pan' },
  { id: 'flash', name: 'Light flash' },
  { id: 'glitch', name: 'Glitch' },
  { id: 'iris', name: 'Circle reveal' },
  { id: 'wipe', name: 'Diagonal wipe' },
];

export type CaptionStyle = 'classic' | 'karaoke' | 'bold' | 'minimal' | 'none';
export const CAPTION_STYLES: { id: CaptionStyle; name: string }[] = [
  { id: 'classic', name: 'Classic box' },
  { id: 'karaoke', name: 'Karaoke fill' },
  { id: 'bold', name: 'Big bold pop' },
  { id: 'minimal', name: 'Minimal' },
  { id: 'none', name: 'No captions' },
];
export type Format = '16:9' | '9:16' | '1:1' | '4:5';

/** Frame sizes at 1080p. Square and 4:5 use the vertical layouts, fitted to the shorter frame. */
export const FORMATS: { id: Format; name: string; width: number; height: number; composition: string }[] = [
  { id: '16:9', name: 'Landscape 16:9', width: 1920, height: 1080, composition: 'Landscape' },
  { id: '9:16', name: 'Vertical 9:16', width: 1080, height: 1920, composition: 'Vertical' },
  { id: '1:1', name: 'Square 1:1', width: 1080, height: 1080, composition: 'Square' },
  { id: '4:5', name: 'Portrait 4:5', width: 1080, height: 1350, composition: 'Portrait' },
];
export const isFormat = (f: unknown): f is Format => FORMATS.some((x) => x.id === f);

/** Where the video will be posted: each sets a size; the user can still change it. */
export const PLATFORMS: { id: string; name: string; format: Format; note?: string }[] = [
  { id: 'youtube', name: 'YouTube', format: '16:9' },
  { id: 'shorts', name: 'YouTube Shorts', format: '9:16' },
  { id: 'reels', name: 'Instagram Reels', format: '9:16' },
  { id: 'insta-feed', name: 'Instagram feed', format: '4:5' },
  { id: 'square', name: 'Square post', format: '1:1', note: 'Facebook, Instagram, X' },
  { id: 'tiktok', name: 'TikTok', format: '9:16' },
  { id: 'linkedin', name: 'LinkedIn', format: '1:1' },
];

export type Quality = '720p' | '1080p' | '4k';
/** Render scale applied to the 1080p frame. */
export const QUALITIES: { id: Quality; name: string; scale: number }[] = [
  { id: '720p', name: '720p (fast draft)', scale: 2 / 3 },
  { id: '1080p', name: '1080p (Full HD)', scale: 1 },
  { id: '4k', name: '4K (slow)', scale: 2 },
];
export type BoardLook = 'paint' | 'sketch';
export type Expr = 'happy' | 'talk' | 'worried' | 'surprised' | 'neutral';
export type CastId = 'meera' | 'arjun' | 'bot';

export interface Scene {
  heading: string;
  /** Board lines (whiteboard) or caption beats (cartoon). Wrap a word in *stars* to highlight it. */
  lines: string[];
  /** What the voice says during this scene. */
  narration: string;
  /** Cartoon: who is on stage / who pops in on the board. */
  cast?: CastId[];
  /** Cartoon: who is speaking. Whiteboard: who pops in with a question. */
  speaker?: CastId;
  /** Short speech bubble text. */
  say?: string;
  expr?: Expr;
  /** Cartoon only: background setting. */
  setting?: 'classroom' | 'park' | 'home' | 'space' | 'city';
  /** Tutorial only: a short code snippet typed on screen ('' for none). */
  code?: string;
  /** Effect / layout for this scene in the new styles (logo, intro, kinetic, trailer, promo, overlay); see STYLE_FX. */
  fx?: string;
  /** How long a scene without narration lasts, in seconds. */
  seconds?: number;
}

export interface Script {
  title: string;
  scenes: Scene[];
}

export type VoiceProvider = 'local' | 'heygen' | 'sarvam' | 'elevenlabs';

/** Tabs in the voice picker. */
export type VoiceCollection = 'local' | 'studio' | 'public' | 'sarvam' | 'eleven' | 'eleven-library';

/** The voice a project uses. Stored on the project; never contains secrets. */
export interface VoiceRef {
  provider: VoiceProvider;
  id: string;
  name: string;
  language?: string;
  speed?: number; // 0.75 – 1.25
  /** ElevenLabs library voices: owner id, so the voice can be added to the user's account if needed. */
  ownerId?: string;
}

/** One entry in the voice library shown to users. */
export interface VoiceInfo {
  provider: VoiceProvider;
  id: string;
  name: string;
  language?: string;
  locale?: string;
  gender?: 'male' | 'female';
  tags?: string[];
  previewUrl?: string;
  ownerId?: string;
  collection: VoiceCollection;
}

export interface Word {
  text: string;
  start: number; // seconds
  end: number;
}

export interface RenderScene extends Scene {
  audioUrl: string | null;
  /** UGC: HeyGen avatar clip lip-synced to this scene's narration. */
  avatarUrl?: string;
  /** The avatar clip carries the scene's audio itself (imported clip, no separate narration file). */
  avatarAudio?: boolean;
  durationInFrames: number;
  /** Real word timings from the voice engine, when available. */
  words?: Word[];
  /** Promo / trailer: a screenshot or picture for this scene. */
  imageUrl?: string;
}

export interface VideoProps {
  style: StyleId;
  format: Format;
  look: BoardLook;
  captions?: CaptionStyle;
  title: string;
  accent: string;
  scenes: RenderScene[];
  /** The user's logo (logo, intro, promo, overlay, trailer). */
  logoUrl?: string;
  /** Brand colour chosen by the user. */
  brand?: string;
  /** Sound effects made on this computer, name -> URL. */
  sfx?: Record<string, string>;
  transition?: Transition;
  /** Overlay pack: render with a transparent background. */
  transparent?: boolean;
  [key: string]: unknown;
}

export type JobStatus = 'draft' | 'queued' | 'voicing' | 'rendering' | 'done' | 'error';

export interface SceneMedia {
  audio?: string;
  video?: string;
  /** Promo / trailer: a picture for this scene. */
  image?: string;
  words?: Word[];
  /** Part of one continuous recording: the next scene follows without an added pause. */
  tight?: boolean;
}

/** Styles made of short graphics, with no narration to replace. */
export const NO_RECORDING: StyleId[] = ['logo', 'intro', 'overlay'];

export interface AvatarRef {
  id: string; // HeyGen avatar look id
  name: string;
  preview?: string;
}

export interface AvatarInfo extends AvatarRef {
  type?: string;
  gender?: string | null;
  previewVideo?: string | null;
}

export interface Project {
  id: string;
  createdAt: number;
  style: StyleId;
  topic: string;
  audience: string;
  language: string;
  length: number; // target seconds
  /** true when the user asked for an exact length (custom seconds or an AI app's length_seconds). */
  exactLength?: boolean;
  format: Format;
  platform?: string;
  quality?: Quality;
  /** Set after rendering when the result needs the user's attention, e.g. it ran much longer than asked. */
  warning?: string;
  look: BoardLook;
  captions?: CaptionStyle;
  voice: VoiceRef;
  /** UGC: a HeyGen avatar presents instead of the illustrated creator. */
  avatar?: AvatarRef | null;
  /** Audio / avatar clips an AI app made elsewhere (e.g. with the HeyGen connector), per scene. File names in the project's media folder. */
  sceneMedia?: (SceneMedia | null)[];
  /** Narrated by the user's own recording, cut into the scenes above. */
  recording?: { name: string; duration: number };
  script: Script;
  scriptSource: 'claude' | 'template' | 'ai';
  /** which AI wrote it inside Chithram, e.g. "Codex" */
  scriptBy?: string;
  /** Why the script is a template when a writer was set (the writer failed). */
  scriptNote?: string;
  /** Logo file in the project's media folder. */
  logo?: string;
  /** Brand colour, e.g. #7B2FF7. */
  brandColor?: string;
  transition?: Transition;
  /** Extra files to download after rendering (overlay clips with transparency). */
  downloads?: { label: string; url: string; file?: string }[];
  status: JobStatus;
  progress: number; // 0..1
  message?: string;
  videoUrl?: string;
  thumbUrl?: string;
  durationSec?: number;
}

export const FPS = 30;

export const STYLES: {
  id: StyleId;
  name: string;
  tagline: string;
  ready: boolean;
  format: Format; // default
}[] = [
  { id: 'whiteboard', name: 'Whiteboard Lecture', tagline: 'Teacher-style board: one idea per line, circles and highlights as you speak.', ready: true, format: '16:9' },
  { id: 'cartoon', name: 'Cartoon Short', tagline: 'Two characters act out the idea with a friendly robot. Great for kids.', ready: true, format: '9:16' },
  { id: 'tutorial', name: 'Motion Tutorial', tagline: 'Course-style slides: motion graphics, bullet builds and real code typed on screen.', ready: true, format: '16:9' },
  { id: 'collage', name: 'Paper Collage Explainer', tagline: 'Cut-out paper, tape, grain and slamming headlines. Documentary feel.', ready: true, format: '16:9' },
  { id: 'vintage', name: 'Vintage 2D', tagline: '1930s cartoon: black-and-white ink, film grain, title cards and bouncing characters.', ready: true, format: '16:9' },
  { id: 'stickman', name: 'Stickman Story', tagline: 'Hand-drawn stick figures on notebook paper act it out, with doodles and bubbles.', ready: true, format: '16:9' },
  { id: 'stats', name: 'Stats & Top-10 Short', tagline: 'Bold colour cards, numbers that count up and ranked lists. Built for Shorts.', ready: true, format: '9:16' },
  { id: 'story3d', name: '3D Story Short', tagline: 'Blocky 3D toy world with a moving camera. Meera, Arjun and Bot in 3D.', ready: true, format: '9:16' },
  { id: 'charts', name: 'Data & Charts Explainer', tagline: 'Animated bar, line, donut, ring, versus and timeline charts with kinetic headlines.', ready: true, format: '16:9' },
  { id: 'ugc', name: 'UGC Reel', tagline: 'A creator talks to camera in their room: hook text, stickers, comment replies.', ready: true, format: '9:16' },
  { id: 'news', name: 'Regional News Reel', tagline: 'Fast vertical news: breaking headlines, key facts and a ticker. Works in Indian languages.', ready: true, format: '9:16' },
  { id: 'logo', name: 'Logo Reveal', tagline: 'Your logo assembles, glitches, shines or bursts in, with a sound sting. 5 to 10 seconds.', ready: true, format: '16:9' },
  { id: 'intro', name: 'Channel Intro & Outro', tagline: 'Channel openers, episode title cards and end screens with a subscribe button.', ready: true, format: '16:9' },
  { id: 'kinetic', name: 'Kinetic Typography', tagline: 'Every spoken word slams, stacks, rises or decodes on screen in time with the voice.', ready: true, format: '9:16' },
  { id: 'trailer', name: 'Cinematic Trailer', tagline: 'Letterbox, light leaks, lens flares, deep booms and big serif titles. Movie-trailer feel.', ready: true, format: '16:9' },
  { id: 'promo', name: 'Product Promo', tagline: 'Device mock-ups, cursor clicks, feature cards, testimonials and a call to action.', ready: true, format: '16:9' },
  { id: 'overlay', name: 'Overlay Pack', tagline: 'Lower thirds, callouts, tickers and subscribe pop-ups with a transparent background for your editor.', ready: true, format: '16:9' },
  { id: 'isometric', name: 'Isometric Pastel', tagline: 'Pictures stand on 3D tiles over a pastel isometric floor. Great for processes and tech.', ready: true, format: '16:9' },
  { id: 'flatscience', name: 'Flat-Vector Science', tagline: 'Deep space gradients, planets and round flat pictures with crescent shadows.', ready: true, format: '16:9' },
  { id: 'chalkboard', name: 'Chalkboard Lesson', tagline: 'Chalk pictures and handwriting draw themselves on a dusty green board.', ready: true, format: '16:9' },
  { id: 'neon', name: 'Neon Sign at Night', tagline: 'Glowing glass-tube pictures flicker on over wet brick and pavement.', ready: true, format: '9:16' },
  { id: 'glass', name: 'Glassmorphism', tagline: 'Frosted glass panels over drifting colour. Made for apps, SaaS and AI topics.', ready: true, format: '16:9' },
  { id: 'clay3d', name: 'Soft 3D Clay', tagline: 'Puffy pastel objects that bounce and squash, with soft light and rounded cards.', ready: true, format: '9:16' },
  { id: 'newsprint', name: 'Vintage Newsprint', tagline: 'An old broadsheet: engraved halftone pictures, ruled columns and red pencil marks.', ready: true, format: '16:9' },
  { id: 'claymation', name: 'Claymation Set', tagline: 'Lumpy plasticine models on a tabletop set, moving in 12-a-second stop motion.', ready: true, format: '16:9' },
  { id: 'zine', name: 'Punk Zine Collage', tagline: 'Ransom-note letters, photocopied cut-outs, tape and hot pink ink in jumpy stop motion.', ready: true, format: '9:16' },
  { id: 'isotype', name: 'ISOTYPE Pictograms', tagline: 'Flat pictograms that count: percentages become rows of repeated figures.', ready: true, format: '16:9' },
  { id: 'bauhaus', name: 'Bauhaus Poster', tagline: 'Red, blue and yellow geometry on aged paper with strict ruled layouts.', ready: true, format: '16:9' },
  { id: 'memphis', name: 'Memphis Group', tagline: '1980s pastel, squiggles, thick outlines and hard shadows with springy motion.', ready: true, format: '9:16' },
  { id: 'gouache', name: 'Gouache Travel Poster', tagline: 'Painted skies and hills with dry-brush edges and bold poster lettering.', ready: true, format: '16:9' },
  { id: 'tarot', name: 'Tarot Card', tagline: 'Gold-foil cards are dealt and flipped on dark velvet, one idea per card.', ready: true, format: '9:16' },
];

/** Styles that open straight into the first scene (no title card). */
export const NO_TITLE: StyleId[] = ['logo', 'intro', 'kinetic', 'overlay', 'promo', 'trailer'];
/** Styles where narration is optional (silent scenes use "seconds"). */
export const SILENT_OK: StyleId[] = ['logo', 'intro', 'trailer', 'overlay', 'promo'];

const ART_LAYOUTS = {
  label: 'Layout',
  options: [
    { id: 'auto', name: 'Automatic', seconds: 5 },
    { id: 'hero', name: 'One big picture', seconds: 5 },
    { id: 'cards', name: 'Picture cards', seconds: 5 },
    { id: 'flow', name: 'Steps with arrows', seconds: 5 },
    { id: 'compare', name: 'Side by side', seconds: 5 },
    { id: 'number', name: 'Big number', seconds: 5 },
    { id: 'hub', name: 'Hub and parts', seconds: 5 },
  ],
};
const forArt = <T,>(v: T) => Object.fromEntries(ART_STYLES.map((s) => [s, v])) as Record<ArtStyleId, T>;

/** Per-scene effects for the new styles: what "fx" can be. The first one is the default. */
export const STYLE_FX: Partial<Record<StyleId, { label: string; options: { id: string; name: string; seconds: number }[] }>> = {
  logo: {
    label: 'Reveal',
    options: [
      { id: 'assemble', name: 'Pieces assemble', seconds: 5 },
      { id: 'glitch', name: 'Glitch in', seconds: 5 },
      { id: 'shine', name: 'Shine sweep', seconds: 5 },
      { id: 'burst', name: 'Light burst', seconds: 5 },
      { id: 'split', name: 'Split and join', seconds: 5 },
      { id: 'extrude', name: '3D extrude', seconds: 5.5 },
      { id: 'ink', name: 'Ink spread', seconds: 5 },
      { id: 'orbit', name: 'Rings and orbit', seconds: 5.5 },
    ],
  },
  intro: {
    label: 'Card',
    options: [
      { id: 'intro', name: 'Channel intro', seconds: 4 },
      { id: 'title', name: 'Episode title', seconds: 3.5 },
      { id: 'subscribe', name: 'Subscribe reminder', seconds: 3.5 },
      { id: 'outro', name: 'End screen', seconds: 10 },
    ],
  },
  kinetic: {
    label: 'Motion',
    options: [
      { id: 'stack', name: 'Stacked lines', seconds: 4 },
      { id: 'slam', name: 'One word slam', seconds: 4 },
      { id: 'rise', name: 'Words rise', seconds: 4 },
      { id: 'scramble', name: 'Decode', seconds: 4 },
      { id: 'type', name: 'Typewriter', seconds: 4 },
    ],
  },
  trailer: {
    label: 'Shot',
    options: [
      { id: 'text', name: 'Story line', seconds: 4 },
      { id: 'title', name: 'Title reveal', seconds: 5 },
      { id: 'impact', name: 'Impact word', seconds: 2.5 },
      { id: 'image', name: 'Picture shot', seconds: 4 },
      { id: 'date', name: 'Release card', seconds: 4 },
    ],
  },
  promo: {
    label: 'Shot',
    options: [
      { id: 'hero', name: 'Hero', seconds: 4 },
      { id: 'screen', name: 'Product screen', seconds: 5 },
      { id: 'features', name: 'Feature cards', seconds: 5 },
      { id: 'stat', name: 'Big number', seconds: 3.5 },
      { id: 'quote', name: 'Testimonial', seconds: 5 },
      { id: 'cta', name: 'Call to action', seconds: 4 },
    ],
  },
  overlay: {
    label: 'Element',
    options: [
      { id: 'lower-third', name: 'Lower third', seconds: 5 },
      { id: 'callout', name: 'Callout', seconds: 4 },
      { id: 'subscribe', name: 'Subscribe pop-up', seconds: 4 },
      { id: 'ticker', name: 'News ticker', seconds: 8 },
      { id: 'title', name: 'Title', seconds: 4 },
      { id: 'social', name: 'Social handle', seconds: 4 },
    ],
  },
  ...forArt(ART_LAYOUTS),
};

/** The fx a scene uses (falls back to the style's default). */
export function sceneFx(style: StyleId, fx: string | undefined) {
  const o = STYLE_FX[style]?.options;
  if (!o) return '';
  return o.find((x) => x.id === fx)?.id ?? o[0].id;
}
/** Default length in seconds of a silent scene. */
export function fxSeconds(style: StyleId, fx: string | undefined) {
  const o = STYLE_FX[style]?.options;
  return o?.find((x) => x.id === sceneFx(style, fx))?.seconds ?? 4;
}

/** What each scene field means in each style; null = not used. */
export const STYLE_FIELDS: Record<StyleId, { lines: string; say: string | null; speaker: string | null; setting: boolean; code: boolean }> = {
  whiteboard: { lines: 'Board lines · wrap a word in *stars* to circle it', say: 'Question (leave empty for none)', speaker: 'Pop-in student', setting: false, code: false },
  cartoon: { lines: 'On-screen caption', say: 'Speech bubble', speaker: 'Speaker', setting: true, code: false },
  tutorial: { lines: 'Bullet points · wrap a word in *stars* to highlight it', say: 'Tip box (leave empty for none)', speaker: null, setting: false, code: true },
  collage: { lines: 'Paper notes · wrap a word in *stars* to highlight it', say: 'Typewriter tag (leave empty for none)', speaker: null, setting: false, code: false },
  vintage: { lines: 'Title card text', say: 'Speech bubble', speaker: 'Speaker', setting: false, code: false },
  stickman: { lines: 'Handwritten label', say: 'Speech bubble', speaker: 'Speaker', setting: false, code: false },
  charts: { lines: 'Chart · first line #bar, #hbar, #line, #donut, #pie, #progress, #compare or #timeline (add a unit like "#bar %"), then one "Label: value" per line', say: 'Source (leave empty for none)', speaker: null, setting: false, code: false },
  ugc: { lines: 'On-screen text stickers (1-3 short lines)', say: 'Viewer comment to reply to (leave empty for none)', speaker: 'Creator', setting: false, code: false },
  stats: { lines: 'Stats or list items · start a line with a number to count it up (e.g. 71% of Earth is water), or a chart like "#bar" then "Label: value" lines', say: 'Source / footnote (leave empty for none)', speaker: null, setting: false, code: false },
  story3d: { lines: 'Scene label', say: 'Speech bubble', speaker: 'Speaker', setting: true, code: false },
  news: { lines: 'Key facts · wrap a word in *stars* to highlight it', say: 'Label, e.g. BREAKING or EXPLAINED', speaker: null, setting: false, code: false },
  logo: { lines: 'Tagline (one line)', say: 'Website or handle (optional)', speaker: null, setting: false, code: false },
  intro: { lines: 'Tagline, or end-screen lines (e.g. "Watch next")', say: 'Episode number or handle (optional)', speaker: null, setting: false, code: false },
  kinetic: { lines: 'Words to emphasise (one per line)', say: null, speaker: null, setting: false, code: false },
  trailer: { lines: 'On-screen phrases, one per line', say: 'Small text, e.g. COMING SOON or a date', speaker: null, setting: false, code: false },
  promo: { lines: 'Features, UI items or the stat · wrap a word in *stars* to highlight it', say: 'Quote, button text or URL', speaker: null, setting: false, code: false },
  overlay: { lines: 'Second line (title, ticker items, callout text)', say: 'Handle or small label (optional)', speaker: null, setting: false, code: false },
  ...forArt({ lines: 'Items · start one with a picture name to choose its picture, e.g. "[sun] Light hits the leaf" · wrap a word in *stars* to highlight it', say: 'Small tag above the heading (leave empty for none)', speaker: null, setting: false, code: false }),
};
