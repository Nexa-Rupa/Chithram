// Chithram as an MCP server. Any MCP app (Claude Desktop, Claude Code, Cursor, ...)
// writes the script itself and asks Chithram to voice, render and save the video.
// Two transports share the same tools:
//   - Streamable HTTP at http://127.0.0.1:<port>/mcp (while the app is running)
//   - stdio (server/mcp-stdio.ts), launched by the AI app; starts Chithram if needed
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Express } from 'express';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { projectVoiceProblem } from '../shared/voice.ts';
import { API_BASE, APP_ROOT } from './paths.ts';

const VERSION = '0.4.0';

const INSTRUCTIONS = `Chithram makes videos on this computer: whiteboard lectures, cartoons, tutorials, stats shorts, data charts, 3D stories, UGC reels, news reels, and motion-design pieces: logo reveals, channel intros and outros, kinetic typography, cinematic trailers, product promos and transparent overlay packs. It also has 14 illustrated explainer styles that tell a topic with pictures: isometric pastel, flat-vector science, chalkboard lesson, neon sign at night, glassmorphism, soft 3d clay, vintage newsprint, claymation set, punk zine collage, ISOTYPE pictograms, Bauhaus poster, Memphis group, gouache travel poster, tarot card.

Workflow:
1. list_styles, then get_style_guide for the chosen style. Follow its rules and the example script's shape exactly.
2. Write the script yourself and call create_video with the scenes. Keep narration natural; about 2.3 spoken words per second.
3. Optional voice: list_voices and pass one as "voice". Without one, the video gets a free natural English voice (once installed). The free "basic" source runs on this computer with no key: its "natural" voices (ids starting with kokoro:) are the best free choice for English narration; the others are the computer's built-in voices. The natural voices speak English only: for any other narration pass "language" and choose a voice that speaks it. If a result has a voiceWarning, fix the voice or tell the user before rendering. For Indian languages use Sarvam; Sarvam, ElevenLabs and HeyGen voices need the user's key saved in Chithram's Settings. Captions get exact word timing automatically.
If the user has their own recorded narration, call use_recording first and design the scenes around it; no voice is needed.
4. render_video. Rendering takes a minute or more; call get_video until status is "done", then tell the user the file path.

HeyGen without a key in Chithram: if the user has the HeyGen connector in this AI app, use it to make each scene's narration (text to speech) or, for UGC reels, an avatar video per scene. Pass the resulting links to attach_scene_media (audio_url or video_url) for each scene, then render_video. Attached audio replaces Chithram's own voice for that scene; an attached avatar video (UGC only) is shown full screen with its own sound.

Motion-design styles (logo, intro, kinetic, trailer, promo, overlay): each scene has an "fx" (the animation; get_style_guide lists them) and, for silent scenes, "seconds". Narration may be "" in logo, intro, trailer, promo and overlay: those scenes play with music-free sound effects only. Pass the user's logo as "logo" (URL or local file path) and their colour as "brand_color"; promo and trailer scenes can show a picture via attach_scene_media image_url/image_path. "transition" (cut, fade, slide, zoom, whip, flash, glitch, iris, wipe) sets how scenes change in every style. Overlay renders give one transparent .mov per element: list them from "downloads".

Illustrated styles (isometric, flatscience, chalkboard, neon, glass, clay3d, newsprint, claymation, zine, isotype, bauhaus, memphis, gouache, tarot): start each line with a picture name in square brackets, e.g. "[sun] Light hits the leaf", and set "fx" to the layout (hero, cards, flow, compare, number, hub). get_style_guide lists every picture. Narration is required.

Sizes and length: pass "platform" (youtube, shorts, reels, insta-feed, square, tiktok, linkedin) or "format", "quality" (720p for a quick draft, 4k when asked) and "length_seconds" when the user names a length.

Facts in scripts must be correct. Do not invent statistics; use well-known rounded figures or a list instead.`;

const CAST = ['meera', 'arjun', 'bot'];
const SCENE = {
  type: 'object',
  properties: {
    heading: { type: 'string', description: 'Scene heading / hook text. Wrap a key word in *stars* to highlight it.' },
    lines: { type: 'array', items: { type: 'string' }, description: 'On-screen lines; meaning depends on the style (see get_style_guide).' },
    narration: { type: 'string', description: 'What the voice says in this scene. May be "" in logo, intro, trailer, promo and overlay styles.' },
    cast: { type: 'array', items: { type: 'string', enum: CAST } },
    speaker: { type: 'string', enum: CAST },
    say: { type: 'string', description: 'Speech bubble / tip / source line, depending on the style.' },
    expr: { type: 'string', enum: ['happy', 'talk', 'worried', 'surprised', 'neutral'] },
    setting: { type: 'string', enum: ['classroom', 'park', 'home', 'space', 'city'] },
    code: { type: 'string', description: 'Motion Tutorial only: a short code snippet.' },
    fx: { type: 'string', description: 'Motion-design styles: the animation for this scene. Illustrated styles: the layout. See get_style_guide.' },
    seconds: { type: 'number', minimum: 1, maximum: 30, description: 'Length of a silent scene in seconds (motion-design styles).' },
  },
  required: ['heading'],
};
const VOICE = {
  type: 'object',
  description: 'A voice from list_voices (pass the "voice" object it returns as-is).',
  properties: { provider: { type: 'string', enum: ['local', 'heygen', 'sarvam', 'elevenlabs'] }, id: { type: 'string' }, name: { type: 'string' }, language: { type: 'string' }, ownerId: { type: 'string' }, speed: { type: 'number' } },
  required: ['provider', 'id'],
};
const AVATAR = { type: 'object', description: 'UGC Reel only: a HeyGen avatar from list_avatars (needs the HeyGen key in Settings).', properties: { id: { type: 'string' }, name: { type: 'string' }, preview: { type: 'string' } }, required: ['id'] };
const CAPTIONS = { type: 'string', enum: ['classic', 'karaoke', 'bold', 'minimal', 'none'] };
const FORMAT = { type: 'string', enum: ['16:9', '9:16', '1:1', '4:5'], description: '16:9 landscape, 9:16 vertical, 1:1 square, 4:5 portrait. Overrides platform.' };
const PLATFORM = { type: 'string', enum: ['youtube', 'shorts', 'reels', 'insta-feed', 'square', 'tiktok', 'linkedin'], description: 'Where it will be posted; sets the size (youtube 16:9; shorts, reels, tiktok 9:16; insta-feed 4:5; square and linkedin 1:1).' };
const QUALITY = { type: 'string', enum: ['720p', '1080p', '4k'], description: '720p renders fastest (drafts); 4k is slow. Default 1080p.' };
const LENGTH = { type: 'number', minimum: 3, maximum: 600, description: 'Exact length the user wants, in seconds. Write about 2.3 narration words per second to match it; silent scenes are stretched to fit, and the result reports a warning if the voice runs long or short.' };

const TOOLS = [
  { name: 'list_styles', description: 'List the video styles Chithram can make, caption looks, and which voice providers are connected.', inputSchema: { type: 'object', properties: {} } },
  {
    name: 'get_style_guide',
    description: 'Writing rules, field meanings and an example script for one style. Read this before writing a script.',
    inputSchema: { type: 'object', properties: { style: { type: 'string' } }, required: ['style'] },
  },
  {
    name: 'list_voices',
    description: 'Find narration voices. "basic" voices are free and run on this computer (the "natural" ones, ids starting kokoro:, are best for English); the others need the user\'s key in Chithram Settings.',
    inputSchema: {
      type: 'object',
      properties: {
        source: { type: 'string', enum: ['basic', 'sarvam', 'elevenlabs', 'elevenlabs_library', 'heygen', 'heygen_library'] },
        query: { type: 'string' },
        language: { type: 'string', description: 'e.g. en, hi, te; for sarvam use en-IN, hi-IN, te-IN ...' },
      },
      required: ['source'],
    },
  },
  {
    name: 'list_avatars',
    description: 'HeyGen avatars for UGC Reel presenters (needs the HeyGen key in Chithram Settings).',
    inputSchema: { type: 'object', properties: { library: { type: 'string', enum: ['heygen_library', 'mine'] } } },
  },
  {
    name: 'use_recording',
    description:
      "Use the user's own recorded audio as the narration of a whole video. Give a local file path or a URL (mp3, m4a, wav, ogg, opus, or a video's sound; up to 10 minutes). Chithram hears the words on this computer and returns the recording split into scenes. Then call create_video with recording_id and one scene per part, in the same order: write only the visuals. If it is still listening, call again with recording_id.",
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string' },
        url: { type: 'string' },
        recording_id: { type: 'string', description: 'Keep checking a recording that is still being heard.' },
        language: { type: 'string', description: 'Language spoken in the recording, e.g. English, Telugu.' },
        script: { type: 'string', description: 'Optional: the exact words spoken, if the user has them. Makes captions exact, and matters most outside English.' },
      },
    },
  },
  {
    name: 'create_video',
    description: 'Create a video project from a script you wrote. Returns the project id. Does not render yet.',
    inputSchema: {
      type: 'object',
      properties: {
        style: { type: 'string' },
        title: { type: 'string' },
        scenes: { type: 'array', items: SCENE, minItems: 1, maxItems: 20 },
        format: FORMAT,
        platform: PLATFORM,
        quality: QUALITY,
        length_seconds: LENGTH,
        recording_id: { type: 'string', description: 'From use_recording: narrate with the user\'s own audio. Send exactly one scene per part; narration is filled in for you.' },
        captions: CAPTIONS,
        language: { type: 'string', description: 'Narration language, e.g. English, Hindi, Telugu.' },
        audience: { type: 'string' },
        voice: VOICE,
        avatar: AVATAR,
        brand_color: { type: 'string', description: 'Brand colour as #rrggbb.' },
        transition: { type: 'string', enum: ['cut', 'fade', 'slide', 'zoom', 'whip', 'flash', 'glitch', 'iris', 'wipe'] },
        logo: { type: 'string', description: 'Logo image: a URL or a local file path (png, jpg, webp, svg).' },
      },
      required: ['style', 'title', 'scenes'],
    },
  },
  {
    name: 'update_video',
    description: 'Change a project before rendering: script, voice, captions, format, avatar (avatar: null removes it), logo, brand colour or transition.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' }, title: { type: 'string' }, scenes: { type: 'array', items: SCENE }, voice: VOICE, captions: CAPTIONS, format: FORMAT, platform: PLATFORM, quality: QUALITY, length_seconds: LENGTH, avatar: { anyOf: [AVATAR, { type: 'null' }] }, brand_color: { type: 'string', description: 'Brand colour as #rrggbb.' }, transition: { type: 'string', enum: ['cut', 'fade', 'slide', 'zoom', 'whip', 'flash', 'glitch', 'iris', 'wipe'] }, logo: { type: 'string', description: 'Logo image: a URL or a local file path (png, jpg, webp, svg).' }, },
      required: ['id'],
    },
  },
  {
    name: 'attach_scene_media',
    description:
      'Use audio, an avatar clip or a picture made elsewhere (e.g. with the HeyGen connector) for one scene. Give a URL or a local file path. Audio replaces Chithram\'s voice for that scene. video_* is for UGC Reel scenes: the clip fills the screen and its own sound is used if no audio is attached.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        scene: { type: 'integer', description: 'Scene index, starting at 0.' },
        audio_url: { type: 'string' },
        audio_path: { type: 'string' },
        video_url: { type: 'string' },
        video_path: { type: 'string' },
        image_url: { type: 'string', description: 'Promo and trailer: a picture or screenshot shown in this scene.' },
        image_path: { type: 'string' },
        words: { type: 'array', description: 'Optional word timings for captions, seconds from the start of this clip.', items: { type: 'object', properties: { text: { type: 'string' }, start: { type: 'number' }, end: { type: 'number' } }, required: ['text', 'start', 'end'] } },
        clear: { type: 'boolean', description: 'Remove media attached to this scene.' },
      },
      required: ['id', 'scene'],
    },
  },
  {
    name: 'render_video',
    description: 'Start rendering on this computer. Waits up to wait_seconds (default 45) and returns the status; call get_video to keep checking.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' }, wait_seconds: { type: 'number', minimum: 0, maximum: 55 } }, required: ['id'] },
  },
  { name: 'get_video', description: 'Status, progress and, when done, the video file path.', inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
  { name: 'list_videos', description: 'Recent video projects.', inputSchema: { type: 'object', properties: { limit: { type: 'number' } } } },
] as const;

const COLLECTION: Record<string, string> = { basic: 'local', sarvam: 'sarvam', elevenlabs: 'eleven', elevenlabs_library: 'eleven-library', heygen: 'studio', heygen_library: 'public' };

type Json = Record<string, any>;

export function createMcpServer(base = API_BASE) {
  const call = async (method: string, p: string, body?: unknown, attempt = 0): Promise<Json> => {
    let res: Response;
    try {
      res = await fetch(base + p, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch (e) {
      // the app can be briefly busy (e.g. preparing the render engine); retry reads
      if (method === 'GET' && attempt < 4) {
        await new Promise((r) => setTimeout(r, 3000));
        return call(method, p, body, attempt + 1);
      }
      throw e;
    }
    const j = (await res.json().catch(() => ({}))) as Json;
    if (!res.ok) throw new Error(j.error || `${res.status} ${res.statusText}`);
    return j;
  };
  /** Rough length before rendering: speech at 2.3 words a second plus pauses, or the silent scene times. */
  const estimate = (p: Json) => {
    if (!p.script?.scenes) return undefined;
    const sec = (p.script.scenes as Json[]).reduce((a, s) => {
      const w = String(s.narration ?? '').split(/\s+/).filter(Boolean).length;
      return a + (w ? w / 2.3 + 0.7 : Number(s.seconds) || 4);
    }, 0);
    return Math.round(sec);
  };
  const voiceWarning = (p: Json) => {
    const bad = p.script?.scenes && p.voice ? projectVoiceProblem(p as never) : undefined;
    return bad && `${bad.message} Pick a ${bad.language} voice with update_video (${bad.use}; needs the user's key in Chithram Settings), or attach narration made elsewhere with attach_scene_media.`;
  };
  const brief = (p: Json) => ({
    id: p.id,
    title: p.script?.title,
    style: p.style,
    format: p.format,
    platform: p.platform,
    quality: p.quality,
    targetSeconds: p.length,
    estimatedSeconds: estimate(p),
    status: p.status,
    progress: Math.round((p.progress ?? 0) * 100) + '%',
    message: p.message,
    scenes: p.script?.scenes?.length,
    durationSec: p.durationSec ? Math.round(p.durationSec * 10) / 10 : undefined,
    file: p.file,
    warning: p.warning,
    voice: p.recording ? `the user's recording (${p.recording.name})` : p.voice?.name,
    voiceWarning: voiceWarning(p),
    downloads: p.downloads?.length ? p.downloads : undefined,
    openInChithram: `${base}/#/p/${p.id}`,
  });
  const setLogo = (id: string, src: string) => call('POST', `/api/projects/${encodeURIComponent(id)}/logo`, /^https?:\/\//i.test(src) ? { url: src } : { path: src });
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const handlers: Record<string, (a: Json) => Promise<unknown>> = {
    list_styles: async () => {
      const m = await call('GET', '/api/meta');
      return {
        styles: m.styles.map((s: Json) => ({ id: s.id, name: s.name, about: s.tagline, defaultFormat: s.format })),
        captionLooks: ['classic', 'karaoke', 'bold', 'minimal', 'none'],
        voiceProviders: { basic: !!m.localVoices, sarvam: !!m.sarvam, elevenlabs: !!m.elevenlabs, heygen: !!m.heygen },
        heygenAvatars: !!m.heygen,
      };
    },
    get_style_guide: async (a) => call('GET', `/api/guide/${encodeURIComponent(String(a.style))}`),
    list_voices: async (a) => {
      const q = new URLSearchParams({ collection: COLLECTION[a.source] ?? 'local' });
      if (a.query) q.set('query', a.query);
      if (a.language) q.set('language', a.language);
      const r = await call('GET', `/api/voices?${q}`);
      return {
        voices: (r.voices as Json[]).slice(0, 40).map((v) => ({ name: v.name, language: v.locale || v.language, gender: v.gender, voice: { provider: v.provider, id: v.id, name: v.name, language: v.language, ownerId: v.ownerId } })),
        more: !!r.nextCursor,
      };
    },
    list_avatars: async (a) => {
      const r = await call('GET', `/api/avatars?ownership=${a.library === 'mine' ? 'private' : 'public'}`);
      return { avatars: (r.avatars as Json[]).slice(0, 50).map((x) => ({ id: x.id, name: x.name, gender: x.gender, type: x.type, preview: x.preview })) };
    },
    use_recording: async (a) => {
      let r: Json;
      if (a.recording_id) r = await call('GET', `/api/recordings/${encodeURIComponent(a.recording_id)}`);
      else {
        r = await call('POST', '/api/recordings', { path: a.path, url: a.url });
        r = await call('POST', `/api/recordings/${r.id}/listen`, { language: a.language, script: a.script });
      }
      const until = Date.now() + 45_000;
      while (r.state === 'listening' && Date.now() < until) {
        await sleep(1000);
        r = await call('GET', `/api/recordings/${r.id}`);
      }
      if (r.state === 'error') throw new Error(r.message);
      if (r.state !== 'done') return { recording_id: r.id, status: r.message, next: 'Still listening. Call use_recording again with this recording_id.' };
      return { recording_id: r.id, seconds: r.duration, parts: r.scenes, next: `Call create_video with recording_id and exactly ${r.scenes.length} scenes, one per part. Keep facts to what is said.` };
    },
    create_video: async (a) => {
      const p = await call('POST', '/api/projects', {
        style: a.style,
        topic: a.title,
        audience: a.audience,
        language: a.language,
        format: a.format,
        captions: a.captions,
        voice: a.voice,
        avatar: a.avatar,
        length: a.length_seconds ?? 60,
        exactLength: a.length_seconds !== undefined,
        platform: a.platform,
        quality: a.quality,
        script: { title: a.title, scenes: a.scenes },
        recording: a.recording_id,
        brandColor: a.brand_color,
        transition: a.transition,
      });
      if (a.logo) await setLogo(p.id, a.logo);
      const b = brief(p);
      const off = b.estimatedSeconds !== undefined && a.length_seconds ? b.estimatedSeconds - a.length_seconds : 0;
      const hint = Math.abs(off) > Math.max(3, a.length_seconds * 0.1) ? ` The narration reads about ${b.estimatedSeconds}s but ${a.length_seconds}s was asked: ${off > 0 ? 'shorten' : 'lengthen'} it by about ${Math.round(Math.abs(off) * 2.3)} words with update_video first.` : '';
      return { ...b, next: (b.voiceWarning ? 'Fix the voice first (see voiceWarning), then call render_video.' : 'Call render_video (or attach_scene_media first).') + hint };
    },
    update_video: async (a) => {
      const body: Json = {};
      if (a.scenes || a.title) {
        const cur = await call('GET', `/api/projects/${encodeURIComponent(a.id)}`);
        body.script = { title: a.title ?? cur.script.title, scenes: a.scenes ?? cur.script.scenes };
      }
      for (const k of ['voice', 'captions', 'format', 'avatar', 'transition', 'platform', 'quality']) if (a[k] !== undefined) body[k] = a[k];
      if (a.length_seconds !== undefined) body.length = a.length_seconds;
      if (a.brand_color !== undefined) body.brandColor = a.brand_color;
      if (a.logo) await setLogo(a.id, a.logo);
      return brief(await call('PATCH', `/api/projects/${encodeURIComponent(a.id)}`, body));
    },
    attach_scene_media: async (a) =>
      call('POST', `/api/projects/${encodeURIComponent(a.id)}/media`, {
        scene: a.scene,
        audioUrl: a.audio_url,
        audioPath: a.audio_path,
        videoUrl: a.video_url,
        videoPath: a.video_path,
        imageUrl: a.image_url,
        imagePath: a.image_path,
        words: a.words,
        clear: a.clear,
      }),
    render_video: async (a) => {
      await call('POST', `/api/projects/${encodeURIComponent(a.id)}/render`);
      const until = Date.now() + Math.min(55, Math.max(0, Number(a.wait_seconds ?? 45))) * 1000;
      let p = await call('GET', `/api/projects/${encodeURIComponent(a.id)}`);
      while (Date.now() < until && !['done', 'error'].includes(p.status)) {
        await sleep(2000);
        p = await call('GET', `/api/projects/${encodeURIComponent(a.id)}`);
      }
      return { ...brief(p), next: p.status === 'done' ? 'Done. Share the file path with the user.' : p.status === 'error' ? 'Rendering failed; see message.' : 'Still rendering. Call get_video in a little while.' };
    },
    get_video: async (a) => brief(await call('GET', `/api/projects/${encodeURIComponent(a.id)}`)),
    list_videos: async (a) => ((await call('GET', '/api/projects')) as unknown as Json[]).slice(0, Math.min(50, Number(a.limit) || 10)).map(brief),
  };

  const server = new Server({ name: 'chithram', title: 'Chithram video studio', version: VERSION }, { capabilities: { tools: {} }, instructions: INSTRUCTIONS });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS as unknown as Json[] }) as never);
  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const fn = handlers[req.params.name];
    if (!fn) return { content: [{ type: 'text', text: `Unknown tool ${req.params.name}` }], isError: true };
    try {
      const out = await fn((req.params.arguments ?? {}) as Json);
      return { content: [{ type: 'text', text: JSON.stringify(out, null, 1) }] };
    } catch (e) {
      const msg = (e as Error).message;
      const down = /fetch failed|ECONNREFUSED/.test(msg) ? ' Chithram is not running. Open the Chithram app and try again.' : '';
      return { content: [{ type: 'text', text: msg + down }], isError: true };
    }
  });
  return server;
}

/** Streamable HTTP endpoint (stateless: a fresh server per request). */
export function mountMcp(app: Express) {
  app.post('/mcp', async (req, res) => {
    const server = createMcpServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => {
      transport.close();
      server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (e) {
      if (!res.headersSent) res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: (e as Error).message }, id: null });
    }
  });
  const no = (_req: unknown, res: { status: (n: number) => { json: (b: unknown) => void } }) => res.status(405).json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed.' }, id: null });
  app.get('/mcp', no);
  app.delete('/mcp', no);
}

/** How an AI app should launch Chithram's stdio MCP server on this computer. */
export function mcpLaunch(): { command: string; args: string[]; env?: Record<string, string> } {
  const bridge = path.join(APP_ROOT, 'dist-electron', 'mcp.mjs');
  if (process.versions.electron && fs.existsSync(bridge)) return { command: process.execPath, args: [bridge], env: { ELECTRON_RUN_AS_NODE: '1' } };
  // dev checkout: run the TypeScript entry with tsx
  return { command: process.execPath, args: [path.join(APP_ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs'), path.join(APP_ROOT, 'server', 'mcp-stdio.ts')] };
}

/** Claude Desktop config files on this computer (the Microsoft Store build keeps its own copy). */
export function claudeDesktopConfigFiles(): string[] {
  const home = os.homedir();
  const out: string[] = [];
  if (process.platform === 'win32') {
    const roaming = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    out.push(path.join(roaming, 'Claude', 'claude_desktop_config.json'));
    const pk = path.join(process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), 'Packages');
    try {
      for (const d of fs.readdirSync(pk)) if (/^Claude_/i.test(d)) out.push(path.join(pk, d, 'LocalCache', 'Roaming', 'Claude', 'claude_desktop_config.json'));
    } catch {
      /* no packages dir */
    }
  } else if (process.platform === 'darwin') out.push(path.join(home, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json'));
  else out.push(path.join(process.env.XDG_CONFIG_HOME || path.join(home, '.config'), 'Claude', 'claude_desktop_config.json'));
  const present = out.filter((f) => fs.existsSync(path.dirname(f)));
  return present.length ? present : out.slice(0, 1);
}

/** Add (or update) Chithram in Claude Desktop's MCP servers. Keeps a backup of the old file. */
export function installClaudeDesktop(): string[] {
  const files = claudeDesktopConfigFiles();
  for (const f of files) {
    let cfg: Json = {};
    if (fs.existsSync(f)) {
      const raw = fs.readFileSync(f, 'utf8');
      try {
        cfg = raw.trim() ? JSON.parse(raw) : {};
      } catch {
        throw new Error(`${f} is not valid JSON, so Chithram did not change it. Fix or remove it, then try again.`);
      }
      fs.writeFileSync(f + '.chithram-backup', raw);
    } else fs.mkdirSync(path.dirname(f), { recursive: true });
    cfg.mcpServers = { ...(cfg.mcpServers ?? {}), chithram: mcpLaunch() };
    fs.writeFileSync(f, JSON.stringify(cfg, null, 2));
  }
  return files;
}

// ---- other AI apps: one-click "add Chithram" for each app's own MCP settings file ----
export type McpClientId = 'claude-desktop' | 'cursor' | 'codex' | 'antigravity' | 'opencode';

function editJson(f: string, change: (cfg: Json) => void) {
  let cfg: Json = {};
  if (fs.existsSync(f)) {
    const raw = fs.readFileSync(f, 'utf8');
    try {
      cfg = raw.trim() ? JSON.parse(raw) : {};
    } catch {
      throw new Error(`${f} is not valid JSON, so Chithram did not change it. Fix or remove it, then try again.`);
    }
    fs.writeFileSync(f + '.chithram-backup', raw);
  } else fs.mkdirSync(path.dirname(f), { recursive: true });
  change(cfg);
  fs.writeFileSync(f, JSON.stringify(cfg, null, 2));
}

const tomlStr = (s: string) => JSON.stringify(s); // JSON string escapes are valid TOML basic strings

/** Replace (or add) the [mcp_servers.chithram] table in Codex's config.toml, leaving everything else as it was. */
export function codexToml(existing: string, launch = mcpLaunch()) {
  const lines = existing.split(/\r?\n/);
  const kept: string[] = [];
  let skipping = false;
  for (const line of lines) {
    const header = line.match(/^\s*\[\[?\s*([^\]]+?)\s*\]\]?\s*(#.*)?$/);
    if (header) skipping = header[1] === 'mcp_servers.chithram' || header[1].startsWith('mcp_servers.chithram.');
    if (!skipping) kept.push(line);
  }
  while (kept.length && !kept[kept.length - 1].trim()) kept.pop();
  const block = [`[mcp_servers.chithram]`, `command = ${tomlStr(launch.command)}`, `args = [${launch.args.map(tomlStr).join(', ')}]`];
  if (launch.env && Object.keys(launch.env).length) {
    block.push('', '[mcp_servers.chithram.env]', ...Object.entries(launch.env).map(([k, v]) => `${k} = ${tomlStr(v)}`));
  }
  return `${kept.length ? kept.join('\n') + '\n\n' : ''}${block.join('\n')}\n`;
}

export const MCP_CLIENTS: Record<McpClientId, { name: string; files: () => string[]; restart: string }> = {
  'claude-desktop': { name: 'Claude Desktop', files: claudeDesktopConfigFiles, restart: 'Quit Claude Desktop fully (also from the tray) and open it again.' },
  cursor: { name: 'Cursor', files: () => [path.join(os.homedir(), '.cursor', 'mcp.json')], restart: 'Restart Cursor, then check Settings → MCP.' },
  codex: { name: 'Codex', files: () => [path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'config.toml')], restart: 'Start a new Codex session (CLI, IDE extension or app).' },
  antigravity: { name: 'Antigravity', files: () => [path.join(os.homedir(), '.gemini', 'config', 'mcp_config.json')], restart: 'Restart Antigravity (the IDE and agy share this file).' },
  opencode: { name: 'OpenCode', files: () => [path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'opencode', 'opencode.json')], restart: 'Start a new OpenCode session.' },
};

/** Add (or update) Chithram in an AI app's MCP settings. Keeps a .chithram-backup of each changed file. */
export function installMcpClient(id: string): { files: string[]; restart: string } {
  const c = MCP_CLIENTS[id as McpClientId];
  if (!c) throw Object.assign(new Error('Unknown app'), { status: 404 });
  const launch = mcpLaunch();
  const files = c.files();
  for (const f of files) {
    if (id === 'codex') {
      const raw = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
      if (raw) fs.writeFileSync(f + '.chithram-backup', raw);
      else fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, codexToml(raw, launch));
    } else if (id === 'opencode') {
      editJson(f, (cfg) => {
        cfg.$schema ??= 'https://opencode.ai/config.json';
        cfg.mcp = { ...(cfg.mcp ?? {}), chithram: { type: 'local', command: [launch.command, ...launch.args], enabled: true, ...(launch.env ? { environment: launch.env } : {}) } };
      });
    } else {
      editJson(f, (cfg) => {
        cfg.mcpServers = { ...(cfg.mcpServers ?? {}), chithram: launch };
      });
    }
  }
  return { files, restart: c.restart };
}
