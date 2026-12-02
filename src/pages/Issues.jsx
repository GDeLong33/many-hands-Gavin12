import { useState } from 'react';
import { Link, Outlet, useMatch } from 'react-router-dom';
import { COMMUNITY_NAME } from '../firebase.config.js';
import { useData } from '../lib/data.jsx';
import { ISSUE_VIEWS, filterIssues } from '../lib/filter.js';
import { TopBar } from '../components/Layout.jsx';
import { ScheduleList } from '../components/cards.jsx';
import SubTabs, { SCHEDULE_TABS } from '../components/SubTabs.jsx';
import { VoiceField } from '../components/Voice.jsx';
import { Segmented } from '../components/ui.jsx';

// Master-detail from 900px up. Under 900px, the list and the detail are separate full pages.
export default function IssuesPage() {
  const { issues } = useData();
  const match = useMatch('/issues/:issueId/*');
  const selectedId = match?.params.issueId;
  const hasDetail = selectedId && selectedId !== 'new';

  // Resolved issues are hidden by default so the list shows what still needs work.
  const [view, setView] = useState('active');
  const [search, setSearch] = useState('');
  const shown = filterIssues(issues, { view, search });
  const filtering = view !== 'all' || search.trim();

  const emptyText = () => {
    if (!issues.length) return 'No events yet. Add the first one.';
    if (search.trim()) return `No ${view === 'all' ? '' : `${ISSUE_VIEWS[view].toLowerCase()} `}events match "${search.trim()}".`;
    if (view === 'resolved') return 'Nothing has wrapped up yet.';
    return 'Nothing coming up. Add the next game or practice.';
  };

  return (
    <div className={`md${hasDetail ? ' md-has-detail' : ''}`}>
      <div className="md-list">
        <TopBar>Schedule</TopBar>
        <section className="hero hero-list enter">
          <p className="eyebrow">{COMMUNITY_NAME}</p>
          <h1 className="display">Schedule.</h1>
          <p className="lede">Every game, practice and team event.</p>
          <div className="hero-actions">
            <Link to="/issues/new" className="pill">New event</Link>
            <Link to="/search" className="textlink">Ask AI search</Link>
          </div>
        </section>
        <SubTabs label="Schedule view" tabs={SCHEDULE_TABS} />
        {issues.length > 0 && (
          <div className="list-tools" role="search">
            <label className="sr-only" htmlFor="issue-search">Search events</label>
            <VoiceField value={search} onChange={setSearch} mode="replace">
            <input
              id="issue-search"
              type="search"
              className="field"
              placeholder="Search events"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            </VoiceField>
            <Segmented label="Show" name="issue-view" options={ISSUE_VIEWS} value={view} onChange={setView} />
            <p className="muted-sm" aria-live="polite">
              {filtering ? `Showing ${shown.length} of ${issues.length}` : `${issues.length} ${issues.length === 1 ? 'event' : 'events'}`}
            </p>
          </div>
        )}
        <div className="md-cards">
          {shown.length ? (
            <ScheduleList issues={shown} selectedId={selectedId} newestFirst={view === 'resolved'} />
          ) : (
            <p className="empty">
              {emptyText()}
              {filtering && issues.length > 0 && (
                <> <button type="button" className="textlink" onClick={() => { setSearch(''); setView('all'); }}>Show all events</button></>
              )}
            </p>
          )}
        </div>
      </div>
      <div className="md-detail">
        {!hasDetail && <p className="md-empty">Select an event to see who's doing what.</p>}
        <Outlet />
      </div>
    </div>
  );
}
