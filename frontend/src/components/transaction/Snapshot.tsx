import { humanizeKey } from './keys';

// The stored snapshot as it is, in a nested list. No field names are assumed, so it keeps working when the backend adds inputs.
function Value({ value }: { value: unknown }) {
  if (value === null || value === undefined) return <span className="muted">none</span>;
  if (typeof value !== 'object') return <span className="num break">{String(value)}</span>;
  const entries = Object.entries(value);
  if (entries.length === 0) return <span className="muted">none</span>;
  return (
    <dl className="tree">
      {entries.map(([k, v]) => (
        <div key={k}><dt>{Array.isArray(value) ? Number(k) + 1 : humanizeKey(k)}</dt><dd><Value value={v} /></dd></div>
      ))}
    </dl>
  );
}

export function Snapshot({ data }: { data: unknown }) {
  return (
    <details className="disclosure">
      <summary>Everything stored with this decision</summary>
      {data ? <Value value={data} /> : <p className="muted">Nothing is stored yet. The snapshot is written when the payment is decided.</p>}
    </details>
  );
}
