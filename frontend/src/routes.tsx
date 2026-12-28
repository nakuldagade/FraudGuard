import type { ComponentType } from 'react';
import type { RouteObject } from 'react-router';
import { RequireAdmin, RequireSession } from './auth/guards';
import type { CrumbHandle } from './layout/AppShell';
import NotFound from './pages/NotFound';

const crumb = (title: string, parent?: CrumbHandle['parent']): CrumbHandle => ({ title, parent });

// Each page is its own chunk: visitors of the landing page do not download the dashboard, and the other way round.
// The router keeps the current page on screen until the next one has arrived.
const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({ Component: (await load()).default });

const TRANSACTIONS = { title: 'Transactions', to: '/app/transactions' };

export const routes: RouteObject[] = [
  {
    errorElement: <NotFound />,
    hydrateFallbackElement: <></>, // the first page is still downloading: keep the dark background, nothing else
    children: [
      { path: '/', lazy: page(() => import('./pages/landing/Landing')) },
      { path: '/signin', lazy: page(() => import('./pages/SignIn')) },
      {
        path: '/app',
        element: <RequireSession />,
        children: [
          {
            lazy: page(() => import('./layout/AppShell')),
            children: [
              { index: true, lazy: page(() => import('./pages/app/Overview')), handle: crumb('Overview') },
              { path: 'queue', lazy: page(() => import('./pages/app/Queue')), handle: crumb('Review queue') },
              { path: 'transactions', lazy: page(() => import('./pages/app/Transactions')), handle: crumb('Transactions') },
              { path: 'transactions/:id', lazy: page(() => import('./pages/app/TransactionPage')), handle: crumb('Payment', TRANSACTIONS) },
              { path: 'accounts/:accountId', lazy: page(() => import('./pages/app/Account')), handle: crumb('Account', TRANSACTIONS) },
              { path: 'model', lazy: page(() => import('./pages/app/Model')), handle: crumb('Model feedback') },
              { path: 'settings', lazy: page(() => import('./pages/app/Settings')), handle: crumb('Settings') },
              {
                element: <RequireAdmin />,
                children: [
                  { path: 'operations', lazy: page(() => import('./pages/app/Operations')), handle: crumb('Operations') },
                  { path: 'test-payment', lazy: page(() => import('./pages/app/TestPayment')), handle: crumb('Test payment') },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
];
