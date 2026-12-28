import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { heading, renderApp, signIn } from './helpers';
import { API, server } from './server';

afterEach(() => vi.restoreAllMocks());

async function openOperations() {
  signIn('ADMIN', 'root');
  renderApp('/app/operations');
  await heading('Operations');
}
const status = (over: object) => server.use(http.get(`${API}/api/admin/system-status`, () =>
  HttpResponse.json({ database: 'UP', redis: 'UP', mlCircuit: 'CLOSED', outboxPending: 0, stuckPending: 0, stuckAfterSeconds: 120, checkedAt: '2026-11-05T10:00:00Z', ...over })));
const check = async (name: string) => (await within(await screen.findByRole('region', { name: 'System status' })).findByText(name)).closest('li')!;

describe('who may see the admin pages', () => {
  it.each(['/app/operations', '/app/test-payment'])('an analyst cannot open %s, and nothing admin-only is asked', async (path) => {
    const asked = vi.fn();
    server.use(http.get(`${API}/api/admin/*`, () => { asked(); return new HttpResponse(null, { status: 403 }); }));
    signIn('ANALYST');
    renderApp(path);
    expect(await heading('This page is for admins')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Operations' })).not.toBeInTheDocument();
    expect(asked).not.toHaveBeenCalled();
  });

  it('an admin finds them in the sidebar', async () => {
    signIn('ADMIN', 'root');
    renderApp();
    await userEvent.click(await screen.findByRole('link', { name: 'Operations' }));
    expect(await heading('Operations')).toBeInTheDocument();
  });
});

describe('system status', () => {
  it('shows each dependency and backlog', async () => {
    await openOperations();
    expect(await check('Database')).toHaveTextContent('Up');
    expect(await check('Redis')).toHaveTextContent('Up');
    expect(await check('ML scoring')).toHaveTextContent('In use');
    expect(await check('Stuck payments')).toHaveTextContent('0');
  });

  it('flags what is down, here and under the bell', async () => {
    status({ redis: 'DOWN', mlCircuit: 'OPEN', outboxPending: 250, stuckPending: 4 });
    await openOperations();
    expect(await check('Redis')).toHaveClass('check-bad');
    expect(await check('ML scoring')).toHaveTextContent('Paused');
    expect(await check('Waiting to be sent')).toHaveClass('check-warn');
    expect(await check('Stuck payments')).toHaveTextContent('4');
    await userEvent.click(screen.getByRole('button', { name: /Notifications/ }));
    expect(screen.getByRole('link', { name: /Redis is down/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /4 payments stuck/ })).toBeInTheDocument();
  });

  it('does not call an unreadable count zero', async () => {
    status({ outboxPending: null, stuckPending: null });
    await openOperations();
    expect(await check('Stuck payments')).toHaveTextContent('Unknown');
    expect(await check('Waiting to be sent')).toHaveClass('check-bad');
  });

  it('shows an error when the status cannot be read, without breaking the rest of the page', async () => {
    server.use(http.get(`${API}/api/admin/system-status`, () => new HttpResponse('nope', { status: 500 })));
    await openOperations();
    expect(await screen.findByText('The system status could not be read.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send again' })).toBeInTheDocument();
  });
});

describe('sending stuck payments again', () => {
  const watch = () => {
    const queries: URLSearchParams[] = [];
    server.use(http.post(`${API}/api/admin/transactions/redrive-pending`, ({ request }) => {
      queries.push(new URL(request.url).searchParams);
      return HttpResponse.json({ requeued: 3, skipped: 1 });
    }));
    return queries;
  };

  it('uses 120 seconds unless told otherwise, and reports the result', async () => {
    const queries = watch();
    await openOperations();
    await userEvent.click(screen.getByRole('button', { name: 'Send again' }));
    expect((await screen.findAllByText('3 payments sent again, 1 skipped.')).length).toBeGreaterThan(0);
    expect(Object.fromEntries(queries[0])).toEqual({ olderThanSeconds: '120', limit: '500' });
  });

  it('uses the numbers the admin typed, and refuses impossible ones', async () => {
    const queries = watch();
    await openOperations();
    const limit = screen.getByLabelText('At most (payments)');
    await userEvent.clear(limit);
    await userEvent.type(limit, '9000');
    await userEvent.click(screen.getByRole('button', { name: 'Send again' }));
    expect(screen.getByText('A whole number from 1 to 5000')).toBeInTheDocument();
    expect(queries).toHaveLength(0);
    await userEvent.clear(limit);
    await userEvent.type(limit, '10');
    await userEvent.clear(screen.getByLabelText('Pending for (seconds)'));
    await userEvent.type(screen.getByLabelText('Pending for (seconds)'), '0');
    await userEvent.click(screen.getByRole('button', { name: 'Send again' }));
    await waitFor(() => expect(queries.map((q) => Object.fromEntries(q))).toEqual([{ olderThanSeconds: '0', limit: '10' }]));
  });

  it('shows the error when the call fails', async () => {
    server.use(http.post(`${API}/api/admin/transactions/redrive-pending`, () => new HttpResponse('boom', { status: 500 })));
    await openOperations();
    await userEvent.click(screen.getByRole('button', { name: 'Send again' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Nothing was sent. The server answered 500');
  });
});

describe('messages that failed', () => {
  it('says so when there are none', async () => {
    await openOperations();
    expect(await screen.findByText('No message has failed.')).toBeInTheDocument();
  });

  it('lists the causes and the recent messages', async () => {
    server.use(http.get(`${API}/api/admin/dlq/summary`, () => HttpResponse.json({
      totalMessages: 7,
      recentByException: { 'java.lang.IllegalArgumentException': 2, 'org.springframework.data.redis.RedisConnectionFailureException': 5 },
      recent: [{ partition: 1, offset: 42, timestamp: '2026-11-05T09:00:00Z', key: 'acc-9', exception: 'java.lang.IllegalArgumentException' }],
    })));
    await openOperations();
    expect(await screen.findByText(/7 messages in total. Recent causes: RedisConnectionFailureException \(5\), IllegalArgumentException \(2\)/)).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'acc-9' }).closest('tr')).toHaveTextContent(/IllegalArgumentException.*42/);
  });

  it('explains when they cannot be read (Kafka down)', async () => {
    server.use(http.get(`${API}/api/admin/dlq/summary`, () => new HttpResponse('nope', { status: 500 })));
    await openOperations();
    expect(await screen.findByText(/Is Kafka running\?/)).toBeInTheDocument();
  });
});

describe('training data', () => {
  it('downloads the verdicts as a JSON file', async () => {
    const create = vi.fn(() => 'blob:fake');
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    await openOperations();
    await userEvent.click(screen.getByRole('button', { name: 'Download verdicts' }));
    expect(await screen.findByText('Downloaded 2 labelled payments')).toBeInTheDocument();
    expect(create).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(revoke).toHaveBeenCalledWith('blob:fake');
  });
});
