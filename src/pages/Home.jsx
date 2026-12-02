import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { COMMUNITY_NAME } from '../firebase.config.js';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { TopBar } from '../components/Layout.jsx';
import { MyTaskCard, OpenTaskCard, ScheduleList } from '../components/cards.jsx';
import { Avatar, HealthBadge, Icons, firstName } from '../components/ui.jsx';
import { VoiceField } from '../components/Voice.jsx';
import { bySoonestDue, isOverdue, parseLocal, todayISO } from '../lib/dates.js';

// Scoreboard-style countdown to the next event, with how many of its jobs are filled.
function NextUp({ event, jobs }) {
  const days = Math.round((parseLocal(event.dueDate) - parseLocal(todayISO())) / 86400000);
  const filled = jobs.filter((j) => j.assigneeId).length;
  const when = parseLocal(event.dueDate).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
  return (
    <Link to={`/issues/${event.id}`} className="next-up enter" aria-label={`Next up: ${event.title}, ${when}`}>
      <div className="next-up-count" aria-hidden="true">
        <b>{days === 0 ? 'NOW' : days}</b>
        <span>{days === 0 ? 'Today' : days === 1 ? 'Day' : 'Days'}</span>
      </div>
      <div className="next-up-body">
        <span className="next-up-label">Next up</span>
        <span className="next-up-title">{event.title}</span>
        <span className="next-up-meta">
          {when} · {jobs.length ? `${filled} of ${jobs.length} jobs filled` : 'No jobs yet'}
        </span>
      </div>
    </Link>
  );
}

function timeOfDay(date) {
  const hour = date.getHours();
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

export default function Home() {
  const { user, member } = useAuth();
  const { issues, tasks, tasksFor } = useData();
  const now = new Date();
  // The next game, practice or team event that hasn't happened yet.
  const today = todayISO(now);
  const nextUp = issues
    .filter((i) => i.status !== 'resolved' && i.dueDate && i.dueDate >= today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  const part = timeOfDay(now);
  const weekday = now.toLocaleDateString([], { weekday: 'long' });

  const active = issues.filter((i) => i.status !== 'resolved').sort(bySoonestDue);
  const issueTitle = (id) => issues.find((i) => i.id === id)?.title;
  // Skips tasks left behind by a deleted issue, since nobody can open those.
  const open = tasks.filter((t) => t.status === 'todo' && !t.assigneeId && issueTitle(t.issueId)).sort(bySoonestDue);
  // What you're holding and haven't finished. Done tasks stay on the Me page.
  const mine = tasks.filter((t) => t.assigneeId === user.uid && t.status !== 'done' && issueTitle(t.issueId)).sort(bySoonestDue);
  const overdue = mine.filter((t) => isOverdue(t)).length;

  const navigate = useNavigate();
  const [question, setQuestion] = useState('');
  const ask = (q = question) => q.trim() && navigate(`/search?q=${encodeURIComponent(q.trim())}`);

  const scrollToOpen = () => document.getElementById('h-open')?.scrollIntoView({ behavior: 'smooth' });

  return (
    <>
      <TopBar>{COMMUNITY_NAME}</TopBar>
      <section className="hero enter">
        <Link to="/me" className="hero-me" aria-label="My card">
          <Avatar id={user.uid} name={member.name} size={40} />
        </Link>
        <p className="eyebrow">{weekday} {part}</p>
        <h1 className="display">Let's go, {firstName(member.name)}.</h1>
        <p className="lede">
          {open.length ? "Glad you're here. A few jobs still need someone." : "Glad you're here. Every job has someone right now."}
        </p>
        <div className="hero-actions">
          <button type="button" className="pill" onClick={scrollToOpen}>See open jobs</button>
          <Link to="/issues" className="textlink">All events<Icons.chevron /></Link>
        </div>
        <form className="home-search" role="search" onSubmit={(e) => { e.preventDefault(); ask(); }}>
          <label className="sr-only" htmlFor="home-q">Ask AI search</label>
          <VoiceField value={question} onChange={setQuestion} mode="replace" onFinal={ask}>
            <input id="home-q" className="field" type="search" maxLength={300} placeholder="Ask AI: who's on snacks Saturday?" value={question} onChange={(e) => setQuestion(e.target.value)} />
          </VoiceField>
          <button type="submit" className="pill" disabled={!question.trim()}>Ask</button>
        </form>
      </section>

      {nextUp && <NextUp event={nextUp} jobs={tasksFor(nextUp.id)} />}

      {mine.length > 0 && (
        <section aria-labelledby="h-mine" className="band band-tight">
          <div className="band-inner">
            <div className="section-head">
              <h2 id="h-mine" className="headline">Your jobs.</h2>
              <p className="sub">
                {mine.length} on your plate{overdue > 0 && `, ${overdue} overdue`}. Soonest due first.
              </p>
            </div>
            <div className="grid grid-issues">
              {mine.map((task) => <MyTaskCard key={task.id} task={task} />)}
            </div>
            <p className="center-text more-link"><Link to="/me" className="textlink">Everything you're on, including finished jobs<Icons.chevron /></Link></p>
          </div>
        </section>
      )}

      <section aria-labelledby="h-open" className="band band-alt">
        <div className="band-inner">
          <div className="section-head">
            <HealthBadge label="Unclaimed" />
            <h2 id="h-open" className="headline">Jobs that need someone.</h2>
            <p className="sub">Grab one and it's yours.</p>
          </div>
          {open.length ? (
            <div className="grid grid-tasks job-strip">
              {open.map((task) => <OpenTaskCard key={task.id} task={task} issueTitle={issueTitle(task.issueId)} large />)}
            </div>
          ) : (
            <p className="empty">Nothing is waiting for someone right now.</p>
          )}
        </div>
      </section>

      <section aria-labelledby="h-issues" className="band">
        <div className="band-inner">
          <div className="section-head">
            <h2 id="h-issues" className="headline">Coming up.</h2>
            <p className="sub">{active.length} upcoming {active.length === 1 ? 'event' : 'events'}</p>
          </div>
          {active.length ? (
            <>
            <ScheduleList issues={active.slice(0, 8)} />
            {active.length > 8 && <p className="more-link"><Link to="/issues" className="textlink">Full schedule ({active.length} events)<Icons.chevron /></Link></p>}
            </>
          ) : (
            <p className="empty">Nothing coming up. <Link to="/issues/new">Add an event</Link>.</p>
          )}
        </div>
      </section>
    </>
  );
}
