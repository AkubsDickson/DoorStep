# Doorstep

> **Delivered by a student heading your way.**

Student-to-student campus delivery platform. Pilot: University of Ghana, Legon (Pent, Evandy, Bani, TF, Night Market, Bush Canteen; Freshspoon at Pent Block B as anchor vendor).

## Repository structure

- `apps/api` — NestJS/TypeScript modular monolith backend (`/api/v1`)
- `apps/admin` — Next.js operations & admin dashboard
- `apps/vendor-web` — Lightweight Next.js responsive vendor web fallback
- `apps/student` — Flutter student app (Order mode + Step mode)
- `apps/vendor` — Flutter vendor app
- `packages/design-tokens` — Brand colours, typography, spacing (TS, CSS, JSON, Dart)
- `packages/config` — Environment & provider configuration validation
- `packages/api-contracts` — OpenAPI spec and shared TypeScript contracts
- `packages/test-fixtures` — Shared locked-rule & pesewa money fixtures
- `infra/` — Local Docker Compose (PostgreSQL+PostGIS, Redis, MinIO S3) and deployment notes
- `docs/` — Master pack, ADRs (`docs/adr/`), and legal outlines (`docs/legal/`)
- `scripts/` — Utility, seed, and verification scripts

## Prerequisites

- **Node.js** >= 22 and **pnpm** >= 10 (`corepack enable` or `brew install pnpm`)
- **Docker Desktop** (for local PostgreSQL + PostGIS, Redis, and MinIO S3-compatible storage)
- **Flutter SDK** >= 3.24 and **Xcode Command Line Tools** (`xcode-select --install`) for mobile builds

## Quick start (Local)

1. **Copy environment template** (never commit `.env`):
   ```bash
   cp .env.example .env
   ```
   Fill in local development values (see `infra/docker-compose.yml` for local DB/Redis/MinIO defaults).

2. **Start local backing services** (PostgreSQL + PostGIS, Redis, MinIO):
   ```bash
   docker compose -f infra/docker-compose.yml up -d
   ```

3. **Install dependencies and run all TypeScript checks & tests**:
   ```bash
   pnpm install
   pnpm typecheck
   pnpm test
   ```

4. **Run the API, Admin, and Vendor Web apps with one command**:
   ```bash
   pnpm dev
   ```
   - Backend API health: `http://localhost:3001/api/v1/health`
   - OpenAPI docs: `http://localhost:3001/api/docs`
   - Admin dashboard & staging health page: `http://localhost:3000/health` and `http://localhost:3000/login`
   - Vendor Web fallback: `http://localhost:3002`

5. **Run Flutter app shells** (once Xcode Command Line Tools & Flutter are configured):
   ```bash
   cd apps/student && flutter pub get && flutter test && flutter run
   cd apps/vendor && flutter pub get && flutter test && flutter run
   ```

## Staging deployment

1. Provision managed **PostgreSQL (PostGIS)**, **Redis**, and **S3-compatible private storage** (e.g. Cloudflare R2 or AWS S3).
2. Set all required environment variables from `.env.example` in your hosting secret manager (`APP_ENV=staging`). Never copy production personal data to staging.
3. Deploy `apps/api` (port `3001`), `apps/admin` (port `3000`), and `apps/vendor-web` (port `3002`).
4. Verify:
   - `GET https://<api-staging-host>/api/v1/health` returns `200 OK` with `environment: "staging"`.
   - `https://<admin-staging-host>/health` displays live service readiness.
   - `https://<admin-staging-host>/login` loads the MFA-ready admin login shell.
