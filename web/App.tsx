import React, { useEffect, useMemo, useState } from 'react';
import { CAPTION_STYLES, STYLES, STYLE_FIELDS, type AvatarRef, type CaptionStyle, type CastId, type Project, type Scene, type StyleId, type VoiceRef } from '../shared/types.ts';
const defaultFormat = (s: StyleId) => STYLES.find((x) => x.id === s)?.format ?? '16:9';
import { api, type Meta } from './api.ts';
import { VoiceButton } from './VoicePicker.tsx';
import { PresenterField } from './AvatarPicker.tsx';
import { Settings } from './Settings.tsx';
import { Setup } from './Setup.tsx';

const DEFAULT_VOICE: VoiceRef = { provider: 'local', id: 'Microsoft Zira Desktop', name: 'Zira' };

// ---------- routing (hash) ----------
function useRoute() {
  const [hash, setHash] = useState(location.hash || '#/');
  useEffect(() => {
    const f = () => setHash(location.hash || '#/');
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return hash.slice(1);
}
const go = (to: string) => (location.hash = to);

// ---------- catalogue ----------
// Ready engines come from the API; the rest are the studio's existing pipelines, not yet wired in.
const COMING: { name: string; tagline: string; tint: string }[] = [
];

const LENGTHS = [
  { s: 30, label: '30 sec' },
  { s: 60, label: '1 min' },
  { s: 120, label: '2 min' },
  { s: 240, label: '4 min' },
];

// ---------- shell ----------
export function App() {
  const route = useRoute();
  const [meta, setMeta] = useState<Meta | null>(null);
  useEffect(() => {
    // The API can start a moment after the web server: retry a few times.
    let tries = 0;
    let t: ReturnType<typeof setTimeout>;
    const load = () =>
      api.meta().then(setMeta).catch(() => {
        if (++tries < 15) t = setTimeout(load, 1000);
        else setMeta({ styles: [], claude: false, writer: null, heygen: false, sarvam: false, elevenlabs: false, localVoices: false });
      });
    load();
    return () => clearTimeout(t);
  }, []);
  // First launch: if the video engine isn't downloaded yet, show setup once.
  useEffect(() => {
    if (localStorage.getItem('chithram.setupSeen')) return;
    api
      .setup()
      .then((s) => {
        if (!s.ready && !location.hash.startsWith('#/setup')) location.hash = '#/setup?first=1';
        else if (s.ready) localStorage.setItem('chithram.setupSeen', '1');
      })
      .catch(() => {});
  }, []);

  let page: React.ReactNode;
  if (route.startsWith('/p/')) page = <Editor id={route.slice(3)} meta={meta} />;
  else if (route.startsWith('/new')) page = <Create meta={meta} initialStyle={(new URLSearchParams(route.split('?')[1]).get('style') as StyleId) || 'whiteboard'} initialTopic={new URLSearchParams(route.split('?')[1]).get('topic') || ''} />;
  else if (route.startsWith('/projects')) page = <Projects />;
  else if (route.startsWith('/setup'))
    page = (
      <Setup
        firstRun={route.includes('first=1')}
        onDone={() => {
          localStorage.setItem('chithram.setupSeen', '1');
          location.hash = route.includes('first=1') ? '#/' : '#/settings';
        }}
      />
    );
  else if (route.startsWith('/settings')) page = <Settings onChange={() => api.meta().then(setMeta).catch(() => {})} />;
  else page = <Home meta={meta} />;

  const nav = [
    { to: '/', label: 'Home', active: route === '/' },
    { to: '/new', label: 'Create', active: route.startsWith('/new') },
    { to: '/projects', label: 'Projects', active: route.startsWith('/projects') || route.startsWith('/p/') },
    { to: '/settings', label: 'Settings', active: route.startsWith('/settings') },
  ];
  const premium = [meta?.heygen && 'HeyGen', meta?.sarvam && 'Sarvam', meta?.elevenlabs && 'ElevenLabs'].filter(Boolean) as string[];
  return (
    <div className="shell">
      <aside className="side">
        <a className="brand" href="#/">
          <img className="brand-mark" src="/logo-mark.svg" alt="" />
          <span>Chithram</span>
        </a>
        <nav>
          {nav.map((n) => (
            <a key={n.to} href={`#${n.to}`} className={n.active ? 'active' : ''}>
              {n.label}
            </a>
          ))}
        </nav>
        <div className="side-foot">
          <div className="engine">
            <div className="engine-dot" data-on={meta?.claude ? '1' : '0'} />
            <div>
              <div className="small strong">Scripts</div>
              <div className="small muted">{meta?.writer ?? <a className="link" href="#/settings">Your AI app, or pick a writer</a>}</div>
            </div>
          </div>
          <div className="engine">
            <div className="engine-dot" data-on={premium.length ? '1' : '0'} />
            <div>
              <div className="small strong">Voices</div>
              <div className="small muted">{premium.length ? [...premium, 'basic'].join(' + ') : <a className="link" href="#/settings">Add a voice key</a>}</div>
            </div>
          </div>
        </div>
      </aside>
      <main className="main">{page}</main>
    </div>
  );
}

// ---------- home ----------
function Home({ meta }: { meta: Meta | null }) {
  const [topic, setTopic] = useState('');
  const [style, setStyle] = useState<StyleId>('whiteboard');
  const [recent, setRecent] = useState<Project[]>([]);
  useEffect(() => {
    api.list().then((l) => setRecent(l.slice(0, 4))).catch(() => {});
  }, []);
  const ready = meta?.styles ?? [];
  return (
    <div className="page">
      <section className="hero">
        <div className="hero-glow" aria-hidden />
        <p className="eyebrow">AI video studio</p>
        <h1>What do you want to teach today?</h1>
        <p className="lede">Type a topic, pick a style, and Chithram writes the script, records the voice and draws the video.</p>
        <form
          className="prompt"
          onSubmit={(e) => {
            e.preventDefault();
            go(`/new?style=${style}&topic=${encodeURIComponent(topic)}`);
          }}
        >
          <textarea value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. How does UPI move money between two banks?" rows={2} />
          <div className="prompt-row">
            <div className="chips">
              {ready.map((s) => (
                <button type="button" key={s.id} className={`chip ${style === s.id ? 'on' : ''}`} onClick={() => setStyle(s.id)}>
                  {s.name}
                </button>
              ))}
            </div>
            <button className="btn primary" disabled={!topic.trim()}>
              Start
            </button>
          </div>
        </form>
      </section>

      <section>
        <div className="section-head">
          <h2>Styles</h2>
          <span className="muted small">{ready.length} ready{COMING.length ? ` · ${COMING.length} coming` : ''}</span>
        </div>
        <div className="styles">
          {ready.map((s) => (
            <a key={s.id} className="style-card ready" href={`#/new?style=${s.id}`}>
              <div className={`style-img ${s.id}`}>
                <img src={`/style-${s.id}.png`} alt="" />
              </div>
              <div className="style-body">
                <div className="style-name">{s.name}</div>
                <div className="muted small">{s.tagline}</div>
              </div>
            </a>
          ))}
          {COMING.map((c) => (
            <div key={c.name} className="style-card soon">
              <div className="style-img" style={{ background: c.tint }}>
                <span className="soon-tag">Coming soon</span>
              </div>
              <div className="style-body">
                <div className="style-name">{c.name}</div>
                <div className="muted small">{c.tagline}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {recent.length > 0 && (
        <section>
          <div className="section-head">
            <h2>Recent</h2>
            <a className="small link" href="#/projects">
              All projects
            </a>
          </div>
          <ProjectGrid items={recent} />
        </section>
      )}
    </div>
  );
}

// ---------- create ----------
function Create({ meta, initialStyle, initialTopic }: { meta: Meta | null; initialStyle: StyleId; initialTopic: string }) {
  const [style, setStyle] = useState<StyleId>(initialStyle);
  const [topic, setTopic] = useState(initialTopic);
  const [audience, setAudience] = useState(['cartoon', 'vintage', 'stickman', 'story3d'].includes(initialStyle) ? 'kids aged 8-12' : initialStyle === 'news' ? 'general viewers' : 'beginners');
  const [language, setLanguage] = useState('English');
  const [length, setLength] = useState(60);
  const [format, setFormat] = useState<'16:9' | '9:16'>(defaultFormat(initialStyle));
  const [look, setLook] = useState<'paint' | 'sketch'>('sketch');
  const [captions, setCaptions] = useState<CaptionStyle>('classic');
  const [voice, setVoice] = useState<VoiceRef>(DEFAULT_VOICE);
  const [avatar, setAvatar] = useState<AvatarRef | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const p = await api.create({ style, topic, audience, language, length, format, look, captions, voice, avatar: style === 'ugc' ? avatar : null });
      go(`/p/${p.id}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="page narrow">
      <p className="eyebrow">New video</p>
      <h1 className="h1-sm">Set up your video</h1>
      <form className="form" onSubmit={submit}>
        <Field label="Style">
          <div className="seg">
            {(meta?.styles ?? []).map((s) => (
              <button
                type="button"
                key={s.id}
                className={style === s.id ? 'on' : ''}
                onClick={() => {
                  setStyle(s.id);
                  setFormat(defaultFormat(s.id));
                }}
              >
                {s.name}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Topic" hint="One clear idea works best.">
          <textarea required rows={3} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="What is a neural network?" />
        </Field>
        <div className="grid2">
          <Field label="Audience">
            <input value={audience} onChange={(e) => setAudience(e.target.value)} />
          </Field>
          <Field label="Narration language" hint={meta?.claude ? undefined : 'Template scripts are English only. Pick an AI script writer in Settings for any language.'}>
            <input value={language} onChange={(e) => setLanguage(e.target.value)} />
          </Field>
        </div>
        <Field label="Length">
          <div className="seg">
            {LENGTHS.map((l) => (
              <button type="button" key={l.s} className={length === l.s ? 'on' : ''} onClick={() => setLength(l.s)}>
                {l.label}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid2">
          <Field label="Format">
            <div className="seg">
              {(['16:9', '9:16'] as const).map((f) => (
                <button type="button" key={f} className={format === f ? 'on' : ''} onClick={() => setFormat(f)}>
                  {f === '16:9' ? 'Landscape 16:9' : 'Vertical 9:16'}
                </button>
              ))}
            </div>
          </Field>
          {style === 'whiteboard' && (
            <Field label="Board look">
              <div className="seg">
                <button type="button" className={look === 'sketch' ? 'on' : ''} onClick={() => setLook('sketch')}>
                  Hand-drawn
                </button>
                <button type="button" className={look === 'paint' ? 'on' : ''} onClick={() => setLook('paint')}>
                  Paint board
                </button>
              </div>
            </Field>
          )}
          <Field label="Captions">
            <select value={captions} onChange={(e) => setCaptions(e.target.value as CaptionStyle)}>
              {CAPTION_STYLES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {style === 'ugc' && (
          <div className="field">
            <span className="field-label">Presenter</span>
            <PresenterField value={avatar} meta={meta} onChange={setAvatar} />
          </div>
        )}
        <div className="field">
          <span className="field-label">Voice</span>
          <VoiceButton value={voice} meta={meta} onChange={setVoice} />
        </div>
        {err && <div className="error">{err}</div>}
        <div className="actions">
          <a className="btn ghost" href="#/">
            Cancel
          </a>
          <button className="btn primary" disabled={busy || !topic.trim()}>
            {busy ? 'Writing script…' : 'Write script'}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="muted small">{hint}</span>}
    </label>
  );
}

// ---------- editor ----------
function Editor({ id, meta }: { id: string; meta: Meta | null }) {
  const [p, setP] = useState<(Project & { queuePosition?: number }) | null>(null);
  const [err, setErr] = useState('');
  const [dirty, setDirty] = useState(false);
  const active = p && ['queued', 'voicing', 'rendering'].includes(p.status);

  useEffect(() => {
    api.get(id).then(setP).catch((e) => setErr(e.message));
  }, [id]);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => api.get(id).then((n) => setP((old) => (old ? { ...n, script: dirty ? old.script : n.script } : n))), 1200);
    return () => clearInterval(t);
  }, [active, id, dirty]);

  if (err) return <div className="page"><div className="error">{err}</div></div>;
  if (!p) return <div className="page muted">Loading…</div>;

  const setScene = (i: number, patch: Partial<Scene>) => {
    const scenes = p.script.scenes.map((s, k) => (k === i ? { ...s, ...patch } : s));
    setP({ ...p, script: { ...p.script, scenes } });
    setDirty(true);
  };
  const removeScene = (i: number) => {
    setP({ ...p, script: { ...p.script, scenes: p.script.scenes.filter((_, k) => k !== i) } });
    setDirty(true);
  };
  const addScene = () => {
    const last = p.script.scenes[p.script.scenes.length - 1];
    setP({ ...p, script: { ...p.script, scenes: [...p.script.scenes, { ...last, heading: 'New scene', lines: ['New line'], narration: 'Say something here.', say: '' }] } });
    setDirty(true);
  };
  const words = p.script.scenes.reduce((a, s) => a + s.narration.split(/\s+/).filter(Boolean).length, 0);

  async function generate() {
    if (!p) return;
    try {
      if (dirty) await api.update(p.id, { script: p.script, voice: p.voice, format: p.format, look: p.look, captions: p.captions, avatar: p.avatar ?? null });
      setDirty(false);
      setP(await api.render(p.id));
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div className="page editor">
      <div className="editor-main">
        <a className="small link" href="#/projects">
          ← Projects
        </a>
        <input
          className="title-input"
          value={p.script.title}
          disabled={!!active}
          onChange={(e) => {
            setP({ ...p, script: { ...p.script, title: e.target.value } });
            setDirty(true);
          }}
        />
        <div className="meta-row muted small">
          <span>{p.style === 'cartoon' ? 'Cartoon Short' : 'Whiteboard Lecture'}</span>·<span>{p.script.scenes.length} scenes</span>·<span>~{Math.round(words / 2.3)}s of speech</span>·
          <span className={`src ${p.scriptSource}`}>{p.scriptSource === 'claude' ? `Written by ${p.scriptBy?.split(' · ')[0] ?? 'Claude'}` : p.scriptSource === 'ai' ? 'Written by your AI app' : 'Template draft, edit freely'}</span>
        </div>

        <ol className="scenes">
          {p.script.scenes.map((s, i) => (
            <li key={i} className="scene">
              <div className="scene-num">{String(i + 1).padStart(2, '0')}</div>
              <div className="scene-body">
                <div className="scene-top">
                  <input className="scene-heading" value={s.heading} disabled={!!active} onChange={(e) => setScene(i, { heading: e.target.value })} />
                  {!active && p.script.scenes.length > 1 && (
                    <button className="icon-btn" title="Remove scene" onClick={() => removeScene(i)}>
                      ×
                    </button>
                  )}
                </div>
                <label className="mini-label">{STYLE_FIELDS[p.style].lines}</label>
                <textarea rows={Math.max(1, s.lines.length)} value={s.lines.join('\n')} disabled={!!active} onChange={(e) => setScene(i, { lines: e.target.value.split('\n') })} />
                <label className="mini-label">Narration</label>
                <textarea rows={3} value={s.narration} disabled={!!active} onChange={(e) => setScene(i, { narration: e.target.value })} />
                {STYLE_FIELDS[p.style].code && (
                  <>
                    <label className="mini-label">Code on screen (optional)</label>
                    <textarea className="code-input" rows={Math.max(2, (s.code ?? '').split('\n').length)} value={s.code ?? ''} disabled={!!active} spellCheck={false} onChange={(e) => setScene(i, { code: e.target.value })} />
                  </>
                )}
                <div className="scene-extra">
                  {STYLE_FIELDS[p.style].speaker && (
                    <label>
                      <span className="mini-label">{STYLE_FIELDS[p.style].speaker}</span>
                      <select value={s.speaker ?? 'meera'} disabled={!!active} onChange={(e) => setScene(i, { speaker: e.target.value as CastId })}>
                        <option value="meera">Meera</option>
                        <option value="arjun">Arjun</option>
                        <option value="bot">Bot</option>
                      </select>
                    </label>
                  )}
                  {STYLE_FIELDS[p.style].say && (
                    <label className="grow">
                      <span className="mini-label">{STYLE_FIELDS[p.style].say}</span>
                      <input value={s.say ?? ''} disabled={!!active} onChange={(e) => setScene(i, { say: e.target.value })} />
                    </label>
                  )}
                  {STYLE_FIELDS[p.style].setting && (
                    <label>
                      <span className="mini-label">Setting</span>
                      <select value={s.setting ?? 'park'} disabled={!!active} onChange={(e) => setScene(i, { setting: e.target.value as Scene['setting'] })}>
                        {['park', 'classroom', 'home', 'city', 'space'].map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
        {!active && (
          <button className="btn ghost add" onClick={addScene}>
            + Add scene
          </button>
        )}
      </div>

      <aside className="editor-side">
        <div className="panel">
          <Preview p={p} />
          {p.status === 'done' && p.videoUrl && (
            <a className="btn ghost full" href={p.videoUrl} download={`${p.script.title}.mp4`}>
              Download MP4
            </a>
          )}
        </div>
        <div className="panel">
          <div className="field-label">Voice</div>
          <VoiceButton
            value={p.voice}
            meta={meta}
            disabled={!!active}
            onChange={(v) => {
              setP({ ...p, voice: v });
              setDirty(true);
            }}
          />
          <div className="field-label" style={{ marginTop: 14 }}>
            Format
          </div>
          <div className="seg small-seg">
            {(['16:9', '9:16'] as const).map((f) => (
              <button
                key={f}
                disabled={!!active}
                className={p.format === f ? 'on' : ''}
                onClick={() => {
                  setP({ ...p, format: f });
                  setDirty(true);
                }}
              >
                {f}
              </button>
            ))}
          </div>
          {p.style === 'whiteboard' && (
            <>
              <div className="field-label" style={{ marginTop: 14 }}>
                Board look
              </div>
              <div className="seg small-seg">
                {(['sketch', 'paint'] as const).map((l) => (
                  <button
                    key={l}
                    disabled={!!active}
                    className={p.look === l ? 'on' : ''}
                    onClick={() => {
                      setP({ ...p, look: l });
                      setDirty(true);
                    }}
                  >
                    {l === 'sketch' ? 'Hand-drawn' : 'Paint'}
                  </button>
                ))}
              </div>
            </>
          )}
          {p.style === 'ugc' && (
            <>
              <div className="field-label" style={{ marginTop: 14 }}>
                Presenter
              </div>
              <PresenterField
                value={p.avatar}
                meta={meta}
                disabled={!!active}
                onChange={(a) => {
                  setP({ ...p, avatar: a });
                  setDirty(true);
                }}
              />
            </>
          )}
          <div className="field-label" style={{ marginTop: 14 }}>
            Captions
          </div>
          <select
            className="full-select"
            value={p.captions ?? 'classic'}
            disabled={!!active}
            onChange={(e) => {
              setP({ ...p, captions: e.target.value as CaptionStyle });
              setDirty(true);
            }}
          >
            {CAPTION_STYLES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button className="btn primary full" style={{ marginTop: 18 }} disabled={!!active} onClick={generate}>
            {active ? 'Generating…' : p.status === 'done' ? 'Generate again' : 'Generate video'}
          </button>
          <p className="muted small" style={{ marginTop: 10 }}>
            Renders run on this PC, one at a time.
          </p>
        </div>
      </aside>
    </div>
  );
}

function Preview({ p }: { p: Project & { queuePosition?: number } }) {
  const vertical = p.format === '9:16';
  if (p.status === 'done' && p.videoUrl) {
    return <video key={p.videoUrl} className={`player ${vertical ? 'v' : ''}`} src={p.videoUrl} poster={p.thumbUrl} controls />;
  }
  const active = ['queued', 'voicing', 'rendering'].includes(p.status);
  return (
    <div className={`player placeholder ${vertical ? 'v' : ''}`}>
      {active ? (
        <div className="progress-wrap">
          <div className="progress-label">
            <span>{p.message ?? 'Working'}</span>
            <span>{Math.round(p.progress * 100)}%</span>
          </div>
          <div className="progress">
            <div style={{ width: `${Math.max(3, p.progress * 100)}%` }} />
          </div>
          {p.status === 'queued' && p.queuePosition ? <div className="muted small">Position {p.queuePosition} in queue</div> : null}
        </div>
      ) : p.status === 'error' ? (
        <div className="error small">{p.message}</div>
      ) : (
        <div className="muted small center">Edit the script, then generate.<br />Your video appears here.</div>
      )}
    </div>
  );
}

// ---------- projects ----------
function Projects() {
  const [items, setItems] = useState<Project[] | null>(null);
  useEffect(() => {
    const load = () => api.list().then(setItems).catch(() => setItems([]));
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="page">
      <div className="section-head">
        <h1 className="h1-sm">Projects</h1>
        <a className="btn primary" href="#/new">
          New video
        </a>
      </div>
      {items === null ? (
        <div className="muted">Loading…</div>
      ) : items.length === 0 ? (
        <div className="empty">
          <p>No videos yet.</p>
          <a className="btn primary" href="#/new">
            Make your first one
          </a>
        </div>
      ) : (
        <ProjectGrid items={items} onDelete={(id) => api.remove(id).then(() => setItems((l) => l!.filter((x) => x.id !== id)))} />
      )}
    </div>
  );
}

const STATUS: Record<Project['status'], string> = { draft: 'Draft', queued: 'Queued', voicing: 'Voicing', rendering: 'Rendering', done: 'Ready', error: 'Failed' };

function ProjectGrid({ items, onDelete }: { items: Project[]; onDelete?: (id: string) => void }) {
  const fmt = useMemo(() => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }), []);
  return (
    <div className="projects">
      {items.map((p) => (
        <div key={p.id} className="project">
          <a href={`#/p/${p.id}`} className={`thumb ${p.format === '9:16' ? 'v' : ''}`}>
            {p.thumbUrl ? <img src={p.thumbUrl} alt="" /> : <span className="thumb-blank">{p.style === 'cartoon' ? 'Cartoon' : 'Lecture'}</span>}
            <span className={`status s-${p.status}`}>
              {STATUS[p.status]}
              {['voicing', 'rendering'].includes(p.status) ? ` ${Math.round(p.progress * 100)}%` : ''}
            </span>
          </a>
          <div className="project-body">
            <a href={`#/p/${p.id}`} className="project-title">
              {p.script.title}
            </a>
            <div className="muted small">
              {fmt.format(p.createdAt)}
              {p.durationSec ? ` · ${Math.round(p.durationSec)}s` : ''}
            </div>
          </div>
          {onDelete && !['voicing', 'rendering'].includes(p.status) && (
            <button
              className="icon-btn del"
              title="Delete project"
              onClick={() => {
                if (confirm(`Delete "${p.script.title}"? This removes the video file too.`)) onDelete(p.id);
              }}
            >
              ×
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
