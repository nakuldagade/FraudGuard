import { SearchX, SlidersHorizontal, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { TransactionTable } from '../../components/transaction/TransactionTable';
import { Field } from '../../components/ui/Controls';
import { Pagination } from '../../components/ui/Pagination';
import { Empty, ErrorNote, Skeleton } from '../../components/ui/States';
import { StatusLabel } from '../../components/ui/Status';
import { fetchTransactions } from '../../lib/api';
import { plural } from '../../lib/format';
import { VERDICT_LABEL } from '../../lib/labels';
import { usePreferences } from '../../lib/preferences';
import { useApi } from '../../lib/useApi';
import { usePolling } from '../../lib/usePolling';
import type { ReviewState, TransactionFilters, TransactionStatus } from '../../types';

const STATUSES: TransactionStatus[] = ['BLOCKED', 'REVIEW', 'APPROVED', 'PENDING'];
const VERDICTS = Object.keys(VERDICT_LABEL) as ReviewState[];
const DETAIL_KEYS = ['accountId', 'minRiskScore', 'maxRiskScore', 'from', 'to'] as const;
type DetailKey = (typeof DETAIL_KEYS)[number];

// The filters live in the URL: they survive a reload, the back button undoes them, and a link can be shared.
function read(params: URLSearchParams, size: number): TransactionFilters {
  const verdict = params.get('reviewState') as ReviewState | null;
  const page = Number(params.get('page') ?? 1);
  return {
    status: params.getAll('status').filter((s): s is TransactionStatus => STATUSES.includes(s as TransactionStatus)),
    reviewState: verdict && VERDICTS.includes(verdict) ? verdict : '',
    accountId: params.get('accountId') ?? '',
    minRiskScore: params.get('minRiskScore') ?? '',
    maxRiskScore: params.get('maxRiskScore') ?? '',
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    page: Number.isInteger(page) && page > 0 ? page - 1 : 0, // people count pages from 1
    size,
  };
}

type Draft = Record<DetailKey, string>;

function check(d: Draft): Partial<Draft> {
  const errors: Partial<Draft> = {};
  const score = (v: string) => v === '' || (/^\d+$/.test(v) && Number(v) <= 100);
  if (!score(d.minRiskScore)) errors.minRiskScore = 'A whole number from 0 to 100';
  if (!score(d.maxRiskScore)) errors.maxRiskScore = 'A whole number from 0 to 100';
  if (!errors.minRiskScore && !errors.maxRiskScore && d.minRiskScore && d.maxRiskScore && Number(d.minRiskScore) > Number(d.maxRiskScore)) {
    errors.maxRiskScore = 'Must not be below the lowest score';
  }
  if (d.from && d.to && d.from >= d.to) errors.to = 'Must be after the start';
  return errors;
}

function DetailFilters({ initial, onApply, onClose }: { initial: Draft; onApply: (d: Draft) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<Partial<Draft>>({});
  const set = (key: DetailKey) => (e: { target: { value: string } }) => setDraft((d) => ({ ...d, [key]: e.target.value }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found = check(draft);
    setErrors(found);
    if (Object.keys(found).length === 0) onApply(draft);
  };
  return (
    <form className="filters-more" onSubmit={submit} noValidate>
      <Field label="Account ID" hint="The exact ID" error={errors.accountId}>{(p) => <input {...p} className="input" maxLength={64} autoFocus value={draft.accountId} onChange={set('accountId')} />}</Field>
      <Field label="Lowest rule score" error={errors.minRiskScore}>{(p) => <input {...p} className="input" inputMode="numeric" placeholder="0" value={draft.minRiskScore} onChange={set('minRiskScore')} />}</Field>
      <Field label="Highest rule score" error={errors.maxRiskScore}>{(p) => <input {...p} className="input" inputMode="numeric" placeholder="100" value={draft.maxRiskScore} onChange={set('maxRiskScore')} />}</Field>
      <Field label="Received from" error={errors.from}>{(p) => <input {...p} className="input" type="datetime-local" value={draft.from} onChange={set('from')} />}</Field>
      <Field label="Received before" error={errors.to}>{(p) => <input {...p} className="input" type="datetime-local" value={draft.to} onChange={set('to')} />}</Field>
      <div className="actions">
        <button type="submit" className="btn btn-primary">Apply</button>
        <button type="button" className="btn btn-quiet" onClick={onClose}>Close</button>
      </div>
    </form>
  );
}

const DETAIL_LABEL: Record<DetailKey, (v: string) => string> = {
  accountId: (v) => `Account ${v}`,
  minRiskScore: (v) => `Rule score ${v} or more`,
  maxRiskScore: (v) => `Rule score ${v} or less`,
  from: (v) => `From ${new Date(v).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`,
  to: (v) => `Before ${new Date(v).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`,
};

export default function Transactions() {
  const [params, setParams] = useSearchParams();
  const { pageSize } = usePreferences();
  const [more, setMore] = useState(false);
  const filters = read(params, pageSize);
  const key = `transactions:${params.toString()}:${pageSize}`;
  const { data, error, loading, refetch } = useApi(key, () => fetchTransactions(filters), { interval: usePolling(), keepPrevious: true });

  // Every change of a filter goes back to page 1
  const change = (edit: (next: URLSearchParams) => void) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    edit(next);
    setParams(next, { preventScrollReset: true });
  };
  const toggle = (status: TransactionStatus) => change((next) => {
    const on = new Set(next.getAll('status'));
    next.delete('status');
    if (!on.delete(status)) on.add(status);
    on.forEach((s) => next.append('status', s));
  });

  const details = Object.fromEntries(DETAIL_KEYS.map((k) => [k, filters[k]])) as Draft;
  const active = DETAIL_KEYS.filter((k) => details[k]);
  const filtered = active.length > 0 || filters.status.length > 0 || filters.reviewState !== '';

  return (
    <div className="transactions">
      <div className="page-head">
        <h1>Transactions</h1>
        <p className="muted" role="status">{data ? `${plural(data.totalElements, 'payment')}${filtered ? ' match these filters' : ''}` : 'Loading'}</p>
      </div>

      <div className="filters">
        <div className="chips" role="group" aria-label="Decision">
          {STATUSES.map((s) => (
            <button key={s} type="button" className="chip" aria-pressed={filters.status.includes(s)} onClick={() => toggle(s)}><StatusLabel status={s} /></button>
          ))}
        </div>
        <select className="input filter-verdict" aria-label="Analyst verdict" value={filters.reviewState} onChange={(e) => change((next) => (e.target.value ? next.set('reviewState', e.target.value) : next.delete('reviewState')))}>
          <option value="">Any verdict</option>
          {VERDICTS.map((v) => <option key={v} value={v}>{VERDICT_LABEL[v]}</option>)}
        </select>
        <button type="button" className="btn" aria-expanded={more} onClick={() => setMore((m) => !m)}><SlidersHorizontal size={16} aria-hidden="true" /> More filters</button>
        {filtered && <button type="button" className="btn btn-quiet" onClick={() => { setParams({}); setMore(false); }}>Clear all</button>}
      </div>

      {more && (
        <DetailFilters
          key={params.toString()}
          initial={details}
          onClose={() => setMore(false)}
          onApply={(d) => {
            change((next) => DETAIL_KEYS.forEach((k) => (d[k].trim() ? next.set(k, d[k].trim()) : next.delete(k))));
            setMore(false);
          }}
        />
      )}

      {active.length > 0 && (
        <ul className="applied" aria-label="Active filters">
          {active.map((k) => (
            <li key={k}>
              <button type="button" onClick={() => change((next) => next.delete(k))} aria-label={`Remove filter: ${DETAIL_LABEL[k](details[k])}`}>{DETAIL_LABEL[k](details[k])}<X size={14} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      )}

      {error && <ErrorNote what="The payments could not be loaded." error={error} onRetry={refetch} />}
      {!data && !error && <Skeleton height={48} count={8} />}
      {data && data.content.length === 0 && (
        <Empty
          icon={SearchX}
          title={filtered ? 'No payment matches' : 'No payments yet'}
          action={filtered && <button type="button" className="btn" onClick={() => setParams({})}>Clear all filters</button>}
        >
          {filtered ? 'Remove a filter to see more. The account ID has to be exact.' : 'Payments appear here as soon as the first one is sent to the API.'}
        </Empty>
      )}
      {data && data.content.length > 0 && (
        <div className={loading ? 'stale' : ''} aria-busy={loading}>
          <TransactionTable rows={data.content} label="Payments" />
          <Pagination
            {...data}
            onPage={(page) => {
              const next = new URLSearchParams(params);
              if (page > 0) next.set('page', String(page + 1));
              else next.delete('page');
              setParams(next);
              window.scrollTo?.({ top: 0 });
            }}
          />
        </div>
      )}
    </div>
  );
}
