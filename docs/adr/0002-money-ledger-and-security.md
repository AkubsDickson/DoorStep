# ADR 0002 — Money Ledger, Webhooks, and Privacy Controls

- **Date:** 2026-12-28
- **Status:** Accepted

## Context

Doorstep handles prepaid Mobile Money delivery fees (starting at GH₵3 + GH₵1 service fee), 95% Stepper earnings, refunds, and sensitive student verification documents (student IDs, selfies) under Ghana's Data Protection Act, 2012 (Act 843).

## Decision

1. **Integer pesewas everywhere:** Money is stored and computed exclusively in integer pesewas (`amount_pesewas`). Floating-point arithmetic is prohibited for money.
2. **Immutable ledger:** Balances are derived from append-only `ledger_entries`. Corrections use reversing/adjustment entries with reason and audit log.
3. **Webhook-verified payments:** Dispatch begins only after signature-verified, amount-checked, idempotent provider webhooks.
4. **Private document storage:** Student IDs and selfies are stored in private S3-compatible buckets, accessed only via short-lived signed URLs by authorised reviewers with immutable audit logs.
5. **No secrets in Git or chat:** All credentials are supplied via environment variables / secret manager, documented by name only in `.env.example`.

## Consequences

- Higher initial rigour in Phase 0–3, eliminating balance drift, duplicate charges, and unauthorised document exposure.
