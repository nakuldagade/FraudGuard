import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderApp, signIn } from './helpers';
import { API, server } from './server';

beforeEach(() => signIn());

const registry = (body: object) => server.use(http.get(`${API}/api/feedback/registry`, () => HttpResponse.json(body)));

describe('model feedback', () => {
  it('shows how far the verdicts are from the next training, and which model is live', async () => {
    renderApp('/app/model');
    const total = await screen.findByRole('progressbar', { name: 'Verdicts in total' });
    expect(total).toHaveAttribute('aria-valuenow', '8');
    expect(total).toHaveAttribute('aria-valuemax', '60');
    expect(screen.getByText(/Retraining waits until there is enough of both kinds/)).toBeInTheDocument();
    expect((await screen.findByText('Live now')).closest('tr')).toHaveTextContent('isoforest-v1');
  });

  it('says when there is enough', async () => {
    server.use(http.get(`${API}/api/feedback/stats`, () =>
      HttpResponse.json({ confirmedFraud: 30, markedLegitimate: 40, furtherReviewRequested: 0, unreviewed: 0, usableLabels: 70 })));
    renderApp('/app/model');
    expect(await screen.findByText(/There is enough feedback to retrain/)).toBeInTheDocument();
  });

  it('needs enough of both kinds, not only enough in total', async () => {
    server.use(http.get(`${API}/api/feedback/stats`, () =>
      HttpResponse.json({ confirmedFraud: 2, markedLegitimate: 90, furtherReviewRequested: 0, unreviewed: 0, usableLabels: 92 })));
    renderApp('/app/model');
    expect(await screen.findByText(/Retraining waits/)).toBeInTheDocument();
  });

  it('still shows the verdicts when the ML service is down, and says the live model is unknown', async () => {
    server.use(http.get(`${API}/api/feedback/registry`, () => new HttpResponse(null, { status: 503 })));
    renderApp('/app/model');
    expect(await screen.findByText('The live model is unknown.')).toBeInTheDocument();
    expect(await screen.findByRole('progressbar', { name: 'Confirmed fraud' })).toBeInTheDocument();
    expect(screen.getByText(/Not available while the ML service cannot be reached/)).toBeInTheDocument();
  });

  it('warns when the registry and the running service disagree', async () => {
    registry({ loaded: 'isoforest-v1', active: 'gbm-2', history: [] });
    renderApp('/app/model');
    expect(await screen.findByText(/It serves isoforest-v1, but gbm-2 was promoted/)).toBeInTheDocument();
  });

  it('lists promotions newest first', async () => {
    registry({ loaded: 'gbm-2', active: 'gbm-2', history: [
      { version: 'gbm-1', previous: 'isoforest-v1', promoted_at: '2026-10-30T10:00:00Z', pr_auc_gain: 0.12 },
      { version: 'gbm-2', previous: 'gbm-1', promoted_at: '2026-11-02T10:00:00Z', pr_auc_gain: 0.034 },
    ] });
    renderApp('/app/model');
    const items = within(await screen.findByRole('region', { name: 'Promotions' })).findAllByRole('listitem');
    expect((await items)[0]).toHaveTextContent(/gbm-2.*\+0\.034 PR-AUC/);
  });
});
