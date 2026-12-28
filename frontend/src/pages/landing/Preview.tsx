import { useState } from 'react';
import operationsPhone from '../../assets/preview/operations-phone.webp';
import operations from '../../assets/preview/operations.webp';
import overviewPhone from '../../assets/preview/overview-phone.webp';
import overview from '../../assets/preview/overview.webp';
import paymentPhone from '../../assets/preview/payment-phone.webp';
import payment from '../../assets/preview/payment.webp';
import queuePhone from '../../assets/preview/queue-phone.webp';
import queue from '../../assets/preview/queue.webp';

// Screenshots of the real app, taken by scripts/take-screenshots.mjs. A phone gets the phone layout: a shrunk desktop is unreadable there.
const VIEWS = [
  { label: 'Overview', src: overview, phone: overviewPhone, text: 'What came in, what was stopped, and what is waiting for a person.' },
  { label: 'Review queue', src: queue, phone: queuePhone, text: 'One payment after another. Three keys are enough to clear a queue.' },
  { label: 'One payment', src: payment, phone: paymentPhone, text: 'Both scores against their limits, every rule that fired, and what the account had been doing.' },
  { label: 'Operations', src: operations, phone: operationsPhone, text: 'For admins: live status, stuck payments, failed messages and training data.' },
];

export function Preview() {
  const [view, setView] = useState(0);
  return (
    <div className="preview">
      <div className="preview-tabs" role="tablist" aria-label="Pages of the console" onKeyDown={(e) => {
        const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        const next = (view + step + VIEWS.length) % VIEWS.length;
        setView(next);
        (e.currentTarget.children[next] as HTMLElement).focus();
      }}>
        {VIEWS.map((v, i) => (
          <button key={v.label} type="button" role="tab" id={`view-${i}`} aria-selected={i === view} aria-controls="view-panel" tabIndex={i === view ? 0 : -1} onClick={() => setView(i)}>{v.label}</button>
        ))}
      </div>
      <div className="preview-frame" id="view-panel" role="tabpanel" aria-labelledby={`view-${view}`}>
        <div className="preview-screen">
          {VIEWS.map((v, i) => (
            <picture key={v.label} className={i === view ? 'shown' : ''} aria-hidden={i !== view}>
              <source media="(max-width: 680px)" srcSet={v.phone} />
              <img src={v.src} width={1440} height={900} loading="lazy" alt={`FraudGuard, ${v.label.toLowerCase()}`} />
            </picture>
          ))}
        </div>
      </div>
      <p className="preview-text" key={view}>{VIEWS[view].text}</p>
    </div>
  );
}
