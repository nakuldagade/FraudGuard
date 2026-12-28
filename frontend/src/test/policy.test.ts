import { describe, expect, it } from 'vitest';
import settings from '../../../backend/src/main/resources/application.yml?raw';
import retrain from '../../../ml-service/training/retrain.py?raw';
import { classifyMl, combine, decide, GATE, POLICY, type Behaviour, type RuleStatus } from '../lib/policy';
import type { MlSignal } from '../types';

const usual: Behaviour = {
  paymentsIn5Minutes: 1, amount: 1200, averageAmount: 1200, stdDev: 400, newDevice: false, countryChanged: false, historyCount: 40, mlScore: 0.3,
};

describe('the browser copy of policy-v1', () => {
  // The same table as docs/decision-policy.md and DecisionEngineTest in the backend
  it.each<[RuleStatus, MlSignal, RuleStatus]>([
    ['APPROVED', 'NORMAL', 'APPROVED'], ['APPROVED', 'UNAVAILABLE', 'APPROVED'], ['APPROVED', 'IGNORED_NEW_ACCOUNT', 'APPROVED'],
    ['APPROVED', 'ELEVATED', 'REVIEW'], ['APPROVED', 'VERY_HIGH', 'REVIEW'],
    ['REVIEW', 'NORMAL', 'REVIEW'], ['REVIEW', 'UNAVAILABLE', 'REVIEW'], ['REVIEW', 'IGNORED_NEW_ACCOUNT', 'REVIEW'],
    ['REVIEW', 'ELEVATED', 'REVIEW'], ['REVIEW', 'VERY_HIGH', 'BLOCKED'],
    ['BLOCKED', 'NORMAL', 'BLOCKED'], ['BLOCKED', 'UNAVAILABLE', 'BLOCKED'], ['BLOCKED', 'IGNORED_NEW_ACCOUNT', 'BLOCKED'],
    ['BLOCKED', 'ELEVATED', 'BLOCKED'], ['BLOCKED', 'VERY_HIGH', 'BLOCKED'],
  ])('rules %s with ML %s gives %s', (rules, ml, expected) => expect(combine(rules, ml)).toBe(expected));

  it('classifies the ML score at its limits', () => {
    expect([0.65, 0.66, 0.69, 0.7].map((s) => classifyMl(s, 40))).toEqual(['NORMAL', 'ELEVATED', 'ELEVATED', 'VERY_HIGH']);
    expect(classifyMl(0.99, 4)).toBe('IGNORED_NEW_ACCOUNT');
    expect(classifyMl(null, 40)).toBe('UNAVAILABLE');
  });

  it('fires each rule for its own reason', () => {
    const codes = (over: Partial<Behaviour>) => decide({ ...usual, ...over }).hits.map((h) => h.code);
    expect(codes({})).toEqual([]);
    expect(codes({ paymentsIn5Minutes: 5 })).toEqual([]);
    expect(codes({ paymentsIn5Minutes: 6 })).toEqual(['HIGH_VELOCITY']);
    expect(codes({ amount: 2400 })).toEqual(['UNUSUAL_AMOUNT']);
    expect(codes({ amount: 2400, historyCount: 4 })).toEqual([]);
    expect(codes({ countryChanged: true })).toEqual(['RAPID_COUNTRY_CHANGE']);
    expect(codes({ newDevice: true })).toEqual([]);
    expect(codes({ newDevice: true, amount: 3600 })).toEqual(['UNUSUAL_AMOUNT', 'NEW_DEVICE_HIGH_AMOUNT']);
  });

  it('never goes over 100 points', () => {
    expect(decide({ ...usual, amount: 9000, newDevice: true, countryChanged: true, paymentsIn5Minutes: 9 }).ruleScore).toBe(100);
  });

  // These numbers exist twice on purpose. This fails when the backend changes and the browser copy does not.
  it('uses the limits the backend and the retraining script use', () => {
    const number = (text: string, pattern: RegExp) => Number(pattern.exec(text)?.[1]);
    const setting = (group: string, name: string) => number(settings, new RegExp(`\\n +${group}:(?:.*\\n)+? +${name}: *([\\d.]+)`));
    expect({
      maxPerFiveMinutes: setting('high-velocity', 'max-per-five-minutes'), velocityScore: setting('high-velocity', 'score'),
      minZScore: setting('unusual-amount', 'min-z-score'), minAmount: setting('unusual-amount', 'min-amount'), amountScore: setting('unusual-amount', 'score'),
      minHistory: setting('new-device-high-amount', 'min-history'), amountMultiplier: setting('new-device-high-amount', 'amount-multiplier'), deviceScore: setting('new-device-high-amount', 'score'),
      countryScore: setting('rapid-country-change', 'score'),
      reviewAt: setting('decision', 'review-at'), blockAt: setting('decision', 'block-at'),
      mlMinHistory: setting('decision', 'ml-min-history'), mlReviewAt: setting('decision', 'ml-review-at'), mlVeryHighAt: setting('decision', 'ml-very-high-at'),
      version: /policy-version: *(\S+)/.exec(settings)?.[1],
    }).toEqual(POLICY);
    expect(number(retrain, /MIN_LABELS\s*=\s*([\d.]+)/)).toBe(GATE.labels);
    expect(number(retrain, /MIN_PER_CLASS\s*=\s*([\d.]+)/)).toBe(GATE.perClass);
    expect(number(retrain, /MIN_PR_AUC_GAIN\s*=\s*([\d.]+)/)).toBe(GATE.prAucGain);
  });
});
