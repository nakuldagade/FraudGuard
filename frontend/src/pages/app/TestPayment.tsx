import { Dices, Eye, EyeOff, LoaderCircle, Send } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Field } from '../../components/ui/Controls';
import { ErrorNote, Note } from '../../components/ui/States';
import { StatusLabel } from '../../components/ui/Status';
import { fetchTransaction, ingestTransaction, type ApiError } from '../../lib/api';
import { formatMoney, humanize } from '../../lib/format';
import { refreshAll, useApi } from '../../lib/useApi';
import type { TransactionRequest, TransactionType } from '../../types';

const TYPES: TransactionType[] = ['PAYMENT', 'TRANSFER', 'WITHDRAWAL', 'DEPOSIT'];
const DECISION_POLL_MS = 700;

const EMPTY = { accountId: '', amount: '', currency: 'INR', transactionType: 'PAYMENT' as TransactionType, merchantId: '', deviceId: '', country: 'IN' };
type Form = typeof EMPTY;
type Errors = Partial<Record<keyof Form | 'apiKey' | 'idempotencyKey', string>>;

// The same limits as the backend's TransactionRequest, so most mistakes show before anything is sent
function check(f: Form, apiKey: string, idempotencyKey: string): Errors {
  const e: Errors = {};
  if (!apiKey.trim()) e.apiKey = 'Enter the ingestion API key';
  if (!f.accountId.trim()) e.accountId = 'Enter an account ID';
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(f.amount.trim()) || Number(f.amount) < 0.01) e.amount = 'An amount of at least 0.01, with up to 2 decimals';
  if (!/^[A-Z]{3}$/.test(f.currency)) e.currency = 'Three capital letters, such as INR';
  if (f.country && !/^[A-Z]{2}$/.test(f.country)) e.country = 'Two capital letters, such as IN';
  if (!idempotencyKey.trim()) e.idempotencyKey = 'Enter a key, or generate one';
  return e;
}

// Follows one payment until the backend has decided it
function Outcome({ id, replayed }: { id: string; replayed: boolean }) {
  const [decided, setDecided] = useState(false);
  const { data: t, error } = useApi(
    `test-payment:${id}`,
    async () => {
      const payment = await fetchTransaction(id);
      if (payment.status !== 'PENDING') setDecided(true);
      return payment;
    },
    { interval: decided ? 0 : DECISION_POLL_MS },
  );
  return (
    <section className="outcome glass" aria-live="polite" aria-label="Result">
      {replayed && <Note>This key was used before, so the backend returned the first payment again and created nothing new.</Note>}
      {error && <ErrorNote what="The result could not be read." error={error} />}
      {t && (
        <>
          <p className="outcome-amount num">{formatMoney(t.amount, t.currency)}</p>
          {t.status === 'PENDING' ? <p className="status status-large"><LoaderCircle className="spin" size={20} aria-hidden="true" /> Accepted, waiting for the decision</p> : <StatusLabel status={t.status} large />}
          {t.decisionExplanation && <p>{t.decisionExplanation}</p>}
          <Link className="btn" to={`/app/transactions/${t.id}`}>Open this payment</Link>
        </>
      )}
      {!t && !error && <p className="muted">Reading the result</p>}
    </section>
  );
}

// Sends one payment through the real ingestion API, the way a payment system would.
export default function TestPayment() {
  const [form, setForm] = useState<Form>(EMPTY);
  const [apiKey, setApiKey] = useState(''); // kept in memory only: a reload forgets it
  const [showKey, setShowKey] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => crypto.randomUUID());
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ApiError | null>(null);
  const [sent, setSent] = useState<{ id: string; replayed: boolean } | null>(null);

  const set = (key: keyof Form, clean = (v: string) => v) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: clean(e.target.value) }));
  const upper = (v: string) => v.toUpperCase();

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found = check(form, apiKey, idempotencyKey);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;
    const payment: TransactionRequest = {
      accountId: form.accountId.trim(),
      amount: Number(form.amount),
      currency: form.currency,
      transactionType: form.transactionType,
      merchantId: form.merchantId.trim() || undefined,
      deviceId: form.deviceId.trim() || undefined,
      country: form.country || undefined,
    };
    setBusy(true);
    try {
      const { transaction, replayed } = await ingestTransaction(payment, apiKey.trim(), idempotencyKey.trim());
      setSent({ id: transaction.id, replayed });
      refreshAll();
    } catch (err) {
      const problem = err as ApiError;
      setErrors(problem.fields); // the backend's own message under the field it is about
      setFailure(problem);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="test-payment">
      <div className="page-head">
        <h1>Test payment</h1>
        <p className="muted">Sends one real payment to this backend and shows what it decides. It is stored like any other payment.</p>
      </div>
      <div className="split split-even">
        <form className="form-grid" onSubmit={(e) => void submit(e)} noValidate aria-label="Test payment">
          <Field label="Account ID" error={errors.accountId} hint="A new ID starts without history">{(p) => <input {...p} className="input" maxLength={64} value={form.accountId} onChange={set('accountId')} />}</Field>
          <Field label="Type">{(p) => <select {...p} className="input" value={form.transactionType} onChange={set('transactionType')}>{TYPES.map((t) => <option key={t} value={t}>{humanize(t)}</option>)}</select>}</Field>
          <Field label="Amount" error={errors.amount}>{(p) => <input {...p} className="input" inputMode="decimal" value={form.amount} onChange={set('amount')} />}</Field>
          <Field label="Currency" error={errors.currency}>{(p) => <input {...p} className="input" maxLength={3} value={form.currency} onChange={set('currency', upper)} />}</Field>
          <Field label="Country (optional)" error={errors.country}>{(p) => <input {...p} className="input" maxLength={2} value={form.country} onChange={set('country', upper)} />}</Field>
          <Field label="Device ID (optional)" error={errors.deviceId}>{(p) => <input {...p} className="input" maxLength={64} value={form.deviceId} onChange={set('deviceId')} />}</Field>
          <Field label="Merchant ID (optional)" error={errors.merchantId}>{(p) => <input {...p} className="input" maxLength={64} value={form.merchantId} onChange={set('merchantId')} />}</Field>
          <Field label="Idempotency key" error={errors.idempotencyKey} hint="Send the same key twice and only one payment is created">
            {(p) => (
              <span className="input-with">
                <input {...p} className="input" maxLength={128} value={idempotencyKey} onChange={(e) => setIdempotencyKey(e.target.value)} />
                <button type="button" className="icon-btn" aria-label="Generate a new key" title="Generate a new key" onClick={() => setIdempotencyKey(crypto.randomUUID())}><Dices size={18} aria-hidden="true" /></button>
              </span>
            )}
          </Field>
          <div className="form-wide">
            <Field label="Ingestion API key" error={errors.apiKey} hint="INGEST_API_KEY from the server's .env file. It is only held until you leave this page.">
              {(p) => (
                <span className="input-with">
                  <input {...p} className="input" type={showKey ? 'text' : 'password'} autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
                  <button type="button" className="icon-btn" aria-label={showKey ? 'Hide the key' : 'Show the key'} onClick={() => setShowKey((s) => !s)}>{showKey ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button>
                </span>
              )}
            </Field>
          </div>
          {failure && <div className="form-wide"><ErrorNote what="The payment was not accepted." error={failure} /></div>}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : <Send size={16} aria-hidden="true" />} Send payment
          </button>
        </form>
        {sent ? <Outcome key={sent.id + String(sent.replayed)} {...sent} /> : (
          <aside className="tips">
            <h2>Things worth trying</h2>
            <ul>
              <li><strong>Unusual amount.</strong> Send five or more payments of about 500 from one account, then one of 20,000.</li>
              <li><strong>Too many payments.</strong> Send more than five from one account within five minutes. Generate a new key each time.</li>
              <li><strong>Country change.</strong> Use the same account with another country within an hour.</li>
              <li><strong>Same key again.</strong> Send twice without changing the key. You get the first payment back.</li>
            </ul>
          </aside>
        )}
      </div>
    </div>
  );
}
