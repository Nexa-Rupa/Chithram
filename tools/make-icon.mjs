// Renders the app icon (build/resources/icon.png, 1024x1024) with Electron. Usage: electron tools/make-icon.mjs
import { app, BrowserWindow } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

const GRAD = `<stop offset="0" stop-color="#FF8A3D"/><stop offset="0.5" stop-color="#E8487A"/><stop offset="1" stop-color="#4B3FD8"/>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" style="display:block;width:100vw;height:100vh" viewBox="0 0 1024 1024">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">${GRAD}</linearGradient></defs>
  <rect x="64" y="64" width="896" height="896" rx="220" fill="url(#g)"/>
  <circle cx="512" cy="512" r="210" fill="#FDFBF7"/>
  <path d="M470 420 L620 512 L470 604 Z" fill="#17142A"/>
</svg>`;
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 1024, height: 1024, useContentSize: true, show: false, transparent: true, frame: false, webPreferences: { offscreen: true } });
  await w.loadURL('data:text/html,' + encodeURIComponent(`<html><body style="margin:0;overflow:hidden;background:transparent">${svg}</body></html>`));
  await new Promise((r) => setTimeout(r, 400));
  const full = await w.webContents.capturePage();
  const { width, height } = full.getSize();
  const side = Math.min(width, height);
  const img = full.crop({ x: Math.floor((width - side) / 2), y: Math.floor((height - side) / 2), width: side, height: side });
  const out = path.resolve('build/resources/icon.png');
  fs.writeFileSync(out, img.resize({ width: 1024, height: 1024 }).toPNG());
  console.log('wrote', out);
  app.quit();
});
