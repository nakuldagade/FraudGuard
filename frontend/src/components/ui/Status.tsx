import { Ban, CircleCheck, CircleHelp, Flag, Hourglass, ShieldAlert, ShieldCheck, UserRoundSearch } from 'lucide-react';
import { STATUS_LABEL, VERDICT_LABEL } from '../../lib/labels';
import type { ReviewState, TransactionStatus } from '../../types';

const STATUS_ICON = { APPROVED: CircleCheck, REVIEW: Flag, BLOCKED: Ban, PENDING: Hourglass };

// Always an icon and a word: the colour is never the only signal
export function StatusLabel({ status, large = false }: { status: TransactionStatus; large?: boolean }) {
  const Icon = STATUS_ICON[status];
  return (
    <span className={`status status-${status.toLowerCase()} ${large ? 'status-large' : ''}`}>
      <Icon size={large ? 20 : 16} strokeWidth={2} aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  );
}

const VERDICT: Record<ReviewState, { icon: typeof Flag; tone: string }> = {
  UNREVIEWED: { icon: CircleHelp, tone: 'pending' },
  CONFIRMED_FRAUD: { icon: ShieldAlert, tone: 'blocked' },
  MARKED_LEGITIMATE: { icon: ShieldCheck, tone: 'approved' },
  NEEDS_MORE_REVIEW: { icon: UserRoundSearch, tone: 'review' },
};

export function VerdictLabel({ state }: { state: ReviewState }) {
  const { icon: Icon, tone } = VERDICT[state];
  return (
    <span className={`status status-${tone} ${state === 'UNREVIEWED' ? 'muted' : ''}`}>
      <Icon size={16} strokeWidth={2} aria-hidden="true" />
      {VERDICT_LABEL[state]}
    </span>
  );
}
