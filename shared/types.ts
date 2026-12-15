// Shared between the API server, the web app and the Remotion engines.

export type StyleId = 'whiteboard' | 'cartoon' | 'tutorial' | 'collage' | 'vintage' | 'news' | 'stickman' | 'stats' | 'story3d' | 'charts' | 'ugc';

export type CaptionStyle = 'classic' | 'karaoke' | 'bold' | 'minimal' | 'none';
export const CAPTION_STYLES: { id: CaptionStyle; name: string }[] = [
  { id: 'classic', name: 'Classic box' },
  { id: 'karaoke', name: 'Karaoke fill' },
  { id: 'bold', name: 'Big bold pop' },
  { id: 'minimal', name: 'Minimal' },
  { id: 'none', name: 'No captions' },
];
export type Format = '16:9' | '9:16';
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
}

export interface VideoProps {
  style: StyleId;
  format: Format;
  look: BoardLook;
  captions?: CaptionStyle;
  title: string;
  accent: string;
  scenes: RenderScene[];
  [key: string]: unknown;
}

export type JobStatus = 'draft' | 'queued' | 'voicing' | 'rendering' | 'done' | 'error';

export interface SceneMedia {
  audio?: string;
  video?: string;
  words?: Word[];
}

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
  format: Format;
  look: BoardLook;
  captions?: CaptionStyle;
  voice: VoiceRef;
  /** UGC: a HeyGen avatar presents instead of the illustrated creator. */
  avatar?: AvatarRef | null;
  /** Audio / avatar clips an AI app made elsewhere (e.g. with the HeyGen connector), per scene. File names in the project's media folder. */
  sceneMedia?: (SceneMedia | null)[];
  script: Script;
  scriptSource: 'claude' | 'template' | 'ai';
  /** which AI wrote it inside Chithram, e.g. "Codex" */
  scriptBy?: string;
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
];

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
};
