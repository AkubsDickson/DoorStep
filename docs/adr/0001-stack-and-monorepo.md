# ADR 0001 — Default Stack and Monorepo Structure

- **Date:** 2026-12-28
- **Status:** Accepted (Dickson approved Phase 0 plan)

## Context

Doorstep requires a student app (Order + Step modes), a vendor app and low-data web fallback, an operations/admin dashboard, and a reliable backend capable of integer-pesewa ledger integrity, geospatial campus routing, background job queues, and real-time updates.

## Decision

We adopt the Part 3 default stack in a single monorepo:
- **Student app (`apps/student`):** Flutter (Order + Step modes in one app)
- **Vendor app (`apps/vendor`):** Flutter
- **Vendor web fallback (`apps/vendor-web`):** Lightweight Next.js app sharing `packages/api-contracts` and `packages/design-tokens` for fast loading on low-end Android browsers
- **Admin dashboard (`apps/admin`):** Next.js (App Router)
- **Backend (`apps/api`):** NestJS / TypeScript modular monolith
- **Database & Cache:** PostgreSQL + PostGIS, Redis + BullMQ
- **Storage & Providers:** S3-compatible private object storage (short-lived signed URLs), FCM/APNs, SMS/WhatsApp provider abstraction (Hubtel SMS/Arkesel + Meta WhatsApp Cloud API), Paystack primary MoMo provider (Hubtel fallback), Sentry error tracking.
- **Canonical Trust Tiers:** `Probationary` (GH₵100), `Verified` (GH₵200), `Trusted` (GH₵300), `Restricted`, and `Suspended` per Part 2 Section 9.1.

## Consequences

- Shared TypeScript contracts (`packages/api-contracts`) and design tokens (`packages/design-tokens`) prevent drift across API, admin, and vendor-web.
- No microservices overhead in the pilot; modules remain cleanly separated inside `apps/api`.
