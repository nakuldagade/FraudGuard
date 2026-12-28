import { useAuth } from '../auth/useAuth';
import { fetchSystemStatus } from '../lib/api';
import { plural } from '../lib/format';
import { usePreferences } from '../lib/preferences';
import { useApi } from '../lib/useApi';
import { usePolling } from '../lib/usePolling';
import type { DashboardSummary, SystemStatus } from '../types';

export interface Alert {
  id: string;
  tone: 'review' | 'problem';
  title: string;
  detail: string;
  to: string;
}

function systemAlerts(s: SystemStatus): Alert[] {
  const alerts: Alert[] = [];
  const add = (id: string, title: string, detail: string) => alerts.push({ id, tone: 'problem', title, detail, to: '/app/operations' });
  if (s.database === 'DOWN') add('database', 'The database is down', 'Nothing can be saved or read until it is back.');
  if (s.redis === 'DOWN') add('redis', 'Redis is down', 'New payments cannot be decided and will wait as pending.');
  if (s.mlCircuit === 'OPEN') add('ml', 'ML scoring is paused', 'The ML service is not answering. Rules decide on their own.');
  if (s.stuckPending) add(`stuck-${s.stuckPending}`, `${plural(s.stuckPending, 'payment')} stuck`, `Pending for more than ${s.stuckAfterSeconds} seconds. You can send them again.`);
  return alerts;
}

// The bell. The backend has no notification feed, so alerts are worked out from the live numbers it does offer.
export function useAlerts(summary: DashboardSummary | undefined): Alert[] {
  const { session } = useAuth();
  const { notifyReviews, notifySystem } = usePreferences();
  const interval = usePolling();
  const watchSystem = session?.role === 'ADMIN' && notifySystem;
  const status = useApi(watchSystem ? 'system-status' : null, fetchSystemStatus, { interval });

  const alerts = watchSystem && status.data ? systemAlerts(status.data) : [];
  if (notifyReviews && summary && summary.awaitingReview > 0) {
    alerts.push({
      id: `review-${summary.awaitingReview}`,
      tone: 'review',
      title: `${plural(summary.awaitingReview, 'payment')} waiting for review`,
      detail: 'Held for review or blocked, and no analyst has looked yet.',
      to: '/app/queue',
    });
  }
  return alerts;
}
