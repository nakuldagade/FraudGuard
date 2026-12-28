import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import type { OrbMood } from '../../components/orb/orbScene';
import { PolicyTable } from '../../components/transaction/PolicyTable';
import { Switch } from '../../components/ui/Controls';
import { StatusLabel } from '../../components/ui/Status';
import { formatMoney } from '../../lib/format';
import { reasonLabel } from '../../lib/labels';
import { decide, POLICY, type Behaviour } from '../../lib/policy';
import { sheen } from '../../lib/sheen';
import '../../styles/transaction.css';

const ACCOUNT = { averageAmount: 1200, stdDev: 420, historyCount: 40 };
const DEFAULT_ML = 0.42;

type Input = Pick<Behaviour, 'amount' | 'paymentsIn5Minutes' | 'newDevice' | 'countryChanged'> & { mlScore: number; mlDown: boolean };

const PRESETS: { label: string; input: Input }[] = [
  { label: 'Everyday', input: { amount: 1350, paymentsIn5Minutes: 1, newDevice: false, countryChanged: false, mlScore: 0.31, mlDown: false } },
  { label: 'Large transfer', input: { amount: 9800, paymentsIn5Minutes: 1, newDevice: false, countryChanged: false, mlScore: 0.58, mlDown: false } },
  { label: 'Stolen login', input: { amount: 18500, paymentsIn5Minutes: 2, newDevice: true, countryChanged: true, mlScore: 0.94, mlDown: false } },
  { label: 'ML alone', input: { amount: 1900, paymentsIn5Minutes: 3, newDevice: true, countryChanged: false, mlScore: 0.86, mlDown: false } },
];

const MOOD: Record<string, OrbMood> = { APPROVED: 'calm', REVIEW: 'review', BLOCKED: 'blocked' };

interface SliderProps { label: string; value: number; shown: string; min: number; max: number; step: number; disabled?: boolean; onChange: (v: number) => void }
function Slider({ label, value, shown, min, max, step, disabled, onChange }: SliderProps) {
  const id = useId();
  return (
    <div className="slider">
      <label htmlFor={id}>{label}</label><output className="num" htmlFor={id}>{shown}</output>
      <input id={id} type="range" min={min} max={max} step={step} value={value} disabled={disabled} aria-valuetext={shown} style={{ '--at': `${((value - min) / (max - min)) * 100}%` } as CSSProperties} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

// The real policy, run in the browser. The orb behind the glass takes on the mood of the answer.
export function Simulator({ onMood }: { onMood: (mood: OrbMood) => void }) {
  const [input, setInput] = useState<Input>(PRESETS[1].input);
  const [inView, setInView] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const change = (patch: Partial<Input>) => setInput((i) => ({ ...i, ...patch }));
  const result = decide({ ...ACCOUNT, ...input, mlScore: input.mlDown ? null : input.mlScore });
  const mood = inView ? MOOD[result.status] : 'calm';

  useEffect(() => {
    if (!box.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: '-25% 0px -25% 0px' });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    onMood(mood);
  }, [mood, onMood]);

  const same = (a: Input) => (Object.keys(a) as (keyof Input)[]).every((k) => a[k] === input[k]);
  return (
    <div className="simulator glass sheen" ref={box} {...sheen}>
      <div className="simulator-input">
        <div className="presets" role="group" aria-label="Examples">
          {PRESETS.map((p) => <button key={p.label} type="button" aria-pressed={same(p.input)} onClick={() => setInput(p.input)}>{p.label}</button>)}
        </div>
        <p className="muted">This account usually pays about {formatMoney(ACCOUNT.averageAmount, 'INR')} and has {ACCOUNT.historyCount} earlier payments.</p>
        <Slider label="Amount" value={input.amount} shown={formatMoney(input.amount, 'INR')} min={100} max={25000} step={50} onChange={(amount) => change({ amount })} />
        <Slider label="Payments in the last 5 minutes" value={input.paymentsIn5Minutes} shown={String(input.paymentsIn5Minutes)} min={1} max={12} step={1} onChange={(paymentsIn5Minutes) => change({ paymentsIn5Minutes })} />
        <Slider label="ML anomaly score" value={input.mlScore} shown={input.mlDown ? 'Unavailable' : input.mlScore.toFixed(2)} min={0} max={1} step={0.01} disabled={input.mlDown} onChange={(mlScore) => change({ mlScore })} />
        <div className="toggles">
          <div><span>New device</span><Switch label="New device" checked={input.newDevice} onChange={(newDevice) => change({ newDevice })} /></div>
          <div><span>Another country within the hour</span><Switch label="Another country within the hour" checked={input.countryChanged} onChange={(countryChanged) => change({ countryChanged })} /></div>
          <div><span>ML service is down</span><Switch label="ML service is down" checked={input.mlDown} onChange={(mlDown) => change({ mlDown, mlScore: input.mlScore || DEFAULT_ML })} /></div>
        </div>
      </div>
      <div className="simulator-result">
        <div aria-live="polite">
          <p className="verdict" key={result.status}><StatusLabel status={result.status} large /></p>
          <p className="muted num">Rules gave {result.ruleScore} of 100. Review starts at {POLICY.reviewAt}, blocking at {POLICY.blockAt}.</p>
        </div>
        {result.hits.length === 0 ? <p className="no-hits">No rule fired.</p> : (
          <ul className="hits">{result.hits.map((h) => <li key={h.code}><span><strong>{reasonLabel(h.code)}</strong><span className="muted">{h.reason}</span></span><span className="num">+{h.score}</span></li>)}</ul>
        )}
        <PolicyTable rules={result.ruleStatus} signal={result.signal} />
        <p className="field-hint">Runs {POLICY.version} in your browser with the same thresholds as the server. No payment is sent.</p>
      </div>
    </div>
  );
}
