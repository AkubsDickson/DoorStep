# Step-by-Step Staging Deployment Guide: Railway + Cloudflare R2 + Paystack

> **Security rule:** Never paste real secret keys, passwords, or tokens into chat or commit them to Git. Set all values directly in Railway's **Variables** panel.

## Step 1: Generate your initial Super Admin bootstrap credentials locally (1 minute)
Run this locally on your Mac (never commit or paste the output into chat):
```bash
node scripts/generate-admin-bootstrap.mjs your-admin@doorstep.gh "YourStrongPassword123!"
```
- Scan or enter the `otpauth://totp/...` URI into Google Authenticator / 1Password / Authy.
- Save `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD_HASH`, and `ADMIN_BOOTSTRAP_TOTP_SECRET` in your password manager for Step 4.

## Step 2: Create your Cloudflare R2 private bucket (5 minutes)
1. Log in to [Cloudflare Dashboard](https://dash.cloudflare.com/) → **R2 Object Storage** → **Create bucket**.
2. Name: `doorstep-staging-private`. Keep **Public Access OFF** (private only!).
3. Go to **R2 → Manage R2 API Tokens → Create API Token**:
   - Permissions: **Object Read & Write**, scoped to `doorstep-staging-private` only.
4. Save these 4 values in your password manager:
   - `OBJECT_STORAGE_ENDPOINT` = `https://<your-account-id>.r2.cloudflarestorage.com`
   - `OBJECT_STORAGE_BUCKET` = `doorstep-staging-private`
   - `OBJECT_STORAGE_ACCESS_KEY` = `<Access Key ID>`
   - `OBJECT_STORAGE_SECRET_KEY` = `<Secret Access Key>`

## Step 3: Create your Paystack Ghana test account & Ghana SMS provider (5 minutes)
1. Log in to [Paystack Dashboard](https://dashboard.paystack.com/) (switch toggle to **Test Mode**).
2. Go to **Settings → API Keys & Webhooks**:
   - Save `PAYSTACK_PUBLIC_KEY` and `PAYSTACK_SECRET_KEY` (also use the secret key for `PAYSTACK_WEBHOOK_SECRET`).
   - After Step 4, set **Test Webhook URL** to `https://<your-api-railway-domain>/api/v1/webhooks/paystack`.
3. For Ghana SMS (OTPs & recipient tracking links), create an **Arkesel** or **Hubtel SMS** account and save:
   - `SMS_PROVIDER` (`arkesel` or `hubtel`)
   - `SMS_PROVIDER_API_KEY` (Arkesel API key, or `clientId:clientSecret` for Hubtel)
   - `SMS_SENDER_ID` (e.g., `Doorstep`)

## Step 4: Deploy on Railway (10 minutes)
1. Log in to [Railway](https://railway.app/) → **New Project → Deploy from GitHub repo** → select `AkubsDickson/DoorStep`.
2. Add two managed databases in the same Railway project:
   - **+ Create → Template → PostGIS** (or standard PostgreSQL with PostGIS image `postgis/postgis:16-3.4-alpine` so `CREATE EXTENSION postgis;` in migration `0001` succeeds).
   - **+ Create → Database → Add Redis**.
3. Create 3 services from `AkubsDickson/DoorStep` (set **Settings → Build → Dockerfile Path** for each):
   - **Service 1: `doorstep-api`** — Dockerfile path: `apps/api/Dockerfile`
     - Variables to set:
       - `APP_ENV=staging`
       - `PORT=3001`
       - `DATABASE_URL=${{Postgres.DATABASE_URL}}`
       - `REDIS_URL=${{Redis.REDIS_URL}}`
       - `JWT_ACCESS_SECRET` (32+ random hex chars)
       - `JWT_REFRESH_SECRET` (32+ random hex chars)
       - `RECIPIENT_LINK_SIGNING_SECRET` (32+ random hex chars)
       - `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD_HASH`, `ADMIN_BOOTSTRAP_TOTP_SECRET`
       - `OBJECT_STORAGE_ENDPOINT`, `OBJECT_STORAGE_BUCKET`, `OBJECT_STORAGE_ACCESS_KEY`, `OBJECT_STORAGE_SECRET_KEY`
       - `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_SECRET_KEY`, `PAYSTACK_WEBHOOK_SECRET`
       - `SMS_PROVIDER`, `SMS_PROVIDER_API_KEY`, `SMS_SENDER_ID`
       - `ADMIN_ORIGIN=https://<admin-domain>,https://<vendor-web-domain>`
       - `VENDOR_WEB_BASE_URL=https://<vendor-web-domain>`
   - **Service 2: `doorstep-admin`** — Dockerfile path: `apps/admin/Dockerfile`
     - Variables: `NEXT_PUBLIC_APP_ENV=staging`, `NEXT_PUBLIC_API_URL=https://<api-domain>`, `API_INTERNAL_URL=https://<api-domain>`
     - *(Respects Railway's dynamic `PORT` env var automatically.)*
   - **Service 3: `doorstep-vendor-web`** — Dockerfile path: `apps/vendor-web/Dockerfile`
     - Variables: `NEXT_PUBLIC_APP_ENV=staging`, `NEXT_PUBLIC_API_URL=https://<api-domain>`, `API_INTERNAL_URL=https://<api-domain>`
     - *(Respects Railway's dynamic `PORT` env var automatically.)*

## Step 5: Verify Staging is Live
1. Open `https://<api-domain>/api/v1/health` → confirm `database: "ok"`, `redis: "ok"`, `objectStorage: "configured"`.
2. Open `https://<admin-domain>/login` → sign in with your bootstrap email/password + live 6-digit TOTP code from your authenticator app.
3. Open `https://<vendor-web-domain>` → confirm quote preview shows `GH₵3.00 + GH₵1.00 = GH₵4.00` for intra-block Pent Block B.
