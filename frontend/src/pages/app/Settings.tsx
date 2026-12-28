import { LogOut } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../../auth/useAuth';
import { Segmented, Switch } from '../../components/ui/Controls';
import { ErrorNote, Skeleton } from '../../components/ui/States';
import { fetchMe } from '../../lib/api';
import { formatTime, humanize, plural } from '../../lib/format';
import { DEFAULTS, setPreferences, usePreferences } from '../../lib/preferences';
import { useApi } from '../../lib/useApi';

function Row({ title, detail, children }: { title: string; detail?: string; children: ReactNode }) {
  return <div className="setting"><div><h3>{title}</h3>{detail && <p className="muted">{detail}</p>}</div><div className="setting-control">{children}</div></div>;
}

function useMinutesLeft(expiresAt: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  return Math.max(0, Math.ceil((expiresAt - now) / 60_000));
}

const CAN: Record<string, string> = {
  ANALYST: 'See every payment, read why it was decided, and record verdicts.',
  ADMIN: 'Everything an analyst can do, plus operations, recovery and training data.',
};

const SHORTCUTS: [string, string][] = [
  ['/', 'Go to search'], ['F', 'Confirm fraud'], ['L', 'Mark legitimate'], ['A', 'Ask for another look'], ['J', 'Next payment in the queue'], ['K', 'Previous payment in the queue'],
];

// Profile and preferences. The profile is read-only because the backend has no way to change it, and the page says so.
export default function Settings() {
  const { session, logout } = useAuth();
  const navigate = useNavigate();
  const me = useApi('me', fetchMe);
  const p = usePreferences();
  const left = useMinutesLeft(session?.expiresAt ?? 0);
  const changed = (Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]).some((k) => p[k] !== DEFAULTS[k]);

  return (
    <div className="settings">
      <div className="page-head"><h1>Settings</h1></div>

      <section aria-labelledby="profile-title">
        <h2 id="profile-title">Profile</h2>
        {me.error && <ErrorNote what="Your profile could not be loaded." error={me.error} onRetry={me.refetch} />}
        {!me.data && !me.error && <Skeleton height={34} count={2} />}
        {me.data && (
          <div className="profile">
            <span className="avatar avatar-large" aria-hidden="true">{me.data.username.charAt(0).toUpperCase()}</span>
            <div>
              <p className="profile-name break">{me.data.username}</p>
              <p>{humanize(me.data.role)}</p>
              <p className="muted">{CAN[me.data.role]}</p>
            </div>
          </div>
        )}
        <p className="field-hint">Names, passwords and roles are set on the server by whoever runs FraudGuard, so they cannot be changed here.</p>
      </section>

      <section aria-labelledby="session-title">
        <h2 id="session-title">Session</h2>
        <Row title={`Signed in for another ${plural(left, 'minute')}`} detail={session ? `You will be asked to sign in again at ${formatTime(new Date(session.expiresAt).toISOString())}. Closing this tab also signs you out.` : undefined}>
          <button type="button" className="btn" onClick={() => { logout(); void navigate('/signin'); }}><LogOut size={16} aria-hidden="true" /> Sign out</button>
        </Row>
      </section>

      <section aria-labelledby="work-title">
        <h2 id="work-title">Pages and lists</h2>
        <Row title="Refresh by itself" detail="How often open pages fetch new numbers.">
          <Segmented label="Refresh by itself" value={p.refreshSeconds} options={[{ value: 0, label: 'Never' }, { value: 10, label: '10 s' }, { value: 30, label: '30 s' }, { value: 60, label: '1 min' }]} onChange={(refreshSeconds) => setPreferences({ refreshSeconds })} />
        </Row>
        <Row title="Payments per page"><Segmented label="Payments per page" value={p.pageSize} options={[{ value: 20, label: '20' }, { value: 50, label: '50' }, { value: 100, label: '100' }]} onChange={(pageSize) => setPreferences({ pageSize })} /></Row>
        <Row title="Chart on the overview"><Segmented label="Chart on the overview" value={p.trendHours} options={[{ value: 24, label: '24 hours' }, { value: 72, label: '3 days' }, { value: 168, label: '7 days' }]} onChange={(trendHours) => setPreferences({ trendHours })} /></Row>
      </section>

      <section aria-labelledby="look-title">
        <h2 id="look-title">Appearance</h2>
        <Row title="Motion" detail="Reduced stops the moving orb and all transitions."><Segmented label="Motion" value={p.motion} options={[{ value: 'system', label: 'As my device' }, { value: 'reduced', label: 'Reduced' }]} onChange={(motion) => setPreferences({ motion })} /></Row>
        <Row title="Sidebar" detail="On wide screens."><Segmented label="Sidebar" value={p.sidebar} options={[{ value: 'full', label: 'Full' }, { value: 'compact', label: 'Icons only' }]} onChange={(sidebar) => setPreferences({ sidebar })} /></Row>
      </section>

      <section aria-labelledby="alerts-title">
        <h2 id="alerts-title">Notifications under the bell</h2>
        <Row title="Payments waiting for review" detail="When a held or blocked payment has no verdict."><Switch label="Payments waiting for review" checked={p.notifyReviews} onChange={(notifyReviews) => setPreferences({ notifyReviews })} /></Row>
        {session?.role === 'ADMIN' && <Row title="System problems" detail="When the database, Redis or ML scoring is down, or payments are stuck."><Switch label="System problems" checked={p.notifySystem} onChange={(notifySystem) => setPreferences({ notifySystem })} /></Row>}
      </section>

      <section aria-labelledby="keys-title">
        <h2 id="keys-title">Keyboard</h2>
        <Row title="Single-key shortcuts" detail="Turn them off if keys get pressed by accident, or if you use speech input."><Switch label="Single-key shortcuts" checked={p.shortcuts} onChange={(shortcuts) => setPreferences({ shortcuts })} /></Row>
        {p.shortcuts && <dl className="facts">{SHORTCUTS.map(([key, what]) => <div key={key}><dt>{what}</dt><dd><kbd>{key}</kbd></dd></div>)}</dl>}
      </section>

      <p className="field-hint">Preferences are kept in this browser. <button type="button" className="text-link text-button" disabled={!changed} onClick={() => setPreferences(DEFAULTS)}>Reset them all</button></p>
    </div>
  );
}
