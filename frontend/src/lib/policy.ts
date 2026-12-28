import type { MlSignal, RuleHit, TransactionStatus } from '../types';

// policy-v1 in the browser, for the "try the policy" section of the landing page and the policy table on a payment.
// It copies the backend's rules and thresholds. KEEP IN SYNC with backend/src/main/resources/application.yml
// (fraudguard.rules and fraudguard.decision) and with decision/DecisionEngine.java. The real decision is always the backend's.

export const POLICY = {
  version: 'policy-v1',
  maxPerFiveMinutes: 5, velocityScore: 40,
  minZScore: 3, minAmount: 1000, amountScore: 50,
  minHistory: 5, amountMultiplier: 3, deviceScore: 30,
  countryScore: 35,
  reviewAt: 40, blockAt: 80,
  mlMinHistory: 5, mlReviewAt: 0.66, mlVeryHighAt: 0.7,
} as const;

export interface Behaviour {
  paymentsIn5Minutes: number;
  amount: number;
  averageAmount: number;
  stdDev: number;
  newDevice: boolean;
  countryChanged: boolean; // since the previous payment, less than an hour ago
  historyCount: number;
  mlScore: number | null; // null = the ML service is down
}

export type RuleStatus = 'APPROVED' | 'REVIEW' | 'BLOCKED';

export interface PolicyResult {
  status: RuleStatus;
  ruleStatus: RuleStatus;
  ruleScore: number;
  hits: RuleHit[];
  signal: MlSignal;
}

export function classifyMl(score: number | null, historyCount: number): MlSignal {
  if (score === null) return 'UNAVAILABLE';
  if (historyCount < POLICY.mlMinHistory) return 'IGNORED_NEW_ACCOUNT';
  if (score >= POLICY.mlVeryHighAt) return 'VERY_HIGH';
  if (score >= POLICY.mlReviewAt) return 'ELEVATED';
  return 'NORMAL';
}

// The policy table: ML alone can ask for a review but never blocks; rules and a very high ML score together block.
export function combine(rules: RuleStatus, signal: MlSignal): RuleStatus {
  if (rules === 'APPROVED' && (signal === 'ELEVATED' || signal === 'VERY_HIGH')) return 'REVIEW';
  if (rules === 'REVIEW' && signal === 'VERY_HIGH') return 'BLOCKED';
  return rules;
}

export function decide(b: Behaviour): PolicyResult {
  const hits: RuleHit[] = [];
  const zScore = b.stdDev > 0 ? (b.amount - b.averageAmount) / b.stdDev : 0;

  if (zScore >= POLICY.minZScore && b.amount >= POLICY.minAmount && b.historyCount >= POLICY.minHistory) {
    hits.push({ code: 'UNUSUAL_AMOUNT', score: POLICY.amountScore, reason: `${zScore.toFixed(1)} standard deviations above this account's average` });
  }
  if (b.paymentsIn5Minutes > POLICY.maxPerFiveMinutes) {
    hits.push({ code: 'HIGH_VELOCITY', score: POLICY.velocityScore, reason: `${b.paymentsIn5Minutes} payments in 5 minutes, the limit is ${POLICY.maxPerFiveMinutes}` });
  }
  if (b.countryChanged) {
    hits.push({ code: 'RAPID_COUNTRY_CHANGE', score: POLICY.countryScore, reason: 'A different country less than an hour after the last payment' });
  }
  if (b.newDevice && b.historyCount >= POLICY.minHistory && b.amount >= b.averageAmount * POLICY.amountMultiplier) {
    hits.push({ code: 'NEW_DEVICE_HIGH_AMOUNT', score: POLICY.deviceScore, reason: `A new device and at least ${POLICY.amountMultiplier} times the usual amount` });
  }

  const ruleScore = Math.min(100, hits.reduce((sum, h) => sum + h.score, 0));
  const ruleStatus: RuleStatus = ruleScore >= POLICY.blockAt ? 'BLOCKED' : ruleScore >= POLICY.reviewAt ? 'REVIEW' : 'APPROVED';
  const signal = classifyMl(b.mlScore, b.historyCount);
  return { status: combine(ruleStatus, signal), ruleStatus, ruleScore, hits, signal };
}

export const isDecided = (s: TransactionStatus): s is RuleStatus => s !== 'PENDING';

// What retraining asks for before it starts, and by how much a new model has to win.
// KEEP IN SYNC with MIN_LABELS, MIN_PER_CLASS and MIN_PR_AUC_GAIN in ml-service/training/retrain.py (the real gate).
export const GATE = { labels: 60, perClass: 15, prAucGain: 0.02 } as const;
