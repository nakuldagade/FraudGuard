import { CircleCheck, CircleX, Download, LoaderCircle, RotateCw, TriangleAlert } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Field } from '../../components/ui/Controls';
import { ErrorNote, Note, Skeleton } from '../../components/ui/States';
import { useToast } from '../../components/ui/toastContext';
import { downloadLabels, fetchDlqSummary, fetchSystemStatus, redrivePending, type ApiError } from '../../lib/api';
import { formatDateTime, formatNumber, formatTime, plural } from '../../lib/format';
import { refreshAll, useApi } from '../../lib/useApi';
import { usePolling } from '../../lib/usePolling';
import type { SystemStatus } from '../../types';

type Health = 'good' | 'warn' | 'bad';
const HEALTH_ICON = { good: CircleCheck, warn: TriangleAlert, bad: CircleX };
const BACKLOG_WARNING = 100;

function checks(s: SystemStatus): { name: string; state: string; health: Health; detail: string }[] {
  return [
    { name: 'Database', state: s.database === 'UP' ? 'Up' : 'Down', health: s.database === 'UP' ? 'good' : 'bad', detail: 'PostgreSQL. Stores payments, decisions and verdicts.' },
    { name: 'Redis', state: s.redis === 'UP' ? 'Up' : 'Down', health: s.redis === 'UP' ? 'good' : 'bad', detail: s.redis === 'UP' ? 'Measures how each account behaves.' : 'New payments cannot be decided and wait as pending.' },
    {
      name: 'ML scoring',
      state: s.mlCircuit === 'CLOSED' ? 'In use' : s.mlCircuit === 'OPEN' ? 'Paused' : 'Switched off',
      health: s.mlCircuit === 'CLOSED' ? 'good' : s.mlCircuit === 'OPEN' ? 'bad' : 'warn',
      detail: s.mlCircuit === 'CLOSED' ? 'Rules and ML decide together.' : 'The rules decide alone until it is back.',
    },
    {
      name: 'Waiting to be sent',
      state: s.outboxPending === null ? 'Unknown' : formatNumber(s.outboxPending),
      health: s.outboxPending === null ? 'bad' : s.outboxPending > BACKLOG_WARNING ? 'warn' : 'good',
      detail: 'Saved, but not yet handed to Kafka. This grows while Kafka is down.',
    },
    {
      name: 'Stuck payments',
      state: s.stuckPending === null ? 'Unknown' : formatNumber(s.stuckPending),
      health: s.stuckPending === null || s.stuckPending > 0 ? 'bad' : 'good',
      detail: `Pending for more than ${s.stuckAfterSeconds} seconds.`,
    },
  ];
}

function Redrive({ stuck }: { stuck: number | null | undefined }) {
  const toast = useToast();
  const [seconds, setSeconds] = useState('120');
  const [limit, setLimit] = useState('500');
  const [errors, setErrors] = useState<{ seconds?: string; limit?: string }>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  async function run(e: FormEvent) {
    e.preventDefault();
    const whole = (v: string) => /^\d+$/.test(v.trim());
    const found = {
      seconds: whole(seconds) ? undefined : 'A whole number, 0 or more',
      limit: whole(limit) && Number(limit) >= 1 && Number(limit) <= 5000 ? undefined : 'A whole number from 1 to 5000',
    };
    setErrors(found);
    if (found.seconds || found.limit) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const r = await redrivePending(Number(seconds), Number(limit));
      const text = r.requeued + r.skipped === 0 ? 'No payment was stuck, so nothing was sent.' : `${plural(r.requeued, 'payment')} sent again, ${formatNumber(r.skipped)} skipped.`;
      setResult(text);
      toast(text);
      refreshAll();
    } catch (err) {
      setError(err as ApiError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="redrive-title">
      <h2 id="redrive-title">Send stuck payments again</h2>
      <p className="lead">
        A payment can stay pending when Redis or the database was down for longer than the retries lasted. This puts it back in line to be decided.
        It is safe to repeat: payments that already have a decision are not touched.
      </p>
      <form className="inline-form" onSubmit={(e) => void run(e)} noValidate>
        <Field label="Pending for (seconds)" error={errors.seconds}>{(p) => <input {...p} className="input" inputMode="numeric" value={seconds} onChange={(e) => setSeconds(e.target.value)} />}</Field>
        <Field label="At most (payments)" error={errors.limit}>{(p) => <input {...p} className="input" inputMode="numeric" value={limit} onChange={(e) => setLimit(e.target.value)} />}</Field>
        <button type="submit" className={`btn ${stuck ? 'btn-primary' : ''}`} disabled={busy}>
          {busy ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : <RotateCw size={16} aria-hidden="true" />} Send again
        </button>
      </form>
      {result && <Note tone="success">{result}</Note>}
      {error && <ErrorNote what="Nothing was sent." error={error} />}
    </section>
  );
}

const shortName = (exception: string) => exception.split('.').pop() ?? exception;

function DeadLetters() {
  // Not polled: with Kafka down this call can take seconds
  const { data, error, loading, refetch } = useApi('dlq', fetchDlqSummary);
  const causes = data ? Object.entries(data.recentByException).sort((a, b) => b[1] - a[1]) : [];
  return (
    <section aria-labelledby="dlq-title">
      <div className="section-head">
        <h2 id="dlq-title">Messages that failed</h2>
        <button type="button" className="btn btn-small" onClick={refetch} disabled={loading}><RotateCw size={14} aria-hidden="true" /> Check again</button>
      </div>
      <p className="lead">Events that failed every retry or could not be read at all. They are kept in Kafka for a person to look at, and nothing here changes them.</p>
      {error && <ErrorNote what="The failed messages could not be read. Is Kafka running?" error={error} onRetry={refetch} />}
      {!data && !error && <Skeleton height={40} count={3} />}
      {data && data.totalMessages === 0 && <p className="health"><CircleCheck size={18} aria-hidden="true" /><span>No message has failed.</span></p>}
      {data && data.totalMessages > 0 && (
        <>
          <p>{plural(data.totalMessages, 'message')} in total. {causes.length > 0 && `Recent causes: ${causes.map(([name, n]) => `${shortName(name)} (${n})`).join(', ')}.`}</p>
          <div className="table-scroll">
            <table className="table">
              <thead><tr><th scope="col">When</th><th scope="col">Account</th><th scope="col">Cause</th><th scope="col" className="right">Partition</th><th scope="col" className="right">Offset</th></tr></thead>
              <tbody>
                {data.recent.map((r) => (
                  <tr key={`${r.partition}-${r.offset}`}>
                    <td>{formatDateTime(r.timestamp)}</td><td className="break">{r.key ?? <span className="muted">None</span>}</td><td title={r.exception}>{shortName(r.exception)}</td>
                    <td className="right num">{r.partition}</td><td className="right num">{r.offset}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

function ExportLabels() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  async function run() {
    setBusy(true);
    setError(null);
    try {
      toast(`Downloaded ${plural(await downloadLabels(), 'labelled payment')}`);
    } catch (e) {
      setError(e as ApiError);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-labelledby="export-title">
      <h2 id="export-title">Training data</h2>
      <p className="lead">Every payment with a verdict of fraud or legitimate, together with what the decision looked at, as a JSON file. Retraining learns from exactly this.</p>
      <button type="button" className="btn" disabled={busy} onClick={() => void run()}>
        {busy ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : <Download size={16} aria-hidden="true" />} Download verdicts
      </button>
      {error && <ErrorNote what="The download failed." error={error} />}
    </section>
  );
}

export default function Operations() {
  const { data, error, refetch } = useApi('system-status', fetchSystemStatus, { interval: usePolling() });
  return (
    <div className="operations">
      <div className="page-head">
        <h1>Operations</h1>
        <p className="muted" role="status">{data ? `Checked at ${formatTime(data.checkedAt)}` : error ? 'Not checked' : 'Checking'}</p>
      </div>
      {error && <ErrorNote what="The system status could not be read." error={error} onRetry={refetch} />}
      <section aria-label="System status">
        {data ? (
          <ul className="checks">
            {checks(data).map((c) => {
              const Icon = HEALTH_ICON[c.health];
              return <li key={c.name} className={`check check-${c.health}`}><Icon size={20} aria-hidden="true" /><strong>{c.name}</strong><span className="check-state num">{c.state}</span><span className="muted">{c.detail}</span></li>;
            })}
          </ul>
        ) : !error && <Skeleton height={44} count={5} />}
      </section>
      <div className="split split-even"><Redrive stuck={data?.stuckPending} /><ExportLabels /></div>
      <DeadLetters />
    </div>
  );
}
