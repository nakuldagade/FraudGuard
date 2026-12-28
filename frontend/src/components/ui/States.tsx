import { CircleAlert, CircleCheck, Info, RefreshCw, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

const NOTE_ICON = { error: CircleAlert, warning: TriangleAlert, success: CircleCheck, info: Info };

export function Note({ tone = 'info', children, action }: { tone?: keyof typeof NOTE_ICON; children: ReactNode; action?: ReactNode }) {
  const Icon = NOTE_ICON[tone];
  return (
    <div className={`note note-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon size={18} aria-hidden="true" />
      <div className="note-body">{children}</div>
      {action}
    </div>
  );
}

// "What failed", the server's own words, and a way to try again
export function ErrorNote({ what, error, onRetry }: { what: string; error: { message: string }; onRetry?: () => void }) {
  return (
    <Note
      tone="error"
      action={onRetry && (
        <button type="button" className="btn btn-small" onClick={onRetry}>
          <RefreshCw size={14} aria-hidden="true" /> Try again
        </button>
      )}
    >
      <strong>{what}</strong> {error.message}
    </Note>
  );
}

export function Empty({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <Icon size={30} strokeWidth={1.6} aria-hidden="true" />
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Skeleton({ height = 16, width = '100%', count = 1, gap = 12 }: { height?: number; width?: number | string; count?: number; gap?: number }) {
  return (
    <div style={{ display: 'grid', gap }} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => <div key={i} className="skeleton" style={{ height, width }} />)}
    </div>
  );
}
