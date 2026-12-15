import fs from 'node:fs/promises';
import path from 'node:path';

// Bring in audio / video that the user's AI app made elsewhere (for example a
// HeyGen voice or avatar clip from the HeyGen connector): a URL is downloaded,
// a local file is copied. Only media file types are accepted.
type Kind = 'audio' | 'video' | 'image';
const EXT: Record<Kind, string[]> = {
  audio: ['.wav', '.mp3', '.m4a', '.aac', '.ogg', '.flac'],
  video: ['.mp4', '.webm', '.mov'],
  image: ['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif'],
};
const MIME: Record<string, string> = {
  'audio/wav': '.wav', 'audio/x-wav': '.wav', 'audio/wave': '.wav', 'audio/mpeg': '.mp3', 'audio/mp3': '.mp3', 'audio/mp4': '.m4a', 'audio/aac': '.aac', 'audio/ogg': '.ogg', 'audio/flac': '.flac',
  'video/mp4': '.mp4', 'video/webm': '.webm', 'video/quicktime': '.mov',
  'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/svg+xml': '.svg', 'image/gif': '.gif',
};
const MAX_BYTES = 500 * 1024 * 1024;

export async function importMedia(src: { url?: string; file?: string }, kind: Kind, dir: string, base: string, data0?: Buffer, ext0?: string): Promise<string> {
  await fs.mkdir(dir, { recursive: true });
  let ext: string;
  let data: Buffer;
  if (data0) {
    ext = (ext0 ?? '').toLowerCase();
    if (!EXT[kind].includes(ext)) throw new Error(`Use ${EXT[kind].join(', ')} files.`);
    if (data0.length > MAX_BYTES) throw new Error('File is larger than 500 MB.');
    data = data0;
  } else if (src.url) {
    let u: URL;
    try {
      u = new URL(String(src.url));
    } catch {
      throw new Error('Not a valid URL.');
    }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('Only http(s) URLs can be downloaded.');
    const res = await fetch(u, { redirect: 'follow' });
    if (!res.ok) throw new Error(`Download failed (${res.status}). The link may have expired; make the clip again and pass the new link.`);
    if (Number(res.headers.get('content-length') || 0) > MAX_BYTES) throw new Error('File is larger than 500 MB.');
    const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    ext = path.extname(u.pathname).toLowerCase();
    if (!EXT[kind].includes(ext)) ext = MIME[type] ?? '';
    if (!EXT[kind].includes(ext)) throw new Error(`That link is not ${kind === 'audio' ? 'an audio' : kind === 'image' ? 'an image' : 'a video'} file (${type || 'unknown type'}).`);
    data = Buffer.from(await res.arrayBuffer());
    if (data.length > MAX_BYTES) throw new Error('File is larger than 500 MB.');
  } else if (src.file) {
    const file = path.resolve(String(src.file));
    ext = path.extname(file).toLowerCase();
    if (!EXT[kind].includes(ext)) throw new Error(`Use ${EXT[kind].join(', ')} files for ${kind}.`);
    const st = await fs.stat(file).catch(() => null);
    if (!st?.isFile()) throw new Error(`File not found: ${file}`);
    if (st.size > MAX_BYTES) throw new Error('File is larger than 500 MB.');
    data = await fs.readFile(file);
  } else throw new Error('Give a URL or a file path.');

  // replace any earlier import for this slot
  for (const f of await fs.readdir(dir)) if (f.startsWith(base + '.')) await fs.rm(path.join(dir, f), { force: true });
  const name = base + ext;
  await fs.writeFile(path.join(dir, name), data);
  return name;
}
