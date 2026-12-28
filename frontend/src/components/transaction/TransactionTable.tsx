import { Link } from 'react-router';
import { formatAgo, formatDateTime, formatMoney, humanize } from '../../lib/format';
import { reasonLabel } from '../../lib/labels';
import type { Transaction } from '../../types';
import { StatusLabel, VerdictLabel } from '../ui/Status';

// The rule score as a number and a short bar
function RuleScore({ t }: { t: Transaction }) {
  if (t.riskScore === null) return <span className="muted">None yet</span>;
  return (
    <span className="mini">
      <span className="num">{t.riskScore}</span>
      <span className="mini-track" aria-hidden="true"><i className={`bg-${t.status.toLowerCase()}`} style={{ width: `${t.riskScore}%` }} /></span>
    </span>
  );
}

// One reason is enough in a list. "No risk signals" and the notes about ML being unused are not worth a column on their own.
const mainReason = (t: Transaction) => t.reasonCodes.find((c) => c !== 'RULES_AND_ML_AGREE');

interface Props {
  rows: Transaction[];
  showAccount?: boolean;
  compact?: boolean; // for the overview: fewer columns
  label: string;
}

// Rows are links: the whole row opens the payment. Below 760px every row becomes two lines.
export function TransactionTable({ rows, showAccount = true, compact = false, label }: Props) {
  return (
    <table className={`table tx-table ${compact ? 'tx-table-compact' : ''}`} aria-label={label}>
      <thead>
        <tr>
          <th scope="col">Payment</th>
          {showAccount && <th scope="col">Account</th>}
          <th scope="col">Main reason</th>
          {!compact && <th scope="col">Rule score</th>}
          {!compact && <th scope="col">ML score</th>}
          <th scope="col">Decision</th>
          {!compact && <th scope="col">Analyst</th>}
          <th scope="col" className="right">Paid</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((t) => {
          const reason = mainReason(t);
          return (
            <tr key={t.id}>
              <td className="cell-amount">
                <Link to={`/app/transactions/${t.id}`} className="row-link num">{formatMoney(t.amount, t.currency)}</Link>
                <span className="muted">{humanize(t.transactionType)}{t.country ? ` in ${t.country}` : ''}</span>
              </td>
              {showAccount && <td className="cell-account"><Link to={`/app/accounts/${encodeURIComponent(t.accountId)}`}>{t.accountId}</Link></td>}
              <td className="cell-reason">{reason ? reasonLabel(reason) : <span className="muted">Waiting for a decision</span>}</td>
              {!compact && <td className="cell-score"><RuleScore t={t} /></td>}
              {!compact && <td className="cell-ml num">{t.anomalyScore === null ? <span className="muted">None</span> : t.anomalyScore.toFixed(2)}</td>}
              <td className="cell-status"><StatusLabel status={t.status} /></td>
              {!compact && <td className="cell-verdict"><VerdictLabel state={t.reviewState} /></td>}
              <td className="cell-when right"><time dateTime={t.occurredAt} title={formatDateTime(t.occurredAt)}>{formatAgo(t.occurredAt)}</time></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
