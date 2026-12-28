# Frontend (React + TypeScript + Vite)

The public website and the analysts' console.

| Page | Address | Who |
|---|---|---|
| Landing page, with the decision policy to try out | `/` | everybody |
| Sign in | `/signin` | everybody |
| Overview | `/app` | analyst, admin |
| Review queue | `/app/queue` | analyst, admin |
| Transactions, one payment, one account | `/app/transactions`, `/app/transactions/:id`, `/app/accounts/:accountId` | analyst, admin |
| Model feedback | `/app/model` | analyst, admin |
| Settings | `/app/settings` | analyst, admin |
| Operations, Test payment | `/app/operations`, `/app/test-payment` | admin |

```bash
npm install
npm run dev            # http://localhost:5173 (expects the backend on :8080)
npm test               # Vitest + Testing Library + MSW (no backend needed)
npm run test:e2e       # Playwright against the real running stack (load .env first)
npm run seed           # sends demo transactions (needs INGEST_API_KEY, SEED_USERNAME, SEED_PASSWORD from ../.env)
```

## Good to know

- **One place for API calls:** `src/lib/api.ts`. `src/lib/useApi.ts` loads, caches and refreshes. Nothing on the app pages is made up: every number comes from the backend.
- **What the backend does not offer, the pages do not pretend to:** there is no sign-up, password reset, profile editing or list of notifications in the API. Settings are kept in the browser, and the bell is worked out from the live counts.
- **The policy exists twice.** `src/lib/policy.ts` copies the limits from `application.yml` so the landing page can run them. `src/test/policy.test.ts` fails when the two differ.
- **The orb** (three.js) loads after the page. Phones get a lighter version, and with reduced motion (device setting, or Settings in the app) it stands still.
- **Another port:** start the dev server with `VITE_API_BASE_URL` set to an empty value and `/api` goes through it, so the backend's CORS list does not matter.
- **A temporary public link:** `npm run share` serves a finished build through a Cloudflare quick tunnel (needs `cloudflared`). Whoever has the link can open the app, so end it with Ctrl+C afterwards.
- **Screenshots:** `node scripts/take-screenshots.mjs` renews the ones in `docs/images` and on the landing page. Run it after a visible change.
- `BROWSER_CHANNEL=msedge` (or `chrome`) makes the end-to-end tests and the screenshots use an installed browser.

In Docker the app is served by nginx, which proxies `/api` to the backend, so no CORS is needed.
The login token is kept in `sessionStorage` (see the limitations in [../docs/observability.md](../docs/observability.md#limitations)).
