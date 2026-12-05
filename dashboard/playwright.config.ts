import { defineConfig } from '@playwright/test';

// The API is fully mocked with page.route, so the dashboard is tested without a backend.
export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://localhost:3001' },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3001/login',
    reuseExistingServer: !process.env.CI,
    env: { NEXT_PUBLIC_API_URL: 'http://api.test', NEXT_PUBLIC_TOKEN_PREFIX: 'moqataa_' },
    timeout: 120_000,
  },
});
