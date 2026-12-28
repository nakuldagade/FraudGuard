import { useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { formatDateTime, formatDay, formatMoney, formatTime } from '../../lib/format';
import { STATUS_LABEL } from '../../lib/labels';
import type { Transaction, TransactionStatus } from '../../types';
import { StatusLabel } from '../ui/Status';

const HEIGHT = 250;
const PAD = { top: 14, right: 14, bottom: 28, left: 14 };
const LEGEND: TransactionStatus[] = ['APPROVED', 'REVIEW', 'BLOCKED', 'PENDING'];

// One dot per payment. The square-root scale keeps small everyday payments apart while a spike still stands out,
// and the shape differs by decision as well as the colour.
function Dot({ status, x, y, r }: { status: TransactionStatus; x: number; y: number; r: number }) {
  const cls = `dot fill-${status.toLowerCase()}`;
  if (status === 'BLOCKED') return <rect className={cls} x={x - r} y={y - r} width={r * 2} height={r * 2} rx={1.5} transform={`rotate(45 ${x} ${y})`} />;
  if (status === 'REVIEW') return <path className={cls} d={`M${x} ${y - r * 1.3}L${x + r * 1.25} ${y + r}H${x - r * 1.25}Z`} />;
  return <circle className={cls} cx={x} cy={y} r={r} />;
}

export function AmountChart({ rows }: { rows: Transaction[] }) {
  const [active, setActive] = useState<number | null>(null);
  const [width, setWidth] = useState(700);
  const frame = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useLayoutEffect(() => {
    if (!frame.current || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  const data = [...rows].reverse(); // oldest first
  const times = data.map((t) => new Date(t.occurredAt).getTime());
  const [start, end] = [times[0], times[times.length - 1]];
  const top = Math.max(...data.map((t) => t.amount), 1);
  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (end > start ? (times[i] - start) / (end - start) : 0.5) * plotW;
  const y = (amount: number) => PAD.top + plotH - Math.sqrt(amount / top) * plotH;
  const lines = [0.1, 0.4, 1].map((f) => top * f);
  const label = end - start < 86_400_000 ? formatTime : formatDay;
  const t = active === null ? null : data[active];

  // The nearest dot answers, so nobody has to hit it exactly
  const nearest = (px: number, py: number) => {
    let best = -1;
    let distance = 40 ** 2;
    data.forEach((d, i) => {
      const gap = (x(i) - px) ** 2 + (y(d.amount) - py) ** 2;
      if (gap < distance) [best, distance] = [i, gap];
    });
    return best < 0 ? null : best;
  };

  return (
    <div className="chart">
      <ul className="legend chart-bar">
        {LEGEND.filter((s) => data.some((d) => d.status === s)).map((s) => (
          <li key={s}><svg width="13" height="13" aria-hidden="true"><Dot status={s} x={6.5} y={6.5} r={4.4} /></svg>{STATUS_LABEL[s]}</li>
        ))}
      </ul>
      <div className="chart-frame" ref={frame} onPointerLeave={() => setActive(null)}>
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={`${data.length} payments, the largest ${formatMoney(top, data[0].currency)}. The table below lists them.`}
          style={{ cursor: active === null ? undefined : 'pointer' }}
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            setActive(nearest(e.clientX - box.left, e.clientY - box.top));
          }}
          onClick={() => t && navigate(`/app/transactions/${t.id}`)}
        >
          {lines.map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} className="gridline" />
              <text x={PAD.left} y={y(v) - 5} className="axis num">{formatMoney(Math.round(v), data[0].currency)}</text>
            </g>
          ))}
          <line x1={PAD.left} x2={width - PAD.right} y1={y(0)} y2={y(0)} className="gridline" />
          {data.map((d, i) => <Dot key={d.id} status={d.status} x={x(i)} y={y(d.amount)} r={i === active ? 7 : 5} />)}
          <text x={PAD.left} y={HEIGHT - 6} className="axis">{label(data[0].occurredAt)}</text>
          {end > start && <text x={width - PAD.right} y={HEIGHT - 6} textAnchor="end" className="axis">{label(data[data.length - 1].occurredAt)}</text>}
        </svg>
        {t && active !== null && (
          <div className="tooltip glass glass-dense" style={{ left: Math.min(Math.max(x(active), 100), width - 100), top: y(t.amount) > 110 ? y(t.amount) - 104 : y(t.amount) + 18 }}>
            <strong className="num">{formatMoney(t.amount, t.currency)}</strong>
            <p>{formatDateTime(t.occurredAt)}</p>
            <StatusLabel status={t.status} />
          </div>
        )}
      </div>
    </div>
  );
}
