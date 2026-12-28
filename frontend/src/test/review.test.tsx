import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { setPreferences } from '../lib/preferences';
import { heading, renderApp, signIn } from './helpers';
import { API, detail, idOf, server, tx, watchList } from './server';

beforeEach(() => signIn('ANALYST', 'priya'));

const payment = (n = 1) => `/app/transactions/${idOf(n)}`;

// Remembers every verdict the backend receives
function watchReviews() {
  const sent: { id: string; body: unknown }[] = [];
  server.use(http.post(`${API}/api/transactions/:id/review`, async ({ params, request }) => {
    sent.push({ id: String(params.id), body: await request.json() });
    return HttpResponse.json({ id: 'r1', action: 'CONFIRM_FRAUD', note: null, reviewer: 'priya', createdAt: '2026-11-01T11:00:00Z' }, { status: 201 });
  }));
  return sent;
}

describe('one payment', () => {
  it('explains the decision: the reason, the rules, the scores and what the account had been doing', async () => {
    renderApp(payment());
    expect(await screen.findByText('Sent to review because of velocity.')).toBeInTheDocument();
    expect(within(screen.getByRole('heading', { name: 'Rules that fired' }).closest('section')!).getByText('7 transactions in 5 minutes')).toBeInTheDocument();
    expect(screen.getByText('Block at 80')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'What the account had been doing' })).toBeInTheDocument();
    const lit = within(screen.getByRole('table', { name: /every combination/ })).getAllByRole('cell').filter((c) => c.getAttribute('aria-current'));
    expect(lit).toHaveLength(1);
    expect(lit[0]).toHaveTextContent('In review');
  });

  it('says when the rules decided alone, and copes with a decision that stored no snapshot', async () => {
    server.use(http.get(`${API}/api/transactions/:id/detail`, () =>
      HttpResponse.json({ transaction: tx(1, { anomalyScore: null, modelVersion: null }), decisionInputs: null, reviews: [] })));
    renderApp(payment());
    expect(await screen.findByText(/this decision used the rules only/)).toBeInTheDocument();
  });

  it('waits for a payment that is not decided yet, and updates by itself', async () => {
    let asked = 0;
    server.use(http.get(`${API}/api/transactions/:id/detail`, () => {
      asked += 1;
      const t = asked === 1 ? tx(1, { status: 'PENDING', riskScore: null, anomalyScore: null, ruleHits: [], reasonCodes: [], decisionExplanation: null }) : tx(1);
      return HttpResponse.json(asked === 1 ? { transaction: t, decisionInputs: null, reviews: [] } : detail(t));
    }));
    renderApp(payment());
    expect(await screen.findByText(/waiting to be decided/)).toBeInTheDocument();
    expect(await screen.findByText('Sent to review because of velocity.')).toBeInTheDocument();
  });

  it.each([404, 400])('says so when there is no such payment (%i)', async (status) => {
    server.use(http.get(`${API}/api/transactions/:id/detail`, () => HttpResponse.json({ detail: 'no' }, { status })));
    renderApp('/app/transactions/not-a-payment');
    expect(await heading('There is no payment with this ID')).toBeInTheDocument();
  });

  it('sends the verdict and the note, but never a reviewer name: the server knows who is signed in', async () => {
    const sent = watchReviews();
    renderApp(payment());
    const panel = await screen.findByRole('region', { name: 'Your review' });
    expect(within(panel).getByText('priya')).toBeInTheDocument();
    await userEvent.type(within(panel).getByLabelText('Note'), 'stolen card');
    await userEvent.click(within(panel).getByRole('button', { name: /Confirm fraud/ }));
    await waitFor(() => expect(sent).toEqual([{ id: idOf(1), body: { action: 'CONFIRM_FRAUD', note: 'stolen card' } }]));
    expect(await screen.findByText('Confirmed fraud')).toBeInTheDocument(); // the confirmation
  });

  it('shows earlier verdicts, newest first', async () => {
    server.use(http.get(`${API}/api/transactions/:id/detail`, () => HttpResponse.json({ ...detail(tx(1)), reviews: [
      { id: 'r2', action: 'MARK_LEGITIMATE', note: 'called the customer', reviewer: 'sam', createdAt: '2026-11-02T11:00:00Z' },
      { id: 'r1', action: 'REQUEST_FURTHER_REVIEW', note: null, reviewer: 'priya', createdAt: '2026-11-01T11:00:00Z' },
    ] })));
    renderApp(payment());
    const entries = within(await screen.findByRole('region', { name: 'Your review' })).getAllByRole('listitem');
    expect(entries[0]).toHaveTextContent(/Marked legitimate.*sam.*called the customer/);
    expect(entries[1]).toHaveTextContent(/Asked for another look.*priya/);
  });

  it('keeps the note when the verdict could not be saved', async () => {
    server.use(http.post(`${API}/api/transactions/:id/review`, () => new HttpResponse('nope', { status: 500 })));
    renderApp(payment());
    await userEvent.type(await screen.findByLabelText('Note'), 'my note');
    await userEvent.click(screen.getByRole('button', { name: /Mark legitimate/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The review was not saved. The server answered 500');
    expect(screen.getByLabelText('Note')).toHaveValue('my note');
  });
});

describe('the review queue', () => {
  const rows = [tx(1), tx(2), tx(3)];
  const current = async () => (await screen.findAllByRole('button', { current: true }))[0];

  it('asks for held and blocked payments without a verdict, and opens the first', async () => {
    const queries = watchList(rows);
    renderApp('/app/queue');
    expect(await heading('₹100.00')).toBeInTheDocument();
    expect(queries[0].getAll('status')).toEqual(['REVIEW', 'BLOCKED']);
    expect(queries[0].get('reviewState')).toBe('UNREVIEWED');
    await userEvent.click(screen.getByRole('radio', { name: 'Second look' }));
    await waitFor(() => expect(queries.at(-1)?.get('reviewState')).toBe('NEEDS_MORE_REVIEW'));
  });

  it('walks with J and K, but not while somebody types a note', async () => {
    watchList(rows);
    renderApp('/app/queue');
    await heading('₹100.00');
    await userEvent.keyboard('j');
    expect(await heading('₹200.00')).toBeInTheDocument();
    await userEvent.keyboard('k');
    expect(await heading('₹100.00')).toBeInTheDocument();
    await userEvent.type(await screen.findByLabelText('Note'), 'jkfla');
    expect(screen.getByLabelText('Note')).toHaveValue('jkfla');
    expect(await current()).toHaveTextContent('₹100.00');
  });

  it('opens the next payment after a verdict, and a double tap does not judge that one too', async () => {
    watchList(rows);
    const sent = watchReviews();
    // The double-tap guard (700 ms) may still be on from a verdict in an earlier test, and would swallow the first key
    await new Promise((resolve) => setTimeout(resolve, 750));
    renderApp('/app/queue');
    await screen.findByRole('region', { name: 'Your review' });
    await userEvent.keyboard('f');
    expect(await heading('₹200.00')).toBeInTheDocument();
    await screen.findByRole('region', { name: 'Your review' });
    await userEvent.keyboard('f');
    expect(screen.getByText(/1 done in this visit/)).toBeInTheDocument();
    expect(sent.map((s) => s.id)).toEqual([idOf(1)]);
  });

  it('ignores the keys when the person switched them off', async () => {
    watchList(rows);
    const sent = watchReviews();
    setPreferences({ shortcuts: false });
    renderApp('/app/queue');
    await screen.findByRole('region', { name: 'Your review' });
    await userEvent.keyboard('jf');
    expect(await current()).toHaveTextContent('₹100.00');
    expect(sent).toEqual([]);
  });

  it('says so when nothing is waiting', async () => {
    watchList([]);
    renderApp('/app/queue');
    expect(await heading('Nothing is waiting')).toBeInTheDocument();
  });
});
