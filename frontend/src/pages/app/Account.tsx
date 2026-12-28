import { UserRoundX } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { AmountChart } from '../../components/charts/AmountChart';
import { TransactionTable } from '../../components/transaction/TransactionTable';
import { Empty, ErrorNote, Skeleton } from '../../components/ui/States';
import { fetchTransactions } from '../../lib/api';
import { formatDateTime, formatMoney, formatNumber, plural } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import { usePolling } from '../../lib/usePolling';
import type { Transaction } from '../../types';

const LIMIT = 100; // the most the list endpoint returns at once
const FIRST = 15;

const distinct = (values: (string | null)[]) => [...new Set(values.filter((v): v is string => !!v))];

// Money cannot be added across currencies, so there is one total per currency
function totals(rows: Transaction[]) {
  const sums = new Map<string, number>();
  rows.forEach((t) => sums.set(t.currency, (sums.get(t.currency) ?? 0) + t.amount));
  return [...sums].map(([currency, sum]) => formatMoney(sum, currency)).join(', ');
}

// Everything FraudGuard has seen from one account. Built from the list endpoint: the backend has no account resource.
export default function Account() {
  const { accountId = '' } = useParams();
  const [all, setAll] = useState(false);
  const { data, error, refetch } = useApi(`account:${accountId}`, () => fetchTransactions({ accountId, size: LIMIT }), { interval: usePolling() });

  if (!data) return error ? <ErrorNote what="This account could not be loaded." error={error} onRetry={refetch} /> : <Skeleton height={28} count={6} gap={20} />;
  const rows = data.content;
  if (rows.length === 0) {
    return <Empty icon={UserRoundX} title={`No payments from ${accountId}`} action={<Link className="btn" to="/app/transactions">Search all payments</Link>}>Check the ID. It has to match exactly, including upper and lower case.</Empty>;
  }

  const flagged = rows.filter((t) => t.status === 'REVIEW' || t.status === 'BLOCKED').length;
  const fraud = rows.filter((t) => t.reviewState === 'CONFIRMED_FRAUD').length;
  const devices = distinct(rows.map((t) => t.deviceId));
  const countries = distinct(rows.map((t) => t.country));
  const facts: [string, string][] = [
    ['Payments', formatNumber(data.totalElements)],
    ['Total amount', totals(rows)],
    ['Held or blocked', formatNumber(flagged)],
    ['Confirmed fraud', formatNumber(fraud)],
    [plural(countries.length, 'country', 'countries'), countries.join(', ') || 'Not given'],
    [plural(devices.length, 'device'), devices.slice(0, 3).join(', ') + (devices.length > 3 ? ` and ${devices.length - 3} more` : '') || 'Not given'],
    ['Last payment', formatDateTime(rows[0].occurredAt)],
  ];

  return (
    <div className="account">
      <div className="page-head">
        <h1 className="break">{accountId}</h1>
        <p className="muted">
          {fraud > 0 ? `Analysts confirmed fraud on ${plural(fraud, 'payment')} from this account.` : flagged > 0 ? `${plural(flagged, 'payment')} from this account ${flagged === 1 ? 'was' : 'were'} held or blocked.` : 'Nothing from this account has been held or blocked.'}
          {data.totalElements > LIMIT && ` Figures cover the latest ${LIMIT} payments.`}
        </p>
      </div>
      {error && <ErrorNote what="The latest payments could not be loaded." error={error} onRetry={refetch} />}
      <div className="split">
        <section aria-labelledby="amounts-title"><h2 id="amounts-title">Amounts over time</h2><AmountChart rows={rows} /></section>
        <section aria-labelledby="facts-title"><h2 id="facts-title">At a glance</h2><dl className="facts facts-single">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num break">{v}</dd></div>)}</dl></section>
      </div>
      <section aria-labelledby="history-title">
        <h2 id="history-title">Payments</h2>
        <TransactionTable rows={all ? rows : rows.slice(0, FIRST)} showAccount={false} label={`Payments from ${accountId}`} />
        {rows.length > FIRST && !all && <button type="button" className="btn show-all" onClick={() => setAll(true)}>Show all {formatNumber(rows.length)}</button>}
      </section>
    </div>
  );
}
