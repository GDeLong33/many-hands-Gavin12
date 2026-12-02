import { useRef, useState } from 'react';
import { VoiceField } from '../components/Voice.jsx';
import { Link } from 'react-router-dom';
import { COMMUNITY_NAME } from '../firebase.config.js';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { filterMembers } from '../lib/filter.js';
import { TopBar } from '../components/Layout.jsx';
import { Avatar } from '../components/ui.jsx';

export default function Members() {
  const { user } = useAuth();
  const { members, activeTaskCount, tasks } = useData();
  const doneCount = (id) => tasks.filter((t) => t.assigneeId === id && t.status === 'done').length;
  const [search, setSearch] = useState('');
  const searchRef = useRef(null);
  const query = search.trim();
  const shown = filterMembers(members, search).sort((a, b) => (a.id === user.uid ? -1 : b.id === user.uid ? 1 : 0));

  // Clearing puts focus back in the box, ready for the next search.
  const clearSearch = () => {
    setSearch('');
    searchRef.current?.focus();
  };

  return (
    <>
      <TopBar>Team</TopBar>
      <section className="hero enter">
        <p className="eyebrow">{COMMUNITY_NAME}</p>
        <h1 className="display">Roster.</h1>
        <p className="lede">{members.length} {members.length === 1 ? 'family' : 'families'} on the team. Tap anyone to see what they're covering.</p>
      </section>
      <section className="band band-alt band-fill" aria-label="All members">
        <div className="band-inner">
          {members.length > 0 && (
            <div className="list-tools member-tools" role="search">
              <label className="sr-only" htmlFor="member-search">Search members by name, email or phone</label>
              <VoiceField value={search} onChange={setSearch} mode="replace">
              <input
                id="member-search"
                ref={searchRef}
                type="search"
                className="field"
                placeholder="Search by name, email or phone"
                autoComplete="off"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              </VoiceField>
              <p className="muted-sm" aria-live="polite">
                {query ? `Showing ${shown.length} of ${members.length}` : `${members.length} ${members.length === 1 ? 'member' : 'members'}`}
                {query && shown.length > 0 && (
                  <> · <button type="button" className="textlink small" onClick={clearSearch}>Clear search</button></>
                )}
              </p>
            </div>
          )}
          {shown.length ? (
            <ol className="roster">
              {shown.map((m) => {
                const isMe = m.id === user.uid;
                const active = activeTaskCount(m.id);
                return (
                  <li key={m.id}>
                    <Link to={isMe ? '/me' : `/members/${m.id}`} className={`roster-row${isMe ? ' is-me' : ''}`}>
                      {m.number
                        ? <span className="roster-num" aria-label={`Number ${m.number}`}>{m.number}</span>
                        : <span className="roster-num is-empty" aria-hidden="true">–</span>}
                      <Avatar id={m.id} name={m.name} size={44} />
                      <span className="roster-body">
                        <span className="roster-name">{m.name}{isMe && <span className="badge tone-accent">You</span>}</span>
                        <span className="roster-meta">{active} active · {doneCount(m.id)} done</span>
                      </span>
                      <span className="roster-go" aria-hidden="true">›</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          ) : query ? (
            <p className="empty">
              No members match "{query}". Check the spelling, or try part of a name, an email, or a phone number.{' '}
              <button type="button" className="textlink" onClick={clearSearch}>Clear search</button>
            </p>
          ) : null}
        </div>
      </section>
    </>
  );
}
