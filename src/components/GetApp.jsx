import { useEffect, useRef, useState } from 'react';

// The Android app (mobile/) is published by .github/workflows/android.yml as a GitHub Release.
// This link always points at the newest build.
export const ANDROID_APK_URL = 'https://github.com/GDeLong33/many-hands-Gavin12/releases/latest/download/many-hands.apk';

const DISMISS_KEY = 'mh-get-app-dismissed';

function platform() {
  if (typeof window === 'undefined') return 'hidden';
  // Inside the Android app the Flutter shell adds this channel, and the app is already installed.
  if (window.NativeSpeech) return 'hidden';
  // Already opened from the home screen.
  if (window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone) return 'hidden';
  const ua = navigator.userAgent || '';
  const iOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  return iOS ? 'ios' : 'android';
}

function readDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

const DownloadIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 4v11" /><path d="M7 10l5 5 5-5" /><path d="M5 20h14" />
  </svg>
);

// A small pill in the top-right corner: download the Android app, or (on iPhone) how to add it to the home screen.
export default function GetApp() {
  const [kind] = useState(platform);
  const [dismissed, setDismissed] = useState(readDismissed);
  const [showHelp, setShowHelp] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    if (!showHelp) return undefined;
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !boxRef.current?.contains(e.target)) setShowHelp(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [showHelp]);

  if (kind === 'hidden' || dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Private mode: it just comes back next visit.
    }
  };

  return (
    <div className="get-app" ref={boxRef}>
      {kind === 'android' ? (
        <a className="get-app-pill" href={ANDROID_APK_URL} download title="Get the Android app">
          <DownloadIcon />
          <span className="get-app-long">Get the Android app</span>
          <span className="get-app-short">Get app</span>
        </a>
      ) : (
        <button type="button" className="get-app-pill" title="Add to Home Screen" aria-expanded={showHelp} onClick={() => setShowHelp((v) => !v)}>
          <DownloadIcon />
          <span className="get-app-long">Add to Home Screen</span>
          <span className="get-app-short">Install</span>
        </button>
      )}
      <button type="button" className="get-app-close" aria-label="Hide this" onClick={dismiss}>×</button>
      {showHelp && (
        <div className="get-app-help" role="dialog" aria-label="Add Many Hands to your home screen">
          <strong>Install on iPhone</strong>
          <ol>
            <li>Tap the <b>Share</b> button in Safari (the square with an arrow).</li>
            <li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li>
          </ol>
          <span className="muted-sm">Many Hands then opens full screen, like an app.</span>
        </div>
      )}
    </div>
  );
}
