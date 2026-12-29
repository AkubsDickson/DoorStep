# App Store Readiness, Privacy Disclosures & Accessibility Hardening

## 1. App Store / Google Play Privacy Disclosures
- **Location:** Collected **only** when a verified Stepper is online for matching or on an active delivery. Never collected in the background when offline or after delivery completion (`SAF-07`).
- **Camera / Photos:** Used for Stepper student-ID/selfie verification (stored privately with 5-minute expiring signed URLs for reviewers only) and sealed-package pickup proof.
- **Notifications:** Transactional delivery status, payment, and safety alerts. Marketing requires separate opt-in.
- **Account Deletion:** Available via `POST /api/v1/me/delete-request` and in-app help/privacy route, subject to financial/dispute/tax retention duties under Ghana's Data Protection Act, 2012 (Act 843).
- **Medical / Pharmacy Disclosure:** Doorstep carries **sealed over-the-counter (OTC) pharmacy items only** from licensed pharmacies; no prescription medicine, medical advice, or health diagnosis data is collected.

## 2. Accessibility & Low-End Android Hardening Checklist
- **Tap targets:** Minimum `48px` / `48dp` across web (`--ds-tap-min`) and Flutter controls.
- **Contrast & sunlight readability:** Step Indigo (`#3426B8`) on white/Paper (`#FFF8EC`), Ink (`#171A2B`) body text, status always paired with text/icon (never colour alone).
- **Forms & keyboard:** Semantic `<form>`, `<label for>`, `autocomplete`, `inputmode="numeric"`, `:focus-visible` rings, skip links, and `aria-live` status regions.
- **Data-light / 3G resilience:** Recipient tracking page (`/track/[publicCode]`) works with zero map tiles and no app download; idempotent `Idempotency-Key` headers prevent duplicate jobs/payments/payouts on flaky campus data.
