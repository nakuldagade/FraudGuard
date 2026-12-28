import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { heading, renderApp, signIn } from './helpers';

const HERO = 'Every payment gets a decision. Every decision gets a reason.';
const preset = (name: string) => userEvent.click(within(screen.getByRole('group', { name: 'Examples' })).getByRole('button', { name }));
const verdict = () => document.querySelector('.verdict')?.textContent?.trim();

describe('landing page', () => {
  it('leads to the sign-in page, and every link has a real target', async () => {
    renderApp('/');
    await heading(HERO);
    expect(screen.getAllByRole('link', { name: 'Get started' })[0]).toHaveAttribute('href', '/signin');
    screen.getAllByRole('link').map((a) => a.getAttribute('href') ?? '').forEach((href) => {
      if (href.startsWith('#')) expect(document.getElementById(href.slice(1)), href).not.toBeNull();
      else expect(href).toMatch(/^(\/|https:\/\/github\.com\/)/);
    });
  });

  it('offers the console to somebody who is signed in', async () => {
    signIn();
    renderApp('/');
    expect(await screen.findByRole('link', { name: 'Open the console' })).toHaveAttribute('href', '/app');
  });

  it('runs the policy: the examples get the decision they should', async () => {
    renderApp('/');
    await heading(HERO);
    await preset('Everyday');
    expect(verdict()).toBe('Approved');
    await preset('Stolen login');
    expect(verdict()).toBe('Blocked');
    await preset('ML alone'); // a very high ML score by itself never blocks
    expect(verdict()).toBe('In review');
    await userEvent.click(screen.getByRole('switch', { name: 'ML service is down' }));
    expect(verdict()).toBe('Approved');
    expect(screen.getByRole('slider', { name: 'ML anomaly score' })).toBeDisabled();
  });

  it('shows the pages of the console', async () => {
    renderApp('/');
    await heading(HERO);
    await userEvent.click(screen.getByRole('tab', { name: 'Review queue' }));
    expect(screen.getByRole('tabpanel', { name: 'Review queue' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'FraudGuard, review queue' })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'FraudGuard, overview' })).not.toBeInTheDocument();
  });
});

it('an unknown address says so', async () => {
  renderApp('/nowhere');
  expect(await heading('There is no page here')).toBeInTheDocument();
});
