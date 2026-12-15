import React, { useEffect, useState } from 'react';
import { api, type McpInfo } from './api.ts';

const q = (s: string) => (/[\s"]/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s);

/** Settings → Connect your AI: put Chithram's MCP server into Claude Desktop, Claude Code, Cursor or any MCP app. */
export function ConnectAI() {
  const [info, setInfo] = useState<McpInfo | null>(null);
  const [tab, setTab] = useState<string>('claude-desktop');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    api.mcp().then(setInfo).catch(() => {});
  }, []);
  if (!info) return null;

  const { command, args, env } = info.stdio;
  const envFlags = Object.entries(env ?? {}).map(([k, v]) => `-e ${k}=${v} `).join('');
  const claudeCode = `claude mcp add chithram --scope user ${envFlags}-- ${[command, ...args].map(q).join(' ')}`;
  const json = JSON.stringify({ mcpServers: { chithram: { command, args, ...(env ? { env } : {}) } } }, null, 2);

  const copy = (key: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(key);
      setTimeout(() => setCopied(''), 1500);
    });
  };
  const add = async (id: string) => {
    setBusy(true);
    setResult(null);
    try {
      const r = await api.mcpInstall(id);
      setResult({ ok: true, text: `Added. ${r.restart} Changed: ${r.files.join(', ')}` });
      api.mcp().then(setInfo).catch(() => {});
    } catch (e) {
      setResult({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };
  const client = info.clients.find((c) => c.id === tab);
  const vscode = JSON.stringify({ servers: { chithram: { type: 'stdio', command, args, ...(env ? { env } : {}) } } }, null, 2);

  return (
    <section className="key-card connect">
      <div className="key-head">
        <div>
          <h2>Connect your AI</h2>
          <p className="muted small">
            Use Chithram from Claude, ChatGPT's Codex, Antigravity, Cursor, OpenCode or any app that supports MCP. Your AI writes the script with your own plan, and Chithram voices, renders and saves the video on this computer. No API key is needed here.
          </p>
        </div>
        <span className="pill on">MCP</span>
      </div>

      <div className="seg" role="tablist">
        {[...info.clients.slice(0, 1).map((c) => [c.id, c.name]), ['claude-code', 'Claude Code'], ...info.clients.slice(1).map((c) => [c.id, c.name]), ['vscode', 'VS Code'], ['other', 'Other apps']].map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => { setTab(id); setResult(null); }}>
            {label}
          </button>
        ))}
      </div>

      {client && (
        <>
          <p className="muted small">
            Adds Chithram to {client.name}'s MCP settings: <code>{client.files[0]}</code>
            {client.files.length > 1 ? ` (+${client.files.length - 1} more)` : ''}. A backup of the old file is kept next to it.
            {!client.appFound && ` ${client.name} doesn't look installed yet; the file will be created.`}
          </p>
          <div className="key-row">
            <button type="button" className="btn primary" onClick={() => add(client.id)} disabled={busy}>
              {busy ? 'Adding…' : client.added ? `Update in ${client.name}` : `Add to ${client.name}`}
            </button>
            {client.added && <span className="pill on">Added</span>}
          </div>
          {result && <div className={`key-result ${result.ok ? 'ok' : 'bad'} small`}>{result.text}</div>}
        </>
      )}
      {tab === 'vscode' && (
        <>
          <p className="muted small">
            VS Code (GitHub Copilot): Command Palette → <em>MCP: Open User Configuration</em>, and add this:
          </p>
          <Snippet text={vscode} copied={copied === 'vscode'} onCopy={() => copy('vscode', vscode)} />
        </>
      )}
      {tab === 'claude-code' && (
        <>
          <p className="muted small">Run this once in a terminal:</p>
          <Snippet text={claudeCode} copied={copied === 'code'} onCopy={() => copy('code', claudeCode)} />
        </>
      )}
      {tab === 'other' && (
        <>
          <p className="muted small">
            Windsurf, Grok Build, Zed, LM Studio and most other apps take this in their MCP settings. Apps that take a URL can use <code>{info.httpUrl}</code> while Chithram is open.
          </p>
          <Snippet text={json} copied={copied === 'json'} onCopy={() => copy('json', json)} />
        </>
      )}

      <div className="connect-tip small">
        <strong>HeyGen through your AI.</strong> If your AI app has the HeyGen connector, ask it to make the narration or avatar clips there and pass them to Chithram. Then you don't need a HeyGen key in Chithram. Try: <em>"Make a 40-second UGC reel about saving money. Use my HeyGen avatar for each scene, then render it with Chithram."</em>
      </div>
    </section>
  );
}

function Snippet({ text, copied, onCopy }: { text: string; copied: boolean; onCopy: () => void }) {
  return (
    <div className="snippet">
      <pre>{text}</pre>
      <button type="button" className="btn ghost sm" onClick={onCopy}>
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}
