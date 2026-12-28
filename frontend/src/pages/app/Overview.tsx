import { ArrowRight, CircleCheck, ListChecks, Search, ServerCog } from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '../../auth/useAuth';
import { BarList } from '../../components/charts/BarList';
import { DecisionBar } from '../../components/charts/DecisionBar';
import { TrendChart } from '../../components/charts/TrendChart';
import { OrbCanvas } from '../../components/orb/OrbCanvas';
import { TransactionTable } from '../../components/transaction/TransactionTable';
import { Segmented } from '../../components/ui/Controls';
import { Empty, ErrorNote, Skeleton } from '../../components/ui/States';
import { StatusLabel, VerdictLabel } from '../../components/ui/Status';
import { fetchSummary, fetchSystemStatus, fetchTransactions, fetchTrend } from '../../lib/api';
import { formatAgo, formatMoney, formatNumber, plural } from '../../lib/format';
import { reasonLabel } from '../../lib/labels';
import { setPreferences, usePreferences } from '../../lib/preferences';
import { useApi } from '../../lib/useApi';
import { usePolling } from '../../lib/usePolling';
import type { DashboardSummary, ReviewState, Transaction } from '../../types';

const FLAGGED_SAMPLE = 100; // the most the list endpoint returns at once
const RANGES = [{ value: 24, label: '24 hours' }, { value: 72, label: '3 days' }, { value: 168, label: '7 days' }] as const;

const greeting = (hour: number) => (hour < 5 ? 'Working late' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening');

function Situation({ summary, blocked }: { summary: DashboardSummary; blocked?: number }) {
  const n = summary.awaitingReview;
  if (summary.total === 0) return <p>No payments have come in yet. They show up here as soon as the first one is decided.</p>;
  if (n === 0) return <p>Nothing is waiting for you. Every held or blocked payment has been looked at.</p>;
  return (
    <p>
      {plural(n, 'payment')} {n === 1 ? 'is' : 'are'} waiting for a verdict.
      {!!blocked && ` ${blocked === n ? (n === 1 ? 'It was' : 'All of them were') : `${formatNumber(blocked)} of them ${blocked === 1 ? 'was' : 'were'}`} blocked outright.`}
    </p>
  );
}

// How often each reason appears in the latest flagged payments
function countReasons(rows: Transaction[]) {
  const counts = new Map<string, number>();
  rows.forEach((t) => t.reasonCodes.filter((c) => c !== 'RULES_AND_ML_AGREE').forEach((c) => counts.set(c, (counts.get(c) ?? 0) + 1)));
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([key, value]) => ({ key, label: reasonLabel(key), value }));
}

const VERDICTS: ReviewState[] = ['CONFIRMED_FRAUD', 'MARKED_LEGITIMATE', 'NEEDS_MORE_REVIEW'];

function Health() {
  const interval = usePolling();
  const { data, error } = useApi('system-status', fetchSystemStatus, { interval });
  if (error && !data) return <p className="muted">System status could not be read. {error.message}</p>;
  if (!data) return <Skeleton height={20} width={260} />;
  const problems = [
    data.database === 'DOWN' && 'the database is down',
    data.redis === 'DOWN' && 'Redis is down',
    data.mlCircuit === 'OPEN' && 'ML scoring is paused',
    data.mlCircuit === 'DISABLED' && 'ML scoring is switched off',
    !!data.stuckPending && `${plural(data.stuckPending, 'payment')} stuck`,
  ].filter(Boolean).join(', ');
  return (
    <p className={problems ? 'health health-bad' : 'health'}>
      {problems ? <ServerCog size={18} aria-hidden="true" /> : <CircleCheck size={18} aria-hidden="true" />}
      <span>{problems ? `Needs attention: ${problems}.` : 'All systems are running and no payment is stuck.'}</span>
      <Link className="text-link" to="/app/operations">Open operations</Link>
    </p>
  );
}

export default function Overview() {
  const { session } = useAuth();
  const { trendHours } = usePreferences();
  const interval = usePolling();
  const summary = useApi('summary', fetchSummary, { interval });
  const trend = useApi(`trend:${trendHours}`, () => fetchTrend(trendHours), { interval, keepPrevious: true });
  const waiting = useApi('overview-waiting', () => fetchTransactions({ status: ['REVIEW', 'BLOCKED'], reviewState: 'UNREVIEWED', size: 5 }), { interval });
  const blocked = useApi('overview-blocked', () => fetchTransactions({ status: ['BLOCKED'], reviewState: 'UNREVIEWED', size: 1 }), { interval });
  const latest = useApi('overview-latest', () => fetchTransactions({ size: 7 }), { interval });
  const flagged = useApi('overview-flagged', () => fetchTransactions({ status: ['REVIEW', 'BLOCKED'], size: FLAGGED_SAMPLE }), { interval });

  const s = summary.data;
  const reasons = flagged.data ? countReasons(flagged.data.content) : [];

  return (
    <div className="overview">
      <header className="hello">
        <OrbCanvas className="hello-orb" mood={s?.awaitingReview ? 'review' : 'calm'} pose={{ scale: 0.98 }} />
        <h1>{greeting(new Date().getHours())}, {session?.username}</h1>
        {s ? <Situation summary={s} blocked={blocked.data?.totalElements} /> : summary.error ? <p>The numbers could not be loaded.</p> : <Skeleton height={24} width={380} />}
        <div className="actions">
          {s && s.awaitingReview > 0 && <Link className="btn btn-primary" to="/app/queue"><ListChecks size={17} aria-hidden="true" /> Start reviewing</Link>}
          <Link className="btn" to="/app/transactions"><Search size={16} aria-hidden="true" /> Search payments</Link>
        </div>
      </header>

      {summary.error && <ErrorNote what="The summary could not be loaded." error={summary.error} onRetry={summary.refetch} />}

      <section aria-labelledby="decisions-title">
        <h2 id="decisions-title">{s ? `${plural(s.total, 'payment')} so far` : 'Decisions'}</h2>
        {s ? <DecisionBar summary={s} /> : !summary.error && <Skeleton height={96} />}
      </section>

      <div className="split">
        <section aria-labelledby="trend-title">
          <div className="section-head">
            <h2 id="trend-title">Payments over time</h2>
            <Segmented label="Time range" value={trendHours} options={[...RANGES]} onChange={(v) => setPreferences({ trendHours: v })} />
          </div>
          {trend.data ? (
            <div className={trend.loading ? 'stale' : ''}><TrendChart points={trend.data} hours={trendHours} /></div>
          ) : trend.error ? <ErrorNote what="The chart could not be loaded." error={trend.error} onRetry={trend.refetch} /> : <Skeleton height={280} />}
        </section>

        <section aria-labelledby="waiting-title">
          <div className="section-head">
            <h2 id="waiting-title">Waiting for you</h2>
            {!!s?.awaitingReview && s.awaitingReview > 5 && <Link className="text-link" to="/app/queue">See all {formatNumber(s.awaitingReview)}</Link>}
          </div>
          {waiting.data ? (
            waiting.data.content.length === 0 ? <Empty icon={CircleCheck} title="The queue is empty">New held or blocked payments appear here.</Empty> : (
              <ul className="waiting">
                {waiting.data.content.map((t) => (
                  <li key={t.id}>
                    <Link to={`/app/queue?payment=${t.id}`}>
                      <span className="waiting-main"><strong className="num">{formatMoney(t.amount, t.currency)}</strong><StatusLabel status={t.status} /></span>
                      <span className="muted">{t.reasonCodes[0] ? reasonLabel(t.reasonCodes[0]) : t.accountId}</span>
                      <span className="muted waiting-when">{formatAgo(t.occurredAt)}</span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )
          ) : waiting.error ? <ErrorNote what="The queue could not be loaded." error={waiting.error} onRetry={waiting.refetch} /> : <Skeleton height={48} count={5} />}
        </section>
      </div>

      <div className="split">
        <section aria-labelledby="latest-title">
          <div className="section-head"><h2 id="latest-title">Latest payments</h2><Link className="text-link" to="/app/transactions">See all</Link></div>
          {latest.data ? (
            latest.data.content.length === 0 ? <Empty icon={Search} title="No payments yet" /> : <TransactionTable compact rows={latest.data.content} label="Latest payments" />
          ) : latest.error ? <ErrorNote what="The latest payments could not be loaded." error={latest.error} onRetry={latest.refetch} /> : <Skeleton height={44} count={6} />}
        </section>

        <div className="stack">
          <section aria-labelledby="reasons-title">
            <h2 id="reasons-title">Why payments are flagged</h2>
            {flagged.data ? (
              reasons.length === 0 ? <p className="muted">Nothing has been flagged yet.</p> : (
                <>
                  <BarList items={reasons} />
                  <p className="field-hint">From the latest {plural(flagged.data.content.length, 'flagged payment')}. One payment can have several reasons.</p>
                </>
              )
            ) : flagged.error ? <ErrorNote what="The reasons could not be loaded." error={flagged.error} /> : <Skeleton height={28} count={4} />}
          </section>
          <section aria-labelledby="verdicts-title">
            <h2 id="verdicts-title">What analysts said</h2>
            {s ? (
              <ul className="verdicts">
                {VERDICTS.map((v) => <li key={v}><Link to={`/app/transactions?reviewState=${v}`}><VerdictLabel state={v} /><strong className="num">{formatNumber(s.byReviewState[v] ?? 0)}</strong></Link></li>)}
              </ul>
            ) : <Skeleton height={28} count={3} />}
          </section>
        </div>
      </div>

      {session?.role === 'ADMIN' && <Health />}
    </div>
  );
}
