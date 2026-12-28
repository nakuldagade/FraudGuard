import { ErrorNote, Note, Skeleton } from '../../components/ui/States';
import { fetchFeedbackStats, fetchModelUsage, fetchRegistry } from '../../lib/api';
import { formatAgo, formatDateTime, formatNumber, formatShare } from '../../lib/format';
import { GATE } from '../../lib/policy';
import { useApi } from '../../lib/useApi';
import { usePolling } from '../../lib/usePolling';
import type { FeedbackStats } from '../../types';

function GateBar({ label, have, need }: { label: string; have: number; need: number }) {
  return (
    <div className="gate">
      <span>{label}</span>
      <span className="num"><strong>{formatNumber(have)}</strong> <span className="muted">of {need} needed</span></span>
      <div className="gate-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={need} aria-valuenow={Math.min(have, need)}>
        <span className={have >= need ? 'gate-done' : ''} style={{ width: `${Math.min(100, (have / need) * 100)}%` }} />
      </div>
    </div>
  );
}

function Labels({ stats: s }: { stats: FeedbackStats }) {
  const ready = s.usableLabels >= GATE.labels && s.confirmedFraud >= GATE.perClass && s.markedLegitimate >= GATE.perClass;
  return (
    <>
      <p className="lead">
        {ready
          ? 'There is enough feedback to retrain. Whoever runs the ML service can start it from the server.'
          : 'Each verdict teaches the next model. Retraining waits until there is enough of both kinds.'}
      </p>
      <div className="gates">
        <GateBar label="Verdicts in total" have={s.usableLabels} need={GATE.labels} />
        <GateBar label="Confirmed fraud" have={s.confirmedFraud} need={GATE.perClass} />
        <GateBar label="Marked legitimate" have={s.markedLegitimate} need={GATE.perClass} />
      </div>
      <p className="muted">
        {formatNumber(s.furtherReviewRequested)} waiting for another look and {formatNumber(s.unreviewed)} without a verdict. Neither counts towards retraining.
      </p>
    </>
  );
}

// How analysts' verdicts feed the ML model, and which model is deciding now
export default function Model() {
  const interval = usePolling();
  const stats = useApi('feedback-stats', fetchFeedbackStats, { interval });
  const usage = useApi('feedback-models', fetchModelUsage, { interval });
  const registry = useApi('feedback-registry', fetchRegistry, { interval });
  const scored = usage.data ? usage.data.models.reduce((n, m) => n + m.transactions, 0) + usage.data.unscored : 0;
  const r = registry.data;

  return (
    <div className="model">
      <div className="page-head"><h1>Model feedback</h1></div>

      <section aria-labelledby="labels-title">
        <h2 id="labels-title">Verdicts collected</h2>
        {stats.data ? <Labels stats={stats.data} /> : stats.error ? <ErrorNote what="The verdicts could not be loaded." error={stats.error} onRetry={stats.refetch} /> : <Skeleton height={34} count={4} gap={18} />}
      </section>

      <div className="split">
        <section aria-labelledby="usage-title">
          <h2 id="usage-title">Models that scored payments</h2>
          {registry.error && !r && <Note tone="warning"><strong>The live model is unknown.</strong> The ML service cannot be reached, so new payments are decided by the rules alone.</Note>}
          {r && r.active !== r.loaded && (
            <Note tone="warning">
              <strong>The service is behind its registry.</strong> It serves {r.loaded}, but {r.active} was promoted. Restart or reload the ML service to switch.
            </Note>
          )}
          {usage.data ? (
            <div className="table-scroll">
              <table className="table">
                <thead><tr><th scope="col">Model</th><th scope="col" className="right">Payments</th><th scope="col" className="right">Share</th><th scope="col" className="right">Last used</th></tr></thead>
                <tbody>
                  {usage.data.models.map((m) => (
                    <tr key={m.modelVersion}>
                      <td><span className="break">{m.modelVersion}</span>{r?.loaded === m.modelVersion && <span className="live">Live now</span>}</td>
                      <td className="right num">{formatNumber(m.transactions)}</td>
                      <td className="right num">{formatShare(m.transactions, scored)}</td>
                      <td className="right"><time title={formatDateTime(m.lastScoredAt)}>{formatAgo(m.lastScoredAt)}</time></td>
                    </tr>
                  ))}
                  <tr><td className="muted">Rules only, no ML score</td><td className="right num">{formatNumber(usage.data.unscored)}</td><td className="right num">{formatShare(usage.data.unscored, scored)}</td><td /></tr>
                </tbody>
              </table>
            </div>
          ) : usage.error ? <ErrorNote what="Model usage could not be loaded." error={usage.error} onRetry={usage.refetch} /> : <Skeleton height={40} count={3} />}
          {r && !usage.data?.models.some((m) => m.modelVersion === r.loaded) && <p className="muted">Live now: {r.loaded}. It has not scored a payment yet.</p>}
        </section>

        <section aria-labelledby="promotions-title">
          <h2 id="promotions-title">Promotions</h2>
          {r ? (
            r.history.length === 0 ? <p className="muted">No model has been promoted yet. A new model only goes live when it clearly beats the current one on held-out verdicts.</p> : (
              <ol className="promotions">
                {[...r.history].reverse().map((p) => (
                  <li key={`${p.version}-${p.promoted_at}`}>
                    <strong className="break">{p.version}</strong>
                    <span className="muted break">replaced {p.previous} on {formatDateTime(p.promoted_at)}</span>
                    <span className="num">{p.pr_auc_gain >= 0 ? '+' : ''}{p.pr_auc_gain.toFixed(3)} PR-AUC</span>
                  </li>
                ))}
              </ol>
            )
          ) : registry.error ? <p className="muted">Not available while the ML service cannot be reached.</p> : <Skeleton height={44} count={2} />}
        </section>
      </div>
    </div>
  );
}
