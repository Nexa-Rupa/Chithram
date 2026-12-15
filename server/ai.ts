// AI script writers. Chithram can write a script by itself with any of these:
//  - an AI app already installed and signed in on this computer (Codex with ChatGPT, Gemini CLI with Google,
//    Claude Code, OpenCode, Cursor). Chithram runs the app's own command line, so the user's own plan is used,
//    and no sign-in token is ever read by Chithram.
//  - an API key (Claude, OpenAI, Gemini, OpenRouter, Groq, DeepSeek)
//  - a free local model server (Ollama, LM Studio)
// Most people never need this: their AI app writes the script and sends it over MCP.
import Anthropic from '@anthropic-ai/sdk';
import { execFile, spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { getPref, getSecret, setPref, type SecretName } from './settings.ts';

const exec = promisify(execFile);

export type ProviderKind = 'cli' | 'anthropic' | 'compatible';
export interface ProviderDef {
  id: string;
  name: string;
  kind: ProviderKind;
  group: 'subscription' | 'key' | 'local';
  /** what the user signs in with / pays with */
  plan: string;
  key?: SecretName;
  keyUrl?: string;
  baseURL?: string;
  /** suggested models; the live list replaces these when available */
  models: string[];
  /** CLI providers */
  bin?: string;
  install?: string;
  login?: string;
  docs?: string;
}

export const PROVIDERS: ProviderDef[] = [
  // ---- signed-in AI apps on this computer (their own plan, no API key) ----
  { id: 'codex', name: 'Codex', kind: 'cli', group: 'subscription', plan: 'ChatGPT plan (Plus, Pro, Business) or OpenAI key', bin: 'codex', install: 'npm install -g @openai/codex', login: 'codex login', models: [], docs: 'https://learn.chatgpt.com/docs/non-interactive-mode' },
  { id: 'antigravity', name: 'Antigravity CLI', kind: 'cli', group: 'subscription', plan: 'Google account (Antigravity, replaces Gemini CLI)', bin: 'agy', install: 'See antigravity.google', login: 'agy', models: [], docs: 'https://antigravity.google/docs/cli/headless' },
  { id: 'opencode', name: 'OpenCode', kind: 'cli', group: 'subscription', plan: 'Any provider you connected in OpenCode (has free models)', bin: 'opencode', install: 'npm install -g opencode-ai', login: 'opencode auth login', models: [], docs: 'https://opencode.ai/docs/cli/' },
  { id: 'grok', name: 'Grok Build (was Cursor CLI)', kind: 'cli', group: 'subscription', plan: 'Grok / Cursor plan', bin: 'grok', install: 'See docs.grok.com/build', login: 'grok login', models: [], docs: 'https://docs.grok.com/build/cli/headless-scripting' },
  // ---- API keys ----
  { id: 'anthropic', name: 'Claude (Anthropic API)', kind: 'anthropic', group: 'key', plan: 'Anthropic API key', key: 'anthropic', keyUrl: 'https://platform.claude.com/settings/keys', models: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'] },
  { id: 'openai', name: 'OpenAI', kind: 'compatible', group: 'key', plan: 'OpenAI API key', key: 'openai', keyUrl: 'https://platform.openai.com/api-keys', baseURL: 'https://api.openai.com/v1', models: [] },
  { id: 'google', name: 'Google Gemini', kind: 'compatible', group: 'key', plan: 'Gemini API key (Google AI Studio, has a free tier)', key: 'google', keyUrl: 'https://aistudio.google.com/apikey', baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai', models: [] },
  { id: 'openrouter', name: 'OpenRouter', kind: 'compatible', group: 'key', plan: 'OpenRouter key (hundreds of models, some free)', key: 'openrouter', keyUrl: 'https://openrouter.ai/keys', baseURL: 'https://openrouter.ai/api/v1', models: [] },
  { id: 'groq', name: 'Groq', kind: 'compatible', group: 'key', plan: 'Groq API key (free tier)', key: 'groq', keyUrl: 'https://console.groq.com/keys', baseURL: 'https://api.groq.com/openai/v1', models: [] },
  { id: 'deepseek', name: 'DeepSeek', kind: 'compatible', group: 'key', plan: 'DeepSeek API key', key: 'deepseek', keyUrl: 'https://platform.deepseek.com/api_keys', baseURL: 'https://api.deepseek.com/v1', models: ['deepseek-chat'] },
  // ---- free, on this computer ----
  { id: 'ollama', name: 'Ollama', kind: 'compatible', group: 'local', plan: 'Free, runs on this computer', baseURL: 'http://127.0.0.1:11434/v1', models: [], docs: 'https://ollama.com/download' },
  { id: 'lmstudio', name: 'LM Studio', kind: 'compatible', group: 'local', plan: 'Free, runs on this computer', baseURL: 'http://127.0.0.1:1234/v1', models: [], docs: 'https://lmstudio.ai' },
];

export interface WriterChoice {
  provider: string;
  model?: string;
}

export const getProvider = (id: string) => PROVIDERS.find((p) => p.id === id);

/** The writer the user picked; with none picked, a saved Claude key keeps working as before. */
export function currentWriter(): { def: ProviderDef; model: string } | null {
  const c = getPref<WriterChoice>('writer');
  if (c?.provider === 'none') return null; // the user chose template only
  const def = c && getProvider(c.provider);
  if (def) return { def, model: c.model || def.models[0] || '' };
  if (getSecret('anthropic')) return { def: getProvider('anthropic')!, model: 'claude-opus-5-5' };
  return null;
}

export function setWriter(choice: WriterChoice | null) {
  if (choice && !getProvider(choice.provider)) throw Object.assign(new Error('Unknown AI provider'), { status: 400 });
  setPref('writer', choice ? { provider: choice.provider, model: String(choice.model ?? '').slice(0, 200) || undefined } : { provider: 'none' });
}

export const writerLabel = (w: { def: ProviderDef; model: string } | null) => (w ? `${w.def.name}${w.model ? ` · ${w.model}` : ''}` : null);

// ---- CLI detection -----------------------------------------------------------
async function which(bin: string): Promise<string | null> {
  try {
    const { stdout } = await exec(process.platform === 'win32' ? 'where.exe' : 'which', [bin], { windowsHide: true, timeout: 5000 });
    const lines = stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    // on Windows prefer the .cmd/.exe shim npm installs
    return lines.find((l) => /\.(cmd|exe)$/i.test(l)) ?? lines[0] ?? null;
  } catch {
    return null;
  }
}

let cliCache: { at: number; found: Record<string, string | null> } | null = null;
export async function detectClis(fresh = false) {
  if (!fresh && cliCache && Date.now() - cliCache.at < 30_000) return cliCache.found;
  const clis = PROVIDERS.filter((p) => p.kind === 'cli');
  const found = Object.fromEntries(await Promise.all(clis.map(async (p) => [p.id, await which(p.bin!)] as const)));
  cliCache = { at: Date.now(), found };
  return found;
}

/** Everything the settings page needs (never any key values). */
export async function providersView(fresh = false) {
  const clis = await detectClis(fresh);
  const w = currentWriter();
  return {
    writer: w ? { provider: w.def.id, model: w.model, label: writerLabel(w) } : null,
    providers: PROVIDERS.map((p) => ({
      id: p.id,
      name: p.name,
      kind: p.kind,
      group: p.group,
      plan: p.plan,
      key: p.key ?? null,
      keyUrl: p.keyUrl ?? null,
      hasKey: p.key ? Boolean(getSecret(p.key)) : null,
      installed: p.kind === 'cli' ? Boolean(clis[p.id]) : null,
      install: p.install ?? null,
      login: p.login ?? null,
      docs: p.docs ?? null,
      models: p.models,
    })),
  };
}

// ---- talking to a provider ------------------------------------------------------
function needKey(def: ProviderDef) {
  if (!def.key) return '';
  const k = getSecret(def.key);
  if (!k) throw Object.assign(new Error(`Add your ${def.name} key first.`), { status: 400 });
  return k;
}

function compatHeaders(def: ProviderDef): Record<string, string> {
  const h: Record<string, string> = { 'content-type': 'application/json' };
  const k = def.key ? needKey(def) : '';
  if (k) h.authorization = `Bearer ${k}`;
  if (def.id === 'openrouter') Object.assign(h, { 'X-Title': 'Chithram', 'HTTP-Referer': 'https://github.com/Nexa-Rupa/Chithram' });
  return h;
}

async function httpError(res: Response, def: ProviderDef) {
  const body = (await res.text().catch(() => '')).slice(0, 300);
  const msg = res.status === 401 || res.status === 403 ? `${def.name} rejected this key.` : `${def.name} error ${res.status}${body ? `: ${body}` : ''}`;
  return Object.assign(new Error(msg), { status: res.status });
}

/** Live model list (also the key check). CLI providers use their own default model. */
export async function listModels(id: string): Promise<string[]> {
  const def = getProvider(id);
  if (!def) throw Object.assign(new Error('Unknown AI provider'), { status: 404 });
  if (def.kind === 'cli') {
    const path = (await detectClis(true))[def.id];
    if (!path) throw Object.assign(new Error(`${def.name} is not installed on this computer.`), { status: 400 });
    return [];
  }
  if (def.kind === 'anthropic') {
    const page = await anthropic().models.list({ limit: 100 });
    return page.data.map((m) => m.id);
  }
  let res: Response;
  try {
    res = await fetch(`${def.baseURL}/models`, { headers: compatHeaders(def), signal: AbortSignal.timeout(15000) });
  } catch {
    throw Object.assign(new Error(def.group === 'local' ? `Couldn't reach ${def.name}. Is it running?` : `Couldn't reach ${def.name}.`), { status: 502 });
  }
  if (!res.ok) throw await httpError(res, def);
  const data = ((await res.json()) as { data?: { id: string }[] }).data ?? [];
  const ids = data.map((m) => m.id.replace(/^models\//, ''));
  // Gemini also lists embedding and image models; keep the chat ones.
  return (def.id === 'google' ? ids.filter((m) => /^gemini/.test(m) && !/embedding|image|tts|live|audio/.test(m)) : ids).sort();
}

function anthropic() {
  return new Anthropic({ apiKey: getSecret('anthropic'), baseURL: process.env.CHITHRAM_ANTHROPIC_BASE_URL || 'https://api.anthropic.com' });
}

/** Ask the current writer for a JSON object. Returns the raw text answer. */
export async function askWriter(system: string, user: string, w = currentWriter()): Promise<string> {
  if (!w) throw new Error('No AI writer set up.');
  const { def, model } = w;
  if (def.kind === 'anthropic') {
    needKey(def);
    const r = await anthropic().messages.create({
      model: model || 'claude-opus-5-5',
      max_tokens: 16000,
      output_config: { effort: 'medium' },
      system,
      messages: [{ role: 'user', content: user }],
    });
    if (r.stop_reason === 'refusal') throw new Error('Claude declined this topic.');
    return r.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
  }
  if (def.kind === 'compatible') {
    if (!model) throw Object.assign(new Error(`Pick a ${def.name} model in Settings first.`), { status: 400 });
    const body = { model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], response_format: { type: 'json_object' } };
    const send = (b: object) => fetch(`${def.baseURL}/chat/completions`, { method: 'POST', headers: compatHeaders(def), body: JSON.stringify(b), signal: AbortSignal.timeout(300_000) });
    let res = await send(body);
    // a few models don't do JSON mode; the prompt already asks for JSON only
    if (res.status === 400) res = await send({ ...body, response_format: undefined });
    if (!res.ok) throw await httpError(res, def);
    const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return j.choices?.[0]?.message?.content ?? '';
  }
  return runCli(def, model, `${system}\n\n${user}`);
}

// ---- running a signed-in AI app's own command line ----------------------------
// Claude Code is not offered here on purpose: Anthropic's terms don't allow other apps to use a person's
// Claude plan login. Claude plan users connect Claude Desktop or Claude Code to Chithram over MCP instead.
const PROMPT_FILE = 'chithram-request.md';

/** Headless one-shot command for each app, as each documents it. */
/** OpenCode's free, fast model: about 14 s for a script, against 40-55 s for its default model. */
export const OPENCODE_FAST = 'opencode/deepseek-v4.1-flash-free';

/** npm installs OpenCode as a .cmd shim; its real program sits next to it. Running that directly skips a shell, so a long prompt can be passed as an argument. */
function realExe(bin: string) {
  if (!/\.(cmd|bat)$/i.test(bin)) return bin;
  const exe = path.join(path.dirname(bin), 'node_modules', 'opencode-ai', 'bin', 'opencode.exe');
  return existsSync(exe) ? exe : bin;
}

function cliPlan(def: ProviderDef, model: string, prompt: string): { args: string[]; stdin?: string; file?: boolean } {
  const m = (flag: string) => (model ? [flag, model] : []);
  switch (def.id) {
    case 'codex': // final answer on stdout, progress on stderr; '-' reads the prompt from stdin; read-only sandbox by default
      return { args: ['exec', '--skip-git-repo-check', ...m('--model'), '-'], stdin: prompt };
    case 'antigravity':
      return { args: ['-p', prompt] };
    case 'grok':
      return { args: ['-p', prompt, '--output-format', 'plain', '--disable-web-search', ...m('--model')] };
    case 'opencode': // the request goes straight in as the message (see runCli: the real .exe, not the npm shim, so no shell)
      return { args: ['run', '--model', model || OPENCODE_FAST, prompt] };
    default:
      throw new Error(`Unknown app ${def.id}`);
  }
}

const SIGN_IN = /not (logged|signed) in|log ?in required|please (log|sign) ?in|open this url to sign in|unauthori[sz]ed|no credentials/i;

async function runCli(def: ProviderDef, model: string, prompt: string): Promise<string> {
  let bin = (await detectClis())[def.id];
  if (bin && def.id === 'opencode') bin = realExe(bin);
  if (!bin) throw Object.assign(new Error(`${def.name} is not installed on this computer. ${def.install}`), { status: 400 });
  // An empty folder: the app has nothing of the user's to read or change while it writes.
  const cwd = await mkdtemp(path.join(os.tmpdir(), 'chithram-ai-'));
  try {
    let plan = cliPlan(def, model, prompt);
    // no real .exe found: a shell can't carry a long multi-line argument, so the request goes in a file
    if (def.id === 'opencode' && /\.(cmd|bat)$/i.test(bin))
      plan = { args: ['run', '--model', model || OPENCODE_FAST, `Read the file ${PROMPT_FILE} in the current folder and do exactly what it asks. Reply only with what it asks for.`], file: true };
    if (plan.file) await writeFile(path.join(cwd, PROMPT_FILE), prompt, 'utf8');
    const isShim = /\.(cmd|bat)$/i.test(bin);
    const quote = (a: string) => (/[\s"&|<>^%]/.test(a) || a === '' ? `"${a.replace(/"/g, '""')}"` : a);
    return await new Promise<string>((resolve, reject) => {
      const child = spawn(isShim ? `"${bin}"` : bin, isShim ? plan.args.map(quote) : plan.args, {
        cwd,
        windowsHide: true,
        shell: isShim, // npm installs .cmd shims on Windows, which need a shell
        env: { ...process.env, NO_COLOR: '1' },
      });
      let out = '';
      let err = '';
      let done = false;
      const finish = (e: Error | null, v = '') => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (e) {
          child.kill();
          reject(e);
        } else resolve(v);
      };
      const timer = setTimeout(() => finish(new Error(`${def.name} took longer than 5 minutes.`)), 300_000);
      child.stdout.on('data', (d) => (out += d));
      child.stderr.on('data', (d) => {
        err = (err + d).slice(-6000);
        // some apps wait for a browser sign-in in headless mode: stop and say so instead of hanging
        if (/open this url to sign in|signing in with/i.test(err)) finish(new Error(`${def.name} is not signed in. Open a terminal and run: ${def.login}`));
      });
      child.on('error', (e) => finish(e));
      child.on('close', (code) => {
        const text = clean(out);
        // some apps exit 0 even on failure, so also look at what they printed
        if (code === 0 && text && !/^\s*error:/im.test(text)) finish(null, text);
        else finish(new Error(cliFailure(def, text, clean(err))));
      });
      if (plan.stdin != null) child.stdin.end(plan.stdin);
      else child.stdin.end();
    });
  } finally {
    rm(cwd, { recursive: true, force: true }).catch(() => {});
  }
}

const clean = (t: string) => t.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').trim();

function cliFailure(def: ProviderDef, out: string, err: string) {
  const all = `${out}\n${err}`.trim();
  if (!all || SIGN_IN.test(all)) return `${def.name} gave no answer. It is probably not signed in: open a terminal and run: ${def.login}`;
  // the app's own one-line error, from its answer first (stderr can hold a stack trace)
  const line = (t: string) => t.split(/\r?\n/).map((l) => l.match(/^\s*error:\s*(.+)/i)?.[1]).find(Boolean);
  return `${def.name} failed: ${(line(out) ?? line(err) ?? all.slice(-400)).trim()}`;
}

/** The first complete JSON object in a model's answer (models sometimes add prose or ``` fences). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const src = fenced ? fenced[1] : text;
  const start = src.indexOf('{');
  if (start < 0) throw new Error('The AI did not answer with a script.');
  let depth = 0;
  let inStr = false;
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (inStr) {
      if (ch === '\\') i++;
      else if (ch === '"') inStr = false;
    } else if (ch === '"') inStr = true;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return JSON.parse(src.slice(start, i + 1));
  }
  throw new Error('The AI answer was cut off before the script ended.');
}

/** Quick check that a provider works: lists models, or for apps, asks for a one-word reply. */
export async function testProvider(id: string): Promise<{ ok: true; models: string[] }> {
  const def = getProvider(id);
  if (!def) throw Object.assign(new Error('Unknown AI provider'), { status: 404 });
  if (def.kind !== 'cli') return { ok: true, models: await listModels(id) };
  const c = getPref<WriterChoice>('writer');
  const answer = await runCli(def, c?.provider === id ? c.model ?? '' : '', 'Reply with exactly the word OK and nothing else. Do not use any tools.');
  if (!/ok/i.test(answer)) throw new Error(`${def.name} answered, but not as expected: ${answer.trim().slice(0, 120)}`);
  return { ok: true, models: [] };
}
