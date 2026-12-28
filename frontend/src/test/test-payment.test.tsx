import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { heading, renderApp, signIn } from './helpers';
import { API, idOf, server, tx } from './server';

beforeEach(() => signIn('ADMIN', 'root'));

const send = () => userEvent.click(screen.getByRole('button', { name: 'Send payment' }));
async function fill() {
  renderApp('/app/test-payment');
  await userEvent.type(await screen.findByLabelText('Account ID'), 'acc-1');
  await userEvent.type(screen.getByLabelText('Amount'), '250.50');
  await userEvent.type(screen.getByLabelText('Ingestion API key'), 'a-key');
}
function answer(status: number, body: object = tx(1, { status: 'PENDING' })) {
  const requests: Request[] = [];
  server.use(http.post(`${API}/api/transactions`, ({ request }) => {
    requests.push(request.clone());
    return HttpResponse.json(body, { status });
  }));
  return requests;
}

describe('test payment', () => {
  it('checks the form before anything is sent', async () => {
    const requests = answer(202);
    renderApp('/app/test-payment');
    await heading('Test payment');
    await send();
    ['Enter an account ID', 'Enter the ingestion API key', 'An amount of at least 0.01, with up to 2 decimals'].forEach((t) => expect(screen.getByText(t)).toBeInTheDocument());
    expect(requests).toHaveLength(0);
  });

  it('sends it with the API key and an idempotency key, without the login, and follows it until it is decided', async () => {
    const requests = answer(202);
    await fill();
    await send();
    expect(await screen.findByRole('link', { name: 'Open this payment' })).toHaveAttribute('href', `/app/transactions/${idOf(1)}`);
    expect(await screen.findByText('Sent to review because of velocity.')).toBeInTheDocument();
    expect(requests[0].headers.get('X-API-Key')).toBe('a-key');
    expect(requests[0].headers.get('Idempotency-Key')).toBeTruthy();
    expect(requests[0].headers.get('Authorization')).toBeNull(); // the backend refuses people here
    expect(await requests[0].json()).toEqual({ accountId: 'acc-1', amount: 250.5, currency: 'INR', transactionType: 'PAYMENT', country: 'IN' });
  });

  it('explains a repeated key', async () => {
    answer(200, tx(1));
    await fill();
    await send();
    expect(await screen.findByText(/This key was used before/)).toBeInTheDocument();
  });

  it('a wrong API key does not end the session', async () => {
    answer(401, {});
    await fill();
    await send();
    expect(await screen.findByRole('alert')).toHaveTextContent('The server did not accept this API key.');
    expect(sessionStorage.getItem('fraudguard.session')).not.toBeNull();
  });

  it("puts the backend's own message under the field it is about", async () => {
    answer(400, { title: 'Bad Request', detail: 'Validation failed', errors: { currency: 'must be a known currency' } });
    await fill();
    await send();
    await waitFor(() => expect(screen.getByLabelText('Currency')).toHaveAccessibleDescription('must be a known currency'));
  });
});
