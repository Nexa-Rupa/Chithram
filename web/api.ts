import type { Project, Script, StyleId, VoiceInfo, VoiceRef, AvatarInfo, AvatarRef } from '../shared/types.ts';

export interface Meta {
  styles: { id: StyleId; name: string; tagline: string; ready: boolean }[];
  claude: boolean;
  writer: string | null;
  heygen: boolean;
  sarvam: boolean;
  elevenlabs: boolean;
  localVoices: boolean;
  /** How many free natural voices are installed (0 = not downloaded yet). */
  naturalVoices: number;
  /** The voice a new video starts with. */
  defaultVoice: VoiceRef;
}

export interface RecordingInfo {
  id: string;
  name: string;
  duration: number;
  state: 'ready' | 'listening' | 'done' | 'error';
  message?: string;
  scenes?: { narration: string; seconds: number }[];
}

async function j<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body as T;
}

export interface KeyStatus { set: boolean; last4: string | null; savedAt: number | null }
export type KeyName = 'heygen' | 'sarvam' | 'elevenlabs' | 'anthropic' | 'openai' | 'google' | 'openrouter' | 'groq' | 'deepseek';

export interface McpInfo {
  httpUrl: string;
  stdio: { command: string; args: string[]; env?: Record<string, string> };
  claudeDesktopFiles: string[];
  clients: { id: string; name: string; files: string[]; added: boolean; appFound: boolean }[];
}

export const api = {
  ai: (fresh = false) => fetch(`/api/ai${fresh ? '?fresh=1' : ''}`).then((r) => j<AiView>(r)),
  aiModels: (id: string) => fetch(`/api/ai/${id}/models`).then((r) => j<{ models: string[] }>(r)),
  aiTest: (id: string) => fetch(`/api/ai/${id}/test`, { method: 'POST' }).then((r) => j<{ ok: boolean }>(r)),
  aiWriter: (provider: string, model: string) =>
    fetch('/api/ai/writer', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ provider, model }) }).then((r) => j<{ ok: boolean; writer: string | null }>(r)),
  setup: () => fetch('/api/setup').then((r) => j<SetupStatus>(r)),
  installComponent: (id: string) => fetch(`/api/setup/${id}/install`, { method: 'POST' }).then((r) => j<SetupStatus>(r)),
  mcp: () => fetch('/api/mcp').then((r) => j<McpInfo>(r)),
  mcpInstall: (id: string) => fetch(`/api/mcp/clients/${id}`, { method: 'POST' }).then((r) => j<{ ok: boolean; files: string[]; restart: string }>(r)),
  mcpClaudeDesktop: () => fetch('/api/mcp/claude-desktop', { method: 'POST' }).then((r) => j<{ ok: boolean; files: string[] }>(r)),
  settings: () => fetch('/api/settings').then((r) => j<Record<KeyName, KeyStatus>>(r)),
  saveKey: (name: KeyName, value: string) =>
    fetch(`/api/settings/keys/${name}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ value }) }).then((r) => j<KeyStatus>(r)),
  testKey: (name: KeyName) => fetch(`/api/settings/keys/${name}/test`, { method: 'POST' }).then((r) => r.json() as Promise<{ ok: boolean; error?: string }>),
  meta: () => fetch('/api/meta').then((r) => j<Meta>(r)),
  list: () => fetch('/api/projects').then((r) => j<Project[]>(r)),
  get: (id: string) => fetch(`/api/projects/${id}`).then((r) => j<Project & { queuePosition: number }>(r)),
  create: (body: Record<string, unknown>) =>
    fetch('/api/projects', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((r) => j<Project>(r)),
  voices: (q: { collection: string; query?: string; language?: string; gender?: string; cursor?: string }) => {
    const p = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]);
    return fetch(`/api/voices?${p}`).then((r) => j<{ voices: VoiceInfo[]; nextCursor: string | null }>(r));
  },
  avatars: (ownership: 'public' | 'private', cursor?: string) =>
    fetch(`/api/avatars?${new URLSearchParams({ ownership, ...(cursor ? { cursor } : {}) })}`).then((r) => j<{ avatars: AvatarInfo[]; nextCursor: string | null }>(r)),
  update: (id: string, body: { script?: Script; order?: (number | null)[]; voice?: VoiceRef; format?: string; look?: string; captions?: string; avatar?: AvatarRef | null; brandColor?: string; transition?: string; platform?: string; quality?: string; length?: number; exactLength?: boolean }) =>
    fetch(`/api/projects/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((r) => j<Project>(r)),
  uploadRecording: (file: File) =>
    fetch(`/api/recordings?${new URLSearchParams({ name: file.name })}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: file }).then((r) => j<RecordingInfo>(r)),
  listen: (id: string, language: string, script: string) =>
    fetch(`/api/recordings/${id}/listen`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ language, script }) }).then((r) => j<RecordingInfo>(r)),
  recording: (id: string) => fetch(`/api/recordings/${id}`).then((r) => j<RecordingInfo>(r)),
  sceneAudio: (id: string, scene: number, file: File | null) =>
    fetch(`/api/projects/${id}/audio?${new URLSearchParams({ scene: String(scene), ...(file ? { name: file.name } : { clear: '1' }) })}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: file ?? '' }).then((r) => j<Project>(r)),
  upload: (id: string, what: 'logo' | 'image', file: File | null, scene?: number) => {
    const q = new URLSearchParams(file ? { name: file.name } : { clear: '1' });
    if (scene !== undefined) q.set('scene', String(scene));
    if (what === 'logo' && !file) return fetch(`/api/projects/${id}/logo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ clear: true }) }).then((r) => j<Project>(r));
    return fetch(`/api/projects/${id}/${what}?${q}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: file ?? '' }).then((r) => j<Project>(r));
  },
  aiTerminal: (id: string, action: 'login' | 'update') =>
    fetch(`/api/ai/${id}/terminal`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action }) }).then((r) => j<{ ok: boolean; command: string }>(r)),
  rewrite: (id: string) => fetch(`/api/projects/${id}/rewrite`, { method: 'POST' }).then((r) => j<Project>(r)),
  render: (id: string) => fetch(`/api/projects/${id}/render`, { method: 'POST' }).then((r) => j<Project>(r)),
  remove: (id: string) => fetch(`/api/projects/${id}`, { method: 'DELETE' }).then((r) => j<{ ok: boolean }>(r)),
};

export interface SetupComponent {
  id: string;
  name: string;
  about: string;
  size: string;
  required: boolean;
  state: 'installed' | 'installing' | 'missing' | 'error';
  message: string | null;
  error: string | null;
}
export interface SetupStatus { included: string[]; components: SetupComponent[]; ready: boolean }

export interface AiProvider {
  id: string;
  name: string;
  kind: 'cli' | 'anthropic' | 'compatible';
  group: 'subscription' | 'key' | 'local';
  plan: string;
  key: KeyName | null;
  keyUrl: string | null;
  hasKey: boolean | null;
  installed: boolean | null;
  install: string | null;
  login: string | null;
  docs: string | null;
  models: string[];
}
export interface AiView { writer: { provider: string; model: string; label: string } | null; providers: AiProvider[] }
