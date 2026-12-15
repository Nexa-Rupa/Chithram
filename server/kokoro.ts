// Kokoro: free, natural English voices that run on this computer (Apache-2.0 model and code).
// The model (~90 MB) downloads once into the data folder on first use.
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { DATA_DIR } from './paths.ts';
import type { VoiceInfo } from '../shared/types.ts';

const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
export const KOKORO_PREFIX = 'kokoro:';

/** The better-rated Kokoro voices (grade C- or higher in the model card). */
const VOICES: [id: string, name: string, locale: 'en-US' | 'en-GB', gender: 'female' | 'male'][] = [
  ['af_heart', 'Heart', 'en-US', 'female'],
  ['af_bella', 'Bella', 'en-US', 'female'],
  ['af_nicole', 'Nicole', 'en-US', 'female'],
  ['af_aoede', 'Aoede', 'en-US', 'female'],
  ['af_kore', 'Kore', 'en-US', 'female'],
  ['af_sarah', 'Sarah', 'en-US', 'female'],
  ['af_alloy', 'Alloy', 'en-US', 'female'],
  ['af_nova', 'Nova', 'en-US', 'female'],
  ['af_sky', 'Sky', 'en-US', 'female'],
  ['am_michael', 'Michael', 'en-US', 'male'],
  ['am_fenrir', 'Fenrir', 'en-US', 'male'],
  ['am_puck', 'Puck', 'en-US', 'male'],
  ['bf_emma', 'Emma', 'en-GB', 'female'],
  ['bf_isabella', 'Isabella', 'en-GB', 'female'],
  ['bm_george', 'George', 'en-GB', 'male'],
  ['bm_fable', 'Fable', 'en-GB', 'male'],
];

export const isKokoro = (voiceId: string) => voiceId.startsWith(KOKORO_PREFIX);

export function kokoroVoices(query?: string): VoiceInfo[] {
  const q = query?.toLowerCase();
  return VOICES.filter(([, name]) => !q || name.toLowerCase().includes(q) || 'kokoro natural'.includes(q)).map(([id, name, locale, gender]) => ({
    provider: 'local',
    id: KOKORO_PREFIX + id,
    name: `${name} · natural`,
    language: 'en',
    locale,
    gender,
    collection: 'local',
    previewUrl: `/api/voices/local/preview?id=${encodeURIComponent(KOKORO_PREFIX + id)}`,
  }));
}

type Tts = { generate: (text: string, o: { voice: string; speed?: number }) => Promise<{ audio: Float32Array; sampling_rate: number }> };
let ttsPromise: Promise<Tts> | null = null;

export function prepareKokoro(say?: (msg: string) => void): Promise<unknown> {
  return load(say);
}

export const kokoroInstalled = () => existsSync(path.join(DATA_DIR, 'models', 'kokoro', MODEL, 'onnx', 'model_quantized.onnx'));

function load(say?: (msg: string) => void): Promise<Tts> {
  ttsPromise ??= (async () => {
    const [{ KokoroTTS }, { env }] = await Promise.all([import('kokoro-js'), import('@huggingface/transformers')]);
    env.cacheDir = path.join(DATA_DIR, 'models', 'kokoro');
    env.allowRemoteModels = true;
    let last = -1;
    return (await KokoroTTS.from_pretrained(MODEL, {
      dtype: 'q8',
      device: 'cpu',
      progress_callback: (p: { status?: string; progress?: number; file?: string }) => {
        if (p.status !== 'progress' || !p.file?.endsWith('.onnx') || p.progress == null) return;
        const pct = Math.floor(p.progress);
        if (pct !== last) say?.(`First run: downloading natural voices (${pct}%)`);
        last = pct;
      },
    })) as unknown as Tts;
  })().catch((e) => {
    ttsPromise = null;
    throw new Error(`Could not load the natural voices: ${(e as Error).message}`);
  });
  return ttsPromise;
}

/** Split narration into sentence-sized pieces Kokoro can read without cutting off. */
function chunks(text: string, max = 280): string[] {
  const sentences = text.replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) ?? [text];
  const out: string[] = [];
  for (let s of sentences.map((x) => x.trim()).filter(Boolean)) {
    while (s.length > max) {
      const cut = Math.max(s.lastIndexOf(', ', max), s.lastIndexOf(' ', max));
      const at = cut > max / 3 ? cut + 1 : max;
      out.push(s.slice(0, at).trim());
      s = s.slice(at).trim();
    }
    if (s) out.push(s);
  }
  return out;
}

function wav(samples: Float32Array, rate: number): Buffer {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2);
  return buf;
}

/** Speak each item to a 24 kHz WAV file with a Kokoro voice. */
export async function kokoroSpeakAll(items: { text: string; out: string }[], voiceId: string, speed = 1, onEach?: (done: number) => void, say?: (msg: string) => void) {
  const tts = await load(say);
  const voice = voiceId.slice(KOKORO_PREFIX.length);
  for (const [n, it] of items.entries()) {
    const parts: Float32Array[] = [];
    let rate = 24000;
    for (const c of chunks(it.text)) {
      const a = await tts.generate(c, { voice, speed });
      rate = a.sampling_rate;
      parts.push(a.audio, new Float32Array(Math.round(rate * 0.12))); // short pause between sentences
    }
    const all = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
    let off = 0;
    for (const p of parts) {
      all.set(p, off);
      off += p.length;
    }
    await fs.writeFile(it.out, wav(all, rate));
    onEach?.(n + 1);
  }
}
