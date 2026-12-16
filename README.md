<div align="center">
  <h1>EmpTrack</h1>
</div>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
  <img src="https://img.shields.io/badge/Laravel-13-FF2D20?style=for-the-badge&logo=laravel&logoColor=white" />
  <img src="https://img.shields.io/badge/PostgreSQL-17-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" />
  <img src="https://img.shields.io/badge/Redis-7-DC382D?style=for-the-badge&logo=redis&logoColor=white" />
  <img src="https://img.shields.io/badge/Zod-3E67B1?style=for-the-badge&logo=zod&logoColor=white" />
</p>

<p align="center">
  <a href="https://github.com/kafayaaa/emptrack/actions/workflows/ci.yml">
    <img src="https://github.com/kafayaaa/emptrack/actions/workflows/ci.yml/badge.svg" alt="CI" />
  </a>
</p>

> Full-Stack Employee, Inventory & Multi-Level Approval Workflow Platform

EmpTrack is a full-stack enterprise operations platform for managing **employees (50,000+ records)**, **company assets with immutable JSONB audit trails**, **Redis-cached analytics**, and a **multi-level hierarchical approval workflow engine** with queued notifications via **Laravel Horizon**.

---

## ✨ Overview

EmpTrack separates concerns cleanly across two tiers:

- **`frontend/` (Next.js 16 App Router + BFF):**
  Virtualized tables (`@tanstack/react-virtual`), URL-synced filters (`nuqs`), optimistic TanStack Query mutations, strict Zod contract validation, `proxy.ts` route protection, and Backend-for-Frontend Route Handlers storing Sanctum tokens strictly inside **HttpOnly, SameSite=Lax** cookies with a **5-second `AbortSignal.timeout(5000)` upstream guard**.
- **`backend/` (Laravel 13 API + PostgreSQL 17 + Redis 7):**
  RESTful `/api/v1/*` API powered by Sanctum Bearer auth, Spatie RBAC (`Super Admin`, `HR Staff`, `Inventory Staff`, `Manager`, `Employee`), Spatie QueryBuilder with `pg_trgm` trigram search, transactional row locking (`lockForUpdate()`), immutable JSONB snapshots (`asset_assignments`, `approval_requests`, `approval_steps`), Redis cache invalidation listeners, and Horizon-supervised notification queues delivered to Mailpit.

## 🚀 Features

- 📊 **50,000+ Record Virtualized Tables** with server-side search (`pg_trgm` GIN indexes), filtering, sorting, and URL sync (`nuqs`)
- 🔐 **HttpOnly Cookie BFF Authentication** (`/api/auth/login`, `/api/auth/logout`, `/api/auth/me`) + `proxy.ts` guard — Sanctum tokens never reach browser JavaScript
- 🛡️ **Role-Based Access Control (RBAC)** across 5 roles (`Super Admin`, `HR Staff`, `Inventory Staff`, `Manager`, `Employee`) and 31 granular permissions
- 💻 **Asset Lifecycle & Immutable Audit Snapshots**: transactional assign/return workflow preserving point-in-time JSONB snapshots (`employee_snapshot`, `asset_snapshot`, `assigned_by_snapshot`)
- 🔄 **Multi-Level Approval Workflow Engine**: configurable & reorderable approval chains (`dnd-kit` compatible), hierarchy resolution (`manager_id` + `position.level`), stepped approve/reject with early rejection termination, `approver_snapshot` JSONB capture, and automatic side effects (`AssignAssetAction` / `ReturnAssetAction`)
- ⚡ **Event-Driven Redis Caching & Queued Notifications**: SQL-aggregated dashboard KPIs cached under `dashboard:summary` with synchronous event-driven invalidation (`EmployeeMutated`, `AssetMutated`) plus queued `ShouldQueue` approval emails processed by **Laravel Horizon**
- ⏱️ **Resilience & Duplicate Protection**: `5s` BFF `AbortSignal.timeout` (`504 UPSTREAM_TIMEOUT`), disabled-during-pending UI controls, and DB transaction locks + unique constraints (`422 VALIDATION_ERROR`)
- 🤖 **Full-Stack CI Gate (GitHub Actions)**: runs frontend (`tsc`, ESLint, Prettier, Vitest, Next.js build) and backend (Pint, Larastan/PHPStan, PostgreSQL 17 + Redis 7 Pest test suite) on every push and PR

## 🛠️ Tech Stack

| Layer        | Stack                                                                                         |
| ------------ | --------------------------------------------------------------------------------------------- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui (Base UI), Zod 4     |
| **FE State** | TanStack Query v5, TanStack Table, TanStack Virtual, React Hook Form, nuqs, Sonner            |
| **FE QA**    | Vitest, ESLint, Prettier, Husky + lint-staged                                                 |
| **Backend**  | Laravel 13 (PHP 8.4), Sanctum, Spatie Laravel Permission, Spatie QueryBuilder                 |
| **Database** | PostgreSQL 17 (`pg_trgm` trigram GIN indexes, `jsonb` snapshots)                              |
| **Cache/Jobs** | Redis 7 (`phpredis`), Laravel Horizon, Mailpit (local SMTP)                                 |
| **BE QA**    | Pest PHP, Laravel Pint (PSR-12), Larastan / PHPStan                                           |
| **Infra**    | Docker Compose (`postgres`, `redis`, `mailpit`), GitHub Actions CI                            |

## 📁 Project Structure

```text
EmpTrack/
├── .github/workflows/ci.yml         # Full-stack CI (frontend + backend w/ Postgres 17 & Redis 7)
├── docker-compose.yml               # Local Postgres 17 (:5433), Redis 7 (:6380), Mailpit (:1025/:8025)
├── backend/                         # Laravel 13 API & Horizon workers
│   ├── app/
│   │   ├── Actions/                 # Transactional domain actions (Approvals, Assets, Employees, Dashboard)
│   │   ├── Enums/                   # Typed PHP enums (RoleName, AssetStatus, ApprovalRequestType, ...)
│   │   ├── Events/ & Listeners/     # Event-driven Redis cache invalidation & approval notifications
│   │   ├── Http/Controllers/Api/V1/ # Versioned REST API controllers
│   │   ├── Http/Requests/ & Resources/
│   │   ├── Models/ & Policies/      # Eloquent models + Spatie RBAC policies
│   │   └── Notifications/           # ShouldQueue mail notifications for Horizon
│   ├── database/                    # Migrations, factories & 50k/10k/3k seeders
│   └── tests/Feature/               # Pest feature & PostgreSQL integration tests
└── frontend/                        # Next.js 16 App Router + BFF
    ├── src/
    │   ├── app/
    │   │   ├── api/                 # Next.js BFF Route Handlers (/api/auth/*, /api/employees/*, /api/assets/*, /api/dashboard/*)
    │   │   ├── login/               # Authenticated login page
    │   │   └── (dashboard)/         # Protected dashboard, employees & assets routes
    │   ├── features/                # Domain modules (auth, employees, assets, dashboard)
    │   ├── components/              # shadcn/ui & shared layout/data-table components
    │   ├── lib/                     # api-client, auth-cookie, auth-server, bff-proxy, query-client
    │   ├── env.ts & env.server.ts   # Zod-validated client & server-only envs
    │   └── proxy.ts                 # Next.js 16 cookie-based route auth guard
    └── vitest.config.mts
```

## 🏁 Getting Started

### Prerequisites

- **PHP 8.4** (e.g. Laravel Herd) & **Composer**
- **Node.js** (see `frontend/.nvmrc`) & **npm**
- **Docker Desktop** (for PostgreSQL 17, Redis 7, and Mailpit)

### 1. Start Infrastructure Services

```bash
docker compose up -d
```

Services exposed locally:
- PostgreSQL 17: `127.0.0.1:5433` (`db: emptrack`, `user: emptrack`, `password: secret`)
- Redis 7: `127.0.0.1:6380`
- Mailpit SMTP / Web UI: `127.0.0.1:1025` / [http://localhost:8025](http://localhost:8025)

### 2. Backend Setup (Laravel 13)

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan serve --port=8000
```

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

# Server-only (protected by 'server-only' boundary in env.server.ts)
BACKEND_URL=http://localhost:8000
```

---

## 🏛️ BFF & API Architecture

```text
Browser (React / TanStack Query)
  │  Same-origin JSON + HttpOnly Cookie (no Sanctum token in JS)
  ▼
Next.js BFF Route Handlers (/api/*) + proxy.ts
  │  Zod validation + AbortSignal.timeout(5000) + Authorization: Bearer <token>
  ▼
Laravel 13 REST API (/api/v1/*)
  ├── Sanctum Auth & Spatie RBAC Policies
  ├── PostgreSQL 17 (DB::transaction + lockForUpdate + JSONB snapshots)
  └── Redis 7 (Dashboard summary cache + Horizon notification queues -> Mailpit)
```

### Next.js BFF Route Handlers (`/api/*`)

| BFF Endpoint                   | Methods                 | Upstream Laravel Target                  | Notes                                               |
| ------------------------------ | ----------------------- | ---------------------------------------- | --------------------------------------------------- |
| `/api/auth/login`              | `POST`                  | `POST /api/v1/auth/login`                | Sets `HttpOnly` `emptrack_auth_token` cookie; `no-store` |
| `/api/auth/logout`             | `POST`                  | `POST /api/v1/auth/logout`               | Revokes token best-effort & clears cookie           |
| `/api/auth/me`                 | `GET`                   | `GET /api/v1/auth/me`                    | Returns current user; clears cookie on `401`/`403`  |
| `/api/employees`               | `GET`, `POST`           | `/api/v1/employees`                      | Spatie QueryBuilder params (`sort`, `filter[...]`)  |
| `/api/employees/[id]`          | `GET`, `PATCH`, `DELETE`| `/api/v1/employees/{id}`                 | Unwraps `{ data }` & verifies email uniqueness      |
| `/api/employees/check-email`   | `GET`                   | `GET /api/v1/employees/check-email`      | Real-time email availability check                  |
| `/api/assets`                  | `GET`, `POST`           | `/api/v1/assets`                         | Paginated listing & validated asset creation        |
| `/api/assets/[id]`             | `GET`, `PATCH`, `DELETE`| `/api/v1/assets/{id}`                    | Detail, partial update & soft-delete                |
| `/api/dashboard/summary`       | `GET`                   | `GET /api/v1/dashboard/summary`          | Proxies Redis-cached SQL KPI summary                |

### Additional Laravel API v1 Endpoints

- **Master Data & Users:** `/api/v1/users*`, `/api/v1/departments*`, `/api/v1/positions*`, `/api/v1/projects*`
- **Employees Bulk Delete:** `POST /api/v1/employees/bulk-delete`
- **Asset Workflow:** `POST /api/v1/assets/{id}/assign`, `POST /api/v1/assets/{id}/return`, `GET /api/v1/assets/{id}/history`
- **Approval Chains:** `GET/POST/PATCH/DELETE /api/v1/approval-chains*` & `POST|PATCH /api/v1/approval-chains/reorder`
- **Approval Requests:** `GET/POST /api/v1/approvals`, `GET /api/v1/approvals/{id}`, `POST /api/v1/approvals/{id}/action`

---

## 📜 Available Scripts

### Frontend (`cd frontend`)

| Command                | Description                                                                   |
| ---------------------- | ----------------------------------------------------------------------------- |
| `npm run dev`          | Start the Next.js development server (`:3000`)                                |
| `npm run build`        | Build for production (Turbopack)                                              |
| `npm run typecheck`    | Run TypeScript (`tsc --noEmit`)                                               |
| `npm run lint`         | Run ESLint security & code-quality rules                                      |
| `npm run format:check` | Verify Prettier formatting                                                    |
| `npm run test:run`     | Run Vitest suite once                                                         |
| `npm run check`        | Full FE CI gate (`typecheck` + `lint` + `format:check` + `test:run` + `build`) |

### Backend (`cd backend`)

| Command                                                      | Description                                                |
| ------------------------------------------------------------ | ---------------------------------------------------------- |
| `php artisan serve --port=8000`                              | Start Laravel API server                                   |
| `php artisan migrate --seed`                                 | Run migrations & seed RBAC, 3k projects, 50k employees, 10k assets, chains |
| `php artisan horizon`                                        | Start Redis queue supervisor (Linux/WSL/Docker)            |
| `php artisan test`                                           | Run Pest test suite                                        |
| `vendor/bin/pint --test`                                     | Verify PSR-12 code formatting                              |
| `vendor/bin/phpstan analyse --no-progress --memory-limit=512M` | Run Larastan / PHPStan static analysis                   |

---

## 🗺️ Progress

- [x] **Phase 1 — Next.js Frontend Dashboard & Security Hardening**
  - Virtualized 50k+ Employee & Asset tables, URL-synced filters (`nuqs`), optimistic mutations, analytics dashboard, Zod validation, OWASP security headers, and global error boundaries.
- [x] **Phase 2 (Backend) — Laravel 13 API, PostgreSQL 17, Redis 7 & Horizon**
  - Sanctum auth + Spatie RBAC, Master Data CRUD, 50k Employee & 10k Asset chunked seeders (`pg_trgm`), Asset assign/return workflow with immutable JSONB snapshots, Redis-cached Dashboard summary with event-driven invalidation, and Multi-level Approval Workflow engine with queued Horizon notifications.
- [x] **Phase 2 (Integration) — Next.js BFF Auth Cookie & Laravel Cutover**
  - HttpOnly `SameSite=Lax` cookie auth (`/api/auth/*`), `proxy.ts` route guard, full BFF cutover (`/api/employees*`, `/api/assets*`, `/api/dashboard/summary`), 5s `AbortSignal.timeout` guard (`504 UPSTREAM_TIMEOUT`), double-submit UI/backend protections, and smoke test verification.

---

## 📄 License

This project is for portfolio/demonstration purposes.
