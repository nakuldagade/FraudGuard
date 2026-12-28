import type { ReactNode } from 'react';
import { POLICY } from '../../lib/policy';
import { reasonLabel } from '../../lib/labels';
import type { DecisionInputs, Transaction } from '../../types';

interface Marker {
  at: number; // 0 to 1 along the track
  label: string;
}

function Track({ markers, children }: { markers: Marker[]; children: ReactNode }) {
  return (
    <div className="track-wrap">
      <div className="track">{children}</div>
      {markers.map((m, i) => (
        // The label stands before its line, except when that would cover the label of the line just before it
        <span key={m.label} className={`track-marker ${i === 0 || m.at - markers[i - 1].at > 0.3 ? 'track-marker-before' : ''}`} style={{ left: `${m.at * 100}%` }}><i />{m.label}</span>
      ))}
    </div>
  );
}

// The two inputs of the decision, each against the thresholds that were in force when it was made.
export function Scores({ transaction: t, inputs }: { transaction: Transaction; inputs: DecisionInputs | null }) {
  const limits = inputs?.thresholds;
  const reviewAt = limits?.ruleReviewAt ?? POLICY.reviewAt;
  const blockAt = limits?.ruleBlockAt ?? POLICY.blockAt;
  const mlReview = limits?.mlReviewAt ?? POLICY.mlReviewAt;
  const mlHigh = limits?.mlVeryHighAt ?? POLICY.mlVeryHighAt;
  const score = t.riskScore ?? 0;
  const points = t.ruleHits.reduce((n, h) => n + h.score, 0);
  const ignored = inputs?.mlSignal === 'IGNORED_NEW_ACCOUNT';

  return (
    <div className="scores">
      <div>
        <div className="score-head">
          <h3>Rule score</h3>
          <p><strong className="num">{t.riskScore ?? 'None yet'}</strong>{t.riskScore !== null && <span className="muted"> of 100</span>}</p>
        </div>
        <Track markers={[{ at: reviewAt / 100, label: `Review at ${reviewAt}` }, { at: blockAt / 100, label: `Block at ${blockAt}` }]}>
          {/* one part per rule, sized by the points it added; the total is capped at 100 */}
          {t.ruleHits.map((h) => (
            <span key={h.code} className={`track-part ${score >= blockAt ? 'bg-blocked' : score >= reviewAt ? 'bg-review' : 'bg-approved'}`} style={{ width: `${(h.score / Math.max(points, 1)) * score}%` }} title={`${reasonLabel(h.code)}: ${h.score} points`} />
          ))}
        </Track>
      </div>
      <div>
        <div className="score-head">
          <h3>ML anomaly score</h3>
          <p>{t.anomalyScore === null ? <span className="muted">Unavailable</span> : <><strong className="num">{t.anomalyScore.toFixed(2)}</strong>{ignored && <span className="muted"> not used</span>}</>}</p>
        </div>
        <Track markers={[{ at: mlReview, label: `Elevated ${mlReview.toFixed(2)}` }, { at: mlHigh, label: `Very high ${mlHigh.toFixed(2)}` }]}>
          {t.anomalyScore !== null && (
            <span className={`track-part ${ignored ? 'bg-pending' : t.anomalyScore >= mlHigh ? 'bg-blocked' : t.anomalyScore >= mlReview ? 'bg-review' : 'bg-approved'}`} style={{ width: `${Math.min(100, t.anomalyScore * 100)}%` }} />
          )}
        </Track>
        <p className="field-hint">
          {t.anomalyScore === null
            ? 'The ML service did not answer, so this decision used the rules only.'
            : `From ${t.modelVersion ?? 'an unknown model'}. It ranks how unusual a payment looks. It is not a probability of fraud.`}
        </p>
      </div>
    </div>
  );
}
