import { Link } from 'react-router';
import { formatNumber, formatShare } from '../../lib/format';
import { STATUS_LABEL } from '../../lib/labels';
import type { DashboardSummary, TransactionStatus } from '../../types';
import { StatusLabel } from '../ui/Status';

const ORDER: TransactionStatus[] = ['APPROVED', 'REVIEW', 'BLOCKED', 'PENDING'];

// Every payment in one bar, split by decision. Each part opens the matching list.
export function DecisionBar({ summary }: { summary: DashboardSummary }) {
  const parts = ORDER.map((status) => ({ status, n: summary.byStatus[status] ?? 0 }));
  const label = `${summary.total} payments: ${parts.map((p) => `${STATUS_LABEL[p.status]} ${p.n}`).join(', ')}`;
  return (
    <div className="decisions">
      <div className="decision-bar" role="img" aria-label={label}>
        {parts.filter((p) => p.n > 0).map((p) => (
          <span key={p.status} className={`bg-${p.status.toLowerCase()}`} style={{ flexGrow: p.n }} />
        ))}
      </div>
      <ul className="decision-figures">
        {parts.map((p) => (
          <li key={p.status}>
            <Link to={`/app/transactions?status=${p.status}`}>
              <StatusLabel status={p.status} />
              <strong className="num">{formatNumber(p.n)}</strong>
              <span className="muted num">{formatShare(p.n, summary.total)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
