import { Check, Copy, SearchX } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { fetchTransactionDetail } from '../../lib/api';
import { formatDateTime, formatMoney, humanize, shortId } from '../../lib/format';
import { ML_SIGNAL_LABEL, reasonLabel } from '../../lib/labels';
import { isDecided } from '../../lib/policy';
import { useApi } from '../../lib/useApi';
import { usePolling } from '../../lib/usePolling';
import type { ReviewAction, Transaction } from '../../types';
import { Empty, ErrorNote, Note, Skeleton } from '../ui/States';
import { StatusLabel, VerdictLabel } from '../ui/Status';
import { Behaviour } from './Behaviour';
import { PolicyTable } from './PolicyTable';
import { ReviewPanel } from './ReviewPanel';
import { Scores } from './Scores';
import { Snapshot } from './Snapshot';
import '../../styles/transaction.css';

const PENDING_POLL_MS = 1500; // an undecided payment is usually decided within a second or two

function CopyId({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* the clipboard is blocked: the full id is in the button's title */
    }
  };
  return (
    <button type="button" className="copy-id" title={id} aria-label={copied ? 'Payment ID copied' : `Copy payment ID ${id}`} onClick={() => void copy()}>
      {shortId(id)} {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
    </button>
  );
}

function Payment({ t }: { t: Transaction }) {
  const rows: [string, ReactNode][] = [
    ['Account', <Link key="a" className="text-link break" to={`/app/accounts/${encodeURIComponent(t.accountId)}`}>{t.accountId}</Link>],
    ['Type', humanize(t.transactionType)],
    ['Merchant', t.merchantId ?? 'Not given'],
    ['Device', t.deviceId ?? 'Not given'],
    ['Country', t.country ?? 'Not given'],
    ['Paid', formatDateTime(t.occurredAt)],
    ['Payment ID', <CopyId key="i" id={t.id} />],
  ];
  return <dl className="facts">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="break">{v}</dd></div>)}</dl>;
}

// Everything about one payment: the decision, why it was made, and the review. Used on its own page and in the queue.
export function TransactionView({ id, onReviewed }: { id: string; onReviewed?: (action: ReviewAction) => void }) {
  const polling = usePolling();
  const [pending, setPending] = useState(false);
  const { data, error, refetch } = useApi(
    `detail:${id}`,
    async () => {
      const detail = await fetchTransactionDetail(id);
      setPending(detail.transaction.status === 'PENDING');
      return detail;
    },
    { interval: pending ? PENDING_POLL_MS : polling },
  );

  if (!data && (error?.status === 404 || error?.status === 400)) {
    return (
      <Empty icon={SearchX} title="There is no payment with this ID" action={<Link className="btn" to="/app/transactions">See all payments</Link>}>
        Check that the whole ID was copied.
      </Empty>
    );
  }
  if (!data) return error ? <ErrorNote what="This payment could not be loaded." error={error} onRetry={refetch} /> : <Skeleton height={26} count={7} gap={20} />;
  const { transaction: t, decisionInputs: inputs, reviews } = data;

  return (
    <article className="tx">
      <header className="tx-head">
        <h1 className="num">{formatMoney(t.amount, t.currency)}</h1>
        <div className="tx-states"><StatusLabel status={t.status} large />{t.reviewState !== 'UNREVIEWED' && <VerdictLabel state={t.reviewState} />}</div>
      </header>
      {t.decisionExplanation && <p className="tx-why">{t.decisionExplanation}</p>}
      {error && <ErrorNote what="The latest version could not be loaded." error={error} onRetry={refetch} />}

      <div className="tx-body">
        <div className="tx-main">
          {t.status === 'PENDING' ? (
            <Note>This payment has been accepted and is waiting to be decided. This page updates by itself.</Note>
          ) : (
            <>
              <section>
                <h2 className="sr-only">Scores</h2>
                <Scores transaction={t} inputs={inputs} />
              </section>
              <section>
                <h2>Rules that fired</h2>
                {t.ruleHits.length === 0 ? <p className="muted">None. No fraud rule matched this payment.</p> : (
                  <ul className="hits">
                    {t.ruleHits.map((h) => <li key={h.code}><span><strong>{reasonLabel(h.code)}</strong><span className="muted">{h.reason}</span></span><span className="num">+{h.score}</span></li>)}
                  </ul>
                )}
              </section>
              {inputs?.ruleStatus && inputs.mlSignal && isDecided(inputs.ruleStatus) && (
                <section>
                  <h2>How the two were combined</h2>
                  <p className="muted">ML score: {ML_SIGNAL_LABEL[inputs.mlSignal].toLowerCase()}. ML can ask for a review but never blocks alone. Decided by {t.policyVersion}.</p>
                  <PolicyTable rules={inputs.ruleStatus} signal={inputs.mlSignal} />
                </section>
              )}
            </>
          )}
          <section><h2>Payment</h2><Payment t={t} /></section>
          {inputs?.velocityFeatures && <section><h2>What the account had been doing</h2><Behaviour features={inputs.velocityFeatures} currency={t.currency} /></section>}
          {t.status !== 'PENDING' && <Snapshot data={inputs} />}
        </div>
        <ReviewPanel key={t.id} transactionId={t.id} reviews={reviews} onReviewed={onReviewed} />
      </div>
    </article>
  );
}
