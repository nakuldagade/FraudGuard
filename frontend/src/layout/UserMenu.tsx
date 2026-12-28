import { LogOut, Settings } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { humanize } from '../lib/format';
import { useDismiss } from '../lib/useDismiss';

export function UserMenu() {
  const { session, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(box, open, close);
  if (!session) return null;

  return (
    <div className="menu-anchor" ref={box}>
      <button type="button" className="avatar avatar-button" aria-label="Account menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {session.username.charAt(0).toUpperCase()}
      </button>
      {open && (
        <div className="menu glass glass-dense">
          <p className="menu-user"><strong>{session.username}</strong><span className="muted">{humanize(session.role)}</span></p>
          <Link to="/app/settings" className="menu-item" onClick={close}><Settings size={17} aria-hidden="true" /> Profile and settings</Link>
          <button type="button" className="menu-item" onClick={logout}><LogOut size={17} aria-hidden="true" /> Sign out</button>
        </div>
      )}
    </div>
  );
}
