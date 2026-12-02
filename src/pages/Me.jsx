import { Link, Outlet } from 'react-router-dom';
import { COMMUNITY_NAME } from '../firebase.config.js';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { TopBar } from '../components/Layout.jsx';
import { MyTaskCard, ScheduleList } from '../components/cards.jsx';
import { Avatar, Icons, ThemeSwitch, firstName } from '../components/ui.jsx';
import { useTheme } from '../lib/theme.jsx';
import { DetailRows } from './MemberProfile.jsx';
import { bySoonestDue } from '../lib/dates.js';

export default function Me() {
  const { user, member, isAdmin, logOut } = useAuth();
  const { dark, toggle } = useTheme();
  const { issues, tasks } = useData();
  const myIssues = issues.filter((i) => i.ownerId === user.uid);
  const myTasks = tasks.filter((t) => t.assigneeId === user.uid).sort(bySoonestDue);

  return (
    <>
      <TopBar>My card</TopBar>
      <section className="hero hero-player enter">
        <div className="player-card">
          <Avatar id={user.uid} name={member.name} size={84} />
          <div className="player-info">
            <p className="eyebrow">{COMMUNITY_NAME}</p>
            <h1 className="display-sm">{member.number && <span className="jersey-tag">#{member.number}</span>}{member.name}</h1>
            <dl className="player-stats">
              <div><dt>Active</dt><dd>{myTasks.filter((t) => t.status !== 'done').length}</dd></div>
              <div><dt>Done</dt><dd>{myTasks.filter((t) => t.status === 'done').length}</dd></div>
              <div><dt>Events</dt><dd>{myIssues.length}</dd></div>
            </dl>
          </div>
        </div>
        <p className="lede">Thanks for helping out, {firstName(member.name)}.</p>
        <div className="hero-actions">
          <Link to="/me/edit" className="pill">Edit profile</Link>
          {isAdmin && <Link to="/admin" className="textlink">Admin tools<Icons.chevron /></Link>}
        </div>
      </section>
      <section className="band band-tight" aria-label="My details">
        <div className="band-inner narrow stack-md">
          <DetailRows member={member} />
          <ThemeSwitch dark={dark} onToggle={toggle} />
          {isAdmin && <Link to="/admin" className="textlink center">Open the admin page<Icons.chevron /></Link>}
        </div>
      </section>
      <section className="band band-alt" aria-labelledby="h-my-issues">
        <div className="band-inner stack-md">
          <h2 id="h-my-issues" className="headline-sm">My events.</h2>
          {myIssues.length ? (
            <ScheduleList issues={myIssues} />
          ) : (
            <p className="empty">You haven't added an event yet. <Link to="/issues/new">Add one</Link>.</p>
          )}
        </div>
      </section>
      <section className="band" aria-labelledby="h-my-tasks">
        <div className="band-inner stack-md">
          <h2 id="h-my-tasks" className="headline-sm">My jobs.</h2>
          {myTasks.length ? (
            <div className="grid grid-issues">{myTasks.map((t) => <MyTaskCard key={t.id} task={t} />)}</div>
          ) : (
            <p className="empty">Nothing on your plate. <Link to="/">See open jobs</Link>.</p>
          )}
          <button type="button" className="textlink center muted-link" onClick={logOut}>Log out</button>
        </div>
      </section>
      <Outlet />
    </>
  );
}
