import { ChevronRight, Menu, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useMatches, type UIMatch } from 'react-router';
import { fetchSummary } from '../lib/api';
import { usePreferences } from '../lib/preferences';
import { refreshAll, useApi } from '../lib/useApi';
import { usePolling } from '../lib/usePolling';
import { AlertsMenu } from './AlertsMenu';
import { Backdrop } from './Backdrop';
import { GlobalSearch } from './GlobalSearch';
import { Sidebar } from './Sidebar';
import { useAlerts } from './useAlerts';
import { UserMenu } from './UserMenu';
import '../styles/shell.css';
import '../styles/data.css';
import '../styles/pages.css';

export interface CrumbHandle {
  title: string;
  parent?: { title: string; to: string };
}

function Breadcrumbs() {
  const matches = useMatches() as UIMatch<unknown, CrumbHandle | undefined>[];
  const handle = matches.findLast((m) => m.handle)?.handle;
  useEffect(() => {
    document.title = handle ? `${handle.title} | FraudGuard` : 'FraudGuard';
  }, [handle]);
  if (!handle) return <span />;
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <ol>
        {handle.parent && <li><Link to={handle.parent.to}>{handle.parent.title}</Link><ChevronRight size={15} aria-hidden="true" /></li>}
        <li aria-current="page">{handle.title}</li>
      </ol>
    </nav>
  );
}

export default function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { sidebar } = usePreferences();
  const interval = usePolling();
  const summary = useApi('summary', fetchSummary, { interval });
  const alerts = useAlerts(summary.data);
  const { pathname } = useLocation();
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  // A new page starts at the top, as it would without a router.
  // The braces matter: scrollTo returns a promise in new browsers, and React would take it for a clean-up function.
  useEffect(() => {
    window.scrollTo?.(0, 0);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <div className={`shell ${sidebar === 'compact' ? 'shell-compact' : ''}`}>
      <a className="skip-link" href="#main">Skip to content</a>
      <Backdrop />
      <Sidebar waiting={summary.data?.awaitingReview} open={menuOpen} onClose={closeMenu} />
      <div className="shell-main">
        <header className="topbar">
          <button type="button" className="icon-btn menu-button" aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}><Menu size={21} /></button>
          <Breadcrumbs />
          <GlobalSearch />
          <button type="button" className="icon-btn" aria-label="Refresh" title="Refresh" onClick={refreshAll}>
            <RefreshCw size={18} strokeWidth={1.8} aria-hidden="true" />
          </button>
          <AlertsMenu alerts={alerts} />
          <UserMenu />
        </header>
        <main id="main" key={pathname} className="page">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
