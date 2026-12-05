# Moqataa API

[![CI](https://github.com/OsamaIbrahim1/moqataa-app/actions/workflows/ci.yml/badge.svg)](https://github.com/OsamaIbrahim1/moqataa-app/actions)
![License](https://img.shields.io/badge/license-MIT-green)

Backend of **Moqataa**, an Arabic mobile app that helps people check whether a product belongs to a boycotted company. The app is live on Google Play with **50K+ downloads** ([Play Store link](https://play.google.com/store/apps/details?id=com.akram.scanner.free)).

This folder is the REST API (NestJS + MySQL). The admin dashboard (Next.js) is in [`../dashboard`](../dashboard).

## Features

- Public, read-only endpoints used by the mobile app: product list, product details, create report
- Admin API: products, reports, company codes, country codes, donations ("denotion") CRUD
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

Full details in Swagger.

## Configuration

All settings are environment variables, documented in [`.env.example`](.env.example). The server refuses to start if a required one is missing or a secret is shorter than 16 characters.

Database schema: with `DB_SYNC=true` Sequelize creates **missing** tables on start (default outside production) but never alters existing ones. For a database created before v2, or whenever `DB_SYNC=false`, run the files in [`migrations/`](migrations) in order.

## Deployment

A `Dockerfile` and `docker-compose.yml` are included. Set `NODE_ENV=production`, a strong `ADMIN_INVITE_CODE`, `CORS_ORIGINS` with the dashboard URL, and run the seed once with `npm run seed:prod`.

## License

MIT
