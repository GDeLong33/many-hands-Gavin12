import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useData, useOnline } from '../lib/data.jsx';
import { useTheme } from '../lib/theme.jsx';
import AssistantMount from '../assistant/index.jsx';
import { Avatar, Icons, Loading, Logo } from './ui.jsx';

const svg = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
const NavIcons = {
  schedule: () => (<svg {...svg}><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4M7.5 14h3M13.5 14h3M7.5 17.5h3" /></svg>),
  team: () => (<svg {...svg}><path d="M8 4l-4 3 2 3 2-1v11h8V9l2 1 2-3-4-3h-2a2 2 0 0 1-4 0z" /></svg>),
  inbox: () => (<svg {...svg}><path d="M3.5 13l2.5-8h12l2.5 8v6h-17z" /><path d="M3.5 13h5l1 2.5h5l1-2.5h5" /></svg>),
  ask: () => (<svg {...svg} strokeWidth={2.1}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M18.5 16.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" /></svg>),
};

// Four tabs plus a raised AI button in the middle. Schedule covers the event list and the calendar,
// Team covers the roster and your own profile, and Inbox covers direct messages and team rooms.
const LINKS = [
  { to: '/', label: 'Home', icon: Icons.home, match: (p) => p === '/' },
  { to: '/issues', label: 'Schedule', icon: NavIcons.schedule, match: (p) => p.startsWith('/issues') || p.startsWith('/calendar') },
  { to: '/search', label: 'Ask', icon: NavIcons.ask, match: (p) => p.startsWith('/search'), center: true },
  { to: '/members', label: 'Team', icon: NavIcons.team, match: (p) => p.startsWith('/members') || p === '/me' || p.startsWith('/me/') || p.startsWith('/admin') },
  { to: '/messages', label: 'Inbox', icon: NavIcons.inbox, match: (p) => p.startsWith('/messages') || p.startsWith('/chat') },
];

// One <nav>: a bottom bar under 900px, a left sidebar from 900px up.
export default function Layout() {
  const { member } = useAuth();
  const { dark, toggle } = useTheme();
  const links = LINKS;
  const { loading } = useData();
  const online = useOnline();
  const { pathname } = useLocation();

  // Scroll to the top on a new page, but not when a dialog opens over the current one.
  const page = pathname.replace(/\/(tasks\/.*|edit|new)$/, '');
  useEffect(() => {
    // 'instant', so the CSS smooth scrolling for in-page links doesn't animate a page change.
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [page]);

  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand">
          <Logo size={30} />
          Game Plan
        </NavLink>
        <nav aria-label="Main" className="nav-links" style={{ gridTemplateColumns: `repeat(${links.length}, minmax(0, 1fr))` }}>
          {links.map(({ to, label, icon: Icon, match, center }) => {
            const on = match(pathname);
            return (
              <Link
                key={to}
                to={to}
                aria-current={on ? 'page' : undefined}
                className={`nav-link${on ? ' active' : ''}${center ? ' nav-ask' : ''}`}
              >
                <span className="nav-icon"><Icon /></span>
                {label}
              </Link>
            );
          })}
        </nav>
        <button type="button" className="sidebar-theme" role="switch" aria-checked={dark} onClick={toggle}>
          {dark ? <Icons.sun /> : <Icons.moon />}
          {dark ? 'Light mode' : 'Dark mode'}
        </button>
        {member && (
          <NavLink to="/me" className="sidebar-me">
            <Avatar id={member.id} name={member.name} size={32} />
            <span>{member.name}</span>
          </NavLink>
        )}
      </aside>
      <main className="content">
        {!online && (
          <div role="status" className="offline-pill">
            <Icons.offline />
            You're offline. What you've already seen is saved on this device.
          </div>
        )}
        {loading ? <Loading /> : <Outlet />}
      </main>
      {!loading && <AssistantMount />}
    </div>
  );
}

// The small centered title bar at the top of each mobile screen.
export function TopBar({ children }) {
  return <header className="topbar">{children}</header>;
}
