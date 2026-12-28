import { formatNumber } from '../../lib/format';

export interface BarItem {
  key: string;
  label: string;
  value: number;
  hint?: string;
}

// Ranked horizontal bars in one colour: the length is the whole message
export function BarList({ items }: { items: BarItem[] }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="bar-list">
      {items.map((item) => (
        <li key={item.key} title={item.hint}>
          <span className="bar-label">{item.label}</span>
          <span className="bar-value num">{formatNumber(item.value)}</span>
          <span className="bar-track"><span style={{ width: `${(item.value / max) * 100}%` }} /></span>
        </li>
      ))}
    </ul>
  );
}
