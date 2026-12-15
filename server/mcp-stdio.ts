// stdio MCP entry, launched by AI apps (Claude Desktop, Claude Code, Cursor...).
// stdout carries the MCP protocol, so every log goes to stderr.
import os from 'node:os';
import path from 'node:path';

for (const k of ['log', 'info', 'warn', 'debug'] as const) console[k] = (...a: unknown[]) => process.stderr.write(a.map(String).join(' ') + '\n');

// Installed app (run by the Chithram executable with ELECTRON_RUN_AS_NODE=1): use the app's data folder,
// the same one the app window uses. A source checkout keeps using ./data.
const installed = /[\\/]resources[\\/]app[\\/]/.test(import.meta.dirname);
if (process.versions.electron && installed && !process.env.CHITHRAM_DATA_DIR) {
  const home = os.homedir();
  const ud =
    process.platform === 'win32' ? path.join(process.env.APPDATA || path.join(home, 'AppData', 'Roaming'), 'Chithram')
    : process.platform === 'darwin' ? path.join(home, 'Library', 'Application Support', 'Chithram')
    : path.join(process.env.XDG_CONFIG_HOME || path.join(home, '.config'), 'Chithram');
  process.env.CHITHRAM_DATA_DIR = path.join(ud, 'data');
}

const { API_BASE } = await import('./paths.ts');
const { createMcpServer } = await import('./mcp.ts');
const { StdioServerTransport } = await import('@modelcontextprotocol/sdk/server/stdio.js');

async function alive() {
  try {
    const r = await fetch(`${API_BASE}/api/meta`, { signal: AbortSignal.timeout(1500) });
    return r.ok && (await r.json()).app === 'chithram';
  } catch {
    return false;
  }
}

// Use the running Chithram app if there is one; otherwise run Chithram right here.
if (!(await alive())) {
  const { startServer } = await import('./index.ts');
  await startServer();
}
await createMcpServer(API_BASE).connect(new StdioServerTransport());
