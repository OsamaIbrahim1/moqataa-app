import { expect, test, type Page } from '@playwright/test';

const API = 'http://api.test';
const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });

const stats = {
  days: 7,
  totals: { products: 3, reports: 2, companyCodes: 1, countryCodes: 1, denotions: 0 },
  productsByCategory: [{ category: 'drinks', count: 2 }, { category: 'food', count: 1 }],
  boycottSplit: [{ value: 'نعم', count: 2 }, { value: 'لا', count: 1 }],
  reportsPerDay: Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-0${i + 1}`, count: i % 3 })),
  topReportedProducts: [{ id: 1, name: 'Test Cola', image: '', reports: 2 }],
  latestReports: [{ id: 1, message: 'Wrong price on the label', createdAt: new Date().toISOString(), product: { id: 1, name: 'Test Cola' } }],
};

async function mockApi(page: Page) {
  let products = [
    { id: 1, name: 'Test Cola', image: 'https://example.com/a.png', country: 'USA', category: 'drinks', rate: 4, Boycott: 'نعم', boycottReason: 'reason here' },
    { id: 2, name: 'Fresh Juice', image: 'https://example.com/b.png', country: 'Egypt', category: 'drinks', rate: 5, Boycott: 'لا', boycottReason: 'reason here' },
  ];
  await page.route(`${API}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (url.pathname === '/admin/signIn') {
      const { password } = req.postDataJSON();
      return password === 'Secret1!'
        ? route.fulfill(json({ message: 'ok', data: { id: 1, name: 'Ada', email: 'admin@example.com', token: 'jwt' } }))
        : route.fulfill(json({ message: 'Invalid email or password' }, 401));
    }
    if (req.headers()['accesstoken'] !== 'moqataa_jwt') return route.fulfill(json({ message: 'unauthorized' }, 401));
    if (url.pathname === '/admin/stats') return route.fulfill(json({ message: 'ok', data: stats }));
    if (url.pathname === '/product/categories') return route.fulfill(json({ message: 'ok', data: ['drinks'] }));
    if (url.pathname === '/product/getAllProduct') {
      const q = url.searchParams.get('q')?.toLowerCase() ?? '';
      const rows = products.filter((p) => p.name.toLowerCase().includes(q));
      return route.fulfill(json({ message: 'ok', data: rows, meta: { total: rows.length, page: 1, pages: 1 } }));
    }
    if (url.pathname.startsWith('/product/deleteProduct/')) {
      products = products.filter((p) => p.id !== Number(url.pathname.split('/').pop()));
      return route.fulfill(json({ message: 'deleted', data: {} }));
    }
    return route.fulfill(json({ message: 'not mocked' }, 404));
  });
}

async function login(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill('admin@example.com');
  await page.getByLabel('Password', { exact: true }).fill('Secret1!');
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test.beforeEach(async ({ page }) => mockApi(page));

test('redirects visitors to the login page', async ({ page }) => {
  await page.goto('/products');
  await expect(page).toHaveURL(/\/login$/);
});

test('shows an error for wrong credentials', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('admin@example.com');
  await page.getByLabel('Password', { exact: true }).fill('nope');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('p[role="alert"]')).toContainText('Invalid email or password');
});

test('can show and hide the password', async ({ page }) => {
  await page.goto('/login');
  const field = page.getByLabel('Password', { exact: true });
  await field.fill('Secret1!');
  await expect(field).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(field).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide password' }).click();
  await expect(field).toHaveAttribute('type', 'password');
});

test('signs in and renders the overview', async ({ page }) => {
  await login(page);
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  await expect(page.getByText('Reports per day')).toBeVisible();
  await expect(page.getByText('Wrong price on the label')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Reports per day' })).toBeVisible();
});

test('lists, searches and deletes products', async ({ page }) => {
  await login(page);
  await page.getByRole('link', { name: 'Products' }).click();
  const table = page.getByRole('table');
  await expect(table.getByText('Test Cola')).toBeVisible();
  await expect(table.getByText('Fresh Juice')).toBeVisible();

  await page.getByLabel('Search products').fill('juice');
  await expect(table.getByText('Test Cola')).toHaveCount(0);
  await expect(table.getByText('Fresh Juice')).toBeVisible();

  await table.getByRole('button', { name: 'Delete' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('No products found')).toBeVisible();
});

test('signs out', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
});
