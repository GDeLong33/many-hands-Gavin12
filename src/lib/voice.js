// Voice to text.
// In a browser (Chrome, Edge, Safari on iPhone) this uses the built-in SpeechRecognition.
// Inside the Android app, the WebView has no speech API, so the Flutter shell (mobile/) adds a
// `NativeSpeech` channel: the page asks it to listen and Flutter calls window.__manyHandsSpeech back.

const BrowserRecognition = () =>
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : undefined;
const nativeChannel = () => (typeof window !== 'undefined' ? window.NativeSpeech : undefined);

export function voiceSupported() {
  return Boolean(nativeChannel() || BrowserRecognition());
}

const MESSAGES = {
  'not-allowed': 'Microphone access is blocked. Allow it in your browser or phone settings.',
  'service-not-allowed': 'Microphone access is blocked. Allow it in your browser or phone settings.',
  'no-speech': "Didn't catch anything. Try again.",
  'audio-capture': 'No microphone was found.',
  network: 'Voice needs an internet connection.',
};
const friendly = (code) => MESSAGES[code] || 'Voice input stopped. Try again.';

// Starts listening. onResult(text, isFinal) gets the words so far; onEnd() runs once when listening stops.
// Returns a function that stops listening early.
export function listen({ onResult, onEnd, onError }) {
  let ended = false;
  const finish = () => {
    if (ended) return;
    ended = true;
    onEnd?.();
  };

  const channel = nativeChannel();
  if (channel) {
    window.__manyHandsSpeech = {
      result: (text, isFinal) => onResult?.(text, isFinal),
      error: (code) => onError?.(friendly(code)),
      end: finish,
    };
    channel.postMessage('start');
    return () => channel.postMessage('stop');
  }

  const Recognition = BrowserRecognition();
  if (!Recognition) {
    onError?.('Voice input is not supported in this browser.');
    finish();
    return () => {};
  }
  const rec = new Recognition();
  rec.lang = navigator.language || 'en-US';
  rec.interimResults = true;
  rec.continuous = false;
  rec.onresult = (event) => {
    const text = Array.from(event.results).map((r) => r[0].transcript).join('');
    const isFinal = event.results[event.results.length - 1].isFinal;
    onResult?.(text, isFinal);
  };
  rec.onerror = (event) => {
    if (event.error !== 'aborted') onError?.(friendly(event.error));
  };
  rec.onend = finish;
  try {
    rec.start();
  } catch {
    finish();
  }
  return () => rec.stop();
}

// Adds spoken words after what was already typed.
export function appendSpoken(base, spoken) {
  const before = base.trimEnd();
  if (!before) return spoken;
  if (!spoken) return before;
  return `${before} ${spoken}`;
}
