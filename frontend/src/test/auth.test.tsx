import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { heading, renderApp, signIn } from './helpers';
import { API, server } from './server';

afterEach(() => vi.unstubAllEnvs());

const submit = async (username: string, password: string) => {
  await userEvent.type(await screen.findByLabelText('Username'), username);
  await userEvent.type(screen.getByLabelText('Password'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
};

describe('signing in', () => {
  it('sends a visitor without a session to the sign-in page, and afterwards to the page they asked for', async () => {
    const router = renderApp('/app/transactions?status=BLOCKED');
    await heading('Sign in');
    await submit('analyst', 'right-password');
    expect(await heading('Transactions')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?status=BLOCKED');
  });

  it('says what is missing and sends nothing', async () => {
    const asked = vi.fn();
    server.use(http.post(`${API}/api/auth/login`, () => { asked(); return new HttpResponse(null, { status: 401 }); }));
    renderApp('/signin');
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Enter your username')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(screen.getByLabelText('Username')).toHaveAttribute('aria-invalid', 'true');
    expect(asked).not.toHaveBeenCalled();
  });

  it('rejects a wrong password with a clear message and stays on the page', async () => {
    renderApp('/signin');
    await submit('analyst', 'wrong');
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid username or password');
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument();
  });

  it('greets the person, shows the role, and keeps the token in sessionStorage', async () => {
    renderApp('/signin');
    await submit('priya', 'right-password');
    expect(await heading(/, priya$/)).toBeInTheDocument();
    expect(within(screen.getByRole('complementary', { name: 'Sidebar' })).getByText('Analyst')).toBeInTheDocument();
    expect(sessionStorage.getItem('fraudguard.session')).toContain('jwt-token');
  });

  it('explains the rate limit after a 429', async () => {
    server.use(http.post(`${API}/api/auth/login`, () => new HttpResponse(null, { status: 429 })));
    renderApp('/signin');
    await submit('a', 'b');
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts');
  });

  it('explains when the server cannot be reached', async () => {
    server.use(http.post(`${API}/api/auth/login`, () => HttpResponse.error()));
    renderApp('/signin');
    await submit('a', 'b');
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the FraudGuard server');
  });

  it('can show the password', async () => {
    renderApp('/signin');
    const password = await screen.findByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
  });
});

describe('the session', () => {
  it('sends the token with API calls', async () => {
    let header: string | null = null;
    server.use(http.get(`${API}/api/transactions/summary`, ({ request }) => {
      header = request.headers.get('Authorization');
      return HttpResponse.json({ total: 0, awaitingReview: 0, byStatus: {}, byReviewState: {} });
    }));
    signIn();
    renderApp();
    await waitFor(() => expect(header).toBe('Bearer jwt-token'));
  });

  it('goes back to the sign-in page, with an explanation, when the server answers 401', async () => {
    server.use(http.get(`${API}/api/transactions`, () => new HttpResponse(null, { status: 401 })));
    signIn();
    renderApp();
    expect(await screen.findByText(/Your session has ended/)).toBeInTheDocument();
    expect(sessionStorage.getItem('fraudguard.session')).toBeNull();
  });

  it('signs out, and the next person does not see the data of the one before', async () => {
    signIn('ANALYST', 'first');
    renderApp('/app/transactions');
    await screen.findByText('acc-1');
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await heading('Sign in');
    expect(sessionStorage.getItem('fraudguard.session')).toBeNull();

    server.use(http.get(`${API}/api/transactions`, () => new Promise<never>(() => undefined))); // never answers
    await submit('second', 'right-password');
    expect(await heading('Transactions')).toBeInTheDocument();
    expect(screen.queryByText('acc-1')).not.toBeInTheDocument();
  });
});

describe('demo accounts', () => {
  const demo = (over: Record<string, string> = {}) =>
    Object.entries({
      VITE_DEMO_ANALYST_USERNAME: 'analyst', VITE_DEMO_ANALYST_PASSWORD: 'right-password',
      VITE_DEMO_ADMIN_USERNAME: 'admin', VITE_DEMO_ADMIN_PASSWORD: 'right-password', ...over,
    }).forEach(([k, v]) => vi.stubEnv(k, v));

  it('are not offered when none are set', async () => {
    renderApp('/signin');
    await heading('Sign in');
    expect(screen.queryByRole('region', { name: 'Demo accounts' })).not.toBeInTheDocument();
  });

  it('sign in with one click as the chosen role', async () => {
    demo();
    const logins: string[] = [];
    server.use(http.post(`${API}/api/auth/login`, async ({ request }) => {
      const { username } = (await request.json()) as { username: string };
      logins.push(username);
      return HttpResponse.json({ accessToken: 't', expiresInSeconds: 3600, username, role: 'ADMIN' });
    }));
    renderApp('/signin');
    await userEvent.click(await screen.findByRole('button', { name: /^Demo admin/ }));
    expect(await heading(/, admin$/)).toBeInTheDocument();
    expect(logins).toEqual(['admin']);
  });

  it('can be switched off', async () => {
    demo({ VITE_SHOW_DEMO_LOGINS: 'false' });
    renderApp('/signin');
    await heading('Sign in');
    expect(screen.queryByRole('region', { name: 'Demo accounts' })).not.toBeInTheDocument();
  });
});
