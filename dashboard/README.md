# Moqataa Admin Dashboard

Admin dashboard for the [Moqataa API](..), built with **Next.js 14 (App Router)**, **TypeScript** and **Tailwind CSS**. It lets the team manage the data behind the Moqataa mobile app (50K+ downloads on Google Play) and watch what users report.

![Overview](../docs/screenshots/overview-light.png)

More screenshots in the [main README](../README.md#screenshots).

## Features

- Secure sign in (JWT), automatic sign out on `401`, clear message when the account is locked (`429`)
- Import products, company codes and country codes from a CSV, Excel (.xlsx) or JSON file: pick the file, see what will be added, updated or skipped (and which rows have problems), then confirm. A template can be downloaded from the dialog. Arabic headers and Arabic CSV files saved by Excel are understood
- **Overview**: totals, reports per day, boycott split, products by category, most reported products, latest reports (plain SVG charts, no chart library)
- **Products**: search, category and status filters, server-side pagination, create / edit / delete, image upload (Cloudinary) or URL
- **Reports**, **Company codes**, **Country codes**, **Donations**
- Dark mode, responsive layout, Arabic text rendered with `dir="auto"`
- Loading, empty and error states on every screen

## Run it

```bash
cp .env.example .env.local   # NEXT_PUBLIC_API_URL must point to the API
npm install
npm run dev                  # http://localhost:3001
```

Add the dashboard URL to `CORS_ORIGINS` in the API. Sign in with the admin created by `npm run seed` in the API.

## Scripts

| Command | What it does |
|---|---|
| `npm run lint` / `npm run typecheck` | ESLint and TypeScript |
| `npm test` | Vitest unit tests (API client, helpers) |
| `npm run e2e` | Playwright tests, the API is mocked with `page.route` (`npx playwright install chromium` once) |
| `npm run build` | Production build |
| `npm run screenshots` | Captures the README screenshots from the running app (see [`docs/screenshots`](../docs/screenshots)) |

## Deploy

Import the folder in Vercel (root directory `dashboard`), set `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_TOKEN_PREFIX` (same as `PREFIX_LOGIN_TOKEN` in the API).

## Notes

The token is kept in `localStorage`, which is acceptable for an internal tool behind an invite-only admin API. Moving it to an httpOnly cookie would need a small proxy route.
