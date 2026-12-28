import { ChartColumn, Table2 } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { formatDay, formatNumber, formatTime } from '../../lib/format';
import type { TrendPoint } from '../../types';
import { niceTicks } from './scale';

const SERIES = [
  { key: 'approved', label: 'Approved' },
  { key: 'review', label: 'In review' },
  { key: 'blocked', label: 'Blocked' },
  { key: 'pending', label: 'Pending' },
] as const;

const HEIGHT = 250;
const PAD = { top: 12, right: 4, bottom: 26, left: 38 };

const total = (p: TrendPoint) => p.approved + p.review + p.blocked + p.pending;

// Long ranges are drawn in wider steps, so the columns stay wide enough to read and to point at
function group(points: TrendPoint[], hours: number): (TrendPoint & { hours: number })[] {
  if (hours === 1) return points.map((p) => ({ ...p, hours }));
  const out: (TrendPoint & { hours: number })[] = [];
  for (let i = 0; i < points.length; i += hours) {
    const part = points.slice(i, i + hours);
    const sum = (key: (typeof SERIES)[number]['key']) => part.reduce((n, p) => n + p[key], 0);
    out.push({ hour: part[0].hour, approved: sum('approved'), review: sum('review'), blocked: sum('blocked'), pending: sum('pending'), hours: part.length });
  }
  return out;
}

const rangeLabel = (p: { hour: string; hours: number }) => {
  const end = new Date(new Date(p.hour).getTime() + p.hours * 3_600_000).toISOString();
  return `${formatDay(p.hour)}, ${formatTime(p.hour)} to ${formatTime(end)}`;
};

export function TrendChart({ points, hours }: { points: TrendPoint[]; hours: number }) {
  const [asTable, setAsTable] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const [width, setWidth] = useState(760);
  const frame = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = frame.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(260, entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, [asTable]);

  const data = group(points, hours <= 24 ? 1 : hours <= 72 ? 3 : 6);
  const ticks = niceTicks(Math.max(...data.map(total), 1));
  const top = ticks[ticks.length - 1];
  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const band = plotW / data.length;
  const bar = Math.min(24, band * 0.66);
  const y = (n: number) => PAD.top + plotH - (n / top) * plotH;
  const labelEvery = Math.max(1, Math.ceil(data.length / (width < 520 ? 4 : 8)));
  const shown = SERIES.filter((s) => s.key !== 'pending' || data.some((p) => p.pending > 0));
  const point = active === null ? null : data[active];

  return (
    <div className="chart">
      <div className="chart-bar">
        <ul className="legend" aria-label="Decisions">
          {shown.map((s) => <li key={s.key}><i className={`swatch bg-${s.key}`} />{s.label}</li>)}
        </ul>
        <button type="button" className="btn btn-quiet btn-small" onClick={() => setAsTable((t) => !t)}>
          {asTable ? <ChartColumn size={15} aria-hidden="true" /> : <Table2 size={15} aria-hidden="true" />}
          {asTable ? 'Show as chart' : 'Show as table'}
        </button>
      </div>

      {asTable ? (
        <div className="chart-table">
          <table className="table">
            <thead><tr><th>Time</th>{shown.map((s) => <th key={s.key} className="right">{s.label}</th>)}</tr></thead>
            <tbody>
              {[...data].reverse().filter((p) => total(p) > 0).map((p) => (
                <tr key={p.hour}><td>{rangeLabel(p)}</td>{shown.map((s) => <td key={s.key} className="right num">{formatNumber(p[s.key])}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="chart-frame" ref={frame} onPointerLeave={() => setActive(null)}>
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label="Payments over time by decision"
            onPointerMove={(e) => {
              const x = e.clientX - e.currentTarget.getBoundingClientRect().left - PAD.left;
              const i = Math.floor(x / band);
              setActive(i >= 0 && i < data.length ? i : null);
            }}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="gridline" />
                <text x={PAD.left - 9} y={y(t) + 4} textAnchor="end" className="axis num">{formatNumber(t)}</text>
              </g>
            ))}
            {active !== null && <rect x={PAD.left + active * band} y={PAD.top} width={band} height={plotH} className="chart-focus" />}
            {data.map((p, i) => {
              const x = PAD.left + i * band + (band - bar) / 2;
              let base = 0;
              const parts = shown.filter((s) => p[s.key] > 0);
              return (
                <g key={p.hour} className="column" style={{ transformOrigin: `0 ${PAD.top + plotH}px`, animationDelay: `${Math.min(i * 9, 260)}ms` }}>
                  {parts.map((s, n) => {
                    const from = y(base);
                    base += p[s.key];
                    const last = n === parts.length - 1;
                    const height = Math.max(1.5, from - y(base) - (n > 0 ? 2 : 0)); // 2px of surface between the parts
                    const topY = y(base);
                    const r = last ? Math.min(4, height, bar / 2) : 0;
                    return (
                      <path
                        key={s.key}
                        className={`fill-${s.key}`}
                        d={`M${x} ${topY + height}V${topY + r}Q${x} ${topY} ${x + r} ${topY}H${x + bar - r}Q${x + bar} ${topY} ${x + bar} ${topY + r}V${topY + height}Z`}
                      />
                    );
                  })}
                </g>
              );
            })}
            {data.map((p, i) => i % labelEvery === 0 && (
              <text key={p.hour} x={PAD.left + i * band + band / 2} y={HEIGHT - 6} textAnchor="middle" className="axis">
                {hours <= 24 ? formatTime(p.hour) : formatDay(p.hour)}
              </text>
            ))}
          </svg>
          {point && active !== null && (
            <div className="tooltip glass glass-dense" style={{ left: Math.min(Math.max(PAD.left + active * band + band / 2, 96), width - 96) }}>
              <p>{rangeLabel(point)}</p>
              <dl>{shown.map((s) => <div key={s.key}><dt><i className={`swatch bg-${s.key}`} />{s.label}</dt><dd className="num">{formatNumber(point[s.key])}</dd></div>)}</dl>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
