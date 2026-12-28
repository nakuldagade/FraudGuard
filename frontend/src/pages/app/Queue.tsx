import { ChevronLeft, CircleCheck, Hand } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { TransactionView } from '../../components/transaction/TransactionView';
import { Segmented } from '../../components/ui/Controls';
import { Empty, ErrorNote, Skeleton } from '../../components/ui/States';
import { StatusLabel } from '../../components/ui/Status';
import { fetchTransactions } from '../../lib/api';
import { formatAgo, formatMoney, formatNumber } from '../../lib/format';
import { reasonLabel } from '../../lib/labels';
import { shortcutKey } from '../../lib/shortcuts';
import { useApi } from '../../lib/useApi';
import { usePolling } from '../../lib/usePolling';
import type { Transaction, TransactionFilters } from '../../types';

const SIZE = 50;

type Tab = 'all' | 'blocked' | 'held' | 'again';
const TABS: Record<Tab, { label: string; filters: Partial<TransactionFilters>; empty: string }> = {
  all: { label: 'All', filters: { status: ['REVIEW', 'BLOCKED'], reviewState: 'UNREVIEWED' }, empty: 'Every held or blocked payment has a verdict.' },
  blocked: { label: 'Blocked', filters: { status: ['BLOCKED'], reviewState: 'UNREVIEWED' }, empty: 'No blocked payment is waiting for a verdict.' },
  held: { label: 'In review', filters: { status: ['REVIEW'], reviewState: 'UNREVIEWED' }, empty: 'No held payment is waiting for a verdict.' },
  again: { label: 'Second look', filters: { reviewState: 'NEEDS_MORE_REVIEW' }, empty: 'Nobody has asked for another look.' },
};
const isTab = (v: string | null): v is Tab => v !== null && v in TABS;

// The analyst's main workplace: the waiting list on the left, the chosen payment on the right.
// The choice lives in the URL, so it can be shared and the back button works.
export default function Queue() {
  const [params, setParams] = useSearchParams();
  const param = params.get('tab');
  const tab: Tab = isTab(param) ? param : 'all';
  const chosen = params.get('payment');
  const [done, setDone] = useState(0);
  const list = useApi(`queue:${tab}`, () => fetchTransactions({ ...TABS[tab].filters, size: SIZE }), { interval: usePolling() });
  const rows: Transaction[] = list.data?.content ?? [];
  // On a wide screen the first payment opens by itself; on a phone the list comes first
  const current = chosen ?? rows[0]?.id ?? null;
  const panel = useRef<HTMLDivElement>(null);

  const open = (id: string | null, replace = false) => {
    const next = new URLSearchParams(params);
    if (id) next.set('payment', id);
    else next.delete('payment');
    setParams(next, { replace, preventScrollReset: true });
  };

  // J and K walk the list, unless somebody is typing
  const walk = useRef((step: number) => void step);
  useEffect(() => {
    walk.current = (step) => {
      const i = rows.findIndex((t) => t.id === current);
      const next = rows[i < 0 ? 0 : Math.min(rows.length - 1, Math.max(0, i + step))];
      if (next && next.id !== current) open(next.id, true);
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = shortcutKey(e);
      if (key === 'j') walk.current(1);
      if (key === 'k') walk.current(-1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Keep the chosen row in sight
  useEffect(() => {
    document.querySelector('.queue-list [aria-current="true"]')?.scrollIntoView?.({ block: 'nearest' });
    if (panel.current && chosen) window.scrollTo?.({ top: 0 });
  }, [current, chosen]);

  // After a verdict the next payment opens
  const reviewed = () => {
    const i = rows.findIndex((t) => t.id === current);
    const next = rows[i + 1] ?? rows[i - 1];
    setDone((n) => n + 1);
    open(next && next.id !== current ? next.id : null, true);
  };

  return (
    <div className={`queue ${chosen ? 'queue-open' : ''}`}>
      <div className="queue-side">
        <div className="queue-head">
          <h1>Review queue</h1>
          <p className="muted">
            {list.data ? `${formatNumber(list.data.totalElements)} waiting` : 'Loading'}
            {done > 0 && `, ${formatNumber(done)} done in this visit`}
          </p>
          <Segmented label="Show" value={tab} options={(Object.keys(TABS) as Tab[]).map((t) => ({ value: t, label: TABS[t].label }))} onChange={(t) => setParams(t === 'all' ? {} : { tab: t })} />
        </div>
        {list.error && <ErrorNote what="The queue could not be loaded." error={list.error} onRetry={list.refetch} />}
        {!list.data && !list.error && <Skeleton height={64} count={6} gap={10} />}
        {list.data && rows.length === 0 && <Empty icon={CircleCheck} title="Nothing is waiting">{TABS[tab].empty}</Empty>}
        <ul className="queue-list">
          {rows.map((t) => (
            <li key={t.id}>
              <button type="button" aria-current={t.id === current} onClick={() => open(t.id)}>
                <strong className="num">{formatMoney(t.amount, t.currency)}</strong>
                <StatusLabel status={t.status} />
                <span className="muted">{t.reasonCodes[0] ? reasonLabel(t.reasonCodes[0]) : t.accountId}</span>
                <span className="muted queue-when">{formatAgo(t.occurredAt)}</span>
              </button>
            </li>
          ))}
        </ul>
        {list.data && list.data.totalElements > rows.length && (
          <p className="field-hint queue-more">
            The newest {rows.length} are shown. More appear as you work, or <Link className="text-link" to="/app/transactions?status=REVIEW&status=BLOCKED&reviewState=UNREVIEWED">see them all as a table</Link>.
          </p>
        )}
      </div>

      <div className="queue-detail" ref={panel}>
        {current ? (
          <>
            <button type="button" className="btn btn-quiet btn-small queue-back" onClick={() => open(null)}><ChevronLeft size={17} aria-hidden="true" /> Back to the queue</button>
            <TransactionView key={current} id={current} onReviewed={reviewed} />
            <p className="keys"><kbd>J</kbd> next <kbd>K</kbd> previous <kbd>F</kbd> fraud <kbd>L</kbd> legitimate <kbd>A</kbd> another look</p>
          </>
        ) : list.data && <Empty icon={Hand} title="You are up to date">New payments that need a person show up in the list by themselves.</Empty>}
      </div>
    </div>
  );
}
