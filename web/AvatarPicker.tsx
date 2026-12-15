import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AvatarInfo, AvatarRef } from '../shared/types.ts';
import { api, type Meta } from './api.ts';

/** UGC Reel presenter: the built-in illustrated creator, or a HeyGen avatar. */
export function PresenterField({ value, meta, onChange, disabled }: { value: AvatarRef | null | undefined; meta: Meta | null; onChange: (v: AvatarRef | null) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const heygen = !!meta?.heygen;
  return (
    <div className="presenter">
      <div className="seg">
        <button type="button" disabled={disabled} className={!value ? 'on' : ''} onClick={() => onChange(null)}>
          Illustrated creator
        </button>
        <button type="button" disabled={disabled || !heygen} className={value ? 'on' : ''} onClick={() => setOpen(true)}>
          HeyGen avatar
        </button>
      </div>
      {!heygen && (
        <p className="muted small">
          Add your HeyGen API key in{' '}
          <a className="link" href="#/settings">
            Settings
          </a>{' '}
          to use a realistic HeyGen presenter.
        </p>
      )}
      {value && (
        <button type="button" className="voice-btn" disabled={disabled} onClick={() => setOpen(true)} style={{ marginTop: 10 }}>
          {value.preview ? <img className="avatar-thumb" src={value.preview} alt="" /> : <span className="voice-av heygen">{value.name.slice(0, 1)}</span>}
          <span className="voice-btn-text">
            <span className="strong">{value.name}</span>
            <span className="muted small">HeyGen avatar · lip-synced to your voice</span>
          </span>
          <span className="small link">Change</span>
        </button>
      )}
      {value && <p className="muted small">HeyGen bills your account for each avatar clip. Clips are saved on this computer, so re-rendering the same narration is free.</p>}
      {open &&
        createPortal(
          <AvatarModal
            value={value ?? null}
            onClose={() => setOpen(false)}
            onPick={(a) => {
              onChange(a);
              setOpen(false);
            }}
          />,
          document.body,
        )}
    </div>
  );
}

function AvatarModal({ value, onClose, onPick }: { value: AvatarRef | null; onClose: () => void; onPick: (a: AvatarRef) => void }) {
  const [tab, setTab] = useState<'public' | 'private'>('public');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<AvatarInfo[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [hover, setHover] = useState<string | null>(null);
  const req = useRef(0);

  async function load(more = false) {
    const n = ++req.current;
    setLoading(true);
    setErr('');
    try {
      const r = await api.avatars(tab, more ? (cursor ?? undefined) : undefined);
      if (n !== req.current) return;
      setItems((prev) => (more ? [...prev, ...r.avatars] : r.avatars));
      setCursor(r.nextCursor);
    } catch (e) {
      if (n === req.current) setErr((e as Error).message);
    } finally {
      if (n === req.current) setLoading(false);
    }
  }
  useEffect(() => {
    setItems([]);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const q = query.trim().toLowerCase();
  const shown = q ? items.filter((a) => a.name.toLowerCase().includes(q)) : items;

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal wide" role="dialog" aria-label="Choose a HeyGen avatar">
        <div className="modal-head">
          <h2>Choose a presenter</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="modal-tools">
          <div className="seg small-seg">
            <button type="button" className={tab === 'public' ? 'on' : ''} onClick={() => setTab('public')}>
              HeyGen library
            </button>
            <button type="button" className={tab === 'private' ? 'on' : ''} onClick={() => setTab('private')}>
              My avatars
            </button>
          </div>
          <input className="voice-search" placeholder="Search avatars" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="avatar-grid">
          {err && <div className="error small">{err}</div>}
          {!err && !loading && shown.length === 0 && <div className="muted small center pad">{tab === 'private' ? 'No avatars in your HeyGen account yet. Create a digital twin or photo avatar in HeyGen and it shows up here.' : 'No avatars match.'}</div>}
          {shown.map((a) => (
            <button type="button" key={a.id} className={`avatar-card ${value?.id === a.id ? 'sel' : ''}`} onMouseEnter={() => setHover(a.id)} onMouseLeave={() => setHover(null)} onClick={() => onPick({ id: a.id, name: a.name, preview: a.preview })}>
              <div className="avatar-media">
                {hover === a.id && a.previewVideo ? <video src={a.previewVideo} autoPlay muted loop playsInline /> : a.preview ? <img src={a.preview} alt="" loading="lazy" /> : <span>{a.name.slice(0, 1)}</span>}
              </div>
              <div className="strong small avatar-name">{a.name}</div>
              <div className="muted small">{[a.gender, a.type?.replace('_', ' ')].filter(Boolean).join(' · ')}</div>
            </button>
          ))}
          {loading && <div className="muted small center pad">Loading avatars…</div>}
        </div>
        {cursor && !loading && (
          <div className="modal-foot">
            <button type="button" className="btn ghost full" onClick={() => load(true)}>
              Load more
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
