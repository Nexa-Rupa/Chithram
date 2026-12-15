// HeyGen avatars (API v3) for UGC Reel. The user's own HeyGen key pays for
// avatar renders, so every clip is cached by (audio, avatar) and never re-billed.
//   GET  /v3/avatars/looks       list avatar looks (public library or the user's own)
//   POST /v3/assets              upload narration audio (multipart, field "file")
//   POST /v3/videos              avatar video driven by that audio
//   GET  /v3/videos/{id}         poll until completed, then download video_url
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import type { AvatarInfo, Format } from '../shared/types.ts';
import { requireKey, VoiceError } from './voices.ts';
import { DATA_DIR } from './paths.ts';

const BASE = () => process.env.HEYGEN_BASE_URL || 'https://api.heygen.com';
const CACHE_DIR = path.join(DATA_DIR, 'avatar-cache');

async function call<T>(pathAndQuery: string, init: RequestInit = {}, json = true): Promise<T> {
  const headers: Record<string, string> = { 'X-Api-Key': requireKey('heygen'), Accept: 'application/json' };
  if (json && init.body) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE() + pathAndQuery, { ...init, headers: { ...headers, ...((init.headers as Record<string, string>) ?? {}) } });
  const text = await res.text();
  let body: any = null;
  try {
    body = JSON.parse(text);
  } catch {
    /* not json */
  }
  if (!res.ok) {
    const msg = body?.error?.message || body?.message || text.slice(0, 200) || res.statusText;
    if (res.status === 401 || res.status === 403) throw new VoiceError('HeyGen rejected the API key. Check it in Settings.');
    if (res.status === 402) throw new VoiceError('Your HeyGen account is out of API credits.');
    throw new VoiceError(`HeyGen: ${msg}`);
  }
  return body as T;
}

type Look = { id: string; name: string; avatar_type?: string; gender?: string | null; preview_image_url?: string | null; preview_video_url?: string | null };

const listCache = new Map<string, { at: number; v: { avatars: AvatarInfo[]; nextCursor: string | null } }>();
export async function listAvatars(ownership: 'public' | 'private', cursor?: string) {
  const key = `${ownership}:${cursor ?? ''}`;
  const hit = listCache.get(key);
  if (hit && Date.now() - hit.at < 15 * 60_000) return hit.v;
  const q = new URLSearchParams({ ownership, limit: '50' });
  if (cursor) q.set('token', cursor);
  const r = await call<{ data: Look[]; has_more?: boolean; next_token?: string | null }>(`/v3/avatars/looks?${q}`);
  const v = {
    avatars: (r.data ?? []).map<AvatarInfo>((a) => ({ id: a.id, name: a.name, type: a.avatar_type, gender: a.gender ?? null, preview: a.preview_image_url ?? undefined, previewVideo: a.preview_video_url ?? null })),
    nextCursor: r.has_more ? (r.next_token ?? null) : null,
  };
  listCache.set(key, { at: Date.now(), v });
  return v;
}

async function exists(p: string) {
  return fs.stat(p).then(
    (s) => s.size > 0,
    () => false,
  );
}

/** Avatar clip lip-synced to `audioFile`. Cached: the same audio + avatar is only billed once. */
export async function avatarClip(audioFile: string, avatarId: string, format: Format, outFile: string, onState?: (s: string) => void) {
  const audio = await fs.readFile(audioFile);
  const hash = createHash('sha1').update(audio).update(avatarId).update(format).digest('hex').slice(0, 20);
  await fs.mkdir(CACHE_DIR, { recursive: true });
  const cached = path.join(CACHE_DIR, `${hash}.mp4`);
  if (!(await exists(cached))) {
    onState?.('uploading');
    const form = new FormData();
    const ext = path.extname(audioFile).slice(1) || 'wav';
    form.append('file', new Blob([audio], { type: ext === 'mp3' ? 'audio/mpeg' : 'audio/wav' }), path.basename(audioFile));
    const up = await call<{ data: { asset_id: string } }>('/v3/assets', { method: 'POST', body: form }, false);
    const created = await call<{ data: { video_id: string } }>('/v3/videos', {
      method: 'POST',
      body: JSON.stringify({
        type: 'avatar',
        avatar_id: avatarId,
        audio_asset_id: up.data.asset_id,
        aspect_ratio: format === '16:9' ? '16:9' : '9:16', // square and 4:5 crop the tall clip
        resolution: '1080p',
        title: `Chithram ${hash}`,
      }),
    });
    const id = created.data.video_id;
    const deadline = Date.now() + 30 * 60_000;
    let url: string | undefined;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, Number(process.env.HEYGEN_POLL_MS) || 10_000));
      const st = await call<{ data: { status: string; video_url?: string; failure_message?: string } }>(`/v3/videos/${encodeURIComponent(id)}`);
      onState?.(st.data.status);
      if (st.data.status === 'completed') {
        url = st.data.video_url;
        break;
      }
      if (st.data.status !== 'pending' && st.data.status !== 'processing' && st.data.status !== 'waiting')
        throw new VoiceError(`HeyGen avatar video ${st.data.status}${st.data.failure_message ? `: ${st.data.failure_message}` : ''}`);
    }
    if (!url) throw new VoiceError('HeyGen avatar video took longer than 30 minutes.');
    const res = await fetch(url);
    if (!res.ok) throw new VoiceError(`Could not download the HeyGen avatar video (${res.status}).`);
    await fs.writeFile(cached + '.part', Buffer.from(await res.arrayBuffer()));
    await fs.rename(cached + '.part', cached);
  }
  await fs.copyFile(cached, outFile);
  return outFile;
}
