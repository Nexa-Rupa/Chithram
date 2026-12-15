import path from 'node:path';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { APP_ROOT, DATA_DIR } from './paths.ts';
import { ensureBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { FPS, type Project, type RenderScene, type VideoProps, type StyleId } from '../shared/types.ts';
import { speakScenes, type SpeechResult } from './voices.ts';
import { parseMedia } from '@remotion/media-parser';
import { nodeReader } from '@remotion/media-parser/node';
import { wavDuration } from './tts.ts';

/** Length of an audio or video file in seconds. */
export async function mediaDuration(file: string) {
  if (file.toLowerCase().endsWith('.wav')) {
    try {
      return await wavDuration(file);
    } catch {
      /* fall through */
    }
  }
  const r = await parseMedia({ src: file, reader: nodeReader, fields: { durationInSeconds: true }, acknowledgeRemotionLicense: true });
  if (!r.durationInSeconds) throw new Error(`Could not read the length of ${path.basename(file)}`);
  return r.durationInSeconds;
}
import { avatarClip } from './avatars.ts';
import { whisperEnabled, wordTimes } from './whisper.ts';

export const MEDIA_DIR = path.join(DATA_DIR, 'media');
// Desktop builds ship a pre-built Remotion bundle; dev bundles on first render.
const PREBUILT = path.join(APP_ROOT, 'build', 'remotion-bundle');

// The first render on a new computer downloads Remotion's headless Chrome (about 100 MB, once).
let browserReady: Promise<unknown> | null = null;
export function prepareBrowser(say: (msg: string) => void) {
  browserReady ??= ensureBrowser({
    onBrowserDownload: () => ({
      version: null,
      onProgress: ({ percent, alreadyAvailable }) => {
        if (!alreadyAvailable) say(`First run: downloading the video engine (${Math.round(percent * 100)}%)`);
      },
    }),
  }).catch((e) => {
    browserReady = null;
    throw e;
  });
  return browserReady;
}

let bundlePromise: Promise<string> | null = null;
function getBundle() {
  // Bundle the Remotion engines once per server run.
  bundlePromise ??= (async () => {
    if (existsSync(path.join(PREBUILT, 'index.html'))) return PREBUILT;
    const { bundle } = await import('@remotion/bundler');
    return bundle({ entryPoint: path.join(APP_ROOT, 'render', 'index.ts') });
  })().catch((e) => {
    bundlePromise = null;
    throw e;
  });
  return bundlePromise;
}

const ACCENTS: Record<StyleId, string> = { whiteboard: '#E4572E', cartoon: '#7C4DFF', tutorial: '#4F8CFF', collage: '#D2342B', vintage: '#141110', news: '#E11D2E', stickman: '#F25C54', stats: '#FF4D2E', story3d: '#FF7A59', charts: '#3D5AFE', ugc: '#FF2D55' };

export async function produce(p: Project, publicBase: string, update: (patch: Partial<Project>) => void) {
  const dir = path.join(MEDIA_DIR, p.id);
  await fs.mkdir(dir, { recursive: true });

  // 1) Voice
  const n = p.script.scenes.length;
  // Scenes with audio (or an avatar clip) made elsewhere by the user's AI app skip text-to-speech.
  const media = p.sceneMedia ?? [];
  const todo = p.script.scenes.map((_, i) => i).filter((i) => !media[i]?.audio && !media[i]?.video);
  const speech: SpeechResult[] = new Array(n);
  if (todo.length) {
    update({ status: 'voicing', progress: 0.03, message: `Recording narration · ${p.voice.name}` });
    const items = todo.map((i) => ({ text: p.script.scenes[i].narration, out: path.join(dir, `vo_${i}.wav`) }));
    const made = await speakScenes(
      items,
      p.voice,
      p.language,
      dir,
      (done) => update({ progress: 0.03 + (done / todo.length) * 0.09, message: `Recording narration ${done}/${todo.length} · ${p.voice.name}` }),
      (message) => update({ message }),
    );
    todo.forEach((i, k) => (speech[i] = made[k]));
  }
  for (let i = 0; i < n; i++) {
    const m = media[i];
    if (!m || speech[i]) continue;
    const file = path.join(dir, (m.audio || m.video)!);
    speech[i] = { file, duration: await mediaDuration(file), words: m.words };
  }

  // 1a) Caption timing: voices without word timestamps get them from whisper.cpp, on this computer.
  const untimed = (p.captions ?? 'classic') === 'none' || !whisperEnabled() ? [] : speech.map((_, i) => i).filter((i) => !speech[i].words?.length && !(media[i]?.video && !media[i]?.audio));
  for (const [k, i] of untimed.entries()) {
    update({ progress: 0.12 + (k / untimed.length) * 0.03, message: `Timing captions ${k + 1}/${untimed.length}` });
    try {
      speech[i].words = await wordTimes(speech[i].file, p.script.scenes[i].narration, p.language || 'English', dir, (message) => update({ message }));
    } catch (e) {
      console.warn(`[${p.id}] caption timing skipped for scene ${i + 1}: ${(e as Error).message}`);
      break; // keep estimated timing for the rest too
    }
  }

  const scenes: RenderScene[] = p.script.scenes.map((s, i) => ({
    ...s,
    audioUrl: media[i]?.video && !media[i]?.audio ? null : `${publicBase}/media/${p.id}/${path.basename(speech[i].file)}`,
    avatarUrl: media[i]?.video ? `${publicBase}/media/${p.id}/${media[i]!.video}` : undefined,
    avatarAudio: media[i]?.video && !media[i]?.audio ? true : undefined,
    words: speech[i].words,
    // short breath after each scene so the board can settle
    durationInFrames: Math.ceil((speech[i].duration + 0.7) * FPS),
  }));

  // 1b) UGC presenter: one HeyGen avatar clip per scene, lip-synced to that scene's narration
  let base = 0.15;
  if (p.style === 'ugc' && p.avatar) {
    const avatar = p.avatar;
    let done = 0;
    const need = scenes.filter((s) => !s.avatarUrl).length;
    const msg = () => `Making HeyGen avatar video ${done}/${need} · ${avatar.name} (this takes a few minutes)`;
    update({ progress: 0.16, message: msg() });
    const queue = scenes.map((_, i) => i).filter((i) => !scenes[i].avatarUrl);
    const worker = async () => {
      for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
        const file = path.join(dir, `avatar_${i}.mp4`);
        await avatarClip(speech[i].file, avatar.id, p.format, file);
        scenes[i].avatarUrl = `${publicBase}/media/${p.id}/avatar_${i}.mp4`;
        done++;
        update({ progress: 0.16 + (done / Math.max(1, need)) * 0.34, message: msg() });
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    base = 0.5;
  }

  // 2) Render
  update({ status: 'rendering', progress: base, message: 'Building scenes' });
  await prepareBrowser((message) => update({ message }));
  const serveUrl = await getBundle();
  const inputProps: VideoProps = {
    style: p.style,
    format: p.format,
    look: p.look,
    captions: p.captions ?? 'classic',
    title: p.script.title,
    presenter: p.style === 'ugc' && p.avatar ? p.avatar.name : undefined,
    accent: ACCENTS[p.style],
    scenes,
  };
  const id = p.format === '9:16' ? 'Vertical' : 'Landscape';
  const composition = await selectComposition({ serveUrl, id, inputProps });
  const out = path.join(dir, 'video.mp4');
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    outputLocation: out,
    inputProps,
    concurrency: 4,
    onProgress: ({ progress }) => update({ progress: base + progress * (0.95 - base), message: `Rendering ${Math.round(progress * 100)}%` }),
  });
  await renderStill({
    composition,
    serveUrl,
    inputProps,
    frame: Math.min(composition.durationInFrames - 1, Math.round(scenes[0].durationInFrames * 0.85)),
    output: path.join(dir, 'thumb.jpg'),
    imageFormat: 'jpeg',
  });

  update({
    status: 'done',
    progress: 1,
    message: 'Ready',
    videoUrl: `/media/${p.id}/video.mp4`,
    thumbUrl: `/media/${p.id}/thumb.jpg`,
    durationSec: composition.durationInFrames / FPS,
  });
}
