import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CAPTION_STYLES, FORMATS, PLATFORMS, QUALITIES, NO_RECORDING, SILENT_OK, STYLES, STYLE_FIELDS, STYLE_FX, TRANSITIONS, isArtStyle, type AvatarRef, type CaptionStyle, type CastId, type Format, type Quality, type Project, type Scene, type StyleId, type VoiceRef } from '../shared/types.ts';
const defaultFormat = (s: StyleId) => STYLES.find((x) => x.id === s)?.format ?? '16:9';
import { api, type Meta, type RecordingInfo } from './api.ts';
import { RecordingField, SceneAudio, clock } from './Recording.tsx';
import { projectVoiceProblem, voiceProblem } from '../shared/voice.ts';
import { VoiceButton, VoiceWarning } from './VoicePicker.tsx';
import { PresenterField } from './AvatarPicker.tsx';
import { Settings } from './Settings.tsx';
import { AiWriter } from './AiWriter.tsx';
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
        else setMeta({ styles: [], claude: false, writer: null, heygen: false, sarvam: false, elevenlabs: false, localVoices: false, naturalVoices: 0, defaultVoice: DEFAULT_VOICE });
      });
    load();
    return () => clearTimeout(t);
  }, []);
  // Setup or Settings may have added voices or keys since the last page.
  useEffect(() => {
    api.meta().then(setMeta).catch(() => {});
  }, [route]);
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
  else if (route.startsWith('/new')) page = <Create meta={meta} initialStyle={(new URLSearchParams(route.split('?')[1]).get('style') as StyleId) || 'whiteboard'} initialTopic={new URLSearchParams(route.split('?')[1]).get('topic') || ''} initialOwn={new URLSearchParams(route.split('?')[1]).get('audio') === '1'} />;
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
  else if (route.startsWith('/writer'))
    page = (
      <div className="page narrow">
        <p className="eyebrow">Scripts</p>
        <h1 className="h1-sm">Script writer</h1>
        <p className="muted">
          Two ways to get a real script. <strong>1. Ask your AI app</strong> (Claude, Codex, Cursor and others, connected in Settings → Connect your AI): it writes the script and Chithram makes the video. <strong>2. Pick a writer below</strong> so Chithram writes scripts by itself when you use the Create page. Without either, you get a basic English template to edit.
        </p>
        <AiWriter onChange={() => api.meta().then(setMeta).catch(() => {})} />
      </div>
    );
  else if (route.startsWith('/settings')) page = <Settings onChange={() => api.meta().then(setMeta).catch(() => {})} />;
  else page = <Home meta={meta} />;

  const nav = [
    { to: '/', label: 'Home', active: route === '/' },
    { to: '/new', label: 'Create', active: route.startsWith('/new') },
    { to: '/projects', label: 'Projects', active: route.startsWith('/projects') || route.startsWith('/p/') },
    { to: '/writer', label: 'Script writer', active: route.startsWith('/writer') },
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
            <div className="engine-dot" data-on={meta?.writer ? '1' : '0'} />
            <div>
              <div className="small strong">Script writer</div>
              <div className="small muted">{meta?.writer ? <a className="link" href="#/writer">{meta.writer}</a> : <a className="link" href="#/writer">Not set: template only. Set up</a>}</div>
            </div>
          </div>
          <div className="engine">
            <div className="engine-dot" data-on={premium.length || meta?.naturalVoices ? '1' : '0'} />
            <div>
              <div className="small strong">Voices</div>
              <div className="small muted">{!meta ? '…' : premium.length ? [...premium, meta.naturalVoices ? `${meta.naturalVoices} free` : 'basic'].join(' + ') : meta.naturalVoices ? `${meta.naturalVoices} free voices ready` : <a className="link" href="#/setup">Basic only. Get natural voices</a>}</div>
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
        <p className="own-audio small">
          Already recorded it? <a className="link" href={`#/new?style=${NO_RECORDING.includes(style) ? 'whiteboard' : style}&audio=1`}>Upload your audio</a> and Chithram makes the video around it.
        </p>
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
function Create({ meta, initialStyle, initialTopic, initialOwn }: { meta: Meta | null; initialStyle: StyleId; initialTopic: string; initialOwn: boolean }) {
  const [style, setStyle] = useState<StyleId>(initialStyle);
  const [topic, setTopic] = useState(initialTopic);
  const [audience, setAudience] = useState(['cartoon', 'vintage', 'stickman', 'story3d'].includes(initialStyle) ? 'kids aged 8-12' : initialStyle === 'news' ? 'general viewers' : 'beginners');
  const [language, setLanguage] = useState('English');
  const [length, setLength] = useState(60);
  const [format, setFormat] = useState<Format>(defaultFormat(initialStyle));
  const [platform, setPlatform] = useState('');
  const [quality, setQuality] = useState<Quality>('1080p');
  const [custom, setCustom] = useState(false);
  const [look, setLook] = useState<'paint' | 'sketch'>('sketch');
  const [captions, setCaptions] = useState<CaptionStyle>('classic');
  const [picked, setVoice] = useState<VoiceRef | null>(null);
  const voice = picked ?? meta?.defaultVoice ?? DEFAULT_VOICE;
  const [avatar, setAvatar] = useState<AvatarRef | null>(null);
  const [transition, setTransition] = useState('fade');
  const [brandColor, setBrandColor] = useState('#7b2ff7');
  const [own, setOwn] = useState(initialOwn);
  const [rec, setRec] = useState<RecordingInfo | null>(null);
  const [said, setSaid] = useState('');
  const noOwn = own && NO_RECORDING.includes(style);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => void (gone.current = true);
  }, []);

  /** Wait until Chithram has written down what the recording says. */
  async function hear(r: RecordingInfo) {
    let now = await api.listen(r.id, language, said);
    while (now.state === 'listening') {
      setBusy(`${now.message ?? 'Listening to your recording'}…`);
      await new Promise((done) => setTimeout(done, 800));
      if (gone.current) return false;
      now = await api.recording(r.id);
    }
    if (now.state === 'error') throw new Error(now.message);
    return true;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(own ? 'Listening to your recording…' : 'Writing script…');
    setErr('');
    try {
      if (own && rec) {
        if (!(await hear(rec))) return;
        setBusy('Designing the scenes…');
      }
      const p = await api.create({ recording: own ? rec?.id : undefined, style, topic, audience, language, length, exactLength: custom, platform: platform || undefined, quality, format, look, captions, voice, avatar: style === 'ugc' ? avatar : null, transition, brandColor: STYLE_FX[style] && !isArtStyle(style) ? brandColor : undefined });
      if (!gone.current) go(`/p/${p.id}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy('');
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
                  if (!platform) setFormat(defaultFormat(s.id));
                }}
              >
                {s.name}
              </button>
            ))}
          </div>
        </Field>
        <div className="field">
          <span className="field-label">Narration</span>
          <div className="seg">
            <button type="button" className={own ? '' : 'on'} onClick={() => setOwn(false)}>
              Write and voice it for me
            </button>
            <button type="button" className={own ? 'on' : ''} onClick={() => setOwn(true)}>
              Upload my audio
            </button>
          </div>
        </div>
        {noOwn && <div className="notice small voice-warning">This style has no narration, so it can't use a recording. Pick another style above.</div>}
        {own && !noOwn && <RecordingField value={rec} onChange={setRec} script={said} onScript={setSaid} disabled={!!busy} />}
        <Field label={own ? 'Title or topic (optional)' : 'Topic'} hint={own ? 'Leave empty and it comes from your recording.' : 'One clear idea works best.'}>
          <textarea required={!own} rows={own ? 1 : 3} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="What is a neural network?" />
        </Field>
        <div className="grid2">
          <Field label="Audience">
            <input value={audience} onChange={(e) => setAudience(e.target.value)} />
          </Field>
          <Field label={own ? 'Language you speak' : 'Narration language'} hint={own || meta?.claude ? undefined : 'Template scripts are English only. Pick an AI script writer in Settings for any language.'}>
            <input value={language} onChange={(e) => setLanguage(e.target.value)} />
          </Field>
        </div>
        {!own && <Field label="Length" hint={custom ? 'Exact length: silent scenes stretch to fit, and you get a note if the voice runs long or short.' : 'About this long; the voice decides the exact time.'}>
          <div className="seg">
            {LENGTHS.map((l) => (
              <button type="button" key={l.s} className={!custom && length === l.s ? 'on' : ''} onClick={() => { setCustom(false); setLength(l.s); }}>
                {l.label}
              </button>
            ))}
            <button type="button" className={custom ? 'on' : ''} onClick={() => setCustom(true)}>
              Exact
            </button>
            {custom && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: 6 }}>
                <input type="number" min={3} max={600} value={length} style={{ width: 80 }} onChange={(e) => setLength(Math.max(3, Math.min(600, Number(e.target.value) || 0)))} aria-label="Length in seconds" />
                <span className="muted small">seconds</span>
              </label>
            )}
          </div>
        </Field>}
        <Field label="Where will you post it?" hint="Sets the size. You can still change the size below.">
          <select
            value={platform}
            onChange={(e) => {
              setPlatform(e.target.value);
              const pf = PLATFORMS.find((x) => x.id === e.target.value);
              setFormat(pf ? pf.format : defaultFormat(style));
            }}
          >
            <option value="">Anywhere (style's usual size)</option>
            {PLATFORMS.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} · {x.format}{x.note ? ` (${x.note})` : ''}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid2">
          <Field label="Format">
            <div className="seg">
              {FORMATS.map((f) => (
                <button type="button" key={f.id} className={format === f.id ? 'on' : ''} onClick={() => setFormat(f.id)}>
                  {f.name}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Quality">
            <select value={quality} onChange={(e) => setQuality(e.target.value as Quality)}>
              {QUALITIES.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.name}
                </option>
              ))}
            </select>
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
          <Field label="Scene change">
            <select value={transition} onChange={(e) => setTransition(e.target.value)}>
              {TRANSITIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          {STYLE_FX[style] && !isArtStyle(style) && (
            <Field label="Brand colour">
              <input type="color" value={brandColor} onChange={(e) => setBrandColor(e.target.value)} />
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
        {!own && (
          <div className="field">
            <span className="field-label">Voice</span>
            <VoiceButton value={voice} meta={meta} onChange={setVoice} />
            <VoiceWarning problem={voiceProblem(voice, language)} meta={meta} />
          </div>
        )}
        <div className={meta?.writer ? 'muted small' : 'notice small'}>
          {own ? (
            meta?.writer ? (
              <>
                Your audio stays on this PC. Only its words go to <strong>{meta.writer}</strong>, which designs the scenes. <a className="link" href="#/writer">Change</a>
              </>
            ) : (
              <>
                No script writer is set, so the on-screen text will be short phrases from your recording. <a className="link" href="#/writer">Set up a script writer</a> for better scenes.
              </>
            )
          ) : meta?.writer ? (
            <>
              Script written by <strong>{meta.writer}</strong>. <a className="link" href="#/writer">Change</a>
            </>
          ) : (
            <>
              No script writer is set, so you'll get a basic English template to edit. <a className="link" href="#/writer">Set up a script writer</a>, or ask your AI app to make the video.
            </>
          )}
        </div>
        {err && <div className="error">{err}</div>}
        <div className="actions">
          <a className="btn ghost" href="#/">
            Cancel
          </a>
          <button className="btn primary" disabled={!!busy || (own ? !rec || noOwn : !topic.trim())}>
            {busy || (own ? 'Make scenes' : 'Write script')}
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
  const [rewriting, setRewriting] = useState(false);
  // which saved scene each scene on screen was (null = new), so attached audio follows its scene
  const [order, setOrder] = useState<(number | null)[] | null>(null);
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
    if (p.sceneMedia?.[i]?.audio && !confirm('Remove this scene and its audio?')) return;
    setOrder((order ?? p.script.scenes.map((_, k) => k)).filter((_, k) => k !== i));
    setP({ ...p, script: { ...p.script, scenes: p.script.scenes.filter((_, k) => k !== i) }, sceneMedia: p.sceneMedia && p.script.scenes.map((_, k) => p.sceneMedia![k] ?? null).filter((_, k) => k !== i) });
    setDirty(true);
  };
  const addScene = () => {
    const last = p.script.scenes[p.script.scenes.length - 1];
    setOrder([...(order ?? p.script.scenes.map((_, k) => k)), null]);
    setP({ ...p, script: { ...p.script, scenes: [...p.script.scenes, { ...last, heading: 'New scene', lines: ['New line'], narration: SILENT_OK.includes(p.style) ? '' : 'Say something here.', say: '' }] } });
    setDirty(true);
  };
  const needsVoice = p.script.scenes.some((_, i) => !p.sceneMedia?.[i]?.audio && !p.sceneMedia?.[i]?.video);
  const words = p.script.scenes.reduce((a, s) => a + s.narration.split(/\s+/).filter(Boolean).length, 0);

  async function rewrite() {
    if (!p) return;
    if (!meta?.writer) {
      location.hash = '#/writer';
      return;
    }
    if (dirty && !confirm(p.recording ? 'Replace your edited headings and on-screen text with new ones?' : 'Replace your edited script with a new one?')) return;
    setRewriting(true);
    setErr('');
    try {
      if (p.recording) await saveDraft(); // keep corrected words and removed scenes
      setP(await api.rewrite(p.id));
      setOrder(null);
      setDirty(false);
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setRewriting(false);
    }
  }

  async function saveDraft() {
    if (!p || !dirty) return;
    await api.update(p.id, { script: p.script, order: order ?? undefined, voice: p.voice, format: p.format, platform: p.platform ?? '', quality: p.quality, length: p.length, exactLength: p.exactLength, look: p.look, captions: p.captions, avatar: p.avatar ?? null, brandColor: p.brandColor, transition: p.transition });
    setOrder(null);
    setDirty(false);
  }

  /** Uploads act on the saved project, so save edits first. */
  const upload = async (send: () => Promise<Project>) => {
    await saveDraft();
    setP(await send());
  };

  async function generate() {
    if (!p) return;
    try {
      await saveDraft();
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
          <span>{STYLES.find((x) => x.id === p.style)?.name ?? p.style}</span>·<span>{p.script.scenes.length} scenes</span>·<span>~{Math.round(words / 2.3)}s of speech</span>·
          <span className={`src ${p.scriptSource}`}>{p.scriptSource === 'claude' ? `Written by ${p.scriptBy?.split(' · ')[0] ?? 'Claude'}` : p.scriptSource === 'ai' ? 'Written by your AI app' : 'Template draft, edit freely'}</span>
          {!active && (
            <button className="btn ghost sm" style={{ marginLeft: 8 }} disabled={rewriting} onClick={rewrite} title={meta?.writer ? `Write the whole script again with ${meta.writer}` : 'Set up a script writer first'}>
              {rewriting ? 'Writing…' : meta?.writer ? 'Rewrite with AI' : 'Rewrite with AI…'}
            </button>
          )}
        </div>
        {p.scriptNote && <div className="notice small" style={{ marginTop: 8 }}>{p.scriptNote}</div>}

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
                {STYLE_FX[p.style] && (
                  <div className="scene-extra">
                    <label className="grow">
                      <span className="mini-label">{STYLE_FX[p.style]!.label}</span>
                      <select style={{ minWidth: 150 }} value={s.fx ?? STYLE_FX[p.style]!.options[0].id} disabled={!!active} onChange={(e) => setScene(i, { fx: e.target.value })}>
                        {STYLE_FX[p.style]!.options.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    {SILENT_OK.includes(p.style) && (
                      <label>
                        <span className="mini-label">Seconds (silent)</span>
                        <input type="number" min={1} max={30} step={0.5} style={{ width: 90 }} value={s.seconds ?? ''} placeholder="auto" disabled={!!active} onChange={(e) => setScene(i, { seconds: e.target.value ? Number(e.target.value) : undefined })} />
                      </label>
                    )}
                    {(p.style === 'promo' || p.style === 'trailer') && (
                      <label>
                        <span className="mini-label">Picture</span>
                        <input type="file" accept="image/*" disabled={!!active} onChange={async (e) => { const fl = e.target.files?.[0]; if (fl) await upload(() => api.upload(p.id, 'image', fl, i)).catch((x) => alert(x.message)); }} />
                        {p.sceneMedia?.[i]?.image && <span className="muted small">attached</span>}
                      </label>
                    )}
                  </div>
                )}
                <label className="mini-label">Narration{SILENT_OK.includes(p.style) ? ' (optional: leave empty for sound effects only)' : ''}</label>
                <textarea rows={3} value={s.narration} disabled={!!active} onChange={(e) => setScene(i, { narration: e.target.value })} />
                {p.sceneMedia?.[i]?.audio && <p className="muted small own-note">This scene plays your audio. Edit the text above only to correct the captions.</p>}
                {!NO_RECORDING.includes(p.style) && (
                  <SceneAudio
                    src={p.sceneMedia?.[i]?.audio && `/media/${p.id}/${p.sceneMedia[i]!.audio}`}
                    disabled={!!active}
                    onFile={(f) => upload(() => api.sceneAudio(p.id, i, f))}
                    onClear={() => upload(() => api.sceneAudio(p.id, i, null))}
                  />
                )}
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
          {p.recording && (
            <p className="small own-note">
              <strong>Your recording</strong> <span className="muted">· {p.recording.name} · {clock(p.recording.duration)}</span>
            </p>
          )}
          {needsVoice && <VoiceButton
            value={p.voice}
            meta={meta}
            disabled={!!active}
            onChange={(v) => {
              setP({ ...p, voice: v });
              setDirty(true);
            }}
          />}
          {!needsVoice && !p.recording && <p className="small own-note"><strong>Your own audio</strong> <span className="muted">in every scene</span></p>}
          <VoiceWarning problem={projectVoiceProblem(p)} meta={meta} />
          <div className="field-label" style={{ marginTop: 14 }}>
            Format
          </div>
          <div className="seg small-seg">
            {FORMATS.map((f) => (
              <button
                key={f.id}
                disabled={!!active}
                className={p.format === f.id ? 'on' : ''}
                onClick={() => {
                  setP({ ...p, format: f.id, platform: PLATFORMS.find((x) => x.id === p.platform)?.format === f.id ? p.platform : undefined });
                  setDirty(true);
                }}
              >
                {f.id}
              </button>
            ))}
          </div>
          {p.platform && <div className="muted small" style={{ marginTop: 6 }}>For {PLATFORMS.find((x) => x.id === p.platform)?.name}</div>}
          {!p.recording && <><div className="field-label" style={{ marginTop: 14 }}>
            Length
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="number" min={3} max={600} value={p.length} disabled={!!active} style={{ width: 90 }} aria-label="Length in seconds" onChange={(e) => { setP({ ...p, length: Math.max(3, Math.min(600, Number(e.target.value) || 0)), exactLength: true }); setDirty(true); }} />
            <span className="muted small">seconds{p.exactLength ? ' (exact)' : ' (about)'}</span>
          </div></>}
          <div className="field-label" style={{ marginTop: 14 }}>
            Quality
          </div>
          <select className="full-select" value={p.quality ?? '1080p'} disabled={!!active} onChange={(e) => { setP({ ...p, quality: e.target.value as Quality }); setDirty(true); }}>
            {QUALITIES.map((q) => (
              <option key={q.id} value={q.id}>
                {q.name}
              </option>
            ))}
          </select>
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
          {STYLE_FX[p.style] && !isArtStyle(p.style) && (
            <>
              <div className="field-label" style={{ marginTop: 14 }}>
                Logo and brand colour
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                {p.logo && <img src={`/media/${p.id}/${p.logo}`} alt="Logo" style={{ width: 44, height: 44, objectFit: 'contain', borderRadius: 8, background: '#fff2' }} />}
                <input type="file" accept="image/*" disabled={!!active} onChange={async (e) => { const fl = e.target.files?.[0]; if (fl) await upload(() => api.upload(p.id, 'logo', fl)).catch((x) => alert(x.message)); }} />
                {p.logo && !active && <button className="btn ghost small" onClick={() => upload(() => api.upload(p.id, 'logo', null)).catch((x) => alert(x.message))}>Remove</button>}
                <input type="color" value={p.brandColor ?? '#7b2ff7'} disabled={!!active} onChange={(e) => { setP({ ...p, brandColor: e.target.value }); setDirty(true); }} />
              </div>
            </>
          )}
          <div className="field-label" style={{ marginTop: 14 }}>
            Scene change
          </div>
          <select className="full-select" value={p.transition ?? 'cut'} disabled={!!active} onChange={(e) => { setP({ ...p, transition: e.target.value as Project['transition'] }); setDirty(true); }}>
            {TRANSITIONS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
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
  const vertical = p.format !== '16:9';
  const ratio = { aspectRatio: p.format.replace(':', ' / ') };
  if (p.status === 'done' && p.videoUrl) {
    return (
      <>
        <video key={p.videoUrl} className={`player ${vertical ? 'v' : ''}`} style={ratio} src={p.videoUrl} poster={p.thumbUrl} controls />
        {p.warning && <div className="error small" style={{ marginTop: 10 }}>{p.warning}</div>}
        {p.downloads?.length ? (
          <div className="downloads small" style={{ marginTop: 10, display: 'grid', gap: 6 }}>
            <div className="muted">Transparent clips for your editor (the preview above shows them on grey):</div>
            {p.downloads.map((d) => (
              <a key={d.url} className="link" href={d.url} download>
                ⬇ {d.label}
              </a>
            ))}
          </div>
        ) : null}
      </>
    );
  }
  const active = ['queued', 'voicing', 'rendering'].includes(p.status);
  return (
    <div className={`player placeholder ${vertical ? 'v' : ''}`} style={ratio}>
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

const styleName = (id: Project['style']) => STYLES.find((s) => s.id === id)?.name ?? id;

function ProjectGrid({ items, onDelete }: { items: Project[]; onDelete?: (id: string) => void }) {
  const fmt = useMemo(() => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }), []);
  return (
    <div className="projects">
      {items.map((p) => (
        <div key={p.id} className="project">
          <a href={`#/p/${p.id}`} className={`thumb ${p.format !== '16:9' ? 'v' : ''}`}>
            {p.thumbUrl ? <img src={p.thumbUrl} alt="" /> : <span className="thumb-blank">{styleName(p.style)}</span>}
            <span className={`status s-${p.status}`}>
              {STATUS[p.status]}
              {['voicing', 'rendering'].includes(p.status) ? ` ${Math.round(p.progress * 100)}%` : ''}
            </span>
          </a>
          <div className="project-body">
            <a href={`#/p/${p.id}`} className="project-title">
              {p.script.title.replace(/\*/g, '')}
            </a>
            <div className="muted small">
              {styleName(p.style)} · {p.format}
              <br />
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
