// Shapes of the JSON returned by the Spring Boot backend. Field names and nullability match the DTOs in
// backend/src/main/java/com/fraudguard/dto. A PENDING payment has no score, policy or explanation yet.

export type TransactionStatus = 'PENDING' | 'APPROVED' | 'REVIEW' | 'BLOCKED';

// The analyst's current verdict. Separate from the model's decision, which analysts never change.
export type ReviewState = 'UNREVIEWED' | 'CONFIRMED_FRAUD' | 'MARKED_LEGITIMATE' | 'NEEDS_MORE_REVIEW';

// What an analyst does. Each action leads to one ReviewState.
export type ReviewAction = 'CONFIRM_FRAUD' | 'MARK_LEGITIMATE' | 'REQUEST_FURTHER_REVIEW';

export type TransactionType = 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER' | 'PAYMENT';

export type Role = 'ANALYST' | 'ADMIN';

export interface RuleHit {
  code: string; // e.g. HIGH_VELOCITY
  score: number; // points this rule added
  reason: string; // plain English, with the real numbers
}

export interface Transaction {
  id: string;
  accountId: string;
  merchantId: string | null;
  transactionType: TransactionType;
  amount: number;
  currency: string;
  deviceId: string | null;
  country: string | null;
  occurredAt: string;
  status: TransactionStatus;
  riskScore: number | null; // rule score 0-100, null until processed
  ruleHits: RuleHit[];
  anomalyScore: number | null; // ML ranking score, null when the ML service was unavailable
  modelVersion: string | null;
  policyVersion: string | null;
  reasonCodes: string[];
  decisionExplanation: string | null;
  reviewState: ReviewState;
  createdAt: string;
}

export interface ReviewEntry {
  id: string;
  action: ReviewAction;
  note: string | null;
  reviewer: string;
  createdAt: string;
}

// The stored snapshot of everything the decision looked at (decision/DecisionInputs.java).
// Every field is optional here: old rows may have been written by an earlier version of the backend.
export interface VelocityFeatures {
  transactionCount5m?: number;
  transactionCount1h?: number;
  amountSum5m?: number;
  amountSum1h?: number;
  historyCount?: number;
  averageAmount?: number;
  amountStdDev?: number;
  amountZScore?: number | null;
  newDevice?: boolean;
  newMerchant?: boolean;
  secondsSincePreviousTransaction?: number | null;
  countryChanged?: boolean;
}

export type MlSignal = 'UNAVAILABLE' | 'IGNORED_NEW_ACCOUNT' | 'NORMAL' | 'ELEVATED' | 'VERY_HIGH';

export interface DecisionInputs {
  policyVersion?: string;
  decidedAt?: string;
  velocityFeatures?: VelocityFeatures;
  ruleScore?: number;
  ruleStatus?: TransactionStatus;
  ruleHits?: RuleHit[];
  anomalyScore?: number | null;
  modelVersion?: string | null;
  mlSignal?: MlSignal;
  thresholds?: {
    ruleReviewAt?: number;
    ruleBlockAt?: number;
    mlMinHistory?: number;
    mlReviewAt?: number;
    mlVeryHighAt?: number;
  };
}

// GET /api/transactions/{id}/detail
export interface TransactionDetail {
  transaction: Transaction;
  decisionInputs: DecisionInputs | null;
  reviews: ReviewEntry[]; // newest first
}

export interface Page<T> {
  content: T[];
  page: number; // 0-based
  size: number;
  totalElements: number;
  totalPages: number;
}

// GET /api/transactions/summary
export interface DashboardSummary {
  total: number;
  awaitingReview: number; // REVIEW or BLOCKED, and no analyst has acted yet
  byStatus: Partial<Record<TransactionStatus, number>>;
  byReviewState: Partial<Record<ReviewState, number>>;
}

// Every filter the search endpoint accepts. Empty values are not sent.
export interface TransactionFilters {
  status: TransactionStatus[];
  reviewState: ReviewState | '';
  accountId: string;
  minRiskScore: string;
  maxRiskScore: string;
  from: string; // datetime-local value in the user's time zone
  to: string;
  page: number;
  size: number;
}

// GET /api/transactions/trend: one point per hour, oldest first
export interface TrendPoint {
  hour: string;
  approved: number;
  review: number;
  blocked: number;
  pending: number;
}

// POST /api/transactions (needs a service API key, not a login)
export interface TransactionRequest {
  accountId: string;
  merchantId?: string;
  transactionType: TransactionType;
  amount: number;
  currency: string;
  deviceId?: string;
  country?: string;
}

// GET /api/auth/me
export interface Me {
  username: string;
  role: Role;
}

// ---------- Admin only ----------

// GET /api/admin/system-status. A count is null when it could not be read.
export interface SystemStatus {
  database: 'UP' | 'DOWN';
  redis: 'UP' | 'DOWN';
  mlCircuit: 'CLOSED' | 'OPEN' | 'DISABLED';
  outboxPending: number | null;
  stuckPending: number | null;
  stuckAfterSeconds: number;
  checkedAt: string;
}

export interface RedriveResult {
  requeued: number;
  skipped: number;
}

export interface DlqRecord {
  partition: number;
  offset: number;
  timestamp: string;
  key: string | null;
  exception: string;
}
export interface DlqSummary {
  totalMessages: number;
  recentByException: Record<string, number>;
  recent: DlqRecord[];
}

// ---------- Feedback loop ----------

// GET /api/feedback/stats
export interface FeedbackStats {
  confirmedFraud: number;
  markedLegitimate: number;
  furtherReviewRequested: number; // no label yet
  unreviewed: number;
  usableLabels: number; // confirmedFraud + markedLegitimate
}

// GET /api/feedback/models
export interface ModelUsage {
  models: { modelVersion: string; transactions: number; lastScoredAt: string }[]; // most recently used first
  unscored: number; // decided by rules only
}

// GET /api/feedback/registry (passed through from the ML service, so the names are snake_case)
export interface Promotion {
  version: string;
  previous: string;
  promoted_at: string;
  pr_auc_gain: number;
}
export interface RegistryInfo {
  loaded: string; // the model being served right now
  active: string; // the model the registry says should be served
  history: Promotion[]; // oldest first
}
