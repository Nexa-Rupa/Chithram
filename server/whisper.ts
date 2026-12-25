// Word timing for captions with whisper.cpp (MIT), run on this computer.
// Used when a voice gives no word timestamps (basic/Kokoro voices, Sarvam, audio an AI app attached).
// whisper.cpp (~5 MB) and a model (~150 MB) download once into the data folder.
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { DATA_DIR } from './paths.ts';
import type { Word } from '../shared/types.ts';
import { languageCode } from '../shared/voice.ts';

const run = promisify(execFile);
const VERSION = '1.5.5'; // the Windows build Remotion hosts and tests
const DIR = path.join(DATA_DIR, 'models', 'whisper');
const BIN_DIR = path.join(DIR, 'whisper.cpp');

export const whisperEnabled = () => process.env.CHITHRAM_WHISPER !== '0';

function ffmpegPath() {
  const require = createRequire(import.meta.url);
  const pkg = `@remotion/compositor-${process.platform}-${process.arch}${process.platform === 'win32' ? '-msvc' : process.platform === 'linux' ? '-gnu' : ''}`;
  try {
    const dir = path.dirname(require.resolve(`${pkg}/package.json`));
    const exe = path.join(dir, process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');
    if (existsSync(exe)) return exe;
  } catch {
    /* fall through */
  }
  return 'ffmpeg';
}

/** Run the FFmpeg that ships with Remotion and return what it logs. */
export async function runFfmpeg(args: string[], level: 'error' | 'info' = 'error'): Promise<string> {
  const { stderr } = await run(ffmpegPath(), ['-y', '-hide_banner', '-nostats', '-loglevel', level, ...args], { timeout: 180_000, maxBuffer: 20 * 1024 * 1024, windowsHide: true });
  return stderr;
}

let ready: Promise<typeof import('@remotion/install-whisper-cpp')> | null = null;
const installed = new Set<string>();

export const whisperInstalled = (model: string) =>
  existsSync(path.join(BIN_DIR, process.platform === 'win32' ? 'main.exe' : 'main')) && existsSync(path.join(DIR, `ggml-${model}.bin`));

export async function prepareWhisper(model: string, say?: (msg: string) => void) {
  await prepare(model, say);
}

async function prepare(model: string, say?: (msg: string) => void) {
  ready ??= (async () => {
    const w = await import('@remotion/install-whisper-cpp');
    await fs.mkdir(DIR, { recursive: true });
    if (!existsSync(path.join(BIN_DIR, process.platform === 'win32' ? 'main.exe' : 'main'))) {
      say?.('First run: setting up caption timing');
      // the installer downloads its zip into the current folder, so work inside the data folder
      const cwd = process.cwd();
      process.chdir(DIR);
      try {
        await w.installWhisperCpp({ version: VERSION, to: BIN_DIR, printOutput: false });
      } finally {
        process.chdir(cwd);
      }
    }
    return w;
  })().catch((e) => {
    ready = null;
    throw e;
  });
  const w = await ready;
  if (!installed.has(model)) {
    let last = -1;
    await w.downloadWhisperModel({
      model: model as 'base',
      folder: DIR,
      printOutput: false,
      onProgress: (done, total) => {
        const pct = total ? Math.floor((done / total) * 100) : 0;
        if (pct !== last && pct < 100) say?.(`First run: downloading caption model (${pct}%)`);
        last = pct;
      },
    });
    installed.add(model);
  }
  return w;
}

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');

/**
 * Time every word of `script` against what is actually heard in `audioFile`.
 * Whisper's words are matched to the script words; words it heard differently get
 * times spread between their matched neighbours, so captions show the script's text.
 */
export async function wordTimes(audioFile: string, script: string, language: string, workDir: string, say?: (msg: string) => void): Promise<Word[] | undefined> {
  const english = /^en(glish)?\b/i.test(language.trim());
  const model = english ? 'base.en' : 'base';
  const w = await prepare(model, say);

  const wav16 = path.resolve(workDir, `whisper_${path.basename(audioFile).replace(/\.[^.]+$/, '')}.wav`);
  await run(ffmpegPath(), ['-y', '-loglevel', 'error', '-i', audioFile, '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', wav16], { timeout: 120_000 });
  try {
    const lang = english ? 'en' : (language.trim().replace(/^\w/, (c) => c.toUpperCase()) as never);
    let out;
    try {
      out = await w.transcribe({ inputPath: wav16, whisperPath: BIN_DIR, whisperCppVersion: VERSION, model, modelFolder: DIR, tokenLevelTimestamps: true, language: lang, printOutput: false });
    } catch {
      out = await w.transcribe({ inputPath: wav16, whisperPath: BIN_DIR, whisperCppVersion: VERSION, model, modelFolder: DIR, tokenLevelTimestamps: true, language: 'auto', printOutput: false });
    }
    // whisper tokens → words (a new word starts with a space)
    const heard: { text: string; start: number; end: number }[] = [];
    for (const item of out.transcription)
      for (const t of item.tokens) {
        if (/^\s*(\[_|<\||\[BLANK)/.test(t.text) || !t.text.trim()) continue;
        const start = t.offsets.from / 1000;
        const end = t.offsets.to / 1000;
        if (t.text.startsWith(' ') || !heard.length) heard.push({ text: t.text.trim(), start, end });
        else {
          heard[heard.length - 1].text += t.text;
          heard[heard.length - 1].end = end;
        }
      }
    return align(script, heard);
  } finally {
    await fs.rm(wav16, { force: true });
  }
}

/** The words spoken in a recording, with times. Keeps whisper's punctuation, which marks the sentences. */
export async function transcribe(audioFile: string, language: string, workDir: string, say?: (msg: string) => void): Promise<Word[]> {
  const code = languageCode(language);
  const model = code === 'en' ? 'base.en' : 'base';
  const w = await prepare(model, say);
  const wav16 = path.resolve(workDir, `hear_${path.basename(audioFile)}`);
  await runFfmpeg(['-i', audioFile, '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', wav16]);
  try {
    // whole phrases (not single tokens), so letters outside ASCII arrive in one piece
    const base = { inputPath: wav16, whisperPath: BIN_DIR, whisperCppVersion: VERSION, model, modelFolder: DIR, tokenLevelTimestamps: false as const, tokensPerItem: 0, printOutput: false } as const;
    const out = await w.transcribe({ ...base, language: (code ?? 'auto') as never }).catch(() => w.transcribe({ ...base, language: 'auto' }));
    const words: Word[] = [];
    for (const item of out.transcription) {
      const text = item.text.replace(/\[[^\]]*\]|\([^)]*\)|♪/g, ' ').trim(); // "[Music]", "(laughs)"
      if (!text) continue;
      const heard: Word[] = [];
      // the full JSON always lists tokens; the types only say so for tokenLevelTimestamps
      for (const t of (item as unknown as { tokens: { text: string; offsets: { from: number; to: number } }[] }).tokens ?? []) {
        if (/^\s*(\[_|<\||\[BLANK)/.test(t.text) || !t.text.trim()) continue;
        const start = t.offsets.from / 1000;
        const end = t.offsets.to / 1000;
        if (t.text.startsWith(' ') || !heard.length) heard.push({ text: t.text.trim(), start, end });
        else {
          heard[heard.length - 1].text += t.text;
          heard[heard.length - 1].end = end;
        }
      }
      const own = text.split(/\s+/);
      if (own.length === heard.length) words.push(...own.map((x, i) => ({ ...heard[i], text: x })));
      else words.push(...(align(text, heard.length ? heard : [{ text: '', start: item.offsets.from / 1000, end: item.offsets.to / 1000 }]) ?? []));
    }
    // times never run backwards
    let last = 0;
    return words.map((x) => {
      const start = Math.max(last, x.start);
      last = start;
      return { text: x.text, start, end: Math.max(x.end, start + 0.05) };
    });
  } finally {
    await fs.rm(wav16, { force: true });
  }
}

/** Give each word of `script` the time of the same word in `heard`. */
export function align(script: string, heard: { text: string; start: number; end: number }[]): Word[] | undefined {
  const words = script.replace(/\*/g, '').split(/\s+/).filter(Boolean);
  if (!words.length || !heard.length) return undefined;
  const times: ({ start: number; end: number } | null)[] = words.map(() => null);
  let j = 0;
  for (let i = 0; i < words.length && j < heard.length; i++) {
    const want = norm(words[i]);
    if (!want) continue;
    for (let k = j; k < Math.min(heard.length, j + 6); k++) {
      const got = norm(heard[k].text);
      if (got && (got === want || (want.length > 3 && (got.startsWith(want) || want.startsWith(got))))) {
        times[i] = { start: heard[k].start, end: heard[k].end };
        j = k + 1;
        break;
      }
    }
  }
  // Too few matches (e.g. a language whisper hears poorly): spread words over the speech span instead.
  const matched = times.filter(Boolean).length;
  const spanStart = heard[0].start;
  const spanEnd = heard[heard.length - 1].end;
  if (matched < words.length * 0.3) {
    times.fill(null);
    times[0] = { start: spanStart, end: spanStart };
    times[words.length - 1] = { start: spanEnd, end: spanEnd };
  }
  // fill gaps by spreading time between known neighbours, weighted by word length
  if (!times[0]) times[0] = { start: spanStart, end: spanStart };
  if (!times[words.length - 1]) times[words.length - 1] = { start: spanEnd, end: spanEnd };
  for (let i = 0; i < words.length; ) {
    if (times[i]) {
      i++;
      continue;
    }
    const a = i - 1;
    let b = i;
    while (!times[b]) b++;
    const from = times[a]!.end;
    const to = Math.max(from, times[b]!.start);
    const weights = words.slice(i, b).map((x) => x.length + 2);
    const total = weights.reduce((s, x) => s + x, 0);
    let t = from;
    for (let k = i; k < b; k++) {
      const d = ((to - from) * weights[k - i]) / total;
      times[k] = { start: t, end: t + d };
      t += d;
    }
    i = b;
  }
  return words.map((text, i) => ({ text, start: times[i]!.start, end: Math.max(times[i]!.end, times[i]!.start + 0.05) }));
}
