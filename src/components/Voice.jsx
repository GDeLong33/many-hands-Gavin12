import { useEffect, useRef, useState } from 'react';
import { appendSpoken, listen, voiceSupported } from '../lib/voice.js';

const MicIcon = (p) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0" />
    <path d="M12 18v3" />
  </svg>
);

// A mic button for a text field. 'replace' swaps the field's text for what was said (search boxes);
// 'append' adds it after what's already typed (titles, descriptions, comments).
// onFinal(text) runs when the speaker stops, with the field's final text.
export function VoiceButton({ value, onChange, mode = 'append', onFinal, label = 'Speak instead of typing' }) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const stopRef = useRef(null);
  const latest = useRef(value);
  latest.current = value;

  useEffect(() => () => stopRef.current?.(), []);

  if (!voiceSupported()) return null;

  const toggle = () => {
    if (listening) {
      stopRef.current?.();
      return;
    }
    setError('');
    const base = latest.current || '';
    let finalText = null;
    setListening(true);
    stopRef.current = listen({
      onResult: (spoken, isFinal) => {
        const next = mode === 'replace' ? spoken : appendSpoken(base, spoken);
        onChange(next);
        if (isFinal) finalText = next;
      },
      onError: setError,
      onEnd: () => {
        setListening(false);
        stopRef.current = null;
        if (finalText && onFinal) onFinal(finalText);
      },
    });
  };

  return (
    <>
      <button
        type="button"
        className={`mic-btn${listening ? ' is-listening' : ''}`}
        aria-label={listening ? 'Stop listening' : label}
        aria-pressed={listening}
        title={listening ? 'Listening… tap to stop' : label}
        onClick={toggle}
      >
        <MicIcon />
      </button>
      {error && <span className="mic-error" role="alert">{error}</span>}
    </>
  );
}

// Wraps a text field so the mic sits inside its right edge.
export function VoiceField({ children, value, onChange, mode, onFinal, multiline }) {
  return (
    <div className={`voice-wrap${multiline ? ' is-multiline' : ''}`}>
      {children}
      <VoiceButton value={value} onChange={onChange} mode={mode} onFinal={onFinal} />
    </div>
  );
}
