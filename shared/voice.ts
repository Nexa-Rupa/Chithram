// Which languages a voice can speak. Shared by the server, the web app and the MCP tools.
import type { Project, VoiceRef } from './types.ts';

const LANG: Record<string, string> = {
  english: 'en', hindi: 'hi', telugu: 'te', tamil: 'ta', kannada: 'kn', malayalam: 'ml', marathi: 'mr', bengali: 'bn', gujarati: 'gu', punjabi: 'pa', odia: 'od', oriya: 'od', urdu: 'ur',
  spanish: 'es', french: 'fr', german: 'de', arabic: 'ar', japanese: 'ja', chinese: 'zh', portuguese: 'pt', italian: 'it', korean: 'ko',
};

/** Free-text language ("Telugu", "te", "te-IN", "Telugu with English terms") -> ISO 639-1 code. */
export function languageCode(language?: string): string | undefined {
  if (!language) return undefined;
  const l = language.trim().toLowerCase();
  if (/^[a-z]{2}$/.test(l)) return l;
  if (/^[a-z]{2}[-_]/.test(l)) return l.slice(0, 2);
  const named = l.split(/[^a-z]+/).map((w) => LANG[w]).filter(Boolean);
  return named.find((c) => c !== 'en') ?? named[0];
}

const SCRIPTS: [RegExp, string][] = [
  [/\p{Script=Devanagari}/gu, 'Hindi'], [/\p{Script=Telugu}/gu, 'Telugu'], [/\p{Script=Tamil}/gu, 'Tamil'], [/\p{Script=Kannada}/gu, 'Kannada'], [/\p{Script=Malayalam}/gu, 'Malayalam'],
  [/\p{Script=Bengali}/gu, 'Bengali'], [/\p{Script=Gujarati}/gu, 'Gujarati'], [/\p{Script=Gurmukhi}/gu, 'Punjabi'], [/\p{Script=Oriya}/gu, 'Odia'], [/\p{Script=Arabic}/gu, 'Arabic'],
  [/[\p{Script=Hiragana}\p{Script=Katakana}]/gu, 'Japanese'], [/\p{Script=Hangul}/gu, 'Korean'], [/\p{Script=Han}/gu, 'Chinese'],
];

/** The language a text is written in, when its script gives it away (a few foreign words don't count). */
function writtenIn(text: string): string | undefined {
  const letters = text.match(/[\p{L}\p{M}]/gu)?.length ?? 0;
  return SCRIPTS.find(([re]) => (text.match(re)?.length ?? 0) > letters * 0.25)?.[1];
}

/** Languages Sarvam's Bulbul voices speak. */
const SARVAM_CODES = ['en', 'hi', 'te', 'ta', 'kn', 'ml', 'mr', 'bn', 'gu', 'pa', 'od'];

const nameOf = (language: string) => {
  const l = language.trim();
  const code = languageCode(l);
  const known = code && Object.keys(LANG).find((k) => LANG[k] === code);
  return (known || l).replace(/^\w/, (c) => c.toUpperCase());
};

export interface VoiceProblem {
  /** The language the voice can't speak, e.g. "Telugu". */
  language: string;
  message: string;
  /** Services with voices for that language. */
  use: string;
}

/** Why this voice can't read the narration, or undefined when it can (or when we can't tell). */
export function voiceProblem(voice: VoiceRef, language = 'English', narration = ''): VoiceProblem | undefined {
  const declared = language.trim() || 'English';
  // "Eng" while the user is still typing isn't another language
  const isEnglish = languageCode(declared) === 'en' || 'english'.startsWith(declared.toLowerCase());
  const want = isEnglish ? writtenIn(narration) ?? 'English' : declared;
  const code = languageCode(want);

  let speaks: string[] | undefined;
  if (voice.provider === 'sarvam') speaks = SARVAM_CODES;
  else if (voice.provider === 'local') {
    if (voice.id.startsWith('kokoro:')) speaks = ['en'];
    else {
      const c = languageCode(voice.language) ?? (/\b(zira|david|mark)\b/i.test(voice.id) ? 'en' : undefined);
      speaks = c ? [c] : undefined;
    }
  }
  // HeyGen and ElevenLabs voices speak many languages
  if (!speaks || (code && speaks.includes(code))) return undefined;

  const name = nameOf(want);
  const who = voice.name.replace(/ · natural$/, '');
  const can = voice.provider === 'sarvam' ? 'speaks only English and Indian languages' : `speaks only ${nameOf(speaks[0])}`;
  return {
    language: name,
    message: `${who} ${can}, so ${name} narration won't sound right.`,
    use: code && SARVAM_CODES.includes(code) ? 'Sarvam, ElevenLabs or HeyGen' : 'ElevenLabs or HeyGen',
  };
}

/** The same check for a whole project. Scenes with their own audio or no narration don't use the voice. */
export function projectVoiceProblem(p: Pick<Project, 'voice' | 'language' | 'script' | 'sceneMedia'>): VoiceProblem | undefined {
  const spoken = p.script.scenes.filter((s, i) => s.narration?.trim() && !p.sceneMedia?.[i]?.audio && !p.sceneMedia?.[i]?.video);
  return spoken.length ? voiceProblem(p.voice, p.language, spoken.map((s) => s.narration).join(' ')) : undefined;
}
