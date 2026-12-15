// First-run setup: the parts Chithram downloads once onto this computer.
// The installer already includes the app, Remotion's renderer, FFmpeg and Windows voices.
// These are the extras, so the user sees what downloads, how big it is, and can install them up front.
import { createRequire } from 'node:module';
import path from 'node:path';
import { kokoroInstalled, prepareKokoro } from './kokoro.ts';
import { prepareBrowser } from './render.ts';
import { prepareWhisper, whisperInstalled } from './whisper.ts';

export type ComponentId = 'engine' | 'voices' | 'captions' | 'captions-multi';

interface Component {
  id: ComponentId;
  name: string;
  about: string;
  size: string;
  required: boolean;
  installed: () => boolean;
  install: (say: (msg: string) => void) => Promise<unknown>;
}

/** Remotion's own check for its Chrome Headless Shell (not in its public API, so read defensively). */
function browserInstalled() {
  try {
    const require = createRequire(import.meta.url);
    const root = path.dirname(require.resolve('@remotion/renderer/package.json'));
    const f = require(path.join(root, 'dist', 'browser', 'BrowserFetcher.js')) as { getRevisionInfo: (o: { chromeMode: string; version: null }) => { local: boolean } };
    return f.getRevisionInfo({ chromeMode: 'headless-shell', version: null }).local;
  } catch {
    return false;
  }
}

const COMPONENTS: Component[] = [
  {
    id: 'engine',
    name: 'Video engine',
    about: 'Chrome Headless Shell, which Remotion uses to draw every frame. Needed to make any video.',
    size: '≈ 110 MB',
    required: true,
    installed: browserInstalled,
    install: (say) => prepareBrowser(say),
  },
  {
    id: 'voices',
    name: 'Natural English voices',
    about: 'Kokoro (Apache-2.0): 16 free, natural American and British voices that run on this computer.',
    size: '≈ 90 MB',
    required: false,
    installed: kokoroInstalled,
    install: (say) => prepareKokoro(say),
  },
  {
    id: 'captions',
    name: 'Caption timing (English)',
    about: 'whisper.cpp (MIT) listens to the narration so every caption word lands exactly when it is spoken.',
    size: '≈ 150 MB',
    required: false,
    installed: () => whisperInstalled('base.en'),
    install: (say) => prepareWhisper('base.en', say),
  },
  {
    id: 'captions-multi',
    name: 'Caption timing (other languages)',
    about: 'The multilingual whisper model, for Hindi, Telugu, Tamil and other narration languages.',
    size: '≈ 150 MB',
    required: false,
    installed: () => whisperInstalled('base'),
    install: (say) => prepareWhisper('base', say),
  },
];

export const INCLUDED = ['Chithram app and MCP server', 'Remotion renderer', 'FFmpeg', 'Windows voices (David, Zira)'];

type Job = { state: 'installing' | 'error'; message: string; error?: string };
const jobs = new Map<ComponentId, Job>();

export function setupStatus() {
  const components = COMPONENTS.map((c) => {
    const job = jobs.get(c.id);
    const installed = job?.state !== 'installing' && c.installed();
    return {
      id: c.id,
      name: c.name,
      about: c.about,
      size: c.size,
      required: c.required,
      state: installed ? 'installed' : (job?.state ?? 'missing'),
      message: job?.state === 'installing' ? job.message : null,
      error: !installed && job?.state === 'error' ? job.error : null,
    };
  });
  return { included: INCLUDED, components, ready: components.every((c) => !c.required || c.state === 'installed') };
}

/** Start installing (returns at once; poll setupStatus for progress). */
export function installComponent(id: string) {
  const c = COMPONENTS.find((x) => x.id === id);
  if (!c) throw Object.assign(new Error('Unknown component'), { status: 404 });
  if (jobs.get(c.id)?.state === 'installing' || c.installed()) return;
  const job: Job = { state: 'installing', message: 'Starting download' };
  jobs.set(c.id, job);
  c.install((msg) => {
    job.message = msg.replace(/^First run: /, '').replace(/^\w/, (m) => m.toUpperCase());
  })
    .then(() => jobs.delete(c.id))
    .catch((e: Error) => {
      console.warn(`[setup] ${c.id} failed:`, e.message);
      jobs.set(c.id, { state: 'error', message: '', error: (e.message || 'Download failed').slice(0, 300) });
    });
}
