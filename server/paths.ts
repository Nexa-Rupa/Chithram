import os from 'node:os';
import path from 'node:path';

// Where the app's files live, and where the user's data lives.
// Dev: everything sits in the repo (data/). Desktop app: data goes to the OS
// per-user folder, the same one Electron's app.getPath('userData') returns.
export const APP_ROOT = process.env.CHITHRAM_APP_ROOT || path.resolve(import.meta.dirname, '..');

/** Electron's userData folder for "Chithram", computed without Electron (the MCP bridge runs as plain Node). */
export function userDataDir(name = 'Chithram') {
  if (process.platform === 'win32') return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), name);
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', name);
  return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), name);
}

export const DATA_DIR = process.env.CHITHRAM_DATA_DIR || path.join(APP_ROOT, 'data');
export const PORT = Number(process.env.CHITHRAM_API_PORT || 4400);
export const API_BASE = `http://127.0.0.1:${PORT}`;
