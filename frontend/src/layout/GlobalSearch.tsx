import { ArrowLeftRight, Search, UserRound } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { StatusLabel } from '../components/ui/Status';
import { fetchTransaction, fetchTransactions } from '../lib/api';
import { formatMoney, isUuid, plural } from '../lib/format';
import { shortcutKey } from '../lib/shortcuts';
import { useApi } from '../lib/useApi';
import { useDismiss } from '../lib/useDismiss';

const TYPING_PAUSE_MS = 280;

const accountPath = (id: string) => `/app/accounts/${encodeURIComponent(id)}`;

// Finds an account by its exact id, or a payment by its full id: the two lookups the backend offers.
export function GlobalSearch() {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const close = useCallback(() => setOpen(false), []);
  useDismiss(box, open, close);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(text.trim()), TYPING_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [text]);

  // "/" jumps to the search box
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (shortcutKey(e) !== '/') return;
      e.preventDefault();
      input.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const byId = isUuid(query);
  const payment = useApi(byId ? `search-payment:${query}` : null, () => fetchTransaction(query));
  const account = useApi(query && !byId ? `search-account:${query}` : null, () => fetchTransactions({ accountId: query, size: 1 }));
  const settled = query === text.trim() && !payment.loading && !account.loading;

  const go = (path: string) => {
    setOpen(false);
    setText('');
    setQuery('');
    input.current?.blur();
    navigate(path);
  };

  const submit = () => {
    const value = text.trim();
    if (value) go(isUuid(value) ? `/app/transactions/${value}` : accountPath(value));
  };

  const matches = account.data?.totalElements ?? 0;
  return (
    <div className="search" ref={box} role="search">
      <Search size={17} aria-hidden="true" />
      <input
        ref={input}
        type="search"
        aria-label="Find an account or a payment"
        placeholder="Account or payment ID"
        value={text}
        autoComplete="off"
        spellCheck={false}
        maxLength={64}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
      />
      <kbd aria-hidden="true">/</kbd>
      {open && text.trim() && (
        <div className="search-results glass glass-dense" aria-live="polite">
          {!settled && <p className="muted">Looking…</p>}
          {settled && byId && payment.data && (
            <button type="button" onClick={() => go(`/app/transactions/${payment.data!.id}`)}>
              <ArrowLeftRight size={17} aria-hidden="true" />
              <span><strong>{formatMoney(payment.data.amount, payment.data.currency)}</strong><span className="muted">{payment.data.accountId}</span></span>
              <StatusLabel status={payment.data.status} />
            </button>
          )}
          {settled && !byId && matches > 0 && (
            <button type="button" onClick={() => go(accountPath(query))}>
              <UserRound size={17} aria-hidden="true" />
              <span><strong className="break">{query}</strong><span className="muted">{plural(matches, 'payment')}</span></span>
            </button>
          )}
          {settled && ((byId && payment.error) || (!byId && account.error)) && <p className="muted">{(payment.error ?? account.error)?.message}</p>}
          {settled && !byId && account.data && matches === 0 && <p className="muted">No account has exactly this ID. The search needs the full ID, for example one copied from a payment.</p>}
        </div>
      )}
    </div>
  );
}
