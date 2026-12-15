import React, { useEffect, useState } from 'react';
import { api, type KeyName, type KeyStatus } from './api.ts';
import { ConnectAI } from './ConnectAI.tsx';

const KEYS: { name: KeyName; title: string; powers: string; where: string; whereUrl: string; placeholder: string }[] = [
  {
    name: 'heygen',
    title: 'HeyGen',
    powers: 'Premium narration voices (your studio voices and the HeyGen library, with word timing for captions) and HeyGen avatars for UGC reels. Optional if your AI app has the HeyGen connector.',
    where: 'platform.heygen.com → API keys',
    whereUrl: 'https://platform.heygen.com/api-keys',
    placeholder: 'Paste your HeyGen API key',
  },
  {
    name: 'sarvam',
    title: 'Sarvam',
    powers: 'Natural Indian voices (Bulbul) in Telugu, Hindi, Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi, Odia and Indian English.',
    where: 'dashboard.sarvam.ai → API keys',
    whereUrl: 'https://dashboard.sarvam.ai/',
    placeholder: 'Paste your Sarvam API subscription key',
  },
  {
    name: 'elevenlabs',
    title: 'ElevenLabs',
    powers: 'Very natural voices: your own and cloned voices plus the ElevenLabs community library, with word timing for captions.',
    where: 'elevenlabs.io → Developers → API keys',
    whereUrl: 'https://elevenlabs.io/app/developers/api-keys',
    placeholder: 'Paste your ElevenLabs API key',
  },
];

export function Settings({ onChange }: { onChange: () => void }) {
  const [status, setStatus] = useState<Record<KeyName, KeyStatus> | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    api.settings().then(setStatus).catch((e) => setErr(e.message));
  }, []);

  return (
    <div className="page narrow">
      <p className="eyebrow">Workspace</p>
      <h1 className="h1-sm">Settings</h1>
      <p className="lede" style={{ marginBottom: 8 }}>
        Chithram is free and runs on this computer. Connect your AI app, and add keys only for the voice services you want: each provider bills its usage directly to you.
      </p>
      {err && <div className="error">{err}</div>}
      <div className="settings">
        <section className="key-card">
          <div className="key-head">
            <div>
              <h2>This computer</h2>
              <p className="muted small">The video engine, natural voices and caption timing that Chithram downloads once.</p>
            </div>
            <a className="btn ghost sm" href="#/setup">Open setup</a>
          </div>
        </section>
        <ConnectAI />
        <section className="key-card">
          <div className="key-head">
            <div>
              <h2>Script writer</h2>
              <p className="muted small">Pick which AI writes scripts when you use the Create page: your signed-in AI app, an API key, or a free model on this PC.</p>
            </div>
            <a className="btn ghost sm" href="#/writer" onClick={onChange}>Open</a>
          </div>
        </section>
        {KEYS.map((k) => (
          <KeyCard
            key={k.name}
            def={k}
            status={status?.[k.name] ?? null}
            onSaved={(s) => {
              setStatus((old) => (old ? { ...old, [k.name]: s } : old));
              onChange();
            }}
          />
        ))}
      </div>
      <p className="muted small security">
        Keys are encrypted and stored only on this computer. After saving, only the last 4 characters are shown. Chithram only accepts connections from this computer.
      </p>
    </div>
  );
}

function KeyCard({ def, status, onSaved }: { def: (typeof KEYS)[number]; status: KeyStatus | null; onSaved: (s: KeyStatus) => void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState<'' | 'save' | 'test' | 'remove'>('');
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const isSet = !!status?.set;
  const open = editing || !isSet;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!value.trim()) return;
    setBusy('save');
    setResult(null);
    try {
      const s = await api.saveKey(def.name, value);
      onSaved(s);
      setValue('');
      setEditing(false);
      // test straight away so people know it works
      const t = await api.testKey(def.name);
      setResult(t.ok ? { ok: true, text: 'Saved and connected.' } : { ok: false, text: `Saved, but the test failed: ${t.error}` });
    } catch (e) {
      setResult({ ok: false, text: (e as Error).message });
    } finally {
      setBusy('');
    }
  }
  async function test() {
    setBusy('test');
    setResult(null);
    const t = await api.testKey(def.name).catch((e) => ({ ok: false, error: (e as Error).message }));
    setResult(t.ok ? { ok: true, text: 'Connected.' } : { ok: false, text: t.error ?? 'Test failed' });
    setBusy('');
  }
  async function remove() {
    if (!confirm(`Remove the ${def.title} key from this workspace?`)) return;
    setBusy('remove');
    setResult(null);
    try {
      onSaved(await api.saveKey(def.name, ''));
      setResult(null);
    } catch (e) {
      setResult({ ok: false, text: (e as Error).message });
    } finally {
      setBusy('');
    }
  }

  return (
    <section className="key-card">
      <div className="key-head">
        <div>
          <h2>{def.title}</h2>
          <p className="muted small">{def.powers}</p>
        </div>
        <span className={`pill ${!isSet ? '' : result?.ok === false ? 'bad' : result?.ok ? 'on' : 'saved'}`}>
          {!isSet ? 'Not connected' : result?.ok === false ? 'Not working' : result?.ok ? 'Connected' : 'Key saved'}
        </span>
      </div>

      {isSet && !editing && (
        <div className="key-row">
          <code className="key-mask">•••• •••• {status?.last4}</code>
          <span className="muted small">{status?.savedAt ? `Saved ${new Date(status.savedAt).toLocaleDateString()}` : ''}</span>
          <div className="key-actions">
            <button type="button" className="btn ghost sm" onClick={test} disabled={!!busy}>
              {busy === 'test' ? 'Testing…' : 'Test'}
            </button>
            <button type="button" className="btn ghost sm" onClick={() => setEditing(true)} disabled={!!busy}>
              Replace
            </button>
            <button type="button" className="btn ghost sm danger" onClick={remove} disabled={!!busy}>
              Remove
            </button>
          </div>
        </div>
      )}

      {open && (
        <form className="key-form" onSubmit={save}>
          <div className="key-input">
            <input type={show ? 'text' : 'password'} autoComplete="off" spellCheck={false} placeholder={def.placeholder} value={value} onChange={(e) => setValue(e.target.value)} />
            <button type="button" className="key-eye small" onClick={() => setShow((s) => !s)}>
              {show ? 'Hide' : 'Show'}
            </button>
          </div>
          <button className="btn primary" disabled={!value.trim() || !!busy}>
            {busy === 'save' ? 'Saving…' : 'Save key'}
          </button>
          {editing && (
            <button type="button" className="btn ghost" onClick={() => { setEditing(false); setValue(''); }}>
              Cancel
            </button>
          )}
        </form>
      )}

      {result && <div className={`key-result ${result.ok ? 'ok' : 'bad'} small`}>{result.text}</div>}
      <p className="muted small">
        Get a key: <a className="link" href={def.whereUrl} target="_blank" rel="noreferrer">{def.where}</a>
      </p>
    </section>
  );
}
