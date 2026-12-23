# Moqataa API

[![CI](https://github.com/OsamaIbrahim1/moqataa-app/actions/workflows/ci.yml/badge.svg)](https://github.com/OsamaIbrahim1/moqataa-app/actions)
![License](https://img.shields.io/badge/license-MIT-green)

Backend of **Moqataa**, an Arabic mobile app that helps people check whether a product belongs to a boycotted company. The app is live on Google Play with **50K+ downloads** ([Play Store link](https://play.google.com/store/apps/details?id=com.akram.scanner.free)).

This folder is the REST API (NestJS + MySQL). The admin dashboard (Next.js) is in [`../dashboard`](../dashboard).

## Features

- Public, read-only endpoints used by the mobile app: product list, product details, create report
- Admin API: products, reports, company codes, country codes, donations ("denotion") CRUD
- Bulk import for products, company codes and country codes (`POST .../bulk`): up to 2000 rows per request, validated row by row, with a dry run and one transaction per import
- No accounts for app users: the mobile app only reads public data and sends reports. Only admins (and the read-only demo account) sign in, to use the dashboard
- Search, filter by category / country / boycott status, sort and optional pagination (`?page=1&size=20`)
- Dashboard statistics endpoint (`GET /admin/stats`): totals, products by category, reports per day, most reported products
- Security: JWT with role guards, invitation-only admin sign up, login lockout (HTTP 429 + `Retry-After`), rate limiting, Helmet, HPP, CORS allow-list, request validation with whitelist, environment validation at start-up
- Consistent error shape and `x-request-id` on every request
- Swagger UI at `/docs`, health endpoints at `/health` and `/health/ready`
- Idempotent seed script with 117 products, 26 company codes and 11 country codes

> **Backward compatible:** existing mobile-app routes and response shapes are unchanged. Pagination is opt-in.

## Stack

NestJS 10, TypeScript, Sequelize (sequelize-typescript), MySQL 8, class-validator, JWT, Cloudinary, Nodemailer, Jest + Supertest, Docker, GitHub Actions.

## Getting started

```bash
cp .env.example .env        # fill in DB_* and the secrets
docker compose up -d db     # or use your own MySQL
npm install
npm run seed                # creates tables, sample data and the admin from ADMIN_EMAIL / ADMIN_PASSWORD
npm run start:dev
```

- API: http://localhost:3000
- Swagger: http://localhost:3000/docs
- Authenticated requests send the header `accesstoken: <PREFIX_LOGIN_TOKEN><jwt>`

Everything in one command: `docker compose up --build`.

## Tests

```bash
npm test            # unit tests, no database needed
npm run test:e2e    # needs a running MySQL and an existing empty database named TEST_DB_NAME (default moqataa_test)
```

The e2e suite deletes the data of the database it runs on. Never point it at production.

## Main endpoints

| Area | Endpoints |
|---|---|
| Auth | `POST /admin/signIn`, `POST /admin/signUp` (needs `x-invite-code`), `GET /admin/getData` |
| Stats | `GET /admin/stats?days=14` |
| Products | `GET /product/getAllProduct`, `getProductById/:id`, `categories`; admin: `createProduct`, `updateProduct/:id`, `deleteProduct/:id`, `uploadImage` |
| Reports | `POST /report/createReport` (public); admin: `getAllReports`, `deleteReport/:id` |
| Codes | `/companyCode/*`, `/countryCode/*`, `/denotion/*` |
| Bulk import (admin) | `POST /product/bulk`, `POST /companyCode/bulk`, `POST /countryCode/bulk` |

### Bulk import

Body: `{ "rows": [ ... ], "mode": "skip" | "update", "dryRun": true | false }`. The dashboard reads the CSV, Excel or JSON file and sends the rows.

| Resource | Row fields | A row already exists when |
|---|---|---|
| Product | `name`, `category`, `country`, `boycott` (نعم / لا, yes / no) required; `boycottReason`, `rate` (0 to 5), `image` (http link) optional | the name matches (case ignored) |
| Company code | `name`, `barcodeNumber` | the barcode number matches |
| Country code | `name`, `firstCode`, `lastCode` (a spreadsheet's missing leading zeros are restored: 30 becomes 030) | the name matches (case ignored) |

`skip` (default) leaves existing rows alone; `update` changes them, and only the columns filled in the file. A new product without a rate gets 3, like the seed data. The answer lists the rows that failed validation or were skipped, with their spreadsheet row numbers. With `dryRun` nothing is written. Without it, the new and changed rows are saved in a single transaction. Only admins may import (the demo account gets `403`).

Full details in Swagger.

## Configuration

All settings are environment variables, documented in [`.env.example`](.env.example). The server refuses to start if a required one is missing or a secret is shorter than 16 characters.

Database schema: with `DB_SYNC=true` Sequelize creates **missing** tables on start (default outside production) but never alters existing ones. For a database created before v2, or whenever `DB_SYNC=false`, run the files in [`migrations/`](migrations) in order.

## Deployment

A `Dockerfile` and `docker-compose.yml` are included. Set `NODE_ENV=production`, a strong `ADMIN_INVITE_CODE`, `CORS_ORIGINS` with the dashboard URL, and run the seed once with `npm run seed:prod`.

## License

MIT
