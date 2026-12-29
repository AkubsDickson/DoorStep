# Doorstep Pilot Operational Runbooks & Go/No-Go Checklist

> Pilot: University of Ghana, Legon (Pent, Evandy, Bani, TF, Night Market, Bush Canteen; Freshspoon anchor).
> Operating hours: **07:00–23:00 Africa/Accra**.

## 1. Payment Provider Outage (`EDGE-09`)
- **Trigger:** `PAYMENT_OUTAGE` alert or Paystack webhook failure spike.
- **Immediate action:** Toggle `paymentsEnabled = false` in Admin `/ops` (sets public banner). **Never** ask recipients to send MoMo to a personal number.
- **Active paid jobs:** Continue matching and completing already-paid jobs normally.
- **Recovery:** Reconcile `payment_exceptions` in `/finance`, confirm Paystack status, re-enable `paymentsEnabled = true` with audit reason.

## 2. No Steppers Online / Matching Starvation (`FR-23`)
- **Trigger:** `MATCHING_STARVATION` alert (paid job unassigned > 5 minutes).
- **Immediate action:** Ops alerts nearby verified Steppers via broadcast/WhatsApp; at minute 8 offer recipient/vendor wait extension or full refund; at minute 16 expire job (`EXPIRED_NO_STEPPER`) and trigger automatic full refund.

## 3. Vendor No-Show / Late Ready Time (`FR-42`)
- **Trigger:** Item not ready 10 minutes past stated ready time.
- **Action:** Stepper may leave without penalty with GH₵1.50 wait payment; recipient offered reassignment or full refund. Repeat vendor delays lower priority or pause vendor.

## 4. Stepper Safety Incident / Accident (`SAF-09`, `EDGE-08`)
- **Trigger:** SOS / safety report (`5-minute` human SLA).
- **Action:** Safety first—direct Stepper to a safe public place and emergency services if needed (Doorstep SOS does not replace emergency services). Reassign or return sealed package; zero automatic strike.

## 5. Suspected Theft or Fraud (`TRU-04`, `SAF-11`)
- **Trigger:** Delivered-without-OTP allegation, seal tampering, cash demand, or duplicate-account signal.
- **Action:** Open dispute (freezes Stepper earnings immediately), preserve pickup photo/seal/timeline/chat metadata, issue `serious` strike (suspends account pending review), resolve with evidence and audit trail. Never make public social-media accusations.

## 6. Data / Privacy Incident (Ghana Data Protection Act, Act 843)
- **Action:** Revoke affected tokens/signed URLs immediately, preserve immutable audit logs, assess scope (student ID/selfie/phone), notify leadership and Ghanaian legal counsel, and follow Data Protection Commission notification duties.

## 7. Pilot Go / No-Go Checklist & Rollback Plan
- [ ] All automated tests pass (`pnpm build && pnpm typecheck && pnpm test`) and secret scan passes.
- [ ] Staging PostgreSQL backup & restore drill (`scripts/backup-restore-drill.sh`) verified with zero ledger loss.
- [ ] Paystack live merchant fees, settlement (T+1), and refund terms confirmed in writing.
- [ ] Pilot routes walked & timed; `needs_field_verification` cleared for all active places.
- [ ] Legal review completed for Privacy Notice, Stepper Agreement, Vendor Agreement, and Pharmacy OTC protocol.
- **Rollback plan:** Pause new jobs via `paymentsEnabled = false`, complete or refund in-flight jobs, roll back deployment to previous tagged container image (migrations remain forward-only).
