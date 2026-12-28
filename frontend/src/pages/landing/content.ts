// The words and numbers of the landing page. Figures come from docs/performance.md, behaviour from docs/architecture.md
// and docs/decision-policy.md. If one of those changes, change it here too.

export const REPO = 'https://github.com/nakuldagade/FraudGuard';

export const INTRO =
  'A fraud score on its own is just a number. FraudGuard keeps everything behind it: what the account had been doing, which rules fired, what the model thought, and the policy in force at that second. Your analysts can check a decision, disagree with it, and show their work.';

// A real decision from the demo data, copied from GET /api/transactions/{id}/detail
export const EXAMPLE = {
  amount: '₹324.35',
  id: 'bfa924c8',
  explanation: 'Rules asked for a review and the ML score is very high, so the transaction is blocked.',
};

export interface Step {
  title: string;
  text: string;
}

export const STEPS: Step[] = [
  { title: 'Accept', text: 'The API checks the payment, saves it and answers within milliseconds. If a payment system sends the same one twice, it gets the first answer back and nothing is stored again.' },
  { title: 'Queue', text: 'An event is saved in the same database write and handed to Kafka a moment later. If Kafka is down, the event waits. The payment is never lost in between.' },
  { title: 'Measure', text: 'Redis remembers how the account behaves: how many payments in five minutes, what it usually spends, which devices and countries it has used.' },
  { title: 'Score', text: 'Fraud rules add points for what they can prove. Separately, a machine-learning model ranks how unusual the payment looks next to everything it has seen.' },
  { title: 'Decide', text: 'One written policy combines the two. The model can ask for a person, but it can never block a payment alone. The reason is stored next to the decision, in plain words.' },
];

export const FAILURES: { when: string; then: string }[] = [
  { when: 'The ML service stops answering', then: 'The rules decide alone, and every payment decided that way says so.' },
  { when: 'Kafka goes down', then: 'Payments are still accepted. Their events wait in the database and go out when it returns.' },
  { when: 'Redis goes down', then: 'Payments stay pending. Nothing is approved blind, and one click sends them through again.' },
  { when: 'The same event arrives twice', then: 'The second one is skipped. A payment is decided once.' },
  { when: 'A message cannot be read', then: 'It is set aside for a person to look at, and the rest of the queue keeps moving.' },
];

export const LOOP: { title: string; text: string }[] = [
  { title: 'A person decides', text: 'Confirmed fraud, legitimate, or worth another look. The original decision is never rewritten.' },
  { title: 'Verdicts add up', text: 'Retraining waits for at least 60 of them, with 15 of each kind.' },
  { title: 'A challenger trains', text: 'It learns from exactly what the live model saw at the time.' },
  { title: 'It has to win', text: 'It goes live only if it beats the current model on verdicts neither has seen. Otherwise nothing changes.' },
];
