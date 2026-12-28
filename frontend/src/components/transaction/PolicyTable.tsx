import { combine, type RuleStatus } from '../../lib/policy';
import { STATUS_LABEL } from '../../lib/labels';
import type { MlSignal } from '../../types';
import { StatusLabel } from '../ui/Status';

const ROWS: RuleStatus[] = ['APPROVED', 'REVIEW', 'BLOCKED'];
const COLUMNS: { label: string; signal: MlSignal; matches: MlSignal[] }[] = [
  { label: 'Normal or not used', signal: 'NORMAL', matches: ['NORMAL', 'UNAVAILABLE', 'IGNORED_NEW_ACCOUNT'] },
  { label: 'Elevated', signal: 'ELEVATED', matches: ['ELEVATED'] },
  { label: 'Very high', signal: 'VERY_HIGH', matches: ['VERY_HIGH'] },
];

// How the rules and the ML score combine. The cell that applied is lit.
export function PolicyTable({ rules, signal }: { rules: RuleStatus; signal: MlSignal }) {
  return (
    <div className="policy-scroll">
      <table className="policy">
        <caption className="sr-only">Decision for every combination of rule verdict and ML score</caption>
        <thead>
          <tr><td />{COLUMNS.map((c) => <th key={c.label} scope="col">{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row}>
              <th scope="row">Rules: {STATUS_LABEL[row].toLowerCase()}</th>
              {COLUMNS.map((c) => {
                const on = row === rules && c.matches.includes(signal);
                return (
                  <td key={c.label} className={on ? 'policy-on' : ''} aria-current={on || undefined}>
                    <StatusLabel status={combine(row, c.signal)} />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
