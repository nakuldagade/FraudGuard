import { LoaderCircle, ShieldAlert, ShieldCheck, UserRoundSearch } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../auth/useAuth';
import { submitReview, type ApiError } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import { ACTION_LABEL } from '../../lib/labels';
import { sheen } from '../../lib/sheen';
import { shortcutKey } from '../../lib/shortcuts';
import { refreshAll } from '../../lib/useApi';
import type { ReviewAction, ReviewEntry } from '../../types';
import { ErrorNote } from '../ui/States';
import { useToast } from '../ui/toastContext';

const MAX_NOTE = 500;
// After a verdict the queue opens the next payment. A double tap on the key must not judge that one too.
const DOUBLE_TAP_MS = 700;
let lastVerdictAt = -Infinity;

const ACTIONS: { action: ReviewAction; label: string; key: string; icon: typeof ShieldAlert; tone: string }[] = [
  { action: 'CONFIRM_FRAUD', label: 'Confirm fraud', key: 'F', icon: ShieldAlert, tone: 'btn-fraud' },
  { action: 'MARK_LEGITIMATE', label: 'Mark legitimate', key: 'L', icon: ShieldCheck, tone: 'btn-legit' },
  { action: 'REQUEST_FURTHER_REVIEW', label: 'Ask for another look', key: 'A', icon: UserRoundSearch, tone: 'btn-look' },
];

interface Props {
  transactionId: string;
  reviews: ReviewEntry[];
  onReviewed?: (action: ReviewAction) => void;
}

// The analyst's verdict. Reviews are only ever added, so the history shows who thought what and when.
export function ReviewPanel({ transactionId, reviews, onReviewed }: Props) {
  const { session } = useAuth();
  const toast = useToast();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<ReviewAction | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  async function act(action: ReviewAction) {
    if (busy) return;
    setBusy(action);
    setError(null);
    try {
      await submitReview(transactionId, { action, note: note.trim() || undefined });
      lastVerdictAt = performance.now();
      setNote('');
      toast(ACTION_LABEL[action]);
      refreshAll();
      onReviewed?.(action);
    } catch (e) {
      setError(e as ApiError);
    } finally {
      setBusy(null);
    }
  }

  // F, L and A. Holding the key down counts once.
  const latest = useRef(act);
  useEffect(() => {
    latest.current = act;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.repeat || performance.now() - lastVerdictAt < DOUBLE_TAP_MS ? null : shortcutKey(e);
      const match = ACTIONS.find((a) => a.key.toLowerCase() === key);
      if (match) void latest.current(match.action);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <section className="review glass sheen" aria-label="Your review" {...sheen}>
      <h2>Your review</h2>
      <p className="muted">Reviewing as <strong>{session?.username}</strong>. The system's decision stays as it is.</p>
      <label className="sr-only" htmlFor="review-note">Note</label>
      <textarea id="review-note" className="input" placeholder="Note, if there is something to add" maxLength={MAX_NOTE} value={note} onChange={(e) => setNote(e.target.value)} />
      {note.length > MAX_NOTE - 100 && <p className="field-hint num">{MAX_NOTE - note.length} characters left</p>}
      <div className="review-actions">
        {ACTIONS.map(({ action, label, key, icon: Icon, tone }) => (
          <button key={action} type="button" className={`btn ${tone}`} disabled={busy !== null} aria-keyshortcuts={key} onClick={() => void act(action)}>
            {busy === action ? <LoaderCircle className="spin" size={17} aria-hidden="true" /> : <Icon size={17} aria-hidden="true" />}
            {label}
            <kbd aria-hidden="true">{key}</kbd>
          </button>
        ))}
      </div>
      {error && <ErrorNote what="The review was not saved." error={error} />}

      <h3>History</h3>
      {reviews.length === 0 ? (
        <p className="muted">No analyst has looked at this payment yet.</p>
      ) : (
        <ol className="history">
          {reviews.map((r) => (
            <li key={r.id} className={`history-${r.action.toLowerCase()}`}>
              <strong>{ACTION_LABEL[r.action]}</strong>
              <span className="muted">{r.reviewer}, {formatDateTime(r.createdAt)}</span>
              {r.note && <p className="break">{r.note}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
