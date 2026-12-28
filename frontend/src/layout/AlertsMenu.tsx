import { Bell, ListChecks, TriangleAlert } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useDismiss } from '../lib/useDismiss';
import type { Alert } from './useAlerts';

const SEEN_KEY = 'fraudguard.alerts-seen';
const readSeen = () => {
  try {
    return sessionStorage.getItem(SEEN_KEY) ?? '';
  } catch {
    return '';
  }
};

export function AlertsMenu({ alerts }: { alerts: Alert[] }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(readSeen);
  const box = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(box, open, close);

  const signature = alerts.map((a) => a.id).join(',');
  const unread = alerts.some((a) => !seen.split(',').includes(a.id));

  const toggle = () => {
    setOpen((o) => !o);
    setSeen(signature);
    try {
      sessionStorage.setItem(SEEN_KEY, signature);
    } catch {
      /* the dot will come back after a reload */
    }
  };

  return (
    <div className="menu-anchor" ref={box}>
      <button type="button" className="icon-btn" aria-label={unread ? 'Notifications, new' : 'Notifications'} aria-expanded={open} onClick={toggle}>
        <Bell size={19} strokeWidth={1.8} aria-hidden="true" />
        {unread && <span className="bell-dot" />}
      </button>
      {open && (
        <div className="menu alerts glass glass-dense" role="region" aria-label="Notifications">
          {alerts.length === 0 && <p className="menu-empty">Nothing needs you right now.</p>}
          {alerts.map((a) => (
            <Link key={a.id} to={a.to} className={`alert alert-${a.tone}`} onClick={close}>
              {a.tone === 'problem' ? <TriangleAlert size={18} aria-hidden="true" /> : <ListChecks size={18} aria-hidden="true" />}
              <span><strong>{a.title}</strong><span className="muted">{a.detail}</span></span>
            </Link>
          ))}
          <Link to="/app/settings" className="menu-foot" onClick={close}>Choose what to be told about</Link>
        </div>
      )}
    </div>
  );
}
