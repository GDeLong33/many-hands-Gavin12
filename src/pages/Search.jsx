import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { COMMUNITY_NAME } from '../firebase.config.js';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { aiSearch } from '../lib/ai-search.js';
import { TopBar } from '../components/Layout.jsx';
import { IssueCard, MyTaskCard } from '../components/cards.jsx';
import { VoiceField } from '../components/Voice.jsx';
import { Avatar, ErrorNote } from '../components/ui.jsx';

const EXAMPLES = [
  'Tasks that still need someone this week',
  "What's overdue?",
  'Anything to do with food or meals',
  'My unfinished tasks',
  'Who has the most on their plate?',
];

// Search in plain language, typed or spoken. /search?q=... runs the search straight away,
// so the Home page search box can hand a question over.
export default function Search() {
  const { member } = useAuth();
  const { issues, tasks, members, activeTaskCount } = useData();
  const [params, setParams] = useSearchParams();
  const [question, setQuestion] = useState(params.get('q') || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [asked, setAsked] = useState('');
  const ran = useRef(false);

  const run = async (q = question) => {
    const text = q.trim();
    if (!text || busy) return;
    setBusy(true);
    setError('');
    setAsked(text);
    setParams({ q: text }, { replace: true });
    try {
      setResult(await aiSearch(text, { issues, tasks, members, me: member }));
    } catch (e) {
      setResult(null);
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!ran.current && params.get('q')) {
      ran.current = true;
      run(params.get('q'));
    }
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const empty = result && !result.issues.length && !result.tasks.length && !result.members.length;

  return (
    <>
      <TopBar>Search</TopBar>
      <section className="hero hero-list enter">
        <p className="eyebrow">{COMMUNITY_NAME}</p>
        <h1 className="display">Ask anything.</h1>
        <p className="lede">Type or tap the mic and say what you're looking for, the way you'd ask a friend.</p>
      </section>

      <form className="ai-search" role="search" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <div className="ai-search-row">
          <label className="sr-only" htmlFor="ai-q">Search with AI</label>
          <VoiceField value={question} onChange={setQuestion} mode="replace" onFinal={run}>
            <input
              id="ai-q"
              className="field"
              type="search"
              autoFocus
              maxLength={300}
              placeholder="e.g. unclaimed tasks at the park"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </VoiceField>
          <button type="submit" className="pill" disabled={busy || !question.trim()}>
            {busy ? 'Searching…' : 'Search'}
          </button>
        </div>
        {!result && !busy && (
          <div className="ai-examples" aria-label="Try one of these">
            {EXAMPLES.map((ex) => (
              <button key={ex} type="button" className="ai-example" onClick={() => { setQuestion(ex); run(ex); }}>
                {ex}
              </button>
            ))}
          </div>
        )}
        <ErrorNote>{error}</ErrorNote>
      </form>

      {busy && <p className="ai-search muted" aria-live="polite">Looking through {issues.length} issues, {tasks.length} tasks and {members.length} members…</p>}

      {result && !busy && (
        <div className="ai-results" aria-live="polite">
          {result.summary && <p className="ai-summary">{result.summary}</p>}
          {empty && <p className="empty">Nothing matched "{asked}". Try different words.</p>}

          {result.tasks.length > 0 && (
            <section aria-labelledby="ai-tasks">
              <h2 id="ai-tasks">Tasks ({result.tasks.length})</h2>
              <div className="grid">
                {result.tasks.map((t) => <MyTaskCard key={t.id} task={t} />)}
              </div>
            </section>
          )}

          {result.issues.length > 0 && (
            <section aria-labelledby="ai-issues">
              <h2 id="ai-issues">Issues ({result.issues.length})</h2>
              <div className="grid">
                {result.issues.map((i) => <IssueCard key={i.id} issue={i} tinted />)}
              </div>
            </section>
          )}

          {result.members.length > 0 && (
            <section aria-labelledby="ai-members">
              <h2 id="ai-members">Members ({result.members.length})</h2>
              <div className="grid">
                {result.members.map((m) => (
                  <Link key={m.id} to={`/members/${m.id}`} className="card ai-member">
                    <Avatar id={m.id} name={m.name} size={40} />
                    <div className="stack-xs">
                      <span>{m.name}</span>
                      <span className="muted-sm">{activeTaskCount(m.id)} active tasks</span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </>
  );
}
