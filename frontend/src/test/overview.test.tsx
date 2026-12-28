import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { heading, renderApp, signIn } from './helpers';
import { API, page, server } from './server';

beforeEach(() => signIn());

describe('overview', () => {
  it('says how much is waiting and leads to it', async () => {
    renderApp();
    expect(await screen.findByText(/2 payments are waiting for a verdict/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start reviewing' })).toHaveAttribute('href', '/app/queue');
  });

  it('shows every decision with its share', async () => {
    renderApp();
    expect(await screen.findByRole('img', { name: '3 payments: Approved 1, In review 2, Blocked 0, Pending 0' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /In review\s*2\s*67%/ })).toHaveAttribute('href', '/app/transactions?status=REVIEW');
  });

  it('draws the chart, offers the same numbers as a table, and can look further back', async () => {
    const hours: (string | null)[] = [];
    server.use(http.get(`${API}/api/transactions/trend`, ({ request }) => {
      hours.push(new URL(request.url).searchParams.get('hours'));
      return HttpResponse.json([{ hour: '2026-11-01T10:00:00Z', approved: 11, review: 2, blocked: 1, pending: 0 }]);
    }));
    renderApp();
    expect(await screen.findByRole('img', { name: 'Payments over time by decision' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show as table' }));
    expect(screen.getByRole('cell', { name: '11' })).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole('radiogroup', { name: 'Time range' })).getByRole('radio', { name: '7 days' }));
    await screen.findByRole('radio', { name: '7 days', checked: true });
    expect(hours).toEqual(expect.arrayContaining(['24', '168']));
  });

  it('keeps the rest of the page when one call fails', async () => {
    server.use(http.get(`${API}/api/transactions/trend`, () => new HttpResponse('nope', { status: 500 })));
    renderApp();
    expect(await screen.findByText('The chart could not be loaded.')).toBeInTheDocument();
    expect((await screen.findAllByText('₹100.00')).length).toBeGreaterThan(0);
  });

  it('explains an empty system instead of showing zeros only', async () => {
    server.use(
      http.get(`${API}/api/transactions/summary`, () => HttpResponse.json({ total: 0, awaitingReview: 0, byStatus: {}, byReviewState: {} })),
      http.get(`${API}/api/transactions`, () => HttpResponse.json(page([]))),
    );
    renderApp();
    expect(await screen.findByText(/No payments have come in yet/)).toBeInTheDocument();
    expect(await heading('The queue is empty')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Start reviewing' })).not.toBeInTheDocument();
  });
});

describe('notifications', () => {
  it('list what needs a person, and the mark for new ones goes away once read', async () => {
    renderApp();
    await userEvent.click(await screen.findByRole('button', { name: 'Notifications, new' }));
    expect(within(screen.getByRole('region', { name: 'Notifications' })).getByRole('link', { name: /2 payments waiting for review/ })).toHaveAttribute('href', '/app/queue');
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument();
  });
});
