import { loadSession, notifyUnauthorized } from '../auth/session';
import type {
  DashboardSummary, DlqSummary, FeedbackStats, Me, ModelUsage, Page, RedriveResult, RegistryInfo, ReviewAction, ReviewEntry,
  Role, SystemStatus, Transaction, TransactionDetail, TransactionFilters, TransactionRequest, TrendPoint,
} from '../types';

// Set VITE_API_BASE_URL to the backend's address. Empty means "same origin" (nginx or the Vite proxy forwards /api).
const BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080';

// Every failed call throws one of these, with a message that can be shown as it is.
export class ApiError extends Error {
  readonly status: number; // 0 = the server could not be reached
  readonly fields: Record<string, string>; // field -> message, from the backend's validation errors
  constructor(message: string, status: number, fields: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`${BASE}${path}`, init);
  } catch {
    throw new ApiError('Cannot reach the FraudGuard server. Check that the backend is running.', 0);
  }
}

// The backend answers errors as problem details: { title, status, detail, errors? }
async function toError(res: Response): Promise<ApiError> {
  let detail = '';
  let fields: Record<string, string> = {};
  try {
    const body = (await res.json()) as { detail?: string; title?: string; errors?: Record<string, string> };
    detail = body.detail ?? body.title ?? '';
    fields = body.errors ?? {};
  } catch {
    /* not JSON: the status code has to do */
  }
  return new ApiError(detail ? `${detail} (${res.status})` : `The server answered ${res.status}`, res.status, fields);
}

// Adds the login token. A 401 means it expired or is invalid: the session is cleared and the sign-in page shows.
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = loadSession()?.accessToken;
  const res = await send(path, {
    ...init,
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  if (res.status === 401) {
    notifyUnauthorized();
    throw new ApiError('Your session has ended. Sign in again.', 401);
  }
  if (!res.ok) throw await toError(res);
  return (await res.json()) as T;
}

// ---------- Authentication ----------

// Not routed through request(): a wrong password is a normal 401 to show, not a lost session.
export async function loginRequest(username: string, password: string) {
  const res = await send('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (res.status === 401) throw new ApiError('Invalid username or password', 401);
  if (res.status === 429) throw new ApiError('Too many attempts. Try again in a minute.', 429);
  if (!res.ok) throw await toError(res);
  return (await res.json()) as { accessToken: string; expiresInSeconds: number; username: string; role: Role };
}

export const fetchMe = () => request<Me>('/api/auth/me');

// ---------- Transactions ----------

export const fetchSummary = () => request<DashboardSummary>('/api/transactions/summary');

export const fetchTrend = (hours: number) => request<TrendPoint[]>(`/api/transactions/trend?hours=${hours}`);

export const EMPTY_FILTERS: TransactionFilters = {
  status: [], reviewState: '', accountId: '', minRiskScore: '', maxRiskScore: '', from: '', to: '', page: 0, size: 20,
};

// "2026-11-01T10:00" (what a datetime-local input holds) -> the ISO instant the backend expects
const toInstant = (local: string) => {
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

export function searchParams(filters: Partial<TransactionFilters>): URLSearchParams {
  const f = { ...EMPTY_FILTERS, ...filters };
  const params = new URLSearchParams();
  f.status.forEach((s) => params.append('status', s));
  if (f.reviewState) params.set('reviewState', f.reviewState);
  if (f.accountId.trim()) params.set('accountId', f.accountId.trim()); // exact match: the backend has no free-text search
  if (f.minRiskScore !== '') params.set('minRiskScore', f.minRiskScore);
  if (f.maxRiskScore !== '') params.set('maxRiskScore', f.maxRiskScore);
  const from = f.from && toInstant(f.from);
  const to = f.to && toInstant(f.to);
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  params.set('page', String(f.page));
  params.set('size', String(f.size));
  return params;
}

export const fetchTransactions = (filters: Partial<TransactionFilters>) =>
  request<Page<Transaction>>(`/api/transactions?${searchParams(filters)}`);

export const fetchTransaction = (id: string) => request<Transaction>(`/api/transactions/${encodeURIComponent(id)}`);

export const fetchTransactionDetail = (id: string) =>
  request<TransactionDetail>(`/api/transactions/${encodeURIComponent(id)}/detail`);

// The reviewer is the logged-in user: the server reads it from the token
export const submitReview = (id: string, body: { action: ReviewAction; note?: string }) =>
  request<ReviewEntry>(`/api/transactions/${encodeURIComponent(id)}/review`, { method: 'POST', body: JSON.stringify(body) });

// Sends one payment the way a payment system does: with a service API key. No login token goes with it, because the
// backend would then treat the call as a person, and people may not ingest. A 401 here means a wrong key, not a lost session.
export async function ingestTransaction(payment: TransactionRequest, apiKey: string, idempotencyKey: string) {
  const res = await send('/api/transactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey, 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify(payment),
  });
  if (res.status === 401 || res.status === 403) throw new ApiError('The server did not accept this API key.', res.status);
  if (!res.ok) throw await toError(res);
  return { transaction: (await res.json()) as Transaction, replayed: res.status === 200 };
}

// ---------- Feedback loop ----------

export const fetchFeedbackStats = () => request<FeedbackStats>('/api/feedback/stats');
export const fetchModelUsage = () => request<ModelUsage>('/api/feedback/models');
export const fetchRegistry = () => request<RegistryInfo>('/api/feedback/registry');

// ---------- Admin only (the backend answers 403 to an analyst) ----------

export const fetchSystemStatus = () => request<SystemStatus>('/api/admin/system-status');
export const fetchDlqSummary = () => request<DlqSummary>('/api/admin/dlq/summary');

export const redrivePending = (olderThanSeconds: number, limit: number) =>
  request<RedriveResult>(`/api/admin/transactions/redrive-pending?olderThanSeconds=${olderThanSeconds}&limit=${limit}`, {
    method: 'POST',
  });

// GET /api/feedback/labels, saved as a JSON file by the browser. Returns the number of rows.
export async function downloadLabels(): Promise<number> {
  const rows = await request<unknown[]>('/api/feedback/labels');
  const url = URL.createObjectURL(new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `fraudguard-labels-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
  return rows.length;
}
