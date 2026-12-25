import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { VoiceCollection, VoiceInfo, VoiceProvider, VoiceRef } from '../shared/types.ts';
import type { VoiceProblem } from '../shared/voice.ts';
import { api, type Meta } from './api.ts';

type Collection = VoiceCollection;

const PROVIDER_LABEL: Record<VoiceProvider, string> = { local: 'Basic voice', heygen: 'HeyGen voice', sarvam: 'Sarvam voice', elevenlabs: 'ElevenLabs voice' };
const SARVAM_LANGS: [string, string][] = [
  ['en-IN', 'English (India)'], ['hi-IN', 'Hindi'], ['te-IN', 'Telugu'], ['ta-IN', 'Tamil'], ['kn-IN', 'Kannada'], ['ml-IN', 'Malayalam'],
  ['mr-IN', 'Marathi'], ['bn-IN', 'Bengali'], ['gu-IN', 'Gujarati'], ['pa-IN', 'Punjabi'], ['od-IN', 'Odia'],
];
const ELEVEN_LANGS: [string, string][] = [
  ['', 'All languages'], ['en', 'English'], ['hi', 'Hindi'], ['ta', 'Tamil'], ['te', 'Telugu'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'], ['ar', 'Arabic'], ['ja', 'Japanese'],
];

const LANGS: [string, string][] = [
  ['', 'All languages'], ['en', 'English'], ['hi', 'Hindi'], ['te', 'Telugu'], ['ta', 'Tamil'], ['kn', 'Kannada'], ['ml', 'Malayalam'],
  ['mr', 'Marathi'], ['bn', 'Bengali'], ['gu', 'Gujarati'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'], ['ar', 'Arabic'], ['ja', 'Japanese'],
];

// One audio element for the whole app, so only one preview plays at a time.
const player = typeof Audio !== 'undefined' ? new Audio() : null;
function usePreview() {
  const [playing, setPlaying] = useState<string | null>(null);
  useEffect(() => {
    if (!player) return;
    const stop = () => setPlaying(null);
    player.addEventListener('ended', stop);
    player.addEventListener('pause', stop);
    return () => {
      player.removeEventListener('ended', stop);
      player.removeEventListener('pause', stop);
      player.pause();
    };
  }, []);
  const toggle = (key: string, url?: string) => {
    if (!player || !url) return;
    if (playing === key) return player.pause();
    player.src = url;
    player.play().then(() => setPlaying(key)).catch(() => setPlaying(null));
  };
  return { playing, toggle };
}

const PlayIcon = ({ on }: { on: boolean }) => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
    {on ? <path d="M3 2h3v10H3zM8 2h3v10H8z" fill="currentColor" /> : <path d="M3 1.5v11l9-5.5z" fill="currentColor" />}
  </svg>
);

export function VoiceButton({ value, meta, onChange, disabled }: { value: VoiceRef; meta: Meta | null; onChange: (v: VoiceRef) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="voice-btn" disabled={disabled} onClick={() => setOpen(true)}>
        <span className={`voice-av ${value.provider}`}>{value.name.slice(0, 1)}</span>
        <span className="voice-btn-text">
          <span className="strong">{value.name}</span>
          <span className="muted small">
            {value.id.startsWith('kokoro:') ? 'Free natural voice' : PROVIDER_LABEL[value.provider]}
            {value.language ? ` · ${value.language}` : ''}
            {value.speed && value.speed !== 1 ? ` · ${value.speed}×` : ''}
          </span>
        </span>
        <span className="small link">Change</span>
      </button>
      {open &&
        createPortal(
        <VoiceModal
          meta={meta}
          value={value}
          onClose={() => setOpen(false)}
          onPick={(v) => {
            onChange(v);
            setOpen(false);
          }}
        />,
          document.body,
        )}
    </>
  );
}

/** Shown under the voice when it can't speak the video's language. */
export function VoiceWarning({ problem, meta }: { problem?: VoiceProblem; meta: Meta | null }) {
  if (!problem) return null;
  const connected = [meta?.sarvam && problem.use.includes('Sarvam') && 'Sarvam', meta?.elevenlabs && 'ElevenLabs', meta?.heygen && 'HeyGen'].filter(Boolean);
  return (
    <div className="notice small voice-warning" role="status">
      {problem.message}{' '}
      {connected.length ? (
        <>Press Change and pick a {connected.join(' or ')} voice.</>
      ) : (
        <>
          For {problem.language}, add a {problem.use} key in <a className="link" href="#/settings">Settings</a>.
        </>
      )}
    </div>
  );
}

function VoiceModal({ meta, value, onClose, onPick }: { meta: Meta | null; value: VoiceRef; onClose: () => void; onPick: (v: VoiceRef) => void }) {
  const tabs: { id: Collection; label: string; show: boolean }[] = [
    { id: 'sarvam', label: 'Sarvam', show: !!meta?.sarvam },
    { id: 'eleven', label: 'ElevenLabs: mine', show: !!meta?.elevenlabs },
    { id: 'eleven-library', label: 'ElevenLabs library', show: !!meta?.elevenlabs },
    { id: 'studio', label: 'HeyGen: mine', show: !!meta?.heygen },
    { id: 'public', label: 'HeyGen library', show: !!meta?.heygen },
    { id: 'local', label: 'Free (on this PC)', show: !!meta?.localVoices },
  ];
  const visible = tabs.filter((t) => t.show);
  const startTab: Collection =
    value.provider === 'heygen' && meta?.heygen ? 'public'
    : value.provider === 'sarvam' && meta?.sarvam ? 'sarvam'
    : value.provider === 'elevenlabs' && meta?.elevenlabs ? (value.ownerId ? 'eleven-library' : 'eleven')
    : visible[0]?.id ?? 'local';
  const [tab, setTabRaw] = useState<Collection>(startTab);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [language, setLanguage] = useState(startTab === 'sarvam' ? (value.provider === 'sarvam' && value.language) || 'en-IN' : '');
  const setTab = (t: Collection) => {
    setTabRaw(t);
    setLanguage(t === 'sarvam' ? 'en-IN' : '');
  };
  const anyPremium = meta?.heygen || meta?.sarvam || meta?.elevenlabs;
  const [gender, setGender] = useState('');
  const [voices, setVoices] = useState<VoiceInfo[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [speed, setSpeed] = useState(value.speed ?? 1);
  const { playing, toggle } = usePreview();
  const req = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  async function load(more = false) {
    const id = ++req.current;
    setLoading(true);
    setErr('');
    try {
      const r = await api.voices({ collection: tab, query: debounced, language, gender, cursor: more ? cursor ?? undefined : undefined });
      if (id !== req.current) return;
      setVoices((old) => (more ? [...old, ...r.voices] : r.voices));
      setCursor(r.nextCursor);
    } catch (e) {
      if (id === req.current) {
        setErr((e as Error).message);
        if (!more) setVoices([]);
      }
    } finally {
      if (id === req.current) setLoading(false);
    }
  }
  useEffect(() => {
    load(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, debounced, language, gender]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);

  const pick = (v: VoiceInfo) =>
    onPick({ provider: v.provider, id: v.id, name: v.name, language: v.language, ownerId: v.ownerId, speed: v.provider !== 'local' && speed !== 1 ? speed : undefined });

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label="Choose a voice">
        <div className="modal-head">
          <h2>Choose a voice</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {!anyPremium && (
          <div className="notice small">
            Free voices: "natural" ones sound best for English{meta?.naturalVoices ? '' : ' (first use downloads about 90 MB)'}. For Indian languages, add a Sarvam key in <a className="link" href="#/settings" onClick={onClose}>Settings</a>.
          </div>
        )}
        <div className="modal-tools">
          <div className="seg small-seg">
            {visible.map((t) => (
              <button type="button" key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
          <input className="voice-search" placeholder="Search voices" value={query} onChange={(e) => setQuery(e.target.value)} />
          {tab === 'sarvam' && (
            <select value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language">
              {SARVAM_LANGS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          )}
          {(tab === 'public' || tab === 'eleven-library') && (
            <>
              <select value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language">
                {(tab === 'public' ? LANGS : ELEVEN_LANGS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
              <select value={gender} onChange={(e) => setGender(e.target.value)}>
                <option value="">Any voice</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </>
          )}
        </div>

        <div className="voice-list">
          {err && <div className="error small">{err}</div>}
          {!err && !loading && voices.length === 0 && (
            <div className="muted small center pad">{tab === 'studio' ? 'No voices in your HeyGen account yet. Clone or design voices in HeyGen and they show up here.' : tab === 'eleven' ? 'No voices match. Add voices in ElevenLabs, or browse the library tab.' : 'No voices match.'}</div>
          )}
          {voices.map((v) => {
            const key = `${v.provider}:${v.id}`;
            const selected = value.provider === v.provider && value.id === v.id;
            return (
              <div key={key} className={`voice-row ${selected ? 'sel' : ''}`}>
                <button type="button" className={`play ${playing === key ? 'on' : ''}`} disabled={!v.previewUrl} title={v.previewUrl ? 'Play sample' : 'No sample'} onClick={() => toggle(key, v.previewUrl)}>
                  <PlayIcon on={playing === key} />
                </button>
                <div className="voice-info">
                  <div className="strong">{v.name}</div>
                  <div className="muted small">
                    {[(v.locale || v.language)?.toUpperCase(), v.gender, ...(v.tags ?? []).slice(0, 3)].filter(Boolean).join(' · ') || (v.provider === 'local' ? 'Built into this computer' : '')}
                  </div>
                </div>
                <button type="button" className={`btn ${selected ? 'ghost' : 'primary'} sm`} onClick={() => pick(v)}>
                  {selected ? 'Selected' : 'Use voice'}
                </button>
              </div>
            );
          })}
          {loading && <div className="muted small center pad">Loading voices…</div>}
          {cursor && !loading && (
            <button type="button" className="btn ghost full" onClick={() => load(true)}>
              Load more
            </button>
          )}
        </div>

        {tab !== 'local' && (
          <div className="modal-foot">
            <label className="speed">
              <span className="field-label">Speaking speed</span>
              <input type="range" min={0.75} max={1.25} step={0.05} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
              <span className="small strong">{speed.toFixed(2)}×</span>
            </label>
            <span className="muted small">{tab === 'sarvam' ? 'Sarvam bills your account per character. Samples are made with your key the first time you play them.' : tab.startsWith('eleven') ? 'ElevenLabs bills your account per character.' : 'HeyGen bills your account per video.'}</span>
          </div>
        )}
      </div>
    </div>
  );
}
