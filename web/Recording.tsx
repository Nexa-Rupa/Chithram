import React, { useEffect, useRef, useState } from 'react';
import { api, type RecordingInfo } from './api.ts';

const ACCEPT = 'audio/*,video/mp4,video/quicktime,video/webm,.m4a,.opus,.ogg,.oga,.3gp,.m4b,.mka';
export const clock = (s: number) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;

/** Choose a recording for the whole video. Uploads right away, so its length shows before the script is written. */
export function RecordingField({ value, onChange, script, onScript, disabled }: { value: RecordingInfo | null; onChange: (r: RecordingInfo | null) => void; script: string; onScript: (s: string) => void; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [err, setErr] = useState('');
  const [sound, setSound] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => () => URL.revokeObjectURL(sound), [sound]);

  async function take(file?: File | null) {
    if (!file || busy || disabled) return;
    setBusy(true);
    setErr('');
    try {
      onChange(await api.uploadRecording(file));
      setSound(URL.createObjectURL(file));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div className="recording">
      <input ref={input} type="file" accept={ACCEPT} hidden onChange={(e) => take(e.target.files?.[0])} />
      <div
        className={`drop ${over ? 'over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          take(e.dataTransfer.files[0]);
        }}
      >
        {value ? (
          <div className="drop-file">
            <span className="strong">{value.name}</span>
            <span className="muted small">{clock(value.duration)} long</span>
          </div>
        ) : (
          <div className="drop-file">
            <span className="strong">{busy ? 'Reading your file…' : 'Drop your audio here'}</span>
            <span className="muted small">MP3, M4A, WAV, OGG, a WhatsApp voice note or a phone video. Up to 10 minutes.</span>
          </div>
        )}
        <button type="button" className="btn ghost sm" disabled={busy || disabled} onClick={() => input.current?.click()}>
          {value ? 'Change file' : 'Choose file'}
        </button>
      </div>
      {value && sound && <audio controls src={sound} />}
      {err && <div className="error small">{err}</div>}
      <label className="field">
        <span className="field-label">What you say in it (optional)</span>
        <textarea rows={3} value={script} disabled={disabled} onChange={(e) => onScript(e.target.value)} placeholder="Paste your script, if you have it" />
        <span className="muted small">Makes the captions exact. Without it, Chithram listens and writes down what it hears; that works well in English and is much less accurate in Indian languages.</span>
      </label>
    </div>
  );
}

/** One scene's own audio, in the editor. */
export function SceneAudio({ src, disabled, onFile, onClear }: { src?: string; disabled?: boolean; onFile: (f: File) => Promise<unknown>; onClear: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const run = async (job: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await job();
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  return (
    <div className="scene-audio">
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) run(() => onFile(f));
        }}
      />
      {src && <audio controls preload="none" src={src} />}
      {!disabled && (
        <button type="button" className="link small" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? 'Working…' : src ? 'Replace audio' : 'Use my own audio for this scene'}
        </button>
      )}
      {src && !disabled && !busy && (
        <button type="button" className="link small" onClick={() => run(onClear)}>
          Remove
        </button>
      )}
    </div>
  );
}
