import { expect, test, type Page } from '@playwright/test';

const USER = process.env.FRAUDGUARD_ANALYST_USERNAME;
const PASS = process.env.FRAUDGUARD_ANALYST_PASSWORD;
const ADMIN = process.env.FRAUDGUARD_ADMIN_USERNAME;
const ADMIN_PASS = process.env.FRAUDGUARD_ADMIN_PASSWORD;

async function signIn(page: Page, username: string, password: string) {
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

// One happy path through the real system: from the landing page to a saved verdict.
// Needs data in the database: run `npm run seed` first.
test('an analyst can sign in, find a held payment and record a verdict', async ({ page }) => {
  test.skip(!USER || !PASS, 'set FRAUDGUARD_ANALYST_USERNAME / _PASSWORD (load .env)');

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Every payment gets a decision/);
  await page.getByRole('link', { name: 'Sign in', exact: true }).click();

  // wrong password first: stays on the sign-in page
  await signIn(page, USER!, 'definitely-wrong');
  await expect(page.getByText('Invalid username or password')).toBeVisible();
  await signIn(page, USER!, PASS!);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(new RegExp(`, ${USER}$`));

  // the payments held for review that nobody has looked at
  await page.getByRole('link', { name: 'Transactions', exact: true }).click();
  await page.getByRole('group', { name: 'Decision' }).getByRole('button', { name: 'In review' }).click();
  // wait for the list filtered by BOTH choices, so we never click a row that is about to be replaced
  const filtered = page.waitForResponse((r) => r.url().includes('status=REVIEW') && r.url().includes('reviewState=UNREVIEWED') && r.url().includes('size=20'));
  await page.getByLabel('Analyst verdict').selectOption('UNREVIEWED');
  await filtered;
  await page.getByRole('table', { name: 'Payments' }).getByRole('row').nth(1).getByRole('link').first().click();

  // the page explains the decision and says who is reviewing
  await expect(page.getByRole('heading', { name: 'How the two were combined' })).toBeVisible();
  const review = page.getByRole('region', { name: 'Your review' });
  await expect(review.getByText(USER!, { exact: true })).toBeVisible();

  // record a verdict and see it in the history
  await review.getByLabel('Note').fill('e2e smoke test');
  await review.getByRole('button', { name: 'Ask for another look' }).click();
  const entry = review.getByRole('listitem').first();
  await expect(entry).toContainText('e2e smoke test');
  await expect(entry).toContainText(USER!);
});

// Admins get an Operations page with live system status; analysts do not (and the API says 403 either way).
test('an admin gets the Operations page, an analyst does not', async ({ page, browser, baseURL }) => {
  test.skip(!ADMIN || !ADMIN_PASS || !USER || !PASS, 'set the admin and analyst credentials (load .env)');

  await page.goto('/signin');
  await signIn(page, ADMIN!, ADMIN_PASS!);
  await page.getByRole('link', { name: 'Operations', exact: true }).click();
  const database = page.getByRole('region', { name: 'System status' }).getByRole('listitem').filter({ hasText: 'Database' });
  await expect(database).toContainText('Up');
  await expect(page.getByRole('button', { name: 'Send again' })).toBeVisible();

  // a second, separate browser session as an analyst
  const analystPage = await (await browser.newContext({ baseURL })).newPage();
  await analystPage.goto('/signin');
  await signIn(analystPage, USER!, PASS!);
  await expect(analystPage.getByRole('link', { name: 'Transactions', exact: true })).toBeVisible();
  await expect(analystPage.getByRole('link', { name: 'Operations', exact: true })).toHaveCount(0);
  await analystPage.goto('/app/operations');
  await expect(analystPage.getByRole('heading', { name: 'This page is for admins' })).toBeVisible();
});
