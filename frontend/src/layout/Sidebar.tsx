import { LogOut, PanelLeftClose, PanelLeftOpen, Settings, X } from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { Logo } from '../components/Logo';
import { formatNumber, humanize } from '../lib/format';
import { setPreferences, usePreferences } from '../lib/preferences';
import { ADMIN_NAV, WORK_NAV, type NavItem } from './nav';

interface Props {
  waiting?: number; // payments no analyst has looked at yet
  open: boolean; // small screens: the drawer is showing
  onClose: () => void;
}

function Item({ item, badge, onClick }: { item: NavItem; badge?: number; onClick: () => void }) {
  const Icon = item.icon;
  return (
    <NavLink to={item.to} end={item.end} className="nav-item" onClick={onClick} title={item.label}>
      <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
      <span className="nav-label">{item.label}</span>
      {!!badge && <span className="nav-badge num" aria-label={`${formatNumber(badge)} waiting`}>{badge > 999 ? '999+' : badge}</span>}
    </NavLink>
  );
}

export function Sidebar({ waiting, open, onClose }: Props) {
  const { session, logout } = useAuth();
  const { sidebar } = usePreferences();
  const compact = sidebar === 'compact';

  return (
    <>
      {open && <button type="button" className="scrim" aria-label="Close menu" onClick={onClose} />}
      <aside className={`sidebar glass ${open ? 'sidebar-open' : ''}`} aria-label="Sidebar">
        <div className="sidebar-top">
          <Link to="/" className="sidebar-logo" aria-label="FraudGuard home page"><Logo /></Link>
          <button type="button" className="icon-btn sidebar-close" aria-label="Close menu" onClick={onClose}><X size={20} /></button>
        </div>

        <nav className="nav" aria-label="Main">
          {WORK_NAV.map((item) => <Item key={item.to} item={item} badge={item.to === '/app/queue' ? waiting : undefined} onClick={onClose} />)}
          {session?.role === 'ADMIN' && (
            <div className="nav-group" role="group" aria-label="Admin">
              <p className="nav-heading">Admin</p>
              {ADMIN_NAV.map((item) => <Item key={item.to} item={item} onClick={onClose} />)}
            </div>
          )}
        </nav>

        <div className="sidebar-foot">
          <button
            type="button"
            className="nav-item sidebar-collapse"
            onClick={() => setPreferences({ sidebar: compact ? 'full' : 'compact' })}
            aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {compact ? <PanelLeftOpen size={19} strokeWidth={1.8} /> : <PanelLeftClose size={19} strokeWidth={1.8} />}
            <span className="nav-label">Collapse</span>
          </button>
          <NavLink to="/app/settings" className="nav-item" onClick={onClose} title="Settings">
            <Settings size={19} strokeWidth={1.8} aria-hidden="true" />
            <span className="nav-label">Settings</span>
          </NavLink>
          <button type="button" className="nav-item" onClick={logout} title="Sign out">
            <LogOut size={19} strokeWidth={1.8} aria-hidden="true" />
            <span className="nav-label">Sign out</span>
          </button>
          <Link to="/app/settings" className="sidebar-user" onClick={onClose} title={session?.username}>
            <span className="avatar" aria-hidden="true">{session?.username.charAt(0).toUpperCase()}</span>
            <span className="sidebar-user-text">
              <strong>{session?.username}</strong>
              <span>{humanize(session?.role ?? '')}</span>
            </span>
          </Link>
        </div>
      </aside>
    </>
  );
}
