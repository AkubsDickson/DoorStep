# Step-by-Step Staging Deployment Guide: Railway + Cloudflare R2 + Paystack

> **Security rule:** Never paste real secret keys, passwords, or tokens into chat or commit them to Git. Set all values directly in Railway's **Variables** panel.

## Step 1: Create your Cloudflare R2 private bucket (5 minutes)
1. Log in to [Cloudflare Dashboard](https://dash.cloudflare.com/) → **R2 Object Storage** → **Create bucket**.
2. Name: `doorstep-staging-private`. Keep **Public Access OFF** (private only!).
3. Go to **R2 → Manage R2 API Tokens → Create API Token**:
   - Permissions: **Object Read & Write**, scoped to `doorstep-staging-private`.
4. Copy these 4 values into your password manager (for Step 3):
   - `OBJECT_STORAGE_ENDPOINT` = `https://<your-account-id>.r2.cloudflarestorage.com`
   - `OBJECT_STORAGE_BUCKET` = `doorstep-staging-private`
   - `OBJECT_STORAGE_ACCESS_KEY` = `<Access Key ID>`
   - `OBJECT_STORAGE_SECRET_KEY` = `<Secret Access Key>`

## Step 2: Create your Paystack Ghana test account (5 minutes)
1. Log in to [Paystack Dashboard](https://dashboard.paystack.com/) (switch toggle to **Test Mode**).
2. Go to **Settings → API Keys & Webhooks**:
   - Copy **Test Public Key** (`PAYSTACK_PUBLIC_KEY`) and **Test Secret Key** (`PAYSTACK_SECRET_KEY`).
   - Set **Test Webhook URL** (after Step 3 gives you your Railway API URL) to:
     `https://<your-api-railway-domain>/api/v1/webhooks/paystack`
   - Set `PAYSTACK_WEBHOOK_SECRET` = same as your Paystack Secret Key.

## Step 3: Deploy on Railway (10 minutes)
1. Log in to [Railway](https://railway.app/) → **New Project → Deploy from GitHub repo** → select `AkubsDickson/DoorStep`.
2. Add two managed databases in the same Railway project:
   - **+ New → Database → Add PostgreSQL** (enable PostGIS extension or choose PostGIS template).
   - **+ New → Database → Add Redis**.
3. Create 3 services from the same `AkubsDickson/DoorStep` repo (in each service's **Settings → Build → Dockerfile Path**):
   - **Service 1: `doorstep-api`** — Dockerfile path: `apps/api/Dockerfile`
     - Variables to set:
       - `APP_ENV=staging`
       - `PORT=3001`
       - `DATABASE_URL=${{Postgres.DATABASE_URL}}`
       - `REDIS_URL=${{Redis.REDIS_URL}}`
       - `JWT_ACCESS_SECRET` (generate 32+ random hex chars)
       - `JWT_REFRESH_SECRET` (generate 32+ random hex chars)
       - `RECIPIENT_LINK_SIGNING_SECRET` (generate 32+ random hex chars)
       - `OBJECT_STORAGE_ENDPOINT`, `OBJECT_STORAGE_BUCKET`, `OBJECT_STORAGE_ACCESS_KEY`, `OBJECT_STORAGE_SECRET_KEY`
       - `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_SECRET_KEY`, `PAYSTACK_WEBHOOK_SECRET`
       - `ADMIN_ORIGIN=https://<admin-domain>,https://<vendor-web-domain>`
       - `VENDOR_WEB_BASE_URL=https://<vendor-web-domain>`
   - **Service 2: `doorstep-admin`** — Dockerfile path: `apps/admin/Dockerfile`
     - Variables: `NEXT_PUBLIC_APP_ENV=staging`, `NEXT_PUBLIC_API_URL=https://<api-domain>`, `API_INTERNAL_URL=https://<api-domain>`
   - **Service 3: `doorstep-vendor-web`** — Dockerfile path: `apps/vendor-web/Dockerfile`
     - Variables: `NEXT_PUBLIC_APP_ENV=staging`, `NEXT_PUBLIC_API_URL=https://<api-domain>`, `API_INTERNAL_URL=https://<api-domain>`

## Step 4: Verify Staging is Live
1. Open `https://<api-domain>/api/v1/health` → confirm `database: "ok"`, `redis: "ok"`, `objectStorage: "configured"`.
2. Open `https://<admin-domain>/health` and `https://<admin-domain>/login`.
3. Open `https://<vendor-web-domain>` and confirm the quote preview shows `GH₵3.00 + GH₵1.00 = GH₵4.00` for intra-block Pent Block B.
