// Captures every README screenshot from the REAL running app (not mocked).
//   1. API running with seeded data      (backend: npm run seed && npm run start:dev)
//   2. Dashboard running                  (dashboard: npm run dev)
//   3. cd dashboard && npx playwright install chromium   (once)
//   4. set SHOT_EMAIL / SHOT_PASSWORD (the seeded admin) and run: npm run screenshots
// Optional: DASHBOARD_URL (default http://localhost:3001), API_URL (default http://localhost:3000)
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DASHBOARD = process.env.DASHBOARD_URL ?? 'http://localhost:3001';
const API = process.env.API_URL ?? 'http://localhost:3000';
const EMAIL = process.env.SHOT_EMAIL;
const PASSWORD = process.env.SHOT_PASSWORD;
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/screenshots');

if (!EMAIL || !PASSWORD) {
  console.error('Set SHOT_EMAIL and SHOT_PASSWORD (the admin created by `npm run seed`).');
  console.error('PowerShell:  $env:SHOT_EMAIL="admin@example.com"; $env:SHOT_PASSWORD="your-password"; npm run screenshots');
  process.exit(1);
}

const browser = await chromium.launch();
await mkdir(OUT, { recursive: true });
const shot = async (page, name, opts = {}) => {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(700); // let charts / images / animations settle
  await page.screenshot({ path: path.join(OUT, `${name}.png`), ...opts });
  console.log('saved', `docs/screenshots/${name}.png`);
};

async function open(theme, viewport) {
  const context = await browser.newContext({ viewport });
  await context.addInitScript((t) => { try { localStorage.setItem('moqataa.theme', t); } catch {} }, theme);
  return { context, page: await context.newPage() };
}

async function signIn(page) {
  await page.goto(`${DASHBOARD}/login`);
  await page.getByLabel('Email').fill(EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('heading', { name: 'Overview' }).waitFor({ timeout: 20_000 });
}

// light theme, desktop
{
  const { context, page } = await open('light', { width: 1440, height: 900 });
  await page.goto(`${DASHBOARD}/login`);
  await shot(page, 'login');
  await signIn(page);
  await shot(page, 'overview-light');
  for (const [route, name] of [['products', 'products'], ['reports', 'reports'], ['company-codes', 'company-codes'], ['country-codes', 'country-codes'], ['donations', 'donations']]) {
    await page.goto(`${DASHBOARD}/${route}`);
    await shot(page, name);
  }
  await page.goto(`${DASHBOARD}/products`);
  await page.getByRole('button', { name: 'Add product' }).click();
  await page.getByRole('dialog').waitFor();
  await shot(page, 'product-form');
  await context.close();
}

// dark theme, desktop
{
  const { context, page } = await open('dark', { width: 1440, height: 900 });
  await signIn(page);
  await shot(page, 'overview-dark');
  await page.goto(`${DASHBOARD}/products`);
  await shot(page, 'products-dark');
  await context.close();
}

// mobile
{
  const { context, page } = await open('light', { width: 390, height: 844 });
  await signIn(page);
  await shot(page, 'overview-mobile');
  await page.goto(`${DASHBOARD}/products`);
  await shot(page, 'products-mobile');
  await context.close();
}

// Swagger UI of the API
{
  const { context, page } = await open('light', { width: 1440, height: 900 });
  await page.goto(`${API}/docs`);
  await page.locator('.swagger-ui').waitFor({ timeout: 20_000 });
  await shot(page, 'swagger');
  await context.close();
}

await browser.close();
console.log('\nDone. Check docs/screenshots and open any image that shows private data.');
