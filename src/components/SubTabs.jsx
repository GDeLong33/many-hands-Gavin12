import { NavLink } from 'react-router-dom';

// A row of tabs that switches between two pages sharing one nav item
// (Schedule: list and calendar; Inbox: direct messages and team rooms).
export default function SubTabs({ label, tabs }) {
  return (
    <nav className="subtabs" aria-label={label}>
      {tabs.map(({ to, text, end }) => (
        <NavLink key={to} to={to} end={end} className="subtab">
          {text}
        </NavLink>
      ))}
    </nav>
  );
}

export const SCHEDULE_TABS = [
  { to: '/issues', text: 'List' },
  { to: '/calendar', text: 'Calendar' },
];

export const INBOX_TABS = [
  { to: '/messages', text: 'Direct' },
  { to: '/chat', text: 'Team rooms' },
];
