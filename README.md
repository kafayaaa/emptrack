<div align="center">
  <h1>EmpTrack</h1>
</div>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
  <img src="https://img.shields.io/badge/Laravel-13-FF2D20?style=for-the-badge&logo=laravel&logoColor=white" />
  <img src="https://img.shields.io/badge/PostgreSQL-17-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" />
  <img src="https://img.shields.io/badge/Redis-7-DC382D?style=for-the-badge&logo=redis&logoColor=white" />
  <img src="https://img.shields.io/badge/Playwright-2EAD33?style=for-the-badge&logo=playwright&logoColor=white" />
  <img src="https://img.shields.io/badge/Zod-3E67B1?style=for-the-badge&logo=zod&logoColor=white" />
</p>

<p align="center">
  <a href="https://github.com/kafayaaa/emptrack/actions/workflows/ci.yml">
    <img src="https://github.com/kafayaaa/emptrack/actions/workflows/ci.yml/badge.svg" alt="CI" />
  </a>
</p>

> Full-Stack Employee, Inventory & Multi-Level Approval Workflow Platform

EmpTrack is a full-stack enterprise operations platform for managing **employees (50,000+ records)**, **company assets with immutable JSONB audit trails**, **Redis-cached analytics**, **multi-level hierarchical approval workflows** with queued notifications via **Laravel Horizon**, and **bilingual localization (`id` / `en`)**.

---

## ✨ Overview

EmpTrack separates concerns cleanly across two tiers:

- **`frontend/` (Next.js 16 App Router + BFF):**
  Virtualized tables (`@tanstack/react-virtual`), URL-synced filters (`nuqs`), optimistic TanStack Query mutations, strict Zod contract validation, `next-intl` localization (`id` default, `en`), `proxy.ts` route & idle-timeout guard, and 40 Backend-for-Frontend Route Handlers storing Sanctum tokens strictly inside **HttpOnly, SameSite=Lax** cookies with same-origin CSRF checks, 64 KB JSON body limits, rate limiting, and a **5-second `AbortSignal.timeout(5000)` upstream guard**.
- **`backend/` (Laravel 13 API + PostgreSQL 17 + Redis 7):**
  RESTful `/api/v1/*` API powered by Sanctum Bearer auth with absolute + sliding idle timeouts, Spatie RBAC (`Super Admin`, `HR Staff`, `Inventory Staff`, `Manager`, `Employee`), Spatie QueryBuilder with `pg_trgm` trigram search, transactional row locking (`lockForUpdate()`), immutable JSONB snapshots (`asset_assignments`, `approval_requests`, `approval_steps`), Redis cache invalidation listeners, real-time `/api/v1/health` readiness checks, and Horizon-supervised notification queues delivered to Mailpit (local dev).

> **Repo hygiene:** The legacy `backend-mock/` (`json-server`) directory has been removed; all local development and CI tests run directly against the real Laravel 13 + PostgreSQL 17 + Redis 7 stack.

## 🚀 Features

- 📊 **50,000+ Record Virtualized Tables** with server-side search (`pg_trgm` GIN indexes), filtering, sorting, URL sync (`nuqs`), and hover prefetching
- 🔐 **HttpOnly Cookie BFF Authentication & Session Management** (`/api/auth/*`, `/api/profile`) + `proxy.ts` idle-timeout guard — Sanctum tokens never reach browser JavaScript
- 🛡️ **Role-Based Access Control (RBAC)** across 5 roles (`Super Admin`, `HR Staff`, `Inventory Staff`, `Manager`, `Employee`) and 31 granular permissions with strict `Employee` self-only scoping
- 💻 **Asset Lifecycle & Immutable Audit Snapshots**: transactional assign/return workflow preserving point-in-time JSONB snapshots (`employee_snapshot`, `asset_snapshot`, `assigned_by_snapshot`)
- 🔄 **Multi-Level Approval Workflow Engine**: configurable & reorderable approval chains, hierarchy resolution (`manager_id` + `position.level`), stepped approve/reject/cancel/reassign with early rejection termination, `approver_snapshot` JSONB capture, and automatic side effects (`AssignAssetAction` / `ReturnAssetAction`)
- 🔔 **In-App & Queued Email Notifications**: inbox counts, unread badge, mark-as-read endpoints, plus `ShouldQueue` approval emails supervised by **Laravel Horizon**
- 🌐 **Multi-Language Support (`next-intl`)**: Bahasa Indonesia (`id`, default) and English (`en`) with cookie persistence (`NEXT_LOCALE`) and locale-aware date/number/currency formatting
- ⏱️ **Resilience & Security Controls**: `5s` BFF `AbortSignal.timeout` (`504 UPSTREAM_TIMEOUT`), same-origin CSRF checks, 64 KB body limit, IP/email rate limiting, disabled-during-pending UI controls, DB row locks, and strict security headers
- 🤖 **Full-Stack CI & Security Gates (GitHub Actions)**: secret scanning (`gitleaks`), `npm audit --audit-level=high`, `composer audit`, frontend QA (`tsc`, ESLint, Prettier, Vitest, Next.js build), backend QA (Pint, Larastan/PHPStan, PostgreSQL 17 + Redis 7 Pest suite), and **Playwright E2E smoke tests**

## 🛠️ Tech Stack

| Layer        | Stack                                                                                         |
| ------------ | --------------------------------------------------------------------------------------------- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui (Base UI), Zod 4     |
| **FE State** | TanStack Query v5, TanStack Table, TanStack Virtual, React Hook Form, nuqs, Sonner, next-intl |
| **FE QA**    | Vitest, Playwright (Chromium E2E), ESLint, Prettier, Husky + lint-staged                      |
| **Backend**  | Laravel 13 (PHP 8.4), Sanctum, Spatie Laravel Permission, Spatie QueryBuilder                 |
| **Database** | PostgreSQL 17 (`pg_trgm` trigram GIN indexes, `jsonb` snapshots)                              |
| **Cache/Jobs** | Redis 7 (`phpredis`), Laravel Horizon, Mailpit (local SMTP)                                 |
| **BE QA**    | Pest PHP, Laravel Pint (PSR-12), Larastan / PHPStan                                           |
| **Infra/CI** | Docker Compose (`127.0.0.1` loopback bindings), GitHub Actions, Gitleaks                      |

## 📁 Project Structure

```text
EmpTrack/
├── .github/workflows/ci.yml         # CI: secret-scan, frontend, backend, and Playwright e2e
├── .gitleaks.toml                   # Gitleaks configuration & narrow i18n catalog allowlist
├── .gitguardian.yaml                # GitGuardian configuration for static i18n catalogs
├── docker-compose.yml               # Local loopback-only Postgres 17, Redis 7, and Mailpit
├── docs/                            # Security & design-token audit reports
├── backend/                         # Laravel 13 API & Horizon workers
│   ├── app/
│   │   ├── Actions/                 # Transactional domain actions (Approvals, Assets, Employees, Dashboard)
│   │   ├── Enums/                   # Typed PHP enums (RoleName, AssetStatus, ApprovalRequestType, ...)
│   │   ├── Events/ & Listeners/     # Event-driven Redis cache invalidation & approval notifications
│   │   ├── Http/Controllers/Api/V1/ # Versioned REST API controllers (+ HealthController)
│   │   ├── Http/Middleware/         # EnsureTokenAndUserValid (active user + sliding idle timeout)
│   │   ├── Http/Requests/ & Resources/
│   │   ├── Models/ & Policies/      # Eloquent models + Spatie RBAC policies
│   │   ├── Notifications/           # ShouldQueue mail & database notifications
│   │   └── Support/                 # ApiPagination, DatabaseConstraint helpers
│   ├── database/                    # Migrations, factories, 50k/10k/3k seeders & E2ESeeder
│   └── tests/Feature/               # Pest feature, contract, RBAC & PostgreSQL tests
└── frontend/                        # Next.js 16 App Router + BFF
    ├── e2e/                         # Playwright E2E smoke suite (auth/RBAC, assets, approvals)
    ├── messages/                    # next-intl catalogs (id.json, en.json)
    ├── playwright.config.ts         # Playwright Chromium configuration
    ├── src/
    │   ├── app/
    │   │   ├── api/                 # 40 Next.js BFF Route Handlers
    │   │   ├── login/               # Authenticated login page w/ expiry reason banner
    │   │   └── (dashboard)/         # Protected dashboard, employees, assets, approvals, master data, users, profile, notifications
    │   ├── features/                # Domain modules (auth, employees, assets, approvals, dashboard, master-data, notifications, profile, users, landing)
    │   ├── components/              # shadcn/ui & shared layout/data-table/i18n components
    │   ├── i18n/                    # next-intl config, cookie helpers, request loader & formatters
    │   ├── lib/                     # api-client, auth-cookie, auth-server, bff-proxy, rate-limit, query-client
    │   ├── env.server.ts            # Zod-validated server-only env (server-only boundary)
    │   └── proxy.ts                 # Next.js 16 cookie & idle-timeout route guard
    └── vitest.config.mts
```

## 🏁 Getting Started

### Prerequisites

- **PHP 8.4** (e.g. Laravel Herd) & **Composer**
- **Node.js** (see `frontend/.nvmrc`, currently `24`) & **npm**
- **Docker Desktop** (for PostgreSQL 17, Redis 7, and Mailpit)

### 1. Start Infrastructure Services

```bash
docker compose up -d
```

All local containers bind strictly to **`127.0.0.1` (loopback only)** so they are never exposed to the LAN or `0.0.0.0`:

- **PostgreSQL 17:** `127.0.0.1:5433` (`db: emptrack`, `user: emptrack`, `password: secret` — override via `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`)
- **Redis 7:** `127.0.0.1:6380` (no password for loopback-only local dev — see non-local password configuration below)
- **Mailpit SMTP / Web UI:** `127.0.0.1:1025` / [http://127.0.0.1:8025](http://127.0.0.1:8025)

#### Redis Password Configuration (Non-Local / Staging / Production)

Local Compose runs Redis without authentication because it is bound exclusively to `127.0.0.1:6380`. For **any non-local environment**, always enable authentication (and TLS/`rediss://` where supported):

```yaml
# Example override for non-local docker compose deployments
services:
  redis:
    command: ["redis-server", "--appendonly", "yes", "--requirepass", "${REDIS_PASSWORD:?set REDIS_PASSWORD}"]
    healthcheck:
      test: ["CMD", "redis-cli", "-a", "${REDIS_PASSWORD}", "ping"]
```

Configure the matching values in `backend/.env`:

```env
REDIS_CLIENT=phpredis
REDIS_HOST=<private-redis-host>
REDIS_PORT=6379
REDIS_USERNAME=null
REDIS_PASSWORD=<strong-random-secret>
```

### 2. Backend Setup (Laravel 13)

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan serve --host=127.0.0.1 --port=8000
```

> **Tip (lightweight E2E fixtures):** To seed a tiny, deterministic dataset instead of 50,000 employees / 10,000 assets / 3,000 projects, run `php artisan migrate:fresh && php artisan db:seed --class=E2ESeeder`. Both `UserSeeder` and `E2ESeeder` refuse to create demo accounts when `APP_ENV=production`.

_(Optional in WSL/Linux/Docker for async email queues)_:

```bash
php artisan horizon
```

### 3. Frontend Setup (Next.js 16 BFF)

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Environment Variables (`frontend/.env.example`)

```env
# Public (exposed to browser)
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:3000

# Server-only (protected by 'server-only' boundary in src/env.server.ts)
BACKEND_URL=http://localhost:8000
```

### Seeded Development Accounts (Non-Production Only)

Default password for all local seeded accounts is `password`:

| Email                        | Role              | Notes                                                |
| ---------------------------- | ----------------- | ---------------------------------------------------- |
| `superadmin@emptrack.test`   | `Super Admin`     | Full access including users, chains & `/horizon`     |
| `hr@emptrack.test`           | `HR Staff`        | Employees, master data, approval management          |
| `inventory@emptrack.test`    | `Inventory Staff` | Assets CRUD, direct assign/return, step fulfillment  |
| `manager@emptrack.test`      | `Manager`         | Linked to an active manager employee (level 3)       |
| `employee@emptrack.test`     | `Employee`        | Linked to a subordinate employee (`self-only` RBAC)  |

---

## 🔐 Authentication & Session Timeout Mechanism

EmpTrack implements **dual-layer session expiration** synchronized between the Next.js BFF and Laravel Sanctum:

1. **HttpOnly Session Cookies (never readable by client JS):**
   - `emptrack_auth_token` — Sanctum personal access token (`HttpOnly`, `SameSite=Lax`, `Secure` when `NODE_ENV=production` or `NEXT_PUBLIC_APP_URL` is `https://`).
   - `emptrack_auth_activity` — serialized metadata `v1:<lastActivityAt>:<expiresAt>:<idleTimeoutMinutes>` (`HttpOnly`, `SameSite=Lax`, `Secure` in production/HTTPS).
2. **Absolute Token Lifetime (`SANCTUM_TOKEN_EXPIRATION`):**
   - Defaults to **`1440` minutes (24 hours)**.
   - Enforced both by Sanctum (`expires_at` + absolute cap) and cookie `Max-Age`.
3. **Sliding Idle Timeout (`SANCTUM_IDLE_TIMEOUT_MINUTES`):**
   - Defaults to **`60` minutes** of inactivity.
   - **Backend (`EnsureTokenAndUserValid`):** `sanctum.last_used_at` auto-update is disabled so the middleware inspects the *prior* `last_used_at` timestamp first. Inactive accounts (`!is_active`) revoke all tokens; idle tokens are deleted and rejected with `401` (`Session expired due to inactivity.`). Only valid requests advance `last_used_at`.
   - **Frontend (`src/proxy.ts` + `bffPrivateResponse`):** Every protected navigation (excluding prefetch requests) and every authenticated BFF response slides `lastActivityAt` forward without exceeding `expiresAt`. If expired or idle, cookies are cleared and the user is redirected to `/login?reason=idle|expired|inactive&redirect=<safePath>` (preventing open redirects via `sanitizeRedirectPath` and avoiding redirect loops).
4. **Additional BFF Protections (`src/lib/bff-proxy.ts`):**
   - `assertSameOrigin` CSRF guard on mutating routes (`Origin` / `Sec-Fetch-Site` / `Referer`).
   - `readJsonBodyWithLimit` caps JSON payloads at `64 KB` (`413 PAYLOAD_TOO_LARGE`).
   - `enforceBffRateLimit` applies per-IP / per-email rate limits (`429 RATE_LIMITED`).
   - `AbortSignal.timeout(5000)` guards all upstream Laravel calls (`504 UPSTREAM_TIMEOUT`).
   - `Cache-Control: no-store, no-cache, must-revalidate` on all auth & private BFF responses.

---

## 🏛️ BFF & API Architecture

```text
Browser (React / TanStack Query / next-intl)
  │  Same-origin JSON + HttpOnly Cookies (no Sanctum token in JS)
  ▼
Next.js BFF Route Handlers (/api/*) + proxy.ts
  │  CSRF guard + 64KB limit + Rate limit + Zod validation + AbortSignal.timeout(5000)
  ▼
Laravel 13 REST API (/api/v1/*)
  ├── Sanctum Auth + EnsureTokenAndUserValid + Spatie RBAC Policies
  ├── PostgreSQL 17 (DB::transaction + lockForUpdate + pg_trgm + JSONB snapshots)
  └── Redis 7 (Dashboard summary cache + Horizon notification queues -> Mailpit)
```

### Next.js BFF Route Handlers (`/api/*`)

| Domain         | BFF Endpoint                        | Methods                  | Upstream Laravel Target                          |
| -------------- | ----------------------------------- | ------------------------ | ------------------------------------------------ |
| **Auth**       | `/api/auth/login`                   | `POST`                   | `POST /api/v1/auth/login`                        |
|                | `/api/auth/logout`                  | `POST`                   | `POST /api/v1/auth/logout`                       |
|                | `/api/auth/logout-all`              | `POST`                   | `POST /api/v1/auth/logout-all`                   |
|                | `/api/auth/me`                      | `GET`                    | `GET /api/v1/auth/me`                            |
|                | `/api/auth/change-password`         | `POST`                   | `POST /api/v1/auth/change-password`              |
|                | `/api/auth/tokens`                  | `GET`                    | `GET /api/v1/auth/tokens`                        |
|                | `/api/auth/tokens/[tokenId]`        | `DELETE`                 | `DELETE /api/v1/auth/tokens/{tokenId}`           |
| **Profile**    | `/api/profile`                      | `GET`, `PATCH`           | `GET /api/v1/auth/me?include=profile`, `PATCH /api/v1/auth/me` |
| **Users**      | `/api/users`                        | `GET`, `POST`            | `/api/v1/users`                                  |
|                | `/api/users/[id]`                   | `GET`, `PATCH`, `PUT`    | `/api/v1/users/{id}`                             |
|                | `/api/users/[id]/role`              | `PATCH`, `PUT`           | `/api/v1/users/{id}/role`                        |
| **Departments**| `/api/departments`                  | `GET`, `POST`            | `/api/v1/departments`                            |
|                | `/api/departments/[id]`             | `GET`, `PATCH`, `PUT`, `DELETE` | `/api/v1/departments/{id}`                |
| **Positions**  | `/api/positions`                    | `GET`, `POST`            | `/api/v1/positions`                              |
|                | `/api/positions/[id]`               | `GET`, `PATCH`, `PUT`, `DELETE` | `/api/v1/positions/{id}`                  |
| **Projects**   | `/api/projects`                     | `GET`, `POST`            | `/api/v1/projects`                               |
|                | `/api/projects/[id]`                | `GET`, `PATCH`, `PUT`, `DELETE` | `/api/v1/projects/{id}`                   |
| **Employees**  | `/api/employees`                    | `GET`, `POST`            | `/api/v1/employees`                              |
|                | `/api/employees/[id]`               | `GET`, `PATCH`, `PUT`, `DELETE` | `/api/v1/employees/{id}`                  |
|                | `/api/employees/bulk-delete`        | `POST`                   | `POST /api/v1/employees/bulk-delete`             |
|                | `/api/employees/check-email`        | `GET`                    | `GET /api/v1/employees/check-email`              |
| **Assets**     | `/api/assets`                       | `GET`, `POST`            | `/api/v1/assets`                                 |
|                | `/api/assets/[id]`                  | `GET`, `PATCH`, `DELETE` | `/api/v1/assets/{id}`                            |
|                | `/api/assets/bulk-delete`           | `POST`                   | `POST /api/v1/assets/bulk-delete`                |
|                | `/api/assets/[id]/assign`           | `POST`                   | `POST /api/v1/assets/{id}/assign`                |
|                | `/api/assets/[id]/return`           | `POST`                   | `POST /api/v1/assets/{id}/return`                |
|                | `/api/assets/[id]/history`          | `GET`                    | `GET /api/v1/assets/{id}/history`                |
| **Dashboard**  | `/api/dashboard/summary`            | `GET`                    | `GET /api/v1/dashboard/summary`                  |
| **Chains**     | `/api/approval-chains`              | `GET`, `POST`            | `/api/v1/approval-chains`                        |
|                | `/api/approval-chains/[id]`         | `GET`, `PATCH`, `DELETE` | `/api/v1/approval-chains/{id}`                   |
|                | `/api/approval-chains/reorder`      | `POST`, `PATCH`          | `/api/v1/approval-chains/reorder`                |
| **Approvals**  | `/api/approvals`                    | `GET`, `POST`            | `/api/v1/approvals`                              |
|                | `/api/approvals/counts`             | `GET`                    | `GET /api/v1/approvals/counts`                   |
|                | `/api/approvals/[id]`               | `GET`                    | `GET /api/v1/approvals/{id}`                     |
|                | `/api/approvals/[id]/action`        | `POST`                   | `POST /api/v1/approvals/{id}/action`             |
|                | `/api/approvals/[id]/cancel`        | `POST`                   | `POST /api/v1/approvals/{id}/cancel`             |
|                | `/api/approvals/[id]/reassign`      | `POST`                   | `POST /api/v1/approvals/{id}/reassign`           |
| **Notifications** | `/api/notifications`             | `GET`                    | `GET /api/v1/notifications`                      |
|                | `/api/notifications/read-all`       | `PATCH`                  | `PATCH /api/v1/notifications/read-all`           |
|                | `/api/notifications/[id]/read`      | `PATCH`                  | `PATCH /api/v1/notifications/{id}/read`          |

### Additional Laravel API v1 Endpoint

- **`GET /api/v1/health`** — real-time PostgreSQL + Redis readiness probe (unthrottled; returns `200 { status: "ok", checks: { database, redis } }` or `503 { status: "degraded" }` without leaking hosts, ports, or stack traces).

---

## 🌐 Multi-Language (i18n) Guide

Frontend localization uses **`next-intl`** with zero URL prefix changes:

- **Supported locales:** `id` (default, `id-ID`) and `en` (`en-US`)
- **Timezone:** `Asia/Jakarta` (`APP_TIME_ZONE` in `frontend/src/i18n/config.ts`)
- **Persistence:** `NEXT_LOCALE` cookie (`Max-Age=31536000`, `SameSite=Lax`, `Secure` on HTTPS), updated via `LanguageSwitcher` or `NavUser` menu (`writeLocaleCookie`).
- **Message catalogs:** `frontend/messages/id.json` and `frontend/messages/en.json`
- **Namespaces (14):** `common`, `nav`, `landing`, `auth`, `dashboard`, `employees`, `assets`, `approvals`, `masterData`, `users`, `profile`, `notifications`, `validation`, `errors`
- **Formatting helper:** use `useFormatters()` from `@/i18n` for locale-aware numbers, IDR/currency, dates, and timestamps.

### Adding or Updating Translation Keys

1. Add the key to **both** `frontend/messages/id.json` and `frontend/messages/en.json` under the matching namespace.
2. Run `cd frontend && npm run test:run` — `src/i18n/messages.test.ts` checks key parity between catalogs.
3. Static JSON catalogs under `frontend/messages/` are allowlisted in `.gitguardian.yaml` and `.gitleaks.toml` to prevent false-positive password/label alerts during secret scanning.

---

## 📜 Available Scripts & Verification

### Frontend (`cd frontend`)

| Command                        | Description                                                                   |
| ------------------------------ | ----------------------------------------------------------------------------- |
| `npm run dev`                  | Start Next.js dev server (`:3000`)                                            |
| `npm run build`                | Production build (Turbopack)                                                  |
| `npm run typecheck`            | TypeScript check (`tsc --noEmit`)                                             |
| `npm run lint`                 | ESLint security & code-quality rules                                          |
| `npm run format:check`         | Prettier formatting check                                                     |
| `npm run test:run`             | Run Vitest unit & integration suite                                           |
| `npm run test:e2e`             | Run Playwright E2E smoke suite (requires running backend + frontend + seeded DB) |
| `npm audit --audit-level=high` | Dependency vulnerability gate (fails on `high` / `critical`)                  |
| `npm run check`                | Full FE gate (`typecheck` + `lint` + `format:check` + `test:run` + `build`)   |

### Running Playwright E2E Locally

```bash
# 1. Start PostgreSQL & Redis (loopback only)
docker compose up -d

# 2. Prepare lightweight E2E database fixtures & start Laravel API (:8000)
cd backend
php artisan migrate:fresh --force
php artisan db:seed --class=E2ESeeder --force
php artisan serve --host=127.0.0.1 --port=8000

# 3. Build & start Next.js frontend (:3000) in another terminal
cd frontend
npm run build
npm run start -- --hostname localhost --port 3000

# 4. Install Chromium (first time) & run smoke tests
npx playwright install chromium
npm run test:e2e
```

Covered E2E smoke scenarios (`frontend/e2e/`):
- Unauthenticated `/dashboard` redirect to `/login?redirect=%2Fdashboard` and invalid-credential rejection
- HttpOnly / `SameSite=Lax` auth cookies on login, sliding idle timeout redirect (`?reason=idle`) with expiry banner, and UI logout
- RBAC `Employee` self-only scoping (`/employees` auto-redirect, peer employee/asset `403` cards, blocked `/users` and `/approvals/chains`)
- Direct Asset assign & return lifecycle with immutable assignment history notes
- Multi-level `asset_assignment` approval (`HR Staff` submit on behalf of `Employee` → `Manager` Step 1 approve → `Inventory Staff` Step 2 approve → automatic asset assignment side effect)

### Backend (`cd backend`)

| Command                                                        | Description                                                             |
| -------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `php artisan serve --host=127.0.0.1 --port=8000`               | Start Laravel API server                                                |
| `php artisan migrate --seed`                                   | Run migrations & seed RBAC, 3k projects, 50k employees, 10k assets, chains |
| `php artisan db:seed --class=E2ESeeder`                        | Seed lightweight deterministic E2E fixtures (non-production only)       |
| `php artisan horizon`                                          | Start Redis queue supervisor (Linux/WSL/Docker)                         |
| `composer audit --no-interaction`                              | Check Composer dependency advisories                                    |
| `vendor/bin/pint --test`                                       | Verify PSR-12 formatting                                                |
| `vendor/bin/phpstan analyse --no-progress --memory-limit=512M` | Run Larastan / PHPStan static analysis                                  |
| `php artisan test`                                             | Run Pest test suite                                                     |

---

## 🔒 CI Security Gates (`.github/workflows/ci.yml`)

Every push to `main` and every Pull Request runs four jobs:

1. **`secret-scan`** — `gitleaks/gitleaks-action@v2` scanning full git history against `.gitleaks.toml`.
2. **`frontend`** — `npm ci`, `npm audit --audit-level=high`, and `npm run check` (`typecheck`, `lint`, `format:check`, `test:run`, `build`).
3. **`backend`** — Postgres 17 + Redis 7 services (bound to `127.0.0.1`), `composer audit --no-interaction`, Pint, Larastan, migrations, and Pest suite.
4. **`e2e`** — Waits for `frontend` & `backend`, seeds `E2ESeeder`, serves Laravel + production Next.js, and runs Playwright Chromium smoke tests (uploading HTML reports/traces/screenshots on failure).

---

## ✅ Production Hardening Checklist

- [ ] **App & Debug Mode:** Set `APP_ENV=production`, `APP_DEBUG=false`, generate a unique `APP_KEY`, and use `LOG_STACK=daily` with appropriate `LOG_LEVEL` (`warning` / `info`).
- [ ] **Database (PostgreSQL 17):** Use a dedicated least-privilege DB user and strong password, enable TLS (`DB_SSLMODE=require`), restrict network access to private VPC/loopback, and schedule automated backups + restore drills.
- [ ] **Redis 7 Security:** Enable `--requirepass` / ACLs with a strong `REDIS_PASSWORD`, use TLS (`rediss://`) over non-loopback links, and never expose ports `6379`/`6380` publicly.
- [ ] **Reverse Proxy, HTTPS & CORS:** Terminate TLS at the reverse proxy, set explicit `TRUSTED_PROXIES` IPs/CIDRs (avoid `*` unless strictly isolated), restrict `FRONTEND_URL` CORS origins to exact deployed domains, and verify `Secure` + `HttpOnly` + `SameSite=Lax` cookies in production.
- [ ] **Frontend Security Headers:** Preserve CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP/CORP, and `poweredByHeader: false` in `frontend/next.config.ts`.
- [ ] **Mail & Queues (Horizon):** Replace Mailpit with a real transactional SMTP/API provider (with SPF/DKIM/DMARC), keep `/horizon` restricted via `HorizonServiceProvider` (active `Super Admin` only), supervise Horizon workers, and schedule `php artisan horizon:snapshot`.
- [ ] **Seeders & Demo Credentials:** Never run `E2ESeeder` or dev accounts in production; rotate any credentials and verify `UserSeeder` skips when `APP_ENV=production`.
- [ ] **Rate Limiting & Session Timeouts:** Review login/mutation throttles, tune `SANCTUM_TOKEN_EXPIRATION` and `SANCTUM_IDLE_TIMEOUT_MINUTES` to organizational policy, and monitor `/api/v1/health` with uptime alerts.
- [ ] **CI Branch Protection:** Require `secret-scan`, `frontend`, `backend`, and `e2e` status checks to pass before merging to `main`.

---

## 📄 License

This project is for portfolio/demonstration purposes.
