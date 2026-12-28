import { useEffect, useRef, useState } from 'react';
import { StatusLabel } from '../../components/ui/Status';
import { sheen } from '../../lib/sheen';
import { EXAMPLE, STEPS } from './content';

// One real payment travels down the page. The record on the glass fills in as each step is reached.
export function Sequence() {
  const [step, setStep] = useState(0);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (!list.current || typeof IntersectionObserver === 'undefined') return;
    const items = [...list.current.children];
    // The current step is the last one that has passed the middle of the screen, also after a jump
    const observer = new IntersectionObserver(
      () => setStep(Math.max(0, items.filter((i) => i.getBoundingClientRect().top < window.innerHeight * 0.55).length - 1)),
      { rootMargin: '0px 0px -45% 0px' },
    );
    items.forEach((i) => observer.observe(i));
    return () => observer.disconnect();
  }, []);

  const on = (n: number) => (step >= n ? 'record-on' : '');
  return (
    <div className="sequence">
      <div className="record-place">
        <figure className="record glass sheen" {...sheen}>
          <div className="record-head">
            <div><p className="record-amount num">{EXAMPLE.amount}</p><p className="muted">Payment {EXAMPLE.id}</p></div>
            <span className="record-state" key={step >= 4 ? 'done' : 'open'}><StatusLabel status={step >= 4 ? 'BLOCKED' : 'PENDING'} large /></span>
          </div>
          <dl>
            <div className={on(0)}><dt>Accepted</dt><dd>202, stored as pending</dd></div>
            <div className={on(1)}><dt>Event</dt><dd>Published to Kafka</dd></div>
            <div className={on(2)}><dt>Last 5 minutes</dt><dd className="num">8 payments, the limit is 5</dd></div>
            <div className={on(2)}><dt>Usual amount</dt><dd className="num">₹231.42</dd></div>
            <div className={on(3)}><dt>Rules</dt><dd className="num">40 of 100, review</dd></div>
            <div className={on(3)}><dt>ML score</dt><dd className="num">0.99, very high</dd></div>
          </dl>
          <p className={`record-why ${on(4)}`}>{EXAMPLE.explanation}</p>
          <figcaption>A real decision from the demo data</figcaption>
        </figure>
      </div>
      <ol className="steps" ref={list}>
        {STEPS.map((s, i) => (
          <li key={s.title} className={i === step ? 'step-on' : ''}>
            <span className="step-number num" aria-hidden="true">{i + 1}</span>
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
