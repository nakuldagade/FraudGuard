import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { heading, renderApp, signIn } from './helpers';
import { API, server, watchList } from './server';

beforeEach(() => signIn());

const choose = async (group: string, option: string) =>
  userEvent.click(within(await screen.findByRole('radiogroup', { name: group })).getByRole('radio', { name: option }));
const saved = () => JSON.parse(localStorage.getItem('fraudguard.preferences') ?? '{}') as Record<string, unknown>;

describe('settings', () => {
  it('shows the profile the server knows', async () => {
    server.use(http.get(`${API}/api/auth/me`, () => HttpResponse.json({ username: 'priya', role: 'ANALYST' })));
    renderApp('/app/settings');
    expect(await screen.findByText('priya')).toBeInTheDocument();
    expect(screen.getByText(/record verdicts/)).toBeInTheDocument();
  });

  it('remembers a choice, and it really changes what is asked for', async () => {
    const queries = watchList();
    renderApp('/app/settings');
    await choose('Payments per page', '50');
    expect(saved().pageSize).toBe(50);
    await userEvent.click(screen.getByRole('link', { name: 'Transactions' }));
    await heading('Transactions');
    await waitFor(() => expect(queries.at(-1)?.get('size')).toBe('50'));
  });

  it('applies reduced motion to the page at once', async () => {
    renderApp('/app/settings');
    await choose('Motion', 'Reduced');
    expect(document.documentElement.dataset.motion).toBe('reduced');
  });

  it('stops the notification that was switched off', async () => {
    renderApp('/app/settings');
    await screen.findByRole('button', { name: 'Notifications, new' });
    await userEvent.click(screen.getByRole('switch', { name: 'Payments waiting for review' }));
    await userEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(screen.getByText('Nothing needs you right now.')).toBeInTheDocument();
  });

  it('resets everything', async () => {
    renderApp('/app/settings');
    const reset = await screen.findByRole('button', { name: 'Reset them all' });
    expect(reset).toBeDisabled();
    await choose('Refresh by itself', 'Never');
    await userEvent.click(reset);
    expect(saved().refreshSeconds).toBe(10);
    expect(reset).toBeDisabled();
  });

  it('works with the arrow keys', async () => {
    renderApp('/app/settings');
    const group = await screen.findByRole('radiogroup', { name: 'Payments per page' });
    within(group).getByRole('radio', { name: '20' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(within(group).getByRole('radio', { name: '50' })).toBeChecked();
    expect(within(group).getByRole('radio', { name: '50' })).toHaveFocus();
  });
});
