import { formatDuration, formatMoney, formatNumber } from '../../lib/format';
import type { VelocityFeatures } from '../../types';

// What the account had been doing at the moment of the payment (the Redis features stored with the decision)
export function Behaviour({ features: f, currency }: { features: VelocityFeatures; currency: string }) {
  const count = (n?: number) => (n === undefined ? 'Unknown' : formatNumber(n));
  const money = (n?: number) => (n === undefined ? 'Unknown' : formatMoney(n, currency));
  const yes = (b?: boolean) => (b === undefined ? 'Unknown' : b ? 'Yes' : 'No');
  const rows: [string, string][] = [
    ['Payments in the last 5 minutes', count(f.transactionCount5m)],
    ['Payments in the last hour', count(f.transactionCount1h)],
    ['Total in the last hour', money(f.amountSum1h)],
    ['Usual amount', f.historyCount ? money(f.averageAmount) : 'No history yet'],
    ['Distance from usual', f.amountZScore == null ? 'Too little history to say' : `${f.amountZScore.toFixed(1)} standard deviations`],
    ['Earlier payments known', count(f.historyCount)],
    ['Time since the last payment', f.secondsSincePreviousTransaction == null ? 'First payment' : formatDuration(f.secondsSincePreviousTransaction)],
    ['Device not seen before', yes(f.newDevice)],
    ['Merchant not seen before', yes(f.newMerchant)],
    ['Country changed', yes(f.countryChanged)],
  ];
  return <dl className="facts">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>)}</dl>;
}
