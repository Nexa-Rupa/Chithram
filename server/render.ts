import path from 'node:path';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { APP_ROOT, DATA_DIR } from './paths.ts';
import { RenderInternals, ensureBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { FPS, FORMATS, NO_TITLE, QUALITIES, SILENT_OK, fxSeconds, type Project, type RenderScene, type VideoProps, type StyleId } from '../shared/types.ts';
import { makeSfx } from './sfx.ts';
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
import { align, whisperEnabled, wordTimes } from './whisper.ts';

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
    // Installed app: use the bundle built with it. A source checkout bundles live, so edits show up.
    if (process.env.CHITHRAM_DATA_DIR && existsSync(path.join(PREBUILT, 'index.html'))) return PREBUILT;
    const { bundle } = await import('@remotion/bundler');
    return bundle({ entryPoint: path.join(APP_ROOT, 'render', 'index.ts') });
  })().catch((e) => {
    bundlePromise = null;
    throw e;
  });
  return bundlePromise;
}

const ACCENTS: Record<StyleId, string> = { whiteboard: '#E4572E', cartoon: '#7C4DFF', tutorial: '#4F8CFF', collage: '#D2342B', vintage: '#141110', news: '#E11D2E', stickman: '#F25C54', stats: '#FF4D2E', story3d: '#FF7A59', charts: '#3D5AFE', ugc: '#FF2D55', logo: '#7B2FF7', intro: '#7B2FF7', kinetic: '#FF4D2E', trailer: '#C9A227', promo: '#5B5BF7', overlay: '#7B2FF7', isometric: '#F2785C', flatscience: '#FF8A5B', chalkboard: '#FFE28A', neon: '#FF3D8B', glass: '#7C5CFF', clay3d: '#FF7FA8', newsprint: '#C5281C', claymation: '#E2472F', zine: '#FF2E88', isotype: '#C2351F', bauhaus: '#D8351E', memphis: '#5B4BFF', gouache: '#C94A2B', tarot: '#D9B45A' };

/** Run the FFmpeg that ships with Remotion. */
async function ffmpeg(args: string[]) {
  await RenderInternals.callFf({ bin: 'ffmpeg', args: ['-y', '-loglevel', 'error', ...args], indent: false, logLevel: 'error', binariesDirectory: null, cancelSignal: undefined });
}

/** A scene is silent when it has no narration and nothing attached. */
const silent = (p: Project, i: number) => SILENT_OK.includes(p.style) && !p.script.scenes[i].narration.trim() && !p.sceneMedia?.[i]?.audio && !p.sceneMedia?.[i]?.video;

export async function produce(p: Project, publicBase: string, update: (patch: Partial<Project>) => void) {
  const dir = path.join(MEDIA_DIR, p.id);
  await fs.mkdir(dir, { recursive: true });

  // 1) Voice
  const n = p.script.scenes.length;
  // Scenes with audio (or an avatar clip) made elsewhere by the user's AI app skip text-to-speech.
  const media = p.sceneMedia ?? [];
  const todo = p.script.scenes.map((_, i) => i).filter((i) => !media[i]?.audio && !media[i]?.video && !silent(p, i));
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
    if (!m?.audio && !m?.video) continue;
    if (speech[i]) continue;
    const file = path.join(dir, (m.audio || m.video)!);
    // the user may have corrected what was heard: caption the script's words at the heard times
    const said = p.script.scenes[i].narration;
    const words = p.recording && m.words?.length && said.trim() !== m.words.map((w) => w.text).join(' ') ? align(said, m.words) : m.words;
    speech[i] = { file, duration: await mediaDuration(file), words };
  }

  // 1a) Caption timing: voices without word timestamps get them from whisper.cpp, on this computer.
  const needWords = (p.captions ?? 'classic') !== 'none' || p.style === 'kinetic';
  const untimed = !needWords || !whisperEnabled() ? [] : speech.map((_, i) => i).filter((i) => speech[i] && !speech[i].words?.length && !(media[i]?.video && !media[i]?.audio));
  for (const [k, i] of untimed.entries()) {
    update({ progress: 0.12 + (k / untimed.length) * 0.03, message: `Timing captions ${k + 1}/${untimed.length}` });
    try {
      speech[i].words = await wordTimes(speech[i].file, p.script.scenes[i].narration, p.language || 'English', dir, (message) => update({ message }));
    } catch (e) {
      console.warn(`[${p.id}] caption timing skipped for scene ${i + 1}: ${(e as Error).message}`);
      break; // keep estimated timing for the rest too
    }
  }

  const url = (file: string) => `${publicBase}/media/${p.id}/${file}`;
  const scenes: RenderScene[] = p.script.scenes.map((s, i) => {
    const hold = Math.max(1, Math.min(30, Number(s.seconds) || fxSeconds(p.style, s.fx)));
    const sp = speech[i];
    return {
      ...s,
      audioUrl: !sp || (media[i]?.video && !media[i]?.audio) ? null : url(path.basename(sp.file)),
      avatarUrl: media[i]?.video ? url(media[i]!.video!) : undefined,
      avatarAudio: media[i]?.video && !media[i]?.audio ? true : undefined,
      imageUrl: media[i]?.image ? url(media[i]!.image!) : undefined,
      words: sp?.words,
      // short breath after each scene so the board can settle; silent scenes use their hold time
      durationInFrames: sp && media[i]?.tight ? Math.max(1, Math.round(sp.duration * FPS)) : Math.ceil((sp ? Math.max(sp.duration + 0.7, SILENT_OK.includes(p.style) ? hold * 0.6 : 0) : hold) * FPS),
    };
  });

  // 1a') Length. Silent scenes stretch or shrink so the video lands on the length the user
  // asked for; voiced scenes can only gain a little extra pause. Far off: warn, don't distort.
  const titleF = NO_TITLE.includes(p.style) ? 0 : 60;
  const total = () => titleF + scenes.reduce((a, s) => a + s.durationInFrames, 0);
  const target = Math.round(p.length * FPS);
  if (p.exactLength && !p.recording) {
    const silentIdx = scenes.map((_, i) => i).filter((i) => !speech[i]);
    const free = silentIdx.filter((i) => !p.script.scenes[i].seconds);
    const flex = free.length ? free : silentIdx;
    const flexF = flex.reduce((a, i) => a + scenes[i].durationInFrames, 0);
    if (flexF > 0) {
      const k = Math.max(0.05, (target - (total() - flexF)) / flexF);
      for (const i of flex) scenes[i].durationInFrames = Math.round(Math.max(1.5 * FPS, Math.min(30 * FPS, scenes[i].durationInFrames * k)));
    }
    const voiced = scenes.map((_, i) => i).filter((i) => speech[i]);
    if (total() < target && voiced.length) {
      const add = Math.min(Math.round(1.5 * FPS), Math.floor((target - total()) / voiced.length));
      for (const i of voiced) scenes[i].durationInFrames += add;
    }
  }
  const got = total() / FPS;
  const off = got - p.length;
  const warning =
    !p.recording && Math.abs(off) > Math.max(p.exactLength ? 3 : 8, p.length * (p.exactLength ? 0.1 : 0.25))
      ? `The video is ${Math.round(got)} s; you asked for ${p.length} s. ${off > 0 ? 'Shorten the narration (about ' + Math.round(off * 2.3) + ' fewer words) or remove a scene.' : 'Add narration (about ' + Math.round(-off * 2.3) + ' more words) or another scene.'}`
      : undefined;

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
  const sfxFiles = await makeSfx(dir);
  const transparent = p.style === 'overlay';
  const inputProps: VideoProps = {
    logoUrl: p.logo ? url(p.logo) : undefined,
    brand: p.brandColor,
    sfx: Object.fromEntries(Object.entries(sfxFiles).map(([k, v]) => [k, url(v)])),
    transition: p.transition ?? 'cut',
    transparent,
    style: p.style,
    format: p.format,
    look: p.look,
    captions: p.captions ?? 'classic',
    title: p.script.title,
    presenter: p.style === 'ugc' && p.avatar ? p.avatar.name : undefined,
    accent: ACCENTS[p.style],
    scenes,
  };
  const id = (FORMATS.find((f) => f.id === p.format) ?? FORMATS[0]).composition;
  const scale = (QUALITIES.find((q) => q.id === p.quality) ?? QUALITIES[1]).scale;
  const composition = await selectComposition({ serveUrl, id, inputProps });
  const out = path.join(dir, 'video.mp4');
  const onProgress = ({ progress }: { progress: number }) => update({ progress: base + progress * (0.95 - base), message: `Rendering ${Math.round(progress * 100)}%` });
  let downloads: Project['downloads'];
  if (transparent) {
    // Overlay pack: one ProRes 4444 master with alpha, cut into one clip per element,
    // plus an MP4 preview on a dark background for the app.
    const master = path.join(dir, 'overlay_all.mov');
    await renderMedia({ composition, serveUrl, codec: 'prores', proResProfile: '4444', imageFormat: 'png', pixelFormat: 'yuva444p10le', outputLocation: master, inputProps, concurrency: 4, scale, onProgress });
    update({ progress: 0.96, message: 'Cutting overlay clips' });
    downloads = [];
    let at = 0;
    for (const [i, s] of scenes.entries()) {
      const name = `overlay_${String(i + 1).padStart(2, '0')}_${(s.fx || 'element').replace(/[^a-z0-9-]/gi, '')}.mov`;
      await ffmpeg(['-ss', (at / FPS).toFixed(3), '-i', master, '-t', (s.durationInFrames / FPS).toFixed(3), '-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le', '-c:a', 'pcm_s16le', path.join(dir, name)]);
      downloads.push({ label: `${i + 1}. ${s.heading || s.fx || 'Element'} (transparent .mov)`, url: `/media/${p.id}/${name}`, file: path.join(dir, name) });
      at += s.durationInFrames;
    }
    downloads.unshift({ label: 'All elements in one clip (transparent .mov)', url: `/media/${p.id}/overlay_all.mov`, file: master });
    update({ progress: 0.97, message: 'Making the preview' });
  }
  // The MP4 (for overlays: a preview on a plain background, for the app).
  const shownProps = transparent ? { ...inputProps, transparent: false } : inputProps;
  // Remotion renders a selected composition with its resolved props, so swap them there too.
  const shown = transparent ? { ...composition, props: { ...composition.props, transparent: false } } : composition;
  await renderMedia({
    composition: shown,
    serveUrl,
    codec: 'h264',
    outputLocation: out,
    inputProps: shownProps,
    concurrency: scale > 1 ? 2 : 4,
    scale,
    onProgress: transparent ? undefined : onProgress,
  });
  await renderStill({
    composition: shown,
    serveUrl,
    inputProps: shownProps,
    frame: Math.min(composition.durationInFrames - 1, Math.round(scenes[0].durationInFrames * 0.85)),
    output: path.join(dir, 'thumb.jpg'),
    imageFormat: 'jpeg',
    scale: Math.min(1, scale),
  });

  update({
    status: 'done',
    progress: 1,
    message: 'Ready',
    videoUrl: `/media/${p.id}/video.mp4`,
    thumbUrl: `/media/${p.id}/thumb.jpg`,
    durationSec: composition.durationInFrames / FPS,
    downloads,
    warning,
  });
}
