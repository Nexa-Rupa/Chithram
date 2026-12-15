import fs from 'node:fs/promises';
import path from 'node:path';
import type { VoiceCollection, VoiceInfo, VoiceProvider, VoiceRef, Word } from '../shared/types.ts';
import { getSecret } from './settings.ts';
import { listVoices as listSapi, speakAll as sapiSpeakAll, wavDuration } from './tts.ts';
import { isKokoro, kokoroSpeakAll, kokoroVoices } from './kokoro.ts';

// ---------------------------------------------------------------------------
// Voice providers. Each one turns text into an audio file + duration
// (+ word timings when the provider returns them). Keys are the user's own,
// entered in Settings (bring-your-own-key).
//   local      Windows SAPI, free, no key
//   heygen     HeyGen v3 audio API
//   sarvam     Sarvam Bulbul (Indian languages)
//   elevenlabs ElevenLabs
// ---------------------------------------------------------------------------

export interface SpeechResult {
  file: string;
  duration: number;
  words?: Word[];
}

export class VoiceError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Short cache: preview URLs can expire, and libraries rarely change.
const cache = new Map<string, { at: number; value: unknown }>();
export const clearVoiceCache = () => cache.clear();
async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const value = await fn();
  cache.set(key, { at: Date.now(), value });
  return value;
}

/** Which providers this user has connected. */
export function providerStatus() {
  return {
    local: true,
    heygen: Boolean(getSecret('heygen')),
    sarvam: Boolean(getSecret('sarvam')),
    elevenlabs: Boolean(getSecret('elevenlabs')),
  };
}
export const heygenEnabled = () => providerStatus().heygen;

const NAMES: Record<VoiceProvider, string> = { local: 'Basic', heygen: 'HeyGen', sarvam: 'Sarvam', elevenlabs: 'ElevenLabs' };
export function requireKey(p: Exclude<VoiceProvider, 'local'>) {
  const key = getSecret(p);
  if (!key) throw new VoiceError(`${NAMES[p]} voices are off. Add your ${NAMES[p]} API key in Settings.`, 503);
  return key;
}

/** Free-text language ("Telugu", "te", "te-IN") -> ISO 639-1 code. */
const LANG: Record<string, string> = {
  english: 'en', hindi: 'hi', telugu: 'te', tamil: 'ta', kannada: 'kn', malayalam: 'ml', marathi: 'mr', bengali: 'bn', gujarati: 'gu', punjabi: 'pa', odia: 'od', oriya: 'od', urdu: 'ur',
  spanish: 'es', french: 'fr', german: 'de', arabic: 'ar', japanese: 'ja', chinese: 'zh', portuguese: 'pt', italian: 'it', korean: 'ko',
};
export function languageCode(language?: string) {
  if (!language) return undefined;
  const l = language.trim().toLowerCase();
  if (/^[a-z]{2}$/.test(l)) return l;
  if (/^[a-z]{2}-/i.test(l)) return l.slice(0, 2);
  return LANG[l];
}

/** Join PCM WAV buffers that share one format. */
function concatWav(parts: Buffer[]): Buffer {
  if (parts.length === 1) return parts[0];
  const datas: Buffer[] = [];
  let fmt: Buffer | null = null;
  for (const b of parts) {
    let off = 12;
    while (off < b.length - 8) {
      const id = b.toString('ascii', off, off + 4);
      const size = b.readUInt32LE(off + 4);
      if (id === 'fmt ' && !fmt) fmt = b.subarray(off, off + 8 + size);
      if (id === 'data') datas.push(b.subarray(off + 8, off + 8 + Math.min(size, b.length - off - 8)));
      off += 8 + size + (size % 2);
    }
  }
  if (!fmt) throw new VoiceError('Could not read the audio returned by the voice service.', 502);
  const data = Buffer.concat(datas);
  const head = Buffer.alloc(12);
  head.write('RIFF', 0, 'ascii');
  head.writeUInt32LE(4 + fmt.length + 8 + data.length, 4);
  head.write('WAVE', 8, 'ascii');
  const dh = Buffer.alloc(8);
  dh.write('data', 0, 'ascii');
  dh.writeUInt32LE(data.length, 4);
  return Buffer.concat([head, fmt, dh, data]);
}

/** Split long narration at sentence ends so each piece fits a provider's limit. */
function chunkText(text: string, max: number): string[] {
  if (text.length <= max) return [text];
  const out: string[] = [];
  let cur = '';
  for (const s of text.match(/[^.!?।]+[.!?।]*\s*/g) ?? [text]) {
    if ((cur + s).length > max && cur) {
      out.push(cur.trim());
      cur = '';
    }
    cur += s.length > max ? s.slice(0, max) : s;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

// ============================ HeyGen ======================================
const HEYGEN_BASE = () => process.env.HEYGEN_BASE_URL || 'https://api.heygen.com';

async function heygen<T>(pathAndQuery: string, init?: RequestInit, attempt = 0): Promise<T> {
  const res = await fetch(HEYGEN_BASE() + pathAndQuery, {
    ...init,
    headers: { 'X-Api-Key': requireKey('heygen'), 'Content-Type': 'application/json', Accept: 'application/json', ...(init?.headers ?? {}) },
  });
  if (res.status === 429 && attempt < 4) {
    // TTS limit is 30/min with no Retry-After: back off exponentially.
    await sleep(2000 * 2 ** attempt);
    return heygen<T>(pathAndQuery, init, attempt + 1);
  }
  const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } } & T;
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) throw new VoiceError('HeyGen rejected the API key. Check or replace it in Settings.', 502);
    if (res.status === 402) throw new VoiceError('Your HeyGen account is out of credits. Top it up, or pick another voice.', 402);
    throw new VoiceError(`HeyGen error ${res.status}: ${body?.error?.message ?? res.statusText}`, 502);
  }
  return body;
}

interface HeygenVoice {
  voice_id: string;
  name: string;
  status: 'PENDING' | 'ACTIVE' | 'FAILED';
  language?: string;
  locale?: string;
  gender?: 'male' | 'female';
  tags?: string[];
  preview_audio_url?: string;
}

export async function testHeygenKey() {
  await heygen<unknown>('/v3/models/audio/voices?type=public&limit=1');
}

async function heygenList(q: VoiceQuery) {
  const studio = q.collection === 'studio';
  const params = new URLSearchParams({ type: studio ? 'private' : 'public', limit: studio ? '100' : '50' });
  if (q.cursor) params.set('token', q.cursor);
  if (!studio) {
    if (q.query) params.set('query', q.query.slice(0, 256));
    if (q.language) params.set('language', q.language);
    if (q.gender === 'male' || q.gender === 'female') params.set('gender', q.gender);
  }
  const page = await cached(`hg:${params}`, 15 * 60_000, () => heygen<{ data: HeygenVoice[]; has_more: boolean; next_token: string | null }>(`/v3/models/audio/voices?${params}`));
  let voices = page.data
    .filter((v) => v.status === 'ACTIVE')
    .map<VoiceInfo>((v) => ({ provider: 'heygen', id: v.voice_id, name: v.name, language: v.language, locale: v.locale, gender: v.gender, tags: v.tags, previewUrl: v.preview_audio_url, collection: studio ? 'studio' : 'public' }));
  // the private list has no server-side search
  if (studio && q.query) voices = voices.filter((v) => v.name.toLowerCase().includes(q.query!.toLowerCase()));
  return { voices, nextCursor: page.has_more ? page.next_token : null };
}

async function heygenSpeak(text: string, voice: VoiceRef, language: string | undefined, out: string): Promise<SpeechResult> {
  const body: Record<string, unknown> = { voice_id: voice.id, text: text.slice(0, 10_000), with_timestamps: true };
  const lang = languageCode(language) ?? voice.language;
  if (lang) body.language = lang;
  if (voice.speed) body.speed = Math.min(1.25, Math.max(0.75, voice.speed));
  const r = await heygen<{ data: { audio_url: string; duration: number; original_words?: { text: string; start_time: number; end_time: number }[] } }>('/v3/models/audio/tts', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  const audio = await fetch(r.data.audio_url);
  if (!audio.ok) throw new VoiceError(`Could not download HeyGen audio (${audio.status})`, 502);
  await fs.writeFile(out, Buffer.from(await audio.arrayBuffer()));
  return { file: out, duration: r.data.duration, words: r.data.original_words?.map((w) => ({ text: w.text, start: w.start_time, end: w.end_time })) };
}

// ============================ Sarvam ======================================
// Bulbul v3: one speaker list that works across all 11 languages. Sarvam has no
// voice-list API, so the list comes from its docs. No word timestamps.
const SARVAM_BASE = () => process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai';
const SARVAM_MODEL = 'bulbul:v3';
const SARVAM_SPEAKERS = [
  'shubh', 'aditya', 'ritu', 'priya', 'neha', 'rahul', 'pooja', 'rohan', 'simran', 'kavya', 'amit', 'dev', 'ishita', 'shreya', 'ratan', 'varun', 'manan', 'sumit', 'roopa',
  'kabir', 'aayan', 'ashutosh', 'advait', 'anand', 'tanya', 'tarun', 'sunny', 'mani', 'gokul', 'vijay', 'shruti', 'suhani', 'mohit', 'kavitha', 'rehan', 'soham', 'rupali',
];
export const SARVAM_LANGS: [string, string][] = [
  ['en-IN', 'English (India)'], ['hi-IN', 'Hindi'], ['te-IN', 'Telugu'], ['ta-IN', 'Tamil'], ['kn-IN', 'Kannada'], ['ml-IN', 'Malayalam'],
  ['mr-IN', 'Marathi'], ['bn-IN', 'Bengali'], ['gu-IN', 'Gujarati'], ['pa-IN', 'Punjabi'], ['od-IN', 'Odia'],
];
const SARVAM_MAX = 2500;

function sarvamLang(language?: string, fallback?: string) {
  const fromVoice = fallback && SARVAM_LANGS.some(([c]) => c === fallback) ? fallback : undefined;
  const code = languageCode(language);
  const fromProject = code ? `${code}-IN` : undefined;
  if (fromProject && SARVAM_LANGS.some(([c]) => c === fromProject) && fromProject !== 'en-IN') return fromProject;
  return fromVoice ?? (fromProject && SARVAM_LANGS.some(([c]) => c === fromProject) ? fromProject : 'en-IN');
}

async function sarvamTts(text: string, speaker: string, lang: string, pace?: number, attempt = 0): Promise<Buffer> {
  const res = await fetch(`${SARVAM_BASE()}/text-to-speech`, {
    method: 'POST',
    headers: { 'api-subscription-key': requireKey('sarvam'), 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language_code: lang, speaker, model: SARVAM_MODEL, pace: pace ? Math.min(2, Math.max(0.5, pace)) : 1, output_audio_codec: 'wav', speech_sample_rate: 24000 }),
  });
  if ((res.status === 429 || res.status === 503) && attempt < 4) {
    await sleep(1500 * 2 ** attempt);
    return sarvamTts(text, speaker, lang, pace, attempt + 1);
  }
  const body = (await res.json().catch(() => ({}))) as { audios?: string[]; error?: { message?: string; code?: string } };
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) throw new VoiceError('Sarvam rejected the API key. Check or replace it in Settings.', 502);
    if (res.status === 402) throw new VoiceError('Your Sarvam account is out of credits. Top it up, or pick another voice.', 402);
    throw new VoiceError(`Sarvam error ${res.status}: ${body?.error?.message ?? res.statusText}`, 502);
  }
  if (!body.audios?.length) throw new VoiceError('Sarvam returned no audio.', 502);
  return concatWav(body.audios.map((a) => Buffer.from(a, 'base64')));
}

/** No free check exists: a 2-character request (a fraction of a paisa). */
export async function testSarvamKey() {
  await sarvamTts('Hi', 'shubh', 'en-IN');
}

function sarvamList(q: VoiceQuery) {
  const lang = SARVAM_LANGS.some(([c]) => c === q.language) ? q.language! : 'en-IN';
  const voices = SARVAM_SPEAKERS.filter((s) => !q.query || s.includes(q.query.toLowerCase())).map<VoiceInfo>((s) => ({
    provider: 'sarvam',
    id: s,
    name: s[0].toUpperCase() + s.slice(1),
    language: lang,
    locale: lang,
    tags: s === 'varun' ? ['deep', 'dramatic'] : undefined,
    previewUrl: `/api/voices/sarvam/preview?speaker=${s}&lang=${lang}`,
    collection: 'sarvam',
  }));
  return { voices, nextCursor: null };
}

const SARVAM_SAMPLE: Record<string, string> = {
  'en-IN': 'Hello! I can narrate your lesson in this voice.',
  'hi-IN': 'नमस्ते! मैं इस आवाज़ में आपका पाठ सुना सकता हूँ।',
  'te-IN': 'నమస్కారం! ఈ గొంతుతో మీ పాఠాన్ని నేను చెప్పగలను.',
  'ta-IN': 'வணக்கம்! இந்தக் குரலில் உங்கள் பாடத்தைச் சொல்ல முடியும்.',
};

/** Sample clip for a Sarvam speaker, made once with the user's key and cached. */
export async function sarvamPreview(speaker: string, lang: string, dir: string) {
  if (!SARVAM_SPEAKERS.includes(speaker)) throw new VoiceError('Unknown speaker', 404);
  const l = SARVAM_LANGS.some(([c]) => c === lang) ? lang : 'en-IN';
  const file = path.join(dir, `sarvam_${speaker}_${l}.wav`);
  try {
    await fs.access(file);
  } catch {
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(file, await sarvamTts(SARVAM_SAMPLE[l] ?? SARVAM_SAMPLE['en-IN'], speaker, SARVAM_SAMPLE[l] ? l : 'en-IN'));
  }
  return file;
}

async function sarvamSpeak(text: string, voice: VoiceRef, language: string | undefined, out: string): Promise<SpeechResult> {
  const lang = sarvamLang(language, voice.language);
  const parts: Buffer[] = [];
  for (const chunk of chunkText(text, SARVAM_MAX)) parts.push(await sarvamTts(chunk, voice.id, lang, voice.speed));
  await fs.writeFile(out, concatWav(parts));
  return { file: out, duration: await wavDuration(out) };
}

// ============================ ElevenLabs ==================================
const ELEVEN_BASE = () => process.env.ELEVENLABS_BASE_URL || 'https://api.elevenlabs.io';
// Languages Multilingual v2 covers; anything else (e.g. Telugu) goes to Eleven v3.
const MULTI_V2 = new Set(['en', 'hi', 'ta', 'ja', 'zh', 'ko', 'nl', 'tr', 'sv', 'id', 'fil', 'uk', 'el', 'cs', 'ro', 'da', 'bg', 'ms', 'sk', 'hr', 'ar', 'de', 'fr', 'es', 'it', 'pt', 'pl', 'ru', 'fi']);

async function eleven<T>(pathAndQuery: string, init?: RequestInit, attempt = 0): Promise<T> {
  const res = await fetch(ELEVEN_BASE() + pathAndQuery, {
    ...init,
    headers: { 'xi-api-key': requireKey('elevenlabs'), 'Content-Type': 'application/json', Accept: 'application/json', ...(init?.headers ?? {}) },
  });
  if (res.status === 429 && attempt < 4) {
    await sleep(1500 * 2 ** attempt);
    return eleven<T>(pathAndQuery, init, attempt + 1);
  }
  const body = (await res.json().catch(() => ({}))) as { detail?: { message?: string; status?: string } | string } & T;
  if (!res.ok) {
    const detail = typeof body?.detail === 'string' ? body.detail : body?.detail?.message;
    const code = typeof body?.detail === 'object' ? body.detail?.status : undefined;
    if (code === 'quota_exceeded') throw new VoiceError('Your ElevenLabs account is out of characters. Upgrade or wait for the reset, or pick another voice.', 402);
    if (res.status === 401 || res.status === 403) throw new VoiceError(detail ? `ElevenLabs: ${detail}` : 'ElevenLabs rejected the API key. Check or replace it in Settings.', 502);
    const err = new VoiceError(`ElevenLabs error ${res.status}${detail ? `: ${detail}` : ''}`, 502) as VoiceError & { httpStatus?: number };
    err.httpStatus = res.status;
    throw err;
  }
  return body;
}

export async function testElevenKey() {
  await eleven<unknown>('/v1/user');
}

interface ElevenVoice {
  voice_id: string;
  name: string;
  category?: string;
  labels?: Record<string, string>;
  preview_url?: string;
}
interface ElevenShared {
  voice_id: string;
  public_owner_id: string;
  name: string;
  gender?: string;
  accent?: string;
  age?: string;
  use_case?: string;
  descriptive?: string;
  language?: string;
  locale?: string;
  preview_url?: string;
}
const lowerGender = (g?: string) => (g?.toLowerCase() === 'male' ? 'male' : g?.toLowerCase() === 'female' ? 'female' : undefined);

async function elevenList(q: VoiceQuery) {
  if (q.collection === 'eleven') {
    const p = new URLSearchParams({ page_size: '100', include_total_count: 'false' });
    if (q.query) p.set('search', q.query);
    if (q.cursor) p.set('next_page_token', q.cursor);
    const r = await cached(`el:${p}`, 5 * 60_000, () => eleven<{ voices: ElevenVoice[]; has_more: boolean; next_page_token: string | null }>(`/v2/voices?${p}`));
    return {
      voices: r.voices.map<VoiceInfo>((v) => ({
        provider: 'elevenlabs',
        id: v.voice_id,
        name: v.name,
        gender: lowerGender(v.labels?.gender),
        tags: [v.labels?.accent, v.labels?.description, v.category].filter(Boolean) as string[],
        previewUrl: v.preview_url,
        collection: 'eleven',
      })),
      nextCursor: r.has_more ? r.next_page_token : null,
    };
  }
  const page = Number(q.cursor) || 0;
  const p = new URLSearchParams({ page_size: '50', page: String(page) });
  if (q.query) p.set('search', q.query);
  if (q.language) p.set('language', q.language);
  if (q.gender) p.set('gender', q.gender);
  const r = await cached(`els:${p}`, 15 * 60_000, () => eleven<{ voices: ElevenShared[]; has_more: boolean }>(`/v1/shared-voices?${p}`));
  return {
    voices: r.voices.map<VoiceInfo>((v) => ({
      provider: 'elevenlabs',
      id: v.voice_id,
      ownerId: v.public_owner_id,
      name: v.name,
      language: v.language,
      locale: v.locale,
      gender: lowerGender(v.gender),
      tags: [v.accent, v.use_case, v.descriptive].filter(Boolean) as string[],
      previewUrl: v.preview_url,
      collection: 'eleven-library',
    })),
    nextCursor: r.has_more ? String(page + 1) : null,
  };
}

// library voice id -> id in the user's account, once added
const addedVoices = new Map<string, string>();

async function elevenSpeak(text: string, voice: VoiceRef, language: string | undefined, out: string): Promise<SpeechResult> {
  const lang = languageCode(language) ?? languageCode(voice.language);
  const v3 = lang ? !MULTI_V2.has(lang) : false;
  const body: Record<string, unknown> = { text: text.slice(0, v3 ? 5000 : 10_000), model_id: v3 ? 'eleven_v3' : 'eleven_multilingual_v2' };
  if (v3 && lang) body.language_code = lang;
  if (voice.speed && voice.speed !== 1) body.voice_settings = { speed: Math.min(1.2, Math.max(0.75, voice.speed)) };
  type R = { audio_base64: string; alignment?: { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] } | null };
  const call = (id: string) => eleven<R>(`/v1/text-to-speech/${encodeURIComponent(id)}/with-timestamps?output_format=mp3_44100_128`, { method: 'POST', body: JSON.stringify(body) });

  let id = addedVoices.get(voice.id) ?? voice.id;
  let r: R;
  try {
    r = await call(id);
  } catch (err) {
    const status = (err as { httpStatus?: number }).httpStatus;
    // A library voice may need adding to the user's account before TTS works.
    if (!voice.ownerId || (status !== 400 && status !== 404)) throw err;
    const added = await eleven<{ voice_id: string }>(`/v1/voices/add/${encodeURIComponent(voice.ownerId)}/${encodeURIComponent(voice.id)}`, {
      method: 'POST',
      body: JSON.stringify({ new_name: voice.name }),
    });
    id = added.voice_id;
    addedVoices.set(voice.id, id);
    r = await call(id);
  }
  await fs.writeFile(out, Buffer.from(r.audio_base64, 'base64'));

  // characters -> words
  const words: Word[] = [];
  const a = r.alignment;
  if (a?.characters?.length) {
    let cur: Word | null = null;
    a.characters.forEach((ch, i) => {
      if (/\s/.test(ch)) {
        if (cur) words.push(cur);
        cur = null;
      } else if (!cur) cur = { text: ch, start: a.character_start_times_seconds[i], end: a.character_end_times_seconds[i] };
      else {
        cur.text += ch;
        cur.end = a.character_end_times_seconds[i];
      }
    });
    if (cur) words.push(cur);
  }
  const duration = a?.character_end_times_seconds?.length ? a.character_end_times_seconds[a.character_end_times_seconds.length - 1] + 0.15 : Math.max(1, text.split(/\s+/).length / 2.5);
  return { file: out, duration, words: words.length ? words : undefined };
}

// ============================ Library + speak =============================
export interface VoiceQuery {
  collection: VoiceCollection;
  query?: string;
  language?: string;
  gender?: string;
  cursor?: string;
}

export async function listVoiceLibrary(q: VoiceQuery): Promise<{ voices: VoiceInfo[]; nextCursor: string | null }> {
  switch (q.collection) {
    case 'studio':
    case 'public':
      requireKey('heygen');
      return heygenList(q);
    case 'sarvam':
      requireKey('sarvam');
      return sarvamList(q);
    case 'eleven':
    case 'eleven-library':
      requireKey('elevenlabs');
      return elevenList(q);
    default: {
      const names = await cached('sapi', 3600_000, () => listSapi().catch(() => [] as string[]));
      const lang = (q.language || '').toLowerCase();
      const natural = !lang || lang.startsWith('en') ? kokoroVoices(q.query) : [];
      const voices = [
        ...natural,
        ...names
          .filter((n) => !q.query || n.toLowerCase().includes(q.query.toLowerCase()))
          .map<VoiceInfo>((n) => ({ provider: 'local', id: n, name: n.replace(/^Microsoft\s+|\s+Desktop$/g, ''), language: 'en', collection: 'local', previewUrl: `/api/voices/local/preview?id=${encodeURIComponent(n)}` })),
      ];
      return { voices, nextCursor: null };
    }
  }
}

/** Speak every scene, in order. Audio files get the right extension per provider. */
export async function speakScenes(items: { text: string; out: string }[], voice: VoiceRef, language: string, workDir: string, onEach?: (done: number) => void, say?: (msg: string) => void): Promise<SpeechResult[]> {
  if (voice.provider === 'local' && isKokoro(voice.id)) {
    await kokoroSpeakAll(items, voice.id, voice.speed ?? 1, onEach, say);
    return Promise.all(items.map(async (it) => ({ file: it.out, duration: await wavDuration(it.out) })));
  }
  if (voice.provider === 'local') {
    await sapiSpeakAll(items, voice.id, workDir);
    return Promise.all(items.map(async (it) => ({ file: it.out, duration: await wavDuration(it.out) })));
  }
  requireKey(voice.provider);
  const speak = voice.provider === 'heygen' ? heygenSpeak : voice.provider === 'sarvam' ? sarvamSpeak : elevenSpeak;
  const results: SpeechResult[] = [];
  for (const it of items) {
    const out = voice.provider === 'elevenlabs' ? it.out.replace(/\.wav$/, '.mp3') : it.out;
    results.push(await speak(it.text, voice, language, out));
    onEach?.(results.length);
  }
  return results;
}

/** Short sample for local voices. */
export async function localPreview(voiceId: string, dir: string) {
  const file = path.join(dir, `${voiceId.replace(/[^a-z0-9]+/gi, '_')}.wav`);
  try {
    await fs.access(file);
  } catch {
    await fs.mkdir(dir, { recursive: true });
    const sample = [{ text: 'Hi! I can narrate your lesson in this voice.', out: file }];
    if (isKokoro(voiceId)) await kokoroSpeakAll(sample, voiceId);
    else await sapiSpeakAll(sample, voiceId, dir);
  }
  return file;
}

export function normalizeVoice(v: unknown): VoiceRef {
  if (v && typeof v === 'object' && 'provider' in v && 'id' in v) {
    const o = v as VoiceRef;
    const provider: VoiceProvider = (['heygen', 'sarvam', 'elevenlabs'] as const).includes(o.provider as never) ? o.provider : 'local';
    return {
      provider,
      id: String(o.id).slice(0, 200),
      name: String(o.name || o.id).slice(0, 120),
      language: o.language ? String(o.language).slice(0, 12) : undefined,
      speed: o.speed ? Math.min(1.25, Math.max(0.75, Number(o.speed) || 1)) : undefined,
      ownerId: o.ownerId ? String(o.ownerId).slice(0, 200) : undefined,
    };
  }
  // legacy: plain SAPI voice name
  const name = String(v || 'Microsoft Zira Desktop');
  return { provider: 'local', id: name, name: name.replace(/^Microsoft\s+|\s+Desktop$/g, '') };
}
