// The user's own narration: one recording for the whole video.
// Upload -> convert to WAV -> whisper.cpp hears the words (on this computer) -> cut into scenes at natural pauses.
// The cuts are back to back on whole frames, so the video plays the recording exactly as it was spoken.
import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { FPS, type SceneMedia, type Word } from '../shared/types.ts';
import { DATA_DIR } from './paths.ts';
import { wavDuration } from './tts.ts';
import { align, runFfmpeg, transcribe } from './whisper.ts';

const DIR = path.join(DATA_DIR, 'recordings');
const MAX_BYTES = 500 * 1024 * 1024;
const MAX_SECONDS = 600;
/** Everything the bundled FFmpeg reads, including the sound of a phone video. */
export const RECORDING_EXT = ['.mp3', '.m4a', '.wav', '.aac', '.ogg', '.opus', '.oga', '.flac', '.webm', '.mp4', '.mov', '.3gp', '.m4b', '.mka'];

export interface Segment {
  start: number;
  end: number;
  text: string;
  words: Word[];
}
interface Recording {
  id: string;
  name: string;
  file: string;
  duration: number;
  state: 'ready' | 'listening' | 'done' | 'error';
  message?: string;
  segments?: Segment[];
}
const recordings = new Map<string, Recording>();

/** Recordings that never became a video are cleared the next time Chithram starts. */
export const clearOldRecordings = () => fs.rm(DIR, { recursive: true, force: true }).catch(() => {});

export function getRecording(id: string) {
  const r = recordings.get(id);
  if (!r) throw new Error('That recording is no longer here. Upload it again.');
  return r;
}

export const recordingView = (r: Recording) => ({
  id: r.id,
  name: r.name,
  duration: Math.round(r.duration * 10) / 10,
  state: r.state,
  message: r.message,
  scenes: r.segments?.map((s) => ({ narration: s.text, seconds: Math.round((s.end - s.start) * 10) / 10 })),
});

/** Turn any audio (or a video's sound) into a WAV file. */
export async function toWav(source: Readable | string, name: string, out: string): Promise<number> {
  const ext = path.extname(name).toLowerCase();
  if (!RECORDING_EXT.includes(ext)) throw new Error(`Use an audio file such as MP3, M4A, WAV, OGG or OPUS${ext ? ` (this one is ${ext})` : ''}.`);
  await fs.mkdir(path.dirname(out), { recursive: true });
  let input = String(source);
  const temp = typeof source === 'string' ? null : `${out}.source${ext}`;
  try {
    if (temp) {
      let size = 0;
      const limit = new Transform({
        transform(chunk, _enc, cb) {
          size += chunk.length;
          cb(size > MAX_BYTES ? new Error('File is larger than 500 MB.') : null, chunk);
        },
      });
      await pipeline(source as Readable, limit, createWriteStream(temp));
      if (!size) throw new Error('That file is empty.');
      input = temp;
    } else {
      const st = await fs.stat(input).catch(() => null);
      if (!st?.isFile()) throw new Error(`File not found: ${input}`);
      if (st.size > MAX_BYTES) throw new Error('File is larger than 500 MB.');
    }
    try {
      // one second over the limit, so a longer file is noticed without converting all of it
      await runFfmpeg(['-i', input, '-vn', '-t', String(MAX_SECONDS + 1), '-ar', '44100', '-c:a', 'pcm_s16le', out]);
    } catch {
      throw new Error("Couldn't read any sound in that file. Try saving it as MP3 or WAV.");
    }
  } finally {
    if (temp) await fs.rm(temp, { force: true });
  }
  const duration = await wavDuration(out);
  const bad = duration > MAX_SECONDS ? 'Recordings can be up to 10 minutes long.' : duration < 0.5 ? 'That recording is too short.' : '';
  if (bad) {
    await fs.rm(out, { force: true });
    throw new Error(bad);
  }
  return duration;
}

export async function addRecording(source: Readable | string, name: string): Promise<Recording> {
  const id = randomUUID().slice(0, 8);
  const file = path.join(DIR, `${id}.wav`);
  const duration = await toWav(source, name, file);
  const r: Recording = { id, name: path.basename(name).slice(0, 120), file, duration, state: 'ready' };
  recordings.set(id, r);
  return r;
}

/** Hear the words and plan the scenes, in the background. Poll getRecording for the result. */
export function listen(r: Recording, language: string, script: string, sceneCount: number) {
  if (r.state === 'listening') return;
  Object.assign(r, { state: 'listening', message: listening(r.duration), segments: undefined });
  (async () => {
    // whisper invents words for pure silence, so check there is something to hear first
    const silent = (await pauses(r.file, -55, 0.5)).reduce((a, p) => a + p.end - p.start, 0);
    if (silent > r.duration * 0.97) throw new Error('That recording is silent. Check the microphone, or pick another file.');
    const heard = await transcribe(r.file, language, DIR, (message) => (r.message = message));
    r.message = 'Splitting it into scenes';
    const own = script.replace(/\s+/g, ' ').trim();
    const words = own ? (align(own, heard.length ? heard : [{ text: '', start: 0, end: r.duration }]) ?? []) : heard;
    if (!words.length) throw new Error("Couldn't hear any speech. Check the language, or paste what you say in the script box.");
    r.segments = split(words, r.duration, sceneCount, await pauses(r.file));
    Object.assign(r, { state: 'done', message: undefined });
  })().catch((e) => Object.assign(r, { state: 'error', message: (e as Error).message.slice(0, 300) }));
}

/** Long recordings take a while: say roughly how long. */
const listening = (seconds: number) => `Listening to your recording${seconds > 150 ? ` (about ${Math.ceil(seconds / 300)} min)` : ''}`;

/** Quiet stretches in the recording, in seconds. */
async function pauses(file: string, db = -35, min = 0.12): Promise<{ start: number; end: number }[]> {
  try {
    const log = await runFfmpeg(['-i', file, '-af', `silencedetect=noise=${db}dB:d=${min}`, '-f', 'null', '-'], 'info');
    const starts = [...log.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Number(m[1]));
    const ends = [...log.matchAll(/silence_end: (-?[\d.]+)/g)].map((m) => Number(m[1]));
    return starts.map((start, i) => ({ start, end: ends[i] ?? start })).filter((p) => p.end > p.start);
  } catch {
    return [];
  }
}

/** Cut into about `count` scenes of similar length, preferring sentence ends and long pauses. */
export function split(words: Word[], duration: number, count: number, quiet: { start: number; end: number }[] = []): Segment[] {
  const frame = (t: number) => Math.round(t * FPS) / FPS;
  const n = Math.max(1, Math.min(count, Math.floor(words.length / 3), Math.floor(duration / 2)));
  const step = duration / n;
  const cuts: { after: number; at: number }[] = [];
  let from = 0;
  for (let k = 1; k < n; k++) {
    const goal = k * step;
    let best = -1;
    let bestScore = -Infinity;
    for (let i = from + 1; i < words.length - 2; i++) {
      const t = (words[i].end + words[i + 1].start) / 2;
      if (Math.abs(t - goal) > step * 0.6) continue;
      const sentence = /[.!?।॥…。？！][”"')\]]*$/.test(words[i].text) ? 1 : /[,;:،、—-]$/.test(words[i].text) ? 0.35 : 0;
      const gap = Math.min(1, Math.max(0, words[i + 1].start - words[i].end));
      const score = sentence + gap - (Math.abs(t - goal) / step) * 0.9;
      if (score > bestScore) [best, bestScore] = [i, score];
    }
    if (best < 0) continue;
    const gapFrom = words[best].end;
    const gapTo = Math.max(gapFrom, words[best + 1].start);
    let at = (gapFrom + gapTo) / 2;
    // whisper's times are a little loose: move the cut into the real pause next to it
    const real = quiet.filter((q) => q.end > gapFrom - 0.4 && q.start < gapTo + 0.4).sort((a, b) => b.end - b.start - (a.end - a.start))[0];
    if (real) at = (real.start + real.end) / 2;
    at = frame(at);
    if (at - (cuts.at(-1)?.at ?? 0) < 2 || duration - at < 2) continue;
    cuts.push({ after: best, at });
    from = best + 1;
  }
  const out: Segment[] = [];
  let w = 0;
  for (const c of [...cuts, { after: words.length - 1, at: duration }]) {
    const start = out.at(-1)?.end ?? 0;
    const len = c.at - start;
    const own = words.slice(w, c.after + 1).map((x) => {
      const s = Math.max(0, Math.min(len - 0.05, x.start - start));
      return { text: x.text, start: s, end: Math.max(s + 0.05, Math.min(len, x.end - start)) };
    });
    out.push({ start, end: c.at, text: own.map((x) => x.text).join(' '), words: own });
    w = c.after + 1;
  }
  return out;
}

/** Write one WAV per scene into the project's media folder. */
export async function cutRecording(r: Recording, dir: string): Promise<SceneMedia[]> {
  if (!r.segments) throw new Error('This recording has not been transcribed yet.');
  await fs.mkdir(dir, { recursive: true });
  const media: SceneMedia[] = [];
  for (const [i, s] of r.segments.entries()) {
    const audio = `recording_${i}_${r.id}.wav`;
    await runFfmpeg(['-ss', s.start.toFixed(4), '-t', (s.end - s.start).toFixed(4), '-i', r.file, '-c:a', 'pcm_s16le', path.join(dir, audio)]);
    media.push({ audio, words: s.words, tight: i < r.segments.length - 1 || undefined });
  }
  return media;
}

export async function dropRecording(r: Recording) {
  recordings.delete(r.id);
  await fs.rm(r.file, { force: true });
}
