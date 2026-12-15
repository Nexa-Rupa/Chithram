// Chithram desktop app: starts the local studio (API + renderer) and shows it in a window.
// Everything runs on this computer. AI apps connect through MCP (see Settings → Connect your AI).
import { app, BrowserWindow, Menu, dialog, shell } from 'electron';
import path from 'node:path';

const PORT = Number(process.env.CHITHRAM_API_PORT || 4400);
const URL_BASE = `http://127.0.0.1:${PORT}`;

// Packaged: user data lives in the OS per-user folder (same path the MCP bridge computes).
app.setName('Chithram');
app.setPath('userData', path.join(app.getPath('appData'), 'Chithram'));
process.env.CHITHRAM_APP_ROOT ??= app.getAppPath();
if (app.isPackaged) process.env.CHITHRAM_DATA_DIR ??= path.join(app.getPath('userData'), 'data');

async function alive() {
  try {
    const r = await fetch(`${URL_BASE}/api/meta`, { signal: AbortSignal.timeout(1500) });
    return r.ok && ((await r.json()) as { app?: string }).app === 'chithram';
  } catch {
    return false;
  }
}

let win: BrowserWindow | null = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 960,
    minHeight: 640,
    title: 'Chithram',
    backgroundColor: '#FBF8F3',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  // Links to other sites open in the user's browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(URL_BASE)) {
      e.preventDefault();
      if (/^https?:/i.test(url)) shell.openExternal(url);
    }
  });
  win.loadURL(URL_BASE + '/');
  win.on('closed', () => (win = null));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        ...(process.platform === 'darwin' ? [{ role: 'appMenu' as const }] : []),
        { role: 'fileMenu' },
        { role: 'editMenu' },
        { role: 'viewMenu' },
        { role: 'windowMenu' },
        {
          role: 'help',
          submenu: [
            { label: 'Open data folder', click: () => shell.openPath(process.env.CHITHRAM_DATA_DIR || path.join(app.getAppPath(), 'data')) },
          ],
        },
      ]),
    );
    // An AI app may already have started Chithram through MCP; then just show it.
    if (!(await alive())) {
      try {
        const { startServer } = await import('../server/index.ts');
        await startServer(PORT);
      } catch (e) {
        dialog.showErrorBox('Chithram could not start', `${(e as Error).message}\n\nIs another program using port ${PORT}?`);
        app.quit();
        return;
      }
    }
    createWindow();
    app.on('activate', () => {
      if (!BrowserWindow.getAllWindows().length) createWindow();
    });
  });

  // Renders keep going in the background only while the app is open.
  app.on('window-all-closed', () => app.quit());
}
