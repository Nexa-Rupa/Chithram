import React, { useEffect, useRef, useState } from 'react';
import { api, type SetupStatus } from './api.ts';

/** First-run setup: shows what Chithram downloads once, and installs it with one click. */
export function Setup({ onDone, firstRun }: { onDone: () => void; firstRun?: boolean }) {
  const [s, setS] = useState<SetupStatus | null>(null);
  const [err, setErr] = useState('');
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const refresh = () => api.setup().then(setS).catch((e) => setErr(e.message));
  useEffect(() => {
    refresh();
    timer.current = setInterval(refresh, 1000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  const busy = s?.components.some((c) => c.state === 'installing');
  const missing = s?.components.filter((c) => c.state !== 'installed') ?? [];
  const starting = useRef(false);
  const install = (id: string) => {
    starting.current = true;
    return api
      .installComponent(id)
      .then(setS)
      .catch((e) => setErr(e.message))
      .finally(() => (starting.current = false));
  };
  // one at a time keeps the downloads fast and the progress readable
  const [queue, setQueue] = useState<string[]>([]);
  useEffect(() => {
    if (!s || busy || starting.current || !queue.length) return;
    const [next, ...rest] = queue;
    setQueue(rest);
    const c = s.components.find((x) => x.id === next);
    if (c && c.state !== 'installed') install(next);
  }, [s, busy, queue]);
  const installAll = (ids: string[]) => setQueue(ids);
  const recommended = missing.filter((c) => c.id !== 'captions-multi').map((c) => c.id);

  return (
    <div className="page narrow">
      <p className="eyebrow">{firstRun ? 'Welcome to Chithram' : 'Workspace'}</p>
      <h1 className="h1-sm">Set up this computer</h1>
      <p className="lede" style={{ marginBottom: 8 }}>
        Chithram makes videos entirely on this computer. A few free parts download once. They're stored in Chithram's data folder and never leave this PC.
      </p>
      {err && <div className="error">{err}</div>}

      <div className="setup-actions">
        <button className="btn primary" disabled={!s || !recommended.length || busy || queue.length > 0} onClick={() => installAll(recommended)}>
          {recommended.length ? (busy || queue.length ? 'Installing…' : 'Install recommended') : 'All set'}
        </button>
        {s?.ready ? (
          <button className="btn ghost" onClick={onDone}>
            {firstRun ? 'Start making videos' : 'Done'}
          </button>
        ) : (
          firstRun && (
            <button className="btn ghost" onClick={onDone} title="Parts download automatically the first time a video needs them.">
              Skip for now
            </button>
          )
        )}
      </div>

      <div className="settings">
        {s?.components.map((c) => (
          <section className="key-card" key={c.id}>
            <div className="key-head">
              <div>
                <h2>
                  {c.name} {c.required && <span className="pill saved">Required</span>}
                </h2>
                <p className="muted small">{c.about}</p>
              </div>
              <span className={`pill ${c.state === 'installed' ? 'on' : c.state === 'error' ? 'bad' : ''}`}>
                {c.state === 'installed' ? 'Installed' : c.state === 'installing' ? 'Installing' : c.state === 'error' ? 'Failed' : 'Not installed'}
              </span>
            </div>
            {c.state === 'installing' && (
              <div className="setup-progress">
                <div className="setup-bar">
                  <div style={{ width: `${pct(c.message)}%` }} data-indeterminate={pct(c.message) ? undefined : '1'} />
                </div>
                <span className="small muted">{c.message}</span>
              </div>
            )}
            {c.error && <div className="key-result bad small">{c.error}</div>}
            {c.state !== 'installed' && c.state !== 'installing' && (
              <div className="key-row">
                <span className="muted small">Download {c.size}</span>
                <div className="key-actions">
                  <button className="btn ghost sm" disabled={busy || queue.length > 0} onClick={() => install(c.id)}>
                    {c.state === 'error' ? 'Try again' : 'Install'}
                  </button>
                </div>
              </div>
            )}
          </section>
        ))}
        {s && (
          <section className="key-card">
            <div className="key-head">
              <div>
                <h2>Already included</h2>
                <p className="muted small">{s.included.join(' · ')}</p>
              </div>
              <span className="pill on">Installed</span>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function pct(msg: string | null) {
  const m = msg?.match(/(\d+)%/);
  return m ? Number(m[1]) : 0;
}
