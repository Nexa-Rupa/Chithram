import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DATA_DIR } from './paths.ts';

// Bring-your-own-key: users enter their own provider keys in the dashboard.
// Chithram never falls back to a platform key. Keys are encrypted at rest
// (AES-256-GCM) and never sent back to the browser — only the last 4 characters.

export type SecretName = 'heygen' | 'sarvam' | 'elevenlabs' | 'anthropic' | 'openai' | 'google' | 'openrouter' | 'groq' | 'deepseek';

const DATA = DATA_DIR;
const FILE = path.join(DATA, 'settings.json');
const KEY_FILE = path.join(DATA, 'secret.key');

interface Stored {
  prefs?: Record<string, unknown>;
  secrets: Partial<Record<SecretName, { iv: string; tag: string; data: string; last4: string; savedAt: number }>>;
}

function masterKey(): Buffer {
  // CHITHRAM_SECRET (any string) wins, so the key can live outside the data folder in production.
  if (process.env.CHITHRAM_SECRET) return crypto.createHash('sha256').update(process.env.CHITHRAM_SECRET).digest();
  fs.mkdirSync(DATA, { recursive: true });
  if (!fs.existsSync(KEY_FILE)) fs.writeFileSync(KEY_FILE, crypto.randomBytes(32).toString('base64'), { mode: 0o600 });
  return Buffer.from(fs.readFileSync(KEY_FILE, 'utf8').trim(), 'base64');
}

let stored: Stored = { secrets: {} };
try {
  if (fs.existsSync(FILE)) stored = JSON.parse(fs.readFileSync(FILE, 'utf8'));
} catch {
  stored = { secrets: {} };
}
const plain = new Map<SecretName, string>();

function decrypt(name: SecretName): string | null {
  const s = stored.secrets[name];
  if (!s) return null;
  try {
    const d = crypto.createDecipheriv('aes-256-gcm', masterKey(), Buffer.from(s.iv, 'base64'));
    d.setAuthTag(Buffer.from(s.tag, 'base64'));
    return Buffer.concat([d.update(Buffer.from(s.data, 'base64')), d.final()]).toString('utf8');
  } catch {
    return null; // master key changed: treat as not set
  }
}

/** The user's own key, or '' when they haven't added one. */
export function getSecret(name: SecretName): string {
  if (!plain.has(name)) plain.set(name, decrypt(name) ?? '');
  return plain.get(name) || '';
}

export function setSecret(name: SecretName, value: string | null) {
  const v = value?.trim() ?? '';
  if (!v) {
    delete stored.secrets[name];
  } else {
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', masterKey(), iv);
    const data = Buffer.concat([c.update(v, 'utf8'), c.final()]);
    stored.secrets[name] = { iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64'), last4: v.slice(-4), savedAt: Date.now() };
  }
  plain.set(name, v);
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(stored, null, 1), { mode: 0o600 });
}

/** Safe-to-show status for the dashboard. */
export function secretStatus(name: SecretName) {
  const s = stored.secrets[name];
  if (s && getSecret(name)) return { set: true, last4: s.last4, savedAt: s.savedAt };
  return { set: false, last4: null, savedAt: null };
}

/** Plain (non-secret) preferences, e.g. which AI writes scripts. */
export function getPref<T>(name: string): T | undefined {
  return stored.prefs?.[name] as T | undefined;
}

export function setPref(name: string, value: unknown) {
  stored.prefs = { ...stored.prefs, [name]: value };
  if (value === undefined || value === null) delete stored.prefs[name];
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(stored, null, 1), { mode: 0o600 });
}
