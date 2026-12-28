import type { MlSignal, ReviewAction, ReviewState, TransactionStatus } from '../types';

// One place for the words the interface uses for the backend's codes.

export const STATUS_LABEL: Record<TransactionStatus, string> = {
  APPROVED: 'Approved', REVIEW: 'In review', BLOCKED: 'Blocked', PENDING: 'Pending',
};

export const VERDICT_LABEL: Record<ReviewState, string> = {
  UNREVIEWED: 'Not reviewed',
  CONFIRMED_FRAUD: 'Confirmed fraud',
  MARKED_LEGITIMATE: 'Legitimate',
  NEEDS_MORE_REVIEW: 'Needs another look',
};

export const ACTION_LABEL: Record<ReviewAction, string> = {
  CONFIRM_FRAUD: 'Confirmed fraud',
  MARK_LEGITIMATE: 'Marked legitimate',
  REQUEST_FURTHER_REVIEW: 'Asked for another look',
};

export const REASON_LABEL: Record<string, string> = {
  HIGH_VELOCITY: 'Too many payments in a short time',
  UNUSUAL_AMOUNT: 'Unusual amount for this account',
  NEW_DEVICE_HIGH_AMOUNT: 'New device with a high amount',
  RAPID_COUNTRY_CHANGE: 'Country changed within an hour',
  ML_ANOMALY_ELEVATED: 'ML score elevated',
  ML_ANOMALY_VERY_HIGH: 'ML score very high',
  ML_UNAVAILABLE: 'ML score unavailable',
  ML_IGNORED_NEW_ACCOUNT: 'ML ignored, account is too new',
  RULES_AND_ML_AGREE: 'Rules and ML agree',
  NO_RISK_SIGNALS: 'No risk signals',
};
export const reasonLabel = (code: string) => REASON_LABEL[code] ?? code;

export const ML_SIGNAL_LABEL: Record<MlSignal, string> = {
  UNAVAILABLE: 'Unavailable, so the rules decided alone',
  IGNORED_NEW_ACCOUNT: 'Ignored, because the account has too little history',
  NORMAL: 'Normal',
  ELEVATED: 'Elevated',
  VERY_HIGH: 'Very high',
};
