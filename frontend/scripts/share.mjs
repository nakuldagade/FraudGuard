// Shows the app to somebody else through a temporary public link (Cloudflare quick tunnel, no account needed).
//   npm run share        the backend has to be running; Ctrl+C ends the link
// Serves a finished build, not the dev server, which would hand out the source code. Only the analyst's demo login is
// on the page. The link is public: whoever has it can open the app.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { build, loadEnv, preview } from 'vite';

const PORT = 4174;
const outDir = 'node_modules/.share'; // a normal build in the meantime does not touch it

// Values set here win over the .env files. Empty address = the page calls /api on its own origin.
Object.assign(process.env, {
  VITE_API_BASE_URL: '',
  VITE_DEMO_ADMIN_USERNAME: '',
  VITE_DEMO_ADMIN_PASSWORD: '',
  ...loadEnv('development', process.cwd(), 'VITE_DEMO_ANALYST_'),
});
await build({ logLevel: 'warn', build: { outDir, emptyOutDir: true } });

const target = process.env.VITE_PROXY_TARGET ?? 'http://localhost:8080';
await preview({
  build: { outDir },
  preview: {
    host: '127.0.0.1',
    port: PORT,
    strictPort: true,
    allowedHosts: ['.trycloudflare.com'],
    proxy: {
      '/api': {
        target,
        changeOrigin: false,
        // The visitor is on https, but the tunnel reaches the backend over http, so the backend would take the page's own
        // calls for cross-origin ones (403). Only the page's own origin is adjusted; others are still refused.
        configure: (proxy) => proxy.on('proxyReq', (out, req) => {
          if (req.headers.origin === `https://${req.headers.host}`) out.setHeader('origin', `http://${req.headers.host}`);
        }),
      },
    },
  },
});
console.log(`Serving the app on http://127.0.0.1:${PORT}`);
if (!(await fetch(`${target}/api/transactions/summary`).catch(() => null))) console.log(`The backend does not answer on ${target}: signing in will fail until it runs.`);

// A terminal opened before the installation does not know the command yet, so look in its folder as well
const installed = ['C:\\Program Files (x86)', 'C:\\Program Files'].map((f) => `${f}\\cloudflared\\cloudflared.exe`).find((f) => existsSync(f));
const tunnel = spawn(installed ?? 'cloudflared', ['tunnel', '--url', `http://127.0.0.1:${PORT}`], { stdio: ['ignore', 'ignore', 'pipe'] });
tunnel.on('error', () => {
  console.log('cloudflared was not found. Install it, then run this again:\n  winget install --id Cloudflare.cloudflared');
  process.exit(1);
});
let log = '';
let link;
tunnel.stderr.on('data', (chunk) => {
  log += chunk;
  if (link) return;
  link = log.match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/)?.[0];
  if (link) console.log(`\nTemporary link:  ${link}\nIt can take a few seconds to work. Press Ctrl+C to end it.`);
});
tunnel.on('exit', (code) => {
  console.log(link ? 'The link has ended.' : `cloudflared stopped before giving a link:\n${log.slice(-1500)}`);
  process.exit(code ?? 0);
});
