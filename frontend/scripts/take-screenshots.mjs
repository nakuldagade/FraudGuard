// Takes the screenshots used in the README and docs/demo-script.md (docs/images/) and the ones on the landing page
// (frontend/src/assets/preview/). Needs the stack running with demo data (make demo) and .env loaded:
//   set -a; source .env; set +a; cd frontend && node scripts/take-screenshots.mjs
// Add "app" to leave out Grafana and the API docs. BROWSER_CHANNEL=msedge or chrome uses an installed browser.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const APP = process.env.DASHBOARD_URL ?? 'http://localhost:8081';
const GRAFANA = process.env.GRAFANA_URL ?? 'http://localhost:3000';
const API = process.env.API_URL ?? 'http://localhost:8080';
const OUT = fileURLToPath(new URL('../../docs/images/', import.meta.url));
const PREVIEW = fileURLToPath(new URL('../src/assets/preview/', import.meta.url));

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });

// The browser itself turns a PNG into a WebP, a fraction of the size
const converter = await ctx.newPage();
async function webp(png, file) {
  const data = await converter.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext('2d').drawImage(image, 0, 0);
    return canvas.toDataURL('image/webp', 0.82).split(',')[1];
  }, png.toString('base64'));
  await writeFile(file, Buffer.from(data, 'base64'));
}

// 1. Landing page and sign-in page
const page = await ctx.newPage();
await page.goto(APP);
await page.waitForTimeout(4000); // the headline and the orb arrive
await page.screenshot({ path: `${OUT}landing.png`, scale: 'css' });
await page.goto(`${APP}/signin`);
await page.getByRole('region', { name: 'Demo accounts' }).waitFor();
await page.waitForTimeout(2500);
await page.screenshot({ path: `${OUT}login.png`, scale: 'css' });

// 2. The pages of the app, signed in as admin, so the sidebar shows everything
await page.getByRole('button', { name: /^Demo admin/ }).click();
await page.locator('.chart-frame svg').waitFor();
const session = await page.evaluate(() => sessionStorage.getItem('fraudguard.session'));
const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 488 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await phoneCtx.addInitScript((s) => sessionStorage.setItem('fraudguard.session', s), session);
const phone = await phoneCtx.newPage();

// The most telling payment: blocked, with the highest rule score
await page.goto(`${APP}/app/transactions?status=BLOCKED&minRiskScore=80`);
const path = await page.locator('.tx-table .row-link').first().getAttribute('href');

const views = [
  { name: 'overview', path: '/app', ready: '.chart-frame svg', readme: 'dashboard' },
  { name: 'queue', path: '/app/queue', ready: '.queue-list li', readme: 'queue' },
  { name: 'payment', path, ready: '.tx h1', readme: 'payment' },
  { name: 'operations', path: '/app/operations', ready: '.check', readme: 'operations' },
];
for (const view of views) {
  for (const [target, suffix] of [[page, ''], [phone, '-phone']]) {
    await target.goto(`${APP}${view.path}`);
    await target.locator(view.ready).first().waitFor();
    await target.waitForTimeout(2200); // charts and the orb finish their entrance
    await webp(await target.screenshot(), `${PREVIEW}${view.name}${suffix}.webp`);
  }
  if (view.readme) await page.screenshot({ path: `${OUT}${view.readme}.png`, scale: 'css' });
}

if (process.argv[2] === 'app') {
  await browser.close();
  process.exit();
}

// 3. Grafana (anonymous login is off, so sign in)
const g = await ctx.newPage();
await g.goto(`${GRAFANA}/login`);
await g.getByLabel(/email or username/i).fill('admin');
await g.getByLabel(/password/i).first().fill(process.env.GRAFANA_ADMIN_PASSWORD ?? 'admin');
await g.getByRole('button', { name: /log in/i }).click();
await g.waitForTimeout(1500);
await g.setViewportSize({ width: 1500, height: 2300 });
await g.goto(`${GRAFANA}/d/fraudguard-overview/fraudguard-overview?orgId=1&from=now-30m&to=now&kiosk`);
await g.waitForTimeout(6000);
await g.screenshot({ path: `${OUT}grafana.png` });

// 4. Swagger UI
const s = await ctx.newPage();
await s.goto(`${API}/swagger-ui/index.html`);
await s.waitForSelector('.opblock-tag');
await s.screenshot({ path: `${OUT}api-docs.png` });

await browser.close();
console.log('saved to', OUT);
