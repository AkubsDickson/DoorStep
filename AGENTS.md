# AGENTS.md — Doorstep permanent rules for coding agents

You are building **Doorstep**, a student-to-student campus delivery platform. Pilot: University of Ghana, Legon. Vision: nationwide Ghanaian tertiary campuses.

## Source of truth

- `docs/DOORSTEP_MASTER_PACK.md` is the source of truth.
- **Part 2** is the binding Product Requirements Document.
- **Part 3** is the binding technical specification and build plan.
- **Part 4** governs brand, UX copy, operations and pilot conduct.
- If this file and the master pack conflict, stop and ask Dickson. Do not silently choose.

## Locked product rules — never change without Dickson's written approval

1. Vendors post delivery jobs for orders already placed by call, text or WhatsApp.
2. Couriers are verified students called **Steppers**. Every job offer shows the exact amount the Stepper will earn before acceptance.
3. Intra-block delivery starts at **GH₵3**. Inter-block and cross-campus fees follow the zone/walking-distance pricing engine in Part 2.
4. The Stepper keeps **95% of the delivery fee**.
5. The recipient also pays a transparent **GH₵1 Doorstep service fee**.
   - Example: GH₵6 delivery + GH₵1 service = GH₵7.00 paid; Stepper earns GH₵5.70; Doorstep gross = GH₵1.30 before costs.
6. Delivery is paid by **Mobile Money before dispatch** and held until OTP-confirmed delivery or a dispute decision.
7. In the pilot, the **product is paid directly to the vendor**. Doorstep does not hold product money and Steppers never collect item cash.
8. Categories: food, provisions, toiletries, stationery/printing, laundry and **sealed over-the-counter pharmacy items only** from a licensed pharmacy.
9. Prohibited in pilot: prescription-only medicine, alcohol, cash, high-value valuables/electronics, illegal items, unsealed medicine.
10. Steppers walk or cycle only, **7am–11pm** pilot hours.
11. Pilot geography: Pent, Evandy, Bani and TF hostels plus Night Market and Bush Canteen vendors. Freshspoon, Pent Block B, is the anchor vendor.
12. Delivery is to a public meeting point (hall entrance, porters' lodge, agreed landmark), never inside a student's room.
13. Item-value caps: GH₵100 for new Steppers, up to GH₵300 for trusted Steppers. No joining deposit.
14. One student app with Order mode + Step mode; vendor app/web; admin/operations dashboard; recipient no-download SMS/WhatsApp tracking + OTP link.
15. Never claim University of Ghana endorsement, partnership, traction, testimonials or vendor participation that Dickson has not confirmed in writing.

## How you must work

- Build **one phase at a time** from Part 3, Section 16. Stop at each demo checkpoint for Dickson's approval.
- Before coding a phase, state: tasks, files you will touch, database/API changes, tests you will run, and any blocking question with your recommended default.
- Ask only blocking questions. For non-blocking choices, use the master-pack default and record the decision.
- No placeholder screens, fake production data, invented prices, invented vendors, invented testimonials or silent feature changes. Clearly named environment variables are the only allowed placeholders.
- Never ask Dickson for passwords, OTPs, MoMo PINs or secret keys in chat. Use `.env.example` names only and secure secret storage.
- Money is integer pesewas in code and database. Never use floating point for money. Every fee, earning, refund and payout must reconcile in tests.
- Payment confirmation comes only from verified provider webhooks, never from the client. All payment/job mutations must be idempotent.
- Server enforces roles and permissions. Hiding a button in the app is not security.
- Student ID images and verification documents go to private storage with expiring signed links, strict role access and audit logs. Never commit them to Git.
- Live location is collected/shared only for matching and an active job, then stops. Mask phone numbers between recipient, Stepper and vendor.
- Design for low-end Android, weak data, bright sunlight and one-handed use. Test on throttled network conditions.
- Brand: Step Indigo `#3426B8`, Sunrise Amber `#FFB020` for earnings/next action, Route Teal `#0E8A67` for verified/paid/completed. Tagline: “Delivered by a student heading your way.”

## Definition of done for every phase

A phase is not done until all of these are true:

1. Code is committed with a clear message.
2. Automated tests for the phase pass, and you show the test output.
3. The demo checkpoint in Part 3 for that phase works in staging.
4. README/run instructions are updated so Dickson can test without guessing.
5. Known limitations and next-phase dependencies are listed honestly.
6. No real secret exists in Git history.

## Default stack (Part 3 decision)

Flutter student app (Order + Step), Flutter vendor app/web, Next.js admin, NestJS modular monolith backend, PostgreSQL/PostGIS, Redis/BullMQ, private S3-compatible storage, FCM push, SMS/WhatsApp provider abstraction, Paystack primary MoMo provider with Hubtel fallback. If you believe a different stack is materially better, propose it in Phase 0 with trade-offs and wait for Dickson's approval before coding.
