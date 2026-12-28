import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { heading, renderApp, signIn } from './helpers';
import { API, idOf, page, server, tx, watchList } from './server';

beforeEach(() => signIn());

describe('the list of payments', () => {
  it('shows each payment with its reason, scores and decision', async () => {
    renderApp('/app/transactions');
    const row = (await screen.findByRole('link', { name: 'acc-1' })).closest('tr')!;
    ['₹100.00', 'Too many payments in a short time', '40', '0.42', 'In review', 'Not reviewed'].forEach((text) => expect(within(row).getByText(text)).toBeInTheDocument());
    expect(within(row).getByRole('link', { name: '₹100.00' })).toHaveAttribute('href', `/app/transactions/${idOf(1)}`);
  });

  it('sends the decisions to the backend and goes back to page 1', async () => {
    const queries = watchList();
    const router = renderApp('/app/transactions?page=3');
    await screen.findByText('acc-1');
    expect(queries.at(-1)?.get('page')).toBe('2'); // the backend counts from 0
    const decisions = screen.getByRole('group', { name: 'Decision' });
    await userEvent.click(within(decisions).getByRole('button', { name: 'Blocked' }));
    await userEvent.click(within(decisions).getByRole('button', { name: 'In review' }));
    await waitFor(() => expect(queries.at(-1)?.getAll('status')).toEqual(['BLOCKED', 'REVIEW']));
    expect(queries.at(-1)?.get('page')).toBe('0');
    expect(router.state.location.search).toBe('?status=BLOCKED&status=REVIEW'); // so the view can be shared
  });

  it('filters by account and score, and removes one filter again', async () => {
    const queries = watchList();
    renderApp('/app/transactions');
    await userEvent.click(await screen.findByRole('button', { name: 'More filters' }));
    await userEvent.type(screen.getByLabelText('Account ID'), 'acc-7');
    await userEvent.type(screen.getByLabelText('Lowest rule score'), '40');
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(queries.at(-1)?.get('accountId')).toBe('acc-7'));
    expect(queries.at(-1)?.get('minRiskScore')).toBe('40');
    await userEvent.click(screen.getByRole('button', { name: 'Remove filter: Account acc-7' }));
    await waitFor(() => expect(queries.at(-1)?.has('accountId')).toBe(false));
    expect(queries.at(-1)?.get('minRiskScore')).toBe('40');
  });

  it('refuses scores that make no sense, before asking the backend', async () => {
    const queries = watchList();
    renderApp('/app/transactions');
    await userEvent.click(await screen.findByRole('button', { name: 'More filters' }));
    const asked = queries.length;
    await userEvent.type(screen.getByLabelText('Lowest rule score'), '80');
    await userEvent.type(screen.getByLabelText('Highest rule score'), '20');
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(screen.getByText('Must not be below the lowest score')).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('Highest rule score'));
    await userEvent.type(screen.getByLabelText('Highest rule score'), '200');
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(screen.getByText('A whole number from 0 to 100')).toBeInTheDocument();
    expect(queries).toHaveLength(asked);
  });

  it('pages forward and back', async () => {
    watchList((q) => page([tx(Number(q.get('page')) + 1)], Number(q.get('page')), 3));
    renderApp('/app/transactions');
    await screen.findByText('acc-1');
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('acc-2')).toBeInTheDocument();
    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(await screen.findByText('acc-1')).toBeInTheDocument();
  });

  it('offers a way out when nothing matches', async () => {
    watchList((q) => page(q.has('status') ? [] : [tx(1)]));
    renderApp('/app/transactions?status=BLOCKED');
    expect(await heading('No payment matches')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear all filters' }));
    expect(await screen.findByText('acc-1')).toBeInTheDocument();
  });

  it('shows what went wrong, and tries again', async () => {
    server.use(http.get(`${API}/api/transactions`, () => HttpResponse.json({ detail: 'The database is asleep' }, { status: 500 }), { once: true }));
    renderApp('/app/transactions');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The payments could not be loaded. The database is asleep (500)');
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('acc-1')).toBeInTheDocument();
  });
});

describe('one account', () => {
  it('adds up what the account did, one total per currency', async () => {
    const queries = watchList([tx(1, { accountId: 'acc-9' }), tx(2, { accountId: 'acc-9', currency: 'USD', country: 'US', reviewState: 'CONFIRMED_FRAUD' })]);
    renderApp('/app/accounts/acc-9');
    expect(await heading('acc-9')).toBeInTheDocument();
    expect(screen.getByText(/Analysts confirmed fraud on 1 payment from this account/)).toBeInTheDocument();
    expect(screen.getByText('₹100.00, $200.00')).toBeInTheDocument();
    expect(screen.getByText('2 countries')).toBeInTheDocument();
    expect(queries[0].get('accountId')).toBe('acc-9');
  });

  it('says so when nothing came from it', async () => {
    watchList([]);
    renderApp('/app/accounts/nobody');
    expect(await heading('No payments from nobody')).toBeInTheDocument();
  });
});

describe('the search box', () => {
  it('finds an account by its ID and opens it', async () => {
    const queries = watchList((q) => page(q.get('accountId') === 'acc-1' ? [tx(1)] : []));
    const router = renderApp('/app/settings');
    const box = await screen.findByRole('searchbox', { name: 'Find an account or a payment' });
    await userEvent.type(box, 'acc-');
    expect(await screen.findByText(/No account has exactly this ID/)).toBeInTheDocument();
    await userEvent.type(box, '1');
    await userEvent.click(await screen.findByRole('button', { name: /acc-1 ?1 payment/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/app/accounts/acc-1'));
    expect(queries.some((q) => q.get('accountId') === 'acc-1')).toBe(true);
  });

  it('opens a payment by its full ID', async () => {
    const router = renderApp('/app/settings');
    await userEvent.type(await screen.findByRole('searchbox'), `${idOf(2)}{Enter}`);
    await waitFor(() => expect(router.state.location.pathname).toBe(`/app/transactions/${idOf(2)}`));
    expect(await heading('₹200.00')).toBeInTheDocument();
  });
});
