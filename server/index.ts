import os from 'node:os';
import { Readable } from 'node:stream';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PLATFORMS, QUALITIES, isFormat, STYLES, STYLE_FIELDS, STYLE_FX, SILENT_OK, NO_RECORDING, CAPTION_STYLES, TRANSITIONS, type AvatarRef, type Project, type SceneMedia, type Script, type StyleId } from '../shared/types.ts';
import { listAvatars } from './avatars.ts';
import { parseScript, sceneCount, styleRules, templateScript, withSpoken, writeScript } from './script.ts';
import { importMedia } from './media.ts';
import { addRecording, clearOldRecordings, cutRecording, dropRecording, getRecording, listen, recordingView, toWav } from './recording.ts';
import { MCP_CLIENTS, claudeDesktopConfigFiles, installClaudeDesktop, installMcpClient, mcpLaunch, mountMcp } from './mcp.ts';
import http from 'node:http';
import { VoiceError, clearVoiceCache, defaultVoice, listVoiceLibrary, localPreview, normalizeVoice, providerStatus, sarvamPreview, testElevenKey, testHeygenKey, testSarvamKey } from './voices.ts';
import type { VoiceCollection } from '../shared/types.ts';
import { getSecret, secretStatus, setSecret, type SecretName } from './settings.ts';
import { testAnthropicKey } from './script.ts';
import { currentWriter, getProvider, listModels, providersView, setWriter, testProvider, writerLabel } from './ai.ts';
import { spawn } from 'node:child_process';
import { MEDIA_DIR, produce } from './render.ts';
import { APP_ROOT, DATA_DIR, PORT } from './paths.ts';
import { installComponent, setupStatus } from './setup.ts';
import { kokoroInstalled, kokoroVoices } from './kokoro.ts';

// Secrets (HEYGEN_API_KEY, ANTHROPIC_API_KEY) live in .env on the server, never in the browser.
for (const f of [path.join(APP_ROOT, '.env'), path.join(DATA_DIR, '.env')]) if (fs.existsSync(f)) process.loadEnvFile(f);

const DB_FILE = path.join(DATA_DIR, 'projects.json');
fs.mkdirSync(MEDIA_DIR, { recursive: true });

// ---- tiny JSON store -------------------------------------------------------
const projects = new Map<string, Project>(
  fs.existsSync(DB_FILE) ? (JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as Project[]).map((p) => [p.id, p]) : [],
);
// jobs interrupted by a restart can't resume
for (const p of projects.values()) {
  p.voice = normalizeVoice(p.voice);
  if (['queued', 'voicing', 'rendering'].includes(p.status)) Object.assign(p, { status: 'error', message: 'Server restarted during render. Generate again.' });
}
let saveTimer: NodeJS.Timeout | null = null;
function save() {
  saveTimer ??= setTimeout(() => {
    saveTimer = null;
    fs.writeFileSync(DB_FILE, JSON.stringify([...projects.values()], null, 1));
  }, 300);
}

// ---- render queue: one video at a time (one PC) ----------------------------
const queue: string[] = [];
let busy = false;
async function pump() {
  if (busy) return;
  const id = queue.shift();
  if (!id) return;
  const p = projects.get(id);
  if (!p) return pump();
  busy = true;
  try {
    await produce(p, `http://localhost:${PORT}`, (patch) => {
      Object.assign(p, patch);
      save();
    });
  } catch (err) {
    console.error('[render]', err);
    Object.assign(p, { status: 'error', message: (err as Error).message.slice(0, 300) });
    save();
  } finally {
    busy = false;
    pump();
  }
}

// ---- API -------------------------------------------------------------------
const app = express();
// Desktop app: only this computer may talk to Chithram. Reject other Host headers (DNS rebinding).
app.use((req, res, next) => {
  const host = (req.headers.host || '').replace(/:\d+$/, '');
  if (['localhost', '127.0.0.1', '[::1]'].includes(host)) return next();
  res.status(403).send('Forbidden');
});
app.use(express.json({ limit: '2mb' }));
mountMcp(app);
app.use('/media', express.static(MEDIA_DIR));

app.get('/api/meta', (_req, res) => {
  const v = providerStatus();
  res.json({ app: 'chithram', styles: STYLES, claude: Boolean(currentWriter()), writer: writerLabel(currentWriter()), heygen: v.heygen, sarvam: v.sarvam, elevenlabs: v.elevenlabs, localVoices: v.local, naturalVoices: kokoroInstalled() ? kokoroVoices().length : 0, defaultVoice: defaultVoice() });
});

// ---- first-run setup: downloads the video engine, voices and caption models ----
app.get('/api/setup', (_req, res) => res.json(setupStatus()));
app.post('/api/setup/:id/install', (req, res) => {
  try {
    installComponent(req.params.id);
    res.json(setupStatus());
  } catch (e) {
    res.status((e as { status?: number }).status ?? 500).json({ error: (e as Error).message });
  }
});

// ---- dashboard settings (API keys). Keys go in, never come back out. ----
const SECRETS: SecretName[] = ['heygen', 'sarvam', 'elevenlabs', 'anthropic', 'openai', 'google', 'openrouter', 'groq', 'deepseek'];
const TESTS: Record<SecretName, () => Promise<unknown>> = {
  heygen: testHeygenKey,
  sarvam: testSarvamKey,
  elevenlabs: testElevenKey,
  anthropic: testAnthropicKey,
  openai: () => listModels('openai'),
  google: () => listModels('google'),
  openrouter: () => listModels('openrouter'),
  groq: () => listModels('groq'),
  deepseek: () => listModels('deepseek'),
};

// ---- AI script writer: pick a provider (signed-in app, API key or local model) ----
const aiErr = (res: express.Response, e: unknown) => res.status((e as { status?: number }).status ?? 500).json({ ok: false, error: ((e as Error).message || 'Failed').slice(0, 400) });
app.get('/api/ai', async (req, res) => res.json(await providersView(req.query.fresh === '1')));
app.put('/api/ai/writer', (req, res) => {
  try {
    setWriter(req.body?.provider ? { provider: String(req.body.provider), model: req.body.model } : null);
    res.json({ ok: true, writer: writerLabel(currentWriter()) });
  } catch (e) {
    aiErr(res, e);
  }
});
app.get('/api/ai/:id/models', async (req, res) => {
  try {
    res.json({ models: await listModels(req.params.id) });
  } catch (e) {
    aiErr(res, e);
  }
});
app.post('/api/ai/:id/test', async (req, res) => {
  try {
    res.json(await testProvider(req.params.id));
  } catch (e) {
    aiErr(res, e);
  }
});
/** The user's own environment, without npm settings from `npm run dev` (they would make "npm install -g" install into this project). */
const cleanEnv = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^npm_/i.test(k)));

/** Open a terminal window for the user to sign in to (or update) a CLI writer. Fixed commands only. */
app.post('/api/ai/:id/terminal', (req, res) => {
  const def = getProvider(req.params.id);
  if (!def || def.kind !== 'cli') return res.status(404).json({ error: 'not a CLI writer' });
  const cmd = req.body?.action === 'update' ? (def.install?.startsWith('npm install -g ') ? def.install + '@latest' : null) : def.login;
  if (!cmd) return res.status(400).json({ error: `Update ${def.name} from its website: ${def.install}` });
  const child =
    process.platform === 'win32'
      ? spawn('cmd.exe', ['/c', 'start', '"Chithram"', 'cmd.exe', '/k', cmd], { detached: true, stdio: 'ignore', windowsHide: false, shell: false, windowsVerbatimArguments: true, cwd: os.homedir(), env: cleanEnv() })
      : spawn(process.platform === 'darwin' ? 'open' : 'x-terminal-emulator', process.platform === 'darwin' ? ['-a', 'Terminal'] : ['-e', cmd], { detached: true, stdio: 'ignore' });
  child.on('error', () => {});
  child.unref();
  res.json({ ok: true, command: cmd });
});

/** Write the project's script again with the current AI writer (no template fallback). */
app.post('/api/projects/:id/rewrite', async (req, res) => {
  const p = projects.get(req.params.id);
  if (!p) return res.status(404).json({ error: 'not found' });
  if (['queued', 'voicing', 'rendering'].includes(p.status)) return res.status(409).json({ error: 'busy rendering' });
  try {
    const r = await writeScript({ style: p.style, topic: p.topic, audience: p.audience, language: p.language, length: p.length, spoken: p.recording ? p.script.scenes.map((s) => s.narration) : undefined }, true);
    Object.assign(p, { script: r.script, scriptSource: r.source, scriptBy: r.by, scriptNote: undefined, sceneMedia: p.recording ? p.sceneMedia : undefined });
    save();
    res.json(p);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

app.get('/api/settings', (_req, res) => {
  res.json(Object.fromEntries(SECRETS.map((n) => [n, secretStatus(n)])));
});

app.put('/api/settings/keys/:name', (req, res) => {
  const name = req.params.name as SecretName;
  if (!SECRETS.includes(name)) return res.status(404).json({ error: 'unknown key' });
  const value = typeof req.body?.value === 'string' ? req.body.value.trim() : '';
  if (value && (value.length < 10 || value.length > 400 || /\s/.test(value))) return res.status(400).json({ error: 'That does not look like an API key.' });
  setSecret(name, value || null);
  if (['heygen', 'sarvam', 'elevenlabs'].includes(name)) clearVoiceCache();
  res.json(secretStatus(name));
});

app.post('/api/settings/keys/:name/test', async (req, res) => {
  const name = req.params.name as SecretName;
  if (!SECRETS.includes(name)) return res.status(404).json({ error: 'unknown key' });
  if (!getSecret(name)) return res.status(400).json({ ok: false, error: 'No key saved yet.' });
  try {
    await TESTS[name]();
    res.json({ ok: true });
  } catch (err) {
    const e = err as { status?: number; message?: string };
    const msg = (e.status === 401 || e.status === 403) && !['heygen', 'sarvam', 'elevenlabs'].includes(name) ? 'The provider rejected this key.' : (e.message ?? 'Test failed').slice(0, 200);
    res.json({ ok: false, error: msg });
  }
});

// Voice library: local voices, the studio's own HeyGen voices, and HeyGen's public library.
app.get('/api/voices', async (req, res) => {
  const q = req.query as Record<string, string | undefined>;
  const all: VoiceCollection[] = ['local', 'studio', 'public', 'sarvam', 'eleven', 'eleven-library'];
  const collection = all.includes(q.collection as VoiceCollection) ? (q.collection as VoiceCollection) : 'local';
  try {
    res.json(await listVoiceLibrary({ collection, query: q.query, language: q.language, gender: q.gender, cursor: q.cursor }));
  } catch (err) {
    const e = err as VoiceError;
    res.status(e.status ?? 500).json({ error: e.message });
  }
});

app.get('/api/voices/local/preview', async (req, res) => {
  try {
    res.sendFile(await localPreview(String(req.query.id || ''), path.join(DATA_DIR, 'voice-previews')));
  } catch {
    res.status(404).end();
  }
});

// Sample clips for Sarvam speakers (Sarvam has no preview URLs). Made once with the user's key, then cached.
app.get('/api/voices/sarvam/preview', async (req, res) => {
  try {
    res.sendFile(await sarvamPreview(String(req.query.speaker || ''), String(req.query.lang || 'en-IN'), path.join(DATA_DIR, 'voice-previews')));
  } catch (err) {
    const e = err as VoiceError;
    res.status(e.status ?? 500).json({ error: e.message });
  }
});

function normalizeColor(v: unknown) {
  const c = String(v ?? '').trim();
  return /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : /^#[0-9a-f]{3}$/i.test(c) ? `#${c.slice(1).split('').map((x) => x + x).join('')}`.toLowerCase() : undefined;
}
function normalizeTransition(v: unknown) {
  return TRANSITIONS.find((t) => t.id === v)?.id;
}

function normalizeAvatar(v: unknown): AvatarRef | null {
  const o = v as Partial<AvatarRef> | null;
  if (!o || typeof o.id !== 'string' || !o.id.trim()) return null;
  return { id: o.id.slice(0, 120), name: String(o.name || 'HeyGen avatar').slice(0, 80), preview: typeof o.preview === 'string' ? o.preview.slice(0, 1000) : undefined };
}

app.get('/api/avatars', async (req, res) => {
  if (!providerStatus().heygen) return res.status(503).json({ error: 'Add your HeyGen API key in Settings to use avatars.' });
  try {
    res.json(await listAvatars(req.query.ownership === 'private' ? 'private' : 'public', typeof req.query.cursor === 'string' ? req.query.cursor : undefined));
  } catch (e) {
    res.status(502).json({ error: (e as Error).message });
  }
});

app.get('/api/projects', (_req, res) => {
  res.json([...projects.values()].sort((a, b) => b.createdAt - a.createdAt));
});

app.get('/api/projects/:id', (req, res) => {
  const p = projects.get(req.params.id);
  if (!p) return res.status(404).json({ error: 'not found' });
  res.json({ ...p, queuePosition: queue.indexOf(p.id) + 1, file: p.status === 'done' ? path.join(MEDIA_DIR, p.id, 'video.mp4') : undefined });
});

/** Everything an AI app needs to write a script for one style. */
app.get('/api/guide/:style', (req, res) => {
  const s = STYLES.find((x) => x.id === req.params.style);
  if (!s) return res.status(404).json({ error: `unknown style. Use one of: ${STYLES.map((x) => x.id).join(', ')}` });
  const example = templateScript({ style: s.id, topic: 'how rainbows form', audience: 'beginners', language: 'English', length: 40 });
  res.json({ style: s.id, name: s.name, defaultFormat: s.format, rules: styleRules(s.id), fields: STYLE_FIELDS[s.id], fx: STYLE_FX[s.id] ?? null, narrationOptional: SILENT_OK.includes(s.id), transitions: TRANSITIONS.map((t) => t.id), exampleScript: example });
});

app.post('/api/projects', async (req, res) => {
  const b = req.body ?? {};
  const style = STYLES.find((s) => s.id === b.style)?.id;
  if (!style) return res.status(400).json({ error: `unknown style. Use one of: ${STYLES.map((s) => s.id).join(', ')}` });
  if (!b.topic && b.script?.title) b.topic = b.script.title;
  let recording: ReturnType<typeof getRecording> | undefined;
  if (b.recording) {
    try {
      recording = getRecording(String(b.recording));
    } catch (e) {
      return res.status(404).json({ error: (e as Error).message });
    }
    if (NO_RECORDING.includes(style)) return res.status(400).json({ error: 'This style has no narration. Pick another style for your recording.' });
    if (recording.state !== 'done') return res.status(409).json({ error: recording.message || 'Chithram is still listening to this recording.' });
    b.topic ??= '';
  }
  const spoken = recording?.segments?.map((s) => s.text);
  if (!recording && !String(b.topic ?? '').trim()) return res.status(400).json({ error: 'topic is required' });
  const base = {
    style,
    topic: String(b.topic).slice(0, 300),
    audience: String(b.audience || 'beginners').slice(0, 120),
    language: String(b.language || 'English').slice(0, 40),
    length: Math.round(Math.max(3, Math.min(600, recording?.duration || Number(b.length) || 60))),
  };
  let script: Script;
  let source: Project['scriptSource'];
  let by: string | undefined;
  let note: string | undefined;
  if (b.script) {
    try {
      script = parseScript(withSpoken(b.script, { spoken }), base.topic, style);
      source = 'ai';
    } catch (e) {
      return res.status(400).json({ error: (e as Error).message });
    }
  } else ({ script, source, by, note } = await writeScript({ ...base, spoken }));
  const id = randomUUID().slice(0, 8);
  let sceneMedia: Project['sceneMedia'];
  if (recording) {
    base.topic ||= script.title;
    try {
      sceneMedia = await cutRecording(recording, path.join(MEDIA_DIR, id));
    } catch (e) {
      return res.status(500).json({ error: (e as Error).message });
    }
  }
  const p: Project = {
    id,
    createdAt: Date.now(),
    ...base,
    format: isFormat(b.format) ? b.format : PLATFORMS.find((x) => x.id === b.platform)?.format ?? STYLES.find((s) => s.id === style)!.format,
    platform: PLATFORMS.some((x) => x.id === b.platform) ? b.platform : undefined,
    quality: QUALITIES.some((q) => q.id === b.quality) ? b.quality : '1080p',
    exactLength: !recording && !!b.exactLength,
    sceneMedia,
    recording: recording && { name: recording.name, duration: recording.duration },
    look: b.look === 'sketch' ? 'sketch' : 'paint',
    captions: CAPTION_STYLES.some((c) => c.id === b.captions) ? b.captions : 'classic',
    voice: b.voice ? normalizeVoice(b.voice) : defaultVoice(),
    avatar: style === 'ugc' ? normalizeAvatar(b.avatar) : null,
    brandColor: normalizeColor(b.brandColor),
    transition: normalizeTransition(b.transition),
    script,
    scriptSource: source,
    scriptBy: by,
    scriptNote: note,
    status: 'draft',
    progress: 0,
  };
  projects.set(p.id, p);
  save();
  if (recording) await dropRecording(recording);
  res.json(p);
});

// ---- the user's own recording as the narration ----
void clearOldRecordings();
/** Upload (raw body, ?name=voice.m4a), or { path } / { url } from an AI app. */
app.post('/api/recordings', async (req, res) => {
  try {
    let source: Parameters<typeof addRecording>[0] = req;
    let name = String(req.query.name ?? '');
    if (req.is('application/json')) {
      const b = req.body ?? {};
      if (b.url) {
        const u = new URL(String(b.url));
        if (!/^https?:$/.test(u.protocol)) throw new Error('Only http(s) URLs can be downloaded.');
        const r = await fetch(u);
        if (!r.ok || !r.body) throw new Error(`Download failed (${r.status}).`);
        source = Readable.fromWeb(r.body as never);
        name = path.basename(u.pathname);
      } else if (b.path) {
        source = path.resolve(String(b.path));
        name = path.basename(source);
      } else throw new Error('Give a path or a url.');
    }
    res.json(recordingView(await addRecording(source, name)));
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});
/** Start hearing the words. `script` is optional: the exact text that is spoken. */
app.post('/api/recordings/:id/listen', (req, res) => {
  try {
    const r = getRecording(req.params.id);
    listen(r, String(req.body?.language || 'English').slice(0, 40), String(req.body?.script || '').slice(0, 20_000), r.duration < 36 ? Math.max(1, Math.round(r.duration / 9)) : sceneCount(r.duration));
    res.json(recordingView(r));
  } catch (e) {
    res.status(404).json({ error: (e as Error).message });
  }
});
app.get('/api/recordings/:id', (req, res) => {
  try {
    res.json(recordingView(getRecording(req.params.id)));
  } catch (e) {
    res.status(404).json({ error: (e as Error).message });
  }
});

/** The user's own audio for one scene (raw body, ?scene=0&name=take.m4a), or ?clear=1 to go back to the voice. */
app.post('/api/projects/:id/audio', async (req, res) => {
  const p = projects.get(req.params.id);
  if (!p) return res.status(404).json({ error: 'not found' });
  if (['queued', 'voicing', 'rendering'].includes(p.status)) return res.status(409).json({ error: 'busy rendering' });
  const i = Number(req.query.scene);
  if (!Number.isInteger(i) || i < 0 || i >= p.script.scenes.length) return res.status(400).json({ error: `scene must be 0-${p.script.scenes.length - 1}` });
  try {
    const { audio: _a, words: _w, tight: _t, ...m } = p.sceneMedia?.[i] ?? {};
    if (req.query.clear) setSceneMedia(p, i, m);
    else {
      const audio = `audio_${randomUUID().slice(0, 8)}.wav`;
      await toWav(req, String(req.query.name ?? ''), path.join(MEDIA_DIR, p.id, audio));
      setSceneMedia(p, i, { ...m, audio });
    }
  } catch (e) {
    return res.status(400).json({ error: (e as Error).message });
  }
  save();
  res.json(p);
});

/** Attach media to a scene, and delete files the project no longer uses. */
function setSceneMedia(p: Project, i: number, m: SceneMedia) {
  const list = Array.from({ length: p.script.scenes.length }, (_, k) => p.sceneMedia?.[k] ?? null);
  const old = list[i];
  list[i] = m.audio || m.video || m.image ? m : null;
  p.sceneMedia = list;
  const used = new Set(list.flatMap((x) => [x?.audio, x?.video, x?.image]));
  for (const f of [old?.audio, old?.video, old?.image]) if (f && !used.has(f)) fs.rmSync(path.join(MEDIA_DIR, p.id, path.basename(f)), { force: true });
}
/** Scenes can be removed or added after media was attached, so file names don't rely on the scene number. */
const mediaName = (kind: string) => `import_${kind}_${randomUUID().slice(0, 8)}`;

app.patch('/api/projects/:id', (req, res) => {
  const p = projects.get(req.params.id);
  if (!p) return res.status(404).json({ error: 'not found' });
  if (['queued', 'voicing', 'rendering'].includes(p.status)) return res.status(409).json({ error: 'busy rendering' });
  const b = req.body ?? {};
  if (b.script) {
    try {
      const next = parseScript(b.script, p.script.title, p.style);
      // "order": which old scene each new scene was (null = new), so attached audio stays with its words
      const order = Array.isArray(b.order) && b.order.length === next.scenes.length ? (b.order as unknown[]) : null;
      if (p.recording && !order && next.scenes.length !== p.script.scenes.length) throw new Error(`This video uses the user's recording, so it needs exactly ${p.script.scenes.length} scenes.`);
      if (p.sceneMedia) {
        const old = p.sceneMedia;
        p.sceneMedia = next.scenes.map((_, i) => old[order ? (Number.isInteger(order[i]) ? (order[i] as number) : -1) : i] ?? null);
      }
      p.script = next;
    } catch (e) {
      return res.status(400).json({ error: (e as Error).message });
    }
  }
  if (b.voice !== undefined) p.voice = normalizeVoice(b.voice);
  if (isFormat(b.format)) p.format = b.format;
  if (b.platform !== undefined) p.platform = PLATFORMS.some((x) => x.id === b.platform) ? b.platform : undefined;
  if (QUALITIES.some((q) => q.id === b.quality)) p.quality = b.quality;
  if (b.length !== undefined && Number(b.length) > 0) {
    p.length = Math.round(Math.max(3, Math.min(600, Number(b.length))));
    p.exactLength = b.exactLength ?? true;
  }
  if (b.look) p.look = b.look === 'sketch' ? 'sketch' : 'paint';
  if (CAPTION_STYLES.some((c) => c.id === b.captions)) p.captions = b.captions;
  if (b.avatar !== undefined) p.avatar = p.style === 'ugc' ? normalizeAvatar(b.avatar) : null;
  if (b.brandColor !== undefined) p.brandColor = normalizeColor(b.brandColor);
  if (b.transition !== undefined) p.transition = normalizeTransition(b.transition);
  save();
  res.json(p);
});

app.post('/api/projects/:id/render', (req, res) => {
  const p = projects.get(req.params.id);
  if (!p) return res.status(404).json({ error: 'not found' });
  if (['queued', 'voicing', 'rendering'].includes(p.status)) return res.json(p);
  const NAMES = { heygen: 'HeyGen', sarvam: 'Sarvam', elevenlabs: 'ElevenLabs' } as const;
  const needsVoice = p.script.scenes.some((_, i) => !p.sceneMedia?.[i]?.audio && !p.sceneMedia?.[i]?.video);
  if (needsVoice && p.voice.provider !== 'local' && !providerStatus()[p.voice.provider])
    return res.status(503).json({ error: `This project uses a ${NAMES[p.voice.provider]} voice. Add your ${NAMES[p.voice.provider]} API key in Settings, or pick a basic voice.` });
  if (p.avatar && !providerStatus().heygen && p.script.scenes.some((_, i) => !p.sceneMedia?.[i]?.video)) return res.status(503).json({ error: 'This reel uses a HeyGen avatar. Add your HeyGen API key in Settings, or switch the presenter to the illustrated creator.' });
  Object.assign(p, { status: 'queued', progress: 0, message: 'Waiting in queue', videoUrl: undefined, thumbUrl: undefined, warning: undefined });
  queue.push(p.id);
  save();
  pump();
  res.json(p);
});

/** Logo for the project: a URL or local path (AI apps), or the file itself from the app (raw body, ?name=logo.png). */
app.post('/api/projects/:id/logo', express.raw({ type: () => true, limit: '20mb' }), async (req, res) => {
  const p = projects.get(req.params.id);
  if (!p) return res.status(404).json({ error: 'not found' });
  if (['queued', 'voicing', 'rendering'].includes(p.status)) return res.status(409).json({ error: 'busy rendering' });
  const dir = path.join(MEDIA_DIR, p.id);
  try {
    const raw = Buffer.isBuffer(req.body) && req.body.length && !req.is('application/json') ? (req.body as Buffer) : null;
    const b = raw ? {} : Buffer.isBuffer(req.body) ? JSON.parse(req.body.toString('utf8') || '{}') : (req.body ?? {});
    if (b.clear) p.logo = undefined;
    else if (raw) p.logo = await importMedia({}, 'image', dir, 'logo', raw, path.extname(String(req.query.name ?? '')));
    else p.logo = await importMedia({ url: b.url, file: b.path }, 'image', dir, 'logo');
  } catch (e) {
    return res.status(400).json({ error: (e as Error).message });
  }
  save();
  res.json(p);
});

/** A picture for one promo / trailer scene, uploaded from the app (raw body, ?scene=0&name=shot.png). */
app.post('/api/projects/:id/image', express.raw({ type: () => true, limit: '30mb' }), async (req, res) => {
  const p = projects.get(req.params.id);
  if (!p) return res.status(404).json({ error: 'not found' });
  if (['queued', 'voicing', 'rendering'].includes(p.status)) return res.status(409).json({ error: 'busy rendering' });
  const i = Number(req.query.scene);
  if (!Number.isInteger(i) || i < 0 || i >= p.script.scenes.length) return res.status(400).json({ error: `scene must be 0-${p.script.scenes.length - 1}` });
  try {
    const m = { ...(p.sceneMedia?.[i] ?? {}) };
    if (req.query.clear) delete m.image;
    else m.image = await importMedia({}, 'image', path.join(MEDIA_DIR, p.id), mediaName('image'), req.body as Buffer, path.extname(String(req.query.name ?? '')));
    setSceneMedia(p, i, m);
  } catch (e) {
    return res.status(400).json({ error: (e as Error).message });
  }
  save();
  res.json(p);
});

/** Attach audio or an avatar clip that the user's AI app made elsewhere (e.g. with the HeyGen connector). */
app.post('/api/projects/:id/media', async (req, res) => {
  const p = projects.get(req.params.id);
  if (!p) return res.status(404).json({ error: 'not found' });
  if (['queued', 'voicing', 'rendering'].includes(p.status)) return res.status(409).json({ error: 'busy rendering' });
  const b = req.body ?? {};
  const i = Number(b.scene);
  if (!Number.isInteger(i) || i < 0 || i >= p.script.scenes.length) return res.status(400).json({ error: `scene must be 0-${p.script.scenes.length - 1}` });
  try {
    if (b.clear) setSceneMedia(p, i, {});
    else {
      const m = { ...(p.sceneMedia?.[i] ?? {}) };
      const dir = path.join(MEDIA_DIR, p.id);
      if (b.audioUrl || b.audioPath) {
        m.audio = await importMedia({ url: b.audioUrl, file: b.audioPath }, 'audio', dir, mediaName('audio'));
        delete m.words;
        delete m.tight;
      }
      if (b.imageUrl || b.imagePath) {
        if (p.style !== 'promo' && p.style !== 'trailer') throw new Error('Pictures can only be attached to Product Promo and Cinematic Trailer scenes.');
        m.image = await importMedia({ url: b.imageUrl, file: b.imagePath }, 'image', dir, mediaName('image'));
      }
      if (b.videoUrl || b.videoPath) {
        if (p.style !== 'ugc') throw new Error('Video clips can only be attached to UGC Reel scenes.');
        m.video = await importMedia({ url: b.videoUrl, file: b.videoPath }, 'video', dir, mediaName('video'));
      }
      if (Array.isArray(b.words))
        m.words = b.words
          .filter((w: { text?: unknown; start?: unknown; end?: unknown }) => typeof w?.text === 'string' && Number.isFinite(Number(w.start)) && Number.isFinite(Number(w.end)))
          .slice(0, 2000)
          .map((w: { text: string; start: number; end: number }) => ({ text: w.text.slice(0, 60), start: Number(w.start), end: Number(w.end) }));
      if (!m.audio && !m.video && !m.image) throw new Error('Give audioUrl/audioPath, videoUrl/videoPath or imageUrl/imagePath.');
      setSceneMedia(p, i, m);
    }
  } catch (e) {
    return res.status(400).json({ error: (e as Error).message });
  }
  save();
  res.json({ scene: i, media: p.sceneMedia?.[i] ?? null });
});

// ---- connect an AI app (MCP) ----
app.get('/api/mcp', (_req, res) => {
  const clients = Object.entries(MCP_CLIENTS).map(([id, c]) => {
    const files = c.files();
    const added = files.some((f) => {
      try {
        return /chithram/.test(fs.readFileSync(f, 'utf8'));
      } catch {
        return false;
      }
    });
    return { id, name: c.name, files, added, appFound: files.some((f) => fs.existsSync(path.dirname(f))) };
  });
  res.json({ httpUrl: `http://127.0.0.1:${PORT}/mcp`, stdio: mcpLaunch(), claudeDesktopFiles: claudeDesktopConfigFiles(), clients });
});
app.post('/api/mcp/clients/:id', (req, res) => {
  try {
    res.json({ ok: true, ...installMcpClient(req.params.id) });
  } catch (e) {
    res.status((e as { status?: number }).status ?? 500).json({ error: (e as Error).message });
  }
});
app.post('/api/mcp/claude-desktop', (_req, res) => {
  try {
    res.json({ ok: true, files: installClaudeDesktop() });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

app.delete('/api/projects/:id', (req, res) => {
  const p = projects.get(req.params.id);
  if (!p) return res.status(404).json({ error: 'not found' });
  if (['voicing', 'rendering'].includes(p.status)) return res.status(409).json({ error: 'busy rendering' });
  projects.delete(p.id);
  const qi = queue.indexOf(p.id);
  if (qi >= 0) queue.splice(qi, 1);
  fs.rmSync(path.join(MEDIA_DIR, p.id), { recursive: true, force: true });
  save();
  res.json({ ok: true });
});

// Production: serve the built web app.
const dist = path.join(APP_ROOT, 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api|\/media).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

/** Start the local API (127.0.0.1 only). */
export function startServer(port = PORT): Promise<http.Server> {
  // Installed app: work from the data folder, so downloads (Remotion's Chrome lands in ./.remotion)
  // go to one per-user place that survives updates, whoever launched us (window or MCP bridge).
  if (process.env.CHITHRAM_DATA_DIR) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    process.chdir(DATA_DIR);
  }
  return new Promise((resolve, reject) => {
    const server = app.listen(port, '127.0.0.1', () => {
      console.log(`Chithram on http://127.0.0.1:${port}`);
      resolve(server);
    });
    server.on('error', reject);
  });
}

export type { StyleId };
