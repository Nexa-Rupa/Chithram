import React, { useEffect, useMemo, useState } from 'react';
import { api, type AiProvider, type AiView } from './api.ts';

const GROUPS: { id: AiProvider['group']; title: string; hint: string }[] = [
  { id: 'subscription', title: 'Use your plan', hint: 'An AI app signed in on this computer. Uses your own plan, with no API key.' },
  { id: 'key', title: 'API key', hint: 'Pay per use with your own key. Some have free tiers.' },
  { id: 'local', title: 'Free on this PC', hint: 'A model running on this computer. Free and private.' },
];

/** Pick which AI writes scripts inside Chithram (optional: AI apps connected over MCP write their own). */
export function AiWriter({ onChange }: { onChange: () => void }) {
  const [view, setView] = useState<AiView | null>(null);
  const [pick, setPick] = useState('');
  const [model, setModel] = useState('');
  const [models, setModels] = useState<string[]>([]);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState<'' | 'models' | 'test' | 'save' | 'key'>('');
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const load = (fresh = false) =>
    api.ai(fresh).then((v) => {
      setView(v);
      setPick((p) => p || v.writer?.provider || 'openrouter');
      setModel((m) => m || v.writer?.model || '');
    });
  useEffect(() => {
    load().catch((e) => setResult({ ok: false, text: e.message }));
  }, []);

  const def = useMemo(() => view?.providers.find((p) => p.id === pick), [view, pick]);
  useEffect(() => {
    setModels(def?.models ?? []);
    setResult(null);
    if (view?.writer?.provider !== pick) setModel(def?.models[0] ?? '');
    // key and local providers: load the live model list when it can work
    if (def && def.kind !== 'cli' && (def.hasKey || def.group === 'local')) refreshModels(def.id, true);
  }, [pick, view?.providers.length]);

  async function refreshModels(id = pick, quiet = false) {
    setBusy('models');
    try {
      const { models } = await api.aiModels(id);
      setModels(models);
      if (!quiet) setResult({ ok: true, text: `Connected. ${models.length} models available.` });
      setModel((m) => (m && models.includes(m) ? m : models.find((x) => /opus-5-5|gpt-5|gemini-2\.5-flash|claude|llama|qwen/.test(x)) ?? models[0] ?? m));
    } catch (e) {
      if (!quiet) setResult({ ok: false, text: (e as Error).message });
    } finally {
      setBusy('');
    }
  }

  async function saveKey() {
    if (!def?.key || !key.trim()) return;
    setBusy('key');
    setResult(null);
    try {
      await api.saveKey(def.key, key);
      setKey('');
      await load();
      setBusy('');
      await refreshModels(def.id);
    } catch (e) {
      setResult({ ok: false, text: (e as Error).message });
      setBusy('');
    }
  }

  async function test() {
    setBusy('test');
    setResult(null);
    try {
      await api.aiTest(pick);
      setResult({ ok: true, text: `${def?.name} works.` });
    } catch (e) {
      setResult({ ok: false, text: (e as Error).message });
    } finally {
      setBusy('');
    }
  }

  async function terminal(action: 'login' | 'update') {
    try {
      const r = await api.aiTerminal(pick, action);
      setResult({ ok: true, text: `A terminal window opened running "${r.command}". Finish there (sign in in the browser if it asks), close it, then press Test.` });
    } catch (e) {
      setResult({ ok: false, text: (e as Error).message });
    }
  }

  async function use() {
    setBusy('save');
    try {
      // a CLI must answer before it becomes the writer, so scripts never fall back silently
      if (def?.kind === 'cli') {
        setBusy('test');
        await api.aiTest(pick);
        setBusy('save');
      }
      await api.aiWriter(pick, model);
      await load();
      onChange();
      setResult({ ok: true, text: `Chithram will write scripts with ${def?.name}${model ? ` (${model})` : ''}.` });
    } catch (e) {
      setResult({ ok: false, text: (e as Error).message });
    } finally {
      setBusy('');
    }
  }

  async function stop() {
    setBusy('save');
    await api.aiWriter('', '').catch(() => {});
    await load();
    onChange();
    setResult(null);
    setBusy('');
  }

  const failed = result && !result.ok ? result.text : '';
  const needsUpdate = /update|latest version|upgrade/i.test(failed);
  const needsLogin = /sign(ed)? in|log ?in|auth/i.test(failed);
  const npmTool = !!def?.install?.startsWith('npm install -g');
  const active = view?.writer;
  const ready = def ? (def.kind === 'cli' ? def.installed : def.group === 'local' ? true : def.hasKey) : false;
  const isActive = active?.provider === pick && (active.model || '') === (model || '');

  return (
    <section className="key-card">
      <div className="key-head">
        <div>
          <h2>AI script writer</h2>
          <p className="muted small">
            Optional. Lets Chithram write scripts by itself, in any language. Not needed when your AI app makes the video through Connect your AI. Without one, Chithram starts from a basic English template.
          </p>
        </div>
        <span className={`pill ${active ? 'on' : ''}`}>{active ? active.label : 'Template only'}</span>
      </div>

      <div className="ai-groups">
        {GROUPS.map((g) => (
          <div key={g.id} className="ai-group">
            <div className="small strong">{g.title}</div>
            <div className="ai-chips">
              {view?.providers
                .filter((p) => p.group === g.id)
                .map((p) => (
                  <button key={p.id} type="button" className={`ai-chip ${pick === p.id ? 'on' : ''}`} onClick={() => setPick(p.id)} title={p.plan}>
                    {p.name}
                    {(p.kind === 'cli' ? p.installed : p.hasKey) && <span className="ai-dot" aria-label="ready" />}
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>

      {def && (
        <div className="ai-detail">
          <p className="muted small" style={{ margin: 0 }}>
            <strong>{def.name}</strong>: {def.plan}. {GROUPS.find((g) => g.id === def.group)?.hint}
          </p>

          {def.kind === 'cli' && !def.installed && (
            <div className="notice small" style={{ margin: 0 }}>
              Not found on this computer. {npmTool ? <>Press Install (it runs <code>{def.install}</code> in a terminal window)</> : <>Install it: {def.install}</>}, then sign in and press Check again.
            </div>
          )}
          {def.kind === 'cli' && def.installed && (
            <p className="muted small" style={{ margin: 0 }}>
              Installed. Press Test. If it isn't signed in yet, press Sign in and finish in the window that opens. Chithram runs it in an empty folder, so it can't see your files.
            </p>
          )}
          {def.kind === 'cli' && (def.installed || npmTool) && (
            <div className="key-row" style={{ marginTop: 0 }}>
              {def.installed && (
                <button type="button" className={`btn ${needsLogin ? 'primary' : 'ghost'} sm`} onClick={() => terminal('login')}>
                  Sign in
                </button>
              )}
              {npmTool && (
                <button type="button" className={`btn ${needsUpdate || !def.installed ? 'primary' : 'ghost'} sm`} onClick={() => terminal('update')}>
                  {def.installed ? 'Update' : 'Install'}
                </button>
              )}
            </div>
          )}

          {def.key && (
            <div className="key-form">
              <div className="key-input">
                <input type="password" autoComplete="off" spellCheck={false} placeholder={def.hasKey ? 'Key saved. Paste a new one to replace it.' : `Paste your ${def.name} key`} value={key} onChange={(e) => setKey(e.target.value)} />
              </div>
              <button type="button" className="btn ghost" disabled={!key.trim() || !!busy} onClick={saveKey}>
                {busy === 'key' ? 'Saving…' : 'Save key'}
              </button>
            </div>
          )}

          {def.kind !== 'cli' && (
            <div className="key-form">
              <select className="full-select" value={model} onChange={(e) => setModel(e.target.value)} disabled={!models.length}>
                {!models.length && <option value="">{def.group === 'local' ? `Start ${def.name}, then press Check` : def.hasKey ? 'Press Check to load models' : 'Add a key to see models'}</option>}
                {models.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </div>
          )}
          {def.kind === 'cli' && (
            <div className="key-form">
              <input placeholder={def.id === 'opencode' ? 'Model (empty = fast free DeepSeek Flash)' : "Model (optional, the app's default if empty)"} value={model} onChange={(e) => setModel(e.target.value)} />
            </div>
          )}

          <div className="key-row">
            {def.kind === 'cli' ? (
              <button type="button" className="btn ghost sm" disabled={!!busy} onClick={() => (def.installed ? test() : load(true))}>
                {busy === 'test' ? 'Asking… (up to a minute)' : def.installed ? 'Test' : 'Check again'}
              </button>
            ) : (
              <button type="button" className="btn ghost sm" disabled={!!busy || !ready} onClick={() => refreshModels()}>
                {busy === 'models' ? 'Checking…' : 'Check'}
              </button>
            )}
            {(def.keyUrl || def.docs) && (
              <a className="link small" href={def.keyUrl ?? def.docs ?? '#'} target="_blank" rel="noreferrer">
                {def.keyUrl ? 'Get a key' : 'Docs'}
              </a>
            )}
            <div className="key-actions">
              {active && (
                <button type="button" className="btn ghost sm danger" disabled={!!busy} onClick={stop}>
                  Use template only
                </button>
              )}
              <button type="button" className="btn primary sm" disabled={!!busy || !ready || isActive || (def.kind !== 'cli' && !model)} onClick={use}>
                {isActive ? 'In use' : 'Use for scripts'}
              </button>
            </div>
          </div>
        </div>
      )}

      {result && <div className={`key-result ${result.ok ? 'ok' : 'bad'} small`}>{result.text}</div>}
      <p className="muted small">Claude Pro or Max? Connect Claude Desktop or Claude Code above instead: Claude then writes the script with your plan and sends it to Chithram.</p>
    </section>
  );
}
