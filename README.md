# Moqataa

[![CI](https://github.com/OsamaIbrahim1/moqataa-app/actions/workflows/ci.yml/badge.svg)](https://github.com/OsamaIbrahim1/moqataa-app/actions)
![License](https://img.shields.io/badge/license-MIT-green)

Moqataa is an Arabic mobile app that helps people check whether a product belongs to a boycotted company. It is live on Google Play with **50K+ downloads** ([Play Store](https://play.google.com/store/apps/details?id=com.akram.scanner.free)).

This repository holds the server side:

| Folder | What it is | Stack |
|---|---|---|
| [`backend`](backend) | REST API used by the mobile app and the dashboard | NestJS, TypeScript, MySQL, Sequelize, Swagger, Jest |
| [`dashboard`](dashboard) | Admin dashboard for products, reports, barcodes and bulk import | Next.js 15, TypeScript, Tailwind CSS, Vitest, Playwright |

## Live demo

| | |
|---|---|
| Dashboard | https://moqataa-app.vercel.app |
| API | https://moqataa-app.onrender.com |
| Swagger docs | https://moqataa-app.onrender.com/docs |
| Health check | https://moqataa-app.onrender.com/health |

Hosted on free tiers: dashboard on **Vercel**, API on **Render** (Docker), database on **TiDB Cloud** (MySQL compatible, TLS). The API sleeps after 15 minutes without traffic, so the first request can take about a minute to wake it up.

### Try the dashboard

Sign in with the **read-only demo account**. It can open every page but cannot create, edit, import or delete anything (the API answers `403`, and the dashboard hides the buttons).

| Email | Password |
|---|---|
| `demo@example.com` | `DemoPass2026!` |

## Screenshots

Admin dashboard (light and dark mode):

| Sign in | Overview (reports per day, boycott split, top reported) |
|---|---|
| ![Sign in](docs/screenshots/login.png) | ![Overview](docs/screenshots/overview-light.png) |
| ![Overview, dark mode](docs/screenshots/overview-dark.png) | ![Products, dark mode](docs/screenshots/products-dark.png) |

| Products (search, filters, pagination) | Add / edit product |
|---|---|
| ![Products](docs/screenshots/products.png) | ![Product form](docs/screenshots/product-form.png) |

| Reports | Company codes |
|---|---|
| ![Reports](docs/screenshots/reports.png) | ![Company codes](docs/screenshots/company-codes.png) |

| Country codes | Donations |
|---|---|
| ![Country codes](docs/screenshots/country-codes.png) | ![Donations](docs/screenshots/donations.png) |

Responsive layout:

| Overview | Products |
|---|---|
| ![Overview on mobile](docs/screenshots/overview-mobile.png) | ![Products on mobile](docs/screenshots/products-mobile.png) |

API documentation (Swagger UI at `/docs`):

![Swagger UI](docs/screenshots/swagger.png)

## Highlights

- **Real product**: the API serves a Google Play app with 50K+ downloads; mobile routes and response shapes stay backward compatible.
- **Secure by default**: JWT with role guards, invite-only admin sign up, login lockout (`429` + `Retry-After`), rate limiting, Helmet, CORS allow-list, validated DTOs, environment validation at start-up.
- **Bulk import**: upload a CSV, Excel (`.xlsx`) or JSON file in the dashboard to add or update products, company codes and country codes (up to 2000 rows). Every row is validated, a dry run shows the result first, and the import runs in one transaction.
- **Tested**: API unit tests (Jest), end-to-end API tests against a real MySQL, dashboard unit tests (Vitest) and Playwright tests. All of it runs in GitHub Actions.
- **Read-only demo role**: a `demo` account can read every admin route but is refused (`403`) on anything that writes, so the dashboard can be shown publicly without risk.
- **Documented**: Swagger UI at `/docs`, health checks at `/health` and `/health/ready`, migrations in [`backend/migrations`](backend/migrations).
- **Easy to run and deploy**: `docker compose` for MySQL (or the whole API), a Dockerfile for the API, optional TLS to the database (`DB_SSL=true`), idempotent seed script with 117 products.
- **No accounts for app users**: the mobile app only reads public data and sends reports. Only admins (and the read-only demo account) sign in, to use the dashboard.

## Tests

```bash
cd backend   && npm test && npm run test:e2e     # needs MySQL + an empty database named moqataa_test
cd dashboard && npm test && npm run e2e          # the API is mocked, no backend needed
```

## Quick start

```bash
# 1. database
cd backend
cp .env.example .env          # fill in the secrets (see the comments inside)
docker compose up -d db       # MySQL on port 3306 (change the port mapping if it is taken)

# 2. API
npm install
npm run seed                  # tables, sample data and the first admin
                              # (set DEMO_EMAIL and DEMO_PASSWORD first to also create the read-only demo account)
npm run start:dev             # http://localhost:3000  (Swagger on /docs)

# 3. dashboard (new terminal)
cd ../dashboard
cp .env.example .env.local
npm install
npm run dev                   # http://localhost:3001
```

Add `CORS_ORIGINS=http://localhost:3001` to the API `.env`. Details are in each folder README.

## License

MIT

## Deploy (free tiers)

1. **Database**: create a TiDB Cloud Starter cluster and a database named `moqataa`.
2. **API** on Render: Docker web service, root directory `backend`. Set the variables from `backend/.env.example` in the Render dashboard (never in the repo), including `DB_SSL=true`, `CORS_ORIGINS=<dashboard URL>` and long random `SECRET_*` values.
3. **Seed** once from your machine with the production variables set: `npm run build && npm run seed:prod`.
4. **Dashboard** on Vercel: root directory `dashboard`, with `NEXT_PUBLIC_API_URL=<API URL>` and `NEXT_PUBLIC_TOKEN_PREFIX`. These two are read at build time, so redeploy after changing them.
