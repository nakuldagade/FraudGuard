import { render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import App from '../App';
import { saveSession } from '../auth/session';
import { routes } from '../routes';
import type { Role } from '../types';

export function signIn(role: Role = 'ANALYST', username = 'analyst') {
  saveSession({ accessToken: 'jwt-token', username, role, expiresAt: Date.now() + 3_600_000 });
}

// The whole app with its real routes and guards, opened at `path`. Only the address bar is fake.
export function renderApp(path = '/app') {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<App router={router} />);
  return router;
}

export const heading = (name: string | RegExp) => screen.findByRole('heading', { name });
