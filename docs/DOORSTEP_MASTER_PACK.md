# DOORSTEP

## Delivered by a student heading your way

### Master Product, Technical, Design, Operations and Investor Pack

**Pilot:** University of Ghana, Legon

**Vision:** A nationwide student-to-student delivery network for Ghanaian tertiary campuses

**Prepared for:** Dickson Akubia

**Version:** 1.0 — 28 December 2026

**Status:** Approved defaults incorporated; ready for agent build planning, pilot validation and investor discussion

> Doorstep turns students' everyday campus movement into a trusted delivery network. Vendors post delivery jobs for orders already placed by call, text or WhatsApp. Verified student couriers — **Steppers** — receive a notification showing exactly what they will earn, collect a sealed package, and deliver it to a public hall/hostel meeting point. The recipient pays for delivery by Mobile Money before dispatch and confirms receipt with an OTP.

---

## How to use this document

This pack is deliberately one document with four jobs:

1. **For Dickson and investors:** Part 1 explains the opportunity; Part 4 contains the brand, operations, marketing, financial model and investor narrative.
2. **For product decisions:** Part 2 is the binding Product Requirements Document (PRD). If a feature, price or safeguard is not in Part 2, it is not in the pilot.
3. **For your coding agent:** Part 3 is the technical specification and contains a literal copy-paste master prompt. Give the agent the full Markdown file, not screenshots of selected pages.
4. **For pilot operations:** Part 4 is the playbook for recruiting vendors and Steppers, launching safely, marketing on campus and deciding whether to expand.

**Non-negotiable pilot rules**

- Intra-block delivery starts at **GH₵3**; inter-block/cross-campus fees follow the zone and walking-distance pricing engine in Part 2.
- The Stepper keeps **95% of the delivery fee** and sees the exact earning before accepting.
- The recipient also pays a transparent **GH₵1 Doorstep service fee**.
- Delivery is paid by **Mobile Money before dispatch** and held until OTP-confirmed delivery or a dispute decision.
- In the pilot, the **product is paid directly to the vendor**; Doorstep does not hold product money.
- Only **sealed over-the-counter pharmacy items** from a licensed pharmacy. No prescription-only medicine, alcohol, cash or high-value valuables.
- Steppers are **verified students**, walk or cycle, and operate **7am–11pm** in the pilot.
- Delivery is to a **public meeting point** — hall entrance, porters' lodge or agreed landmark — never inside a student's room.
- Pilot geography is narrow: **Pent, Evandy, Bani and TF hostels plus Night Market and Bush Canteen vendors**, with Freshspoon at Pent Block B as anchor vendor.
- Doorstep must not claim University of Ghana endorsement without written permission.

**Worked money example used throughout:** GH₵6 delivery + GH₵1 service fee = **GH₵7.00 paid by recipient**. Stepper earns 95% of GH₵6 = **GH₵5.70**. Doorstep gross revenue = GH₵0.30 + GH₵1.00 = **GH₵1.30 before payment, messaging, support and other costs**.

## Contents

- **Part 1 — Research, Market and Opportunity:** executive summary, UG student and movement research, personas, market sizing, competitors, differentiation and validation plan.
- **Part 2 — Product Requirements Document:** scope, roles, flows, pricing, payments, verification, item security, safeguards, ratings, notifications, admin, KPIs and acceptance criteria.
- **Part 3 — Technical Documentation and Master Build Prompt:** stack, architecture, database, APIs, matching, payments, security, testing, release and step-by-step agent build plan.
- **Part 4 — Brand, Design, Operations, Marketing, Finance and Investor Plan:** design system, screens, pilot playbook, growth, financial model, investor narrative, legal/risks, expansion and appendices.

## Document control and honesty rules

- Research facts, assumptions, illustrative financial examples and decisions are labelled as such. No traction, testimonial, partnership or university endorsement is invented.
- Movement patterns inferred from campus geography and student routines are hypotheses to validate through the primary research plan in Part 1 before scaling.
- Prices, fees, categories and safeguards in this version are the approved pilot defaults. Any change must update Parts 2, 3 and 4 together so product, code, operations and investor maths never diverge.
- Legal, tax, pharmacy, food-safety, insurance and data-protection sections are planning guidance, not legal advice. Confirm with qualified Ghanaian advisers and the relevant regulators before launch.

---


# Doorstep — Part 1: Research, Market and Opportunity

**Pilot:** University of Ghana, Legon

**Vision:** A trusted student-to-student delivery network for universities across Ghana

**Status:** Founder-approved defaults, 28 December 2026

**Note:** Doorstep is independent. Nothing here claims endorsement, partnership or permission from the University of Ghana, the SRC, any JCR, hall management or hostel operator. Any such relationship must be sought and described only in the exact terms agreed.

---

## 1. Executive summary

Doorstep turns movement students already make across campus into a safe, affordable delivery network.

A student orders food, provisions, toiletries, stationery, printing, laundry or another small everyday item from a campus vendor by call, text or WhatsApp, as students already do. The vendor confirms the order and product payment, then posts a delivery job through Doorstep in under a minute. Nearby verified student couriers — **Steppers** — receive a notification showing pickup, destination, walking distance, item type and exactly how much they will earn. A Stepper already walking that way, or free between lectures, accepts, collects the sealed package with a pickup code and photo, walks or cycles to the recipient's hall or hostel entrance, and completes delivery with the recipient's one-time code. The recipient pays the delivery charge by mobile money before dispatch; Doorstep releases the Stepper's earnings only after confirmed handover.

Approved pilot defaults:

- **Intra-block delivery:** GH₵3. Other journeys are priced by walking distance and zone, normally GH₵4–GH₵12.
- **Stepper share:** 95% of the delivery fee.
- **Doorstep revenue:** 5% of the delivery fee plus a transparent GH₵1 service fee paid by the recipient and shown before payment.
- **Product money:** paid by the student directly to the vendor in the pilot. Steppers never carry cash for the product.
- **Hours and transport:** 7:00 a.m.–11:00 p.m.; walking and bicycle only.
- **Medicine:** sealed over-the-counter items only, from a licensed pharmacy. No prescription-only medicine, controlled medicine, alcohol, cash or high-value valuables.
- **First corridor:** Pent, Evandy, Bani and TF hostels connected to Night Market and Bush Canteen vendors, with Freshspoon at Pent Block B as anchor vendor.

Doorstep is not another motorbike food-delivery company. Bolt Food, Chowdeck and Glovo are built mainly around listed restaurants, motorbike riders and citywide delivery. Doorstep addresses three realities those models serve poorly inside a university. First, many campus vendors are informal: they take phone and WhatsApp orders, rotate shifts, sell from stalls and canteens, and cannot maintain a full e-commerce menu or pay high marketplace commissions. Second, many campus deliveries are too small for a motorbike: a GH₵15–GH₵60 food pack, printed assignment, sanitary items or toiletries cannot carry a city delivery fee, yet collecting it may cost 20–40 minutes, heat or rain exposure, or a late-night walk. Third, students already move constantly between hostels, lectures, libraries, canteens and markets. A verified student already making that journey can deliver faster and more cheaply, with better knowledge of blocks, porters' lodges and hall rules than an outside rider.

The commercial case must be honest. Pure 5% on a GH₵3 delivery is GH₵0.15 and cannot fund payment processing, messaging, support or disputes. The approved model corrects that without breaking the promise to Steppers: they still keep 95% of the delivery fee, while the GH₵1 service fee gives Doorstep a visible revenue line. Even then, one campus is a proof market, not the final business. Value comes from density at Legon, repeat use, vendor services and replication across campuses.

The pilot must prove five things: vendors post jobs repeatedly without staff help; Steppers accept quickly at the stated earnings, especially on routes they already walk; recipients prepay delivery plus GH₵1 by mobile money; sealed-package, code-based handover keeps loss and disputes low; and repeat orders grow without permanent discounts.

## 2. Vision, mission and positioning

**Vision:** Every Ghanaian campus has a trusted student delivery network that brings small everyday needs to the doorstep, while students earn fairly from journeys they already make.

“Doorstep” means the practical campus doorstep — hall entrance, porters' lodge, hostel reception or block entrance — not entry into a student's room. That boundary is central to safety, privacy and hall-rule compliance.

**Mission:** save students time during lectures, study, illness and bad weather; give campus vendors delivery reach without hiring riders or rebuilding around a marketplace menu; create flexible earning opportunities that fit around lectures; keep small deliveries affordable through walking-distance pricing; build trust through verification, sealed packages, codes, ratings and fair disputes; and create a repeatable model for other Ghanaian universities.

**Positioning:** For University of Ghana students who need small items without losing study or lecture time, Doorstep brings food and everyday essentials from campus vendors to their hall or hostel entrance for a clear distance-based fee, delivered by a verified fellow student. Unlike citywide motorbike apps, Doorstep works with informal campus vendors, phone and WhatsApp orders, intra-block journeys and single-digit-cedi fees.


## 3. The problem

### 3.1 Recipients: small need, large interruption

A student's need is often small but urgent: lunch between lectures, dinner while revising, provisions, sanitary items, toiletries, printing, a charger accessory, laundry, or a sealed over-the-counter item when unwell. The item may cost less than the time needed to collect it. Collecting personally can mean crossing campus in heat, queueing, waiting for preparation and returning late or exhausted. In the evening it may involve rain, flooded paths or unwillingness to walk alone. During examinations, leaving the library breaks concentration when time is most valuable.

Alternatives each fail in some way. Walking is free in cash but expensive in time. Asking a friend depends on goodwill and timing. Vendor-arranged delivery is inconsistent and rarely offers tracking, codes or a remedy. Citywide apps suit listed restaurants and larger orders, but not a GH₵3 intra-block job or a Night Market stall taking WhatsApp orders. Informal student runners offer no verified identity, rating, sealed-package process, payment protection or dispute route. The result is lost time, missed meals, delayed essentials and vendors losing orders.

### 3.2 Vendors: demand beyond walking distance

A vendor at the Night Market, Bush Canteen or Pent may be liked yet lose orders from another block. Phone and WhatsApp orders help, but create a second problem: who delivers, how quickly, at what price, and who is responsible if the package does not arrive? A dedicated rider is too expensive for irregular small orders. Sending stall staff away slows walk-up service. An outside motorbike rider is disproportionate for a short campus journey and may not solve the final walk to the correct block.

Vendors need delivery capacity available only when an order exists, priced for short walks, easy to request without typing a menu, traceable from pickup to handover, and trusted by students.

### 3.3 Steppers: movement without income

Many students need flexible income but cannot commit to fixed shifts clashing with lectures, tutorials or examinations. They already walk predictable routes: hostel to lecture, lecture to canteen, library to hostel, hall to hall. Those journeys have unused carrying capacity. The problem is matching: the student does not know who needs delivery, the vendor does not know who is passing, and neither side has trusted payment and handover. Doorstep solves matching without requiring a motorbike, fuel, driving licence or large deposit.

### 3.4 Trust

Student-to-student delivery fails without trust. Fears include the Stepper opening, eating, swapping, delaying or losing the item; the recipient denying receipt; fake or unpaid vendor orders; refusal to pay after delivery; impersonation of a student; misuse of phone numbers or room details; unsafe meeting places; medicine mishandling; and no evidence when a dispute arises. Verification, sealed packaging, pickup and delivery codes, photographs, masked contact, public handover, value caps, ratings, strikes and earnings holds are therefore core product features, not policy decoration.

## 4. The solution

### 4.1 Core delivery loop

1. **Order as usual.** The recipient orders by call, text or WhatsApp and pays the vendor directly for the product.
2. **Vendor posts the job.** Recipient name or initials, phone, destination hall/hostel and block, item category, package size, value band, ready time and handling note.
3. **Doorstep prices the journey.** Zone and walking-distance fee plus GH₵1 service fee; recipient sees the total before payment.
4. **Recipient prepays delivery** by mobile money. A job is not dispatched as a paid Doorstep job until payment is confirmed, except under a controlled vendor-account arrangement approved by operations.
5. **Steppers are notified** if near pickup or travelling a matching route. The notification shows earnings, distance, estimated walking time, pickup and destination zones, item category and acceptance deadline.
6. **Stepper accepts.** Vendor and recipient see first name, photograph, rating, completed deliveries and estimated arrival.
7. **Sealed pickup.** Vendor seals the package and marks the job code. Stepper confirms with pickup code and, where required, a photo of the sealed package.
8. **Tracked journey.** Recipient follows status and, with permission and connectivity, live location during the active job only.
9. **Public handover** at hall entrance, porters' lodge, hostel reception or block entrance. Recipient gives the delivery code only after receiving the sealed package.
10. **Release and rating.** Correct code completes the job, releases earnings to the Stepper wallet for aggregated mobile-money payout, and prompts both sides to rate.

### 4.2 Why vendor-posted jobs first

A full marketplace would require menus, prices, photographs, stock, opening hours, product payment, refunds and substitutions from day one. The vendor-posted model starts where behaviour exists: students already message vendors; vendors know customers and products; Doorstep adds the missing delivery layer. This reduces onboarding friction and tests the hardest question first — can verified students complete small deliveries quickly, safely and repeatedly at a price recipients accept?


### 4.3 Route-based matching

Conventional dispatch asks who is closest to pickup. Doorstep also asks who is already going from pickup towards destination. A Stepper can set a route and departure window: “Pent Block B → Business School, leaving in 15 minutes” or “Night Market → Evandy, leaving now.” Matching should prioritise low detour, pickup-zone presence, rating and ability to meet the promised window. Batching two or three small same-direction jobs may be allowed where size, food temperature, destination order and time promises permit; the Stepper must see the full route and total earnings before accepting.


## 5. Why now

**Scale and dispersion.** Public reporting put main-campus enrolment at about 59,000 in 2024, up from about 23,000 in 2012, without matching traditional-hall beds. Demand and Stepper supply are both large, but geographically spread, so a disciplined corridor pilot is essential.

**Phone-first behaviour is normal.** Students already use WhatsApp, calls, mobile money and social media to find vendors and order. Doorstep attaches delivery to existing behaviour rather than teaching new ordering behaviour.

**Mobile money makes small prepayment practical.** Recipients can pay GH₵4–GH₵13 without cash; Steppers can receive aggregated earnings. Prepayment removes the damaging failure of completed delivery followed by refusal to pay the courier.

**Students understand delivery-app conventions** — notifications, estimated arrival, ratings and codes — but citywide platforms have not solved intra-campus, informal-vendor delivery.

**Students need lecture-compatible income.** Short walking jobs and route matching fit academic life better than fixed shifts, provided Steppers can pause for examinations without penalty.

**The founder has a beachhead.** Freshspoon at Pent Block B provides an anchor vendor, physical presence, knowledge of student food demand and a recruitment point. Doorstep rules must remain neutral so other vendors trust the platform.

## 6. University of Ghana research

### 6.1 Scale and accommodation spread

Graphic Online reported main-campus enrolment rising from approximately 23,000 in 2012 to about 59,000 in 2024, while the state added virtually no extra traditional-hall beds and many recent hostels were privately funded. It also reported 46,065 new students matriculated for 2024/2025 — 40,114 undergraduates and 5,951 graduates — with 3,941 fresh students securing on-campus accommodation. Those matriculation figures are not total enrolment or bed capacity, but they underline accommodation pressure and the likelihood that many students live in private hostels or off campus.

Implications: “Legon” is not an address, so the system needs hall/hostel, block and handover point; Stepper recruitment and notifications must be zone-based; pricing must reflect actual walking routes, gates and entrances rather than straight-line distance; and off-campus areas such as East, West and North Legon, Okponglo, Haatso, Atomic and Madina must be added in stages, not at launch.

### 6.2 Halls, hostels and zones

The university identifies five traditional halls: **Legon, Volta, Commonwealth, Akuafo and Mensah Sarbah**. Volta is female and Commonwealth male; Legon, Akuafo and Mensah Sarbah are mixed. Handover rules and recipient comfort therefore differ by hall, reinforcing the public-entrance default.

Beyond them are UGEL and other university residences, including Diaspora-area halls — Dr Hilla Limann, Alexander Adum Kwapong, Jean Nelson Aka and Elizabeth Frances Sey — plus Jubilee Hall, International Students Hostels, Valco and annexes. Private or formerly private hostels commonly associated with UG students include African Union Hall (Pentagon/Pent), Evandy, Bani and James Topp Nelson Yankah Hall (TF). Every pilot destination must be physically verified rather than copied from an online list.

| Zone | Demand points | Role |
|---|---|---|
| N1 Pent corridor | Pent blocks; Freshspoon, Pent Block B | Pilot anchor |
| N2 Evandy–Bani–TF | Evandy, Bani, TF, nearby hostels | Pilot corridor |
| C1 Traditional halls | Legon, Akuafo, Mensah Sarbah, Volta, Commonwealth, annexes | Expansion |
| C2 Academic core | Balme Library, Business School, lecture halls, Central Cafeteria | Daytime destinations, route spine |
| D Diaspora | Limann, Kwapong, Jean Nelson Aka, Elizabeth Sey | Expansion |
| S South campus | Jubilee, International Students Hostels, Valco | Expansion |
| M Markets/canteens | Night Market, Bush Canteen, hall canteens, shops, pharmacies, print shops | Vendor supply |
| O Off-campus edge | Okponglo, Haatso, Atomic, nearby student areas | Later phase, distance caps |

Zone boundaries must come from timed walks and actual handover points. A destination belongs to the zone of its entrance, not merely its building name.

### 6.3 Food and everyday commerce

Legon food is served by hall dining, canteens, restaurants, stalls, provision shops and markets. The university's International Students' Handbook directs students to hall dining and to the Night Market or Bush Canteen for local dishes. Reporting describes Bush Canteen as a major eatery and market with food vendors, provision shops, printing and other services. Night Market vendors operate at different times and some rotate shifts.

That structure makes menu-first marketplaces hard: a stall may sell out, change price, rotate days or prepare only after a call. Vendor-posted jobs respect that reality. The vendor owns product, price, preparation and product payment; Doorstep owns matching, delivery payment, tracking, handover evidence and delivery disputes.

Beyond cooked food, likely categories are provisions, snacks, drinks, toiletries, sanitary and personal-care items, stationery, printing and binding, laundry, phone accessories, books, gifts, documents, small parcels and sealed over-the-counter pharmacy items. The pilot begins with low-risk, sealed, easily verified items.

### 6.4 Student movement patterns — hypotheses to validate

Public sources establish scale, halls and food hubs, not minute-by-minute movement. The following are operating hypotheses from campus structure and university rhythms. They must be validated by the research plan in Section 12 before fixing incentives or delivery promises.

| Window | Hypothesised movement | Likely demand | Supply implication |
|---|---|---|---|
| 6:30–8:30 a.m. | Hostels/halls to lectures, labs, library | Breakfast, printing, forgotten items | Route jobs from hostels to academic core |
| 8:30–11:30 a.m. | Lecture-to-lecture, breaks | Snacks, drinks, stationery, documents | Short academic-core jobs |
| 11:30 a.m.–2:30 p.m. | Lunch to canteens, Night Market, Bush Canteen, halls | Cooked food, drinks, provisions | Peak posting; batching and coverage critical |
| 2:30–5:30 p.m. | Lectures, tutorials, group work, societies, sports | Snacks, printing, laundry, essentials | Flexible supply between classes |
| 5:30–8:30 p.m. | Return to halls, dinner, visiting, societies | Dinner, provisions, personal items | Market-to-residential routes |
| 8:30–11:00 p.m. | Study, hall social life, late dinner | Late food, snacks, sealed OTC items | Safety, lighting, public handover decisive |
| After 11:00 p.m. | Reduced movement; exam study may continue | Urgent needs may exist | Excluded until safety is proven |

Weekly hypotheses: weekdays are lecture-driven; Fridays add social, travel and event movement; Saturdays add laundry, shopping, religious activities and social visits; Sundays add church, rest, provisioning and Monday preparation. Semester hypotheses: arrival and orientation create needs for provisions, toiletries, printing and guidance; early teaching weeks form routines; mid-semester assignments increase printing and food between lectures; revision and examinations raise the value of time and reliability; vacations thin population unevenly; hall weeks, elections, sports and major events concentrate movement and congestion.

Heat raises recipient willingness to pay but requires fair Stepper compensation, realistic walking times and no unsafe speed. Rain raises demand while reducing supply and lengthening journeys. Doorstep needs longer quoted times, a capped rain allowance paid mainly to the Stepper, penalty-free cancellation on unsafe routes, and packaging that protects food and documents. Any rain charge must be shown before payment.

### 6.5 Route corridors and demand occasions

Manage Legon as corridors: **Pent corridor** (pilot); **market-to-hostel** (Night Market/Bush Canteen to residential zones); **academic core** (lectures, library, Business School to canteens, print shops and halls); **traditional halls**; **Diaspora**; **south campus**; and later **off-campus edge**. Each corridor needs timed walks, handover photographs, gate and porter rules, lighting notes, flood points, bicycle suitability and network quality.

Market and measure by occasion: “20 minutes between lectures”; “revising and cannot leave”; “unwell and need a sealed pharmacy item discreetly”; “raining or too hot”; “forgot something in another block”; “my favourite vendor is far”; “group study order”; “printing before class”; “cannot carry laundry or provisions”; and “late and do not want to walk alone.” These occasions prevent Doorstep being trapped in a narrow food-only category.


---

## 7. Personas and jobs to be done

Personas are planning tools to test and revise, not stereotypes. Names are illustrative.

**Ama, time-pressed recipient.** Level 300, living in a pilot-corridor hostel, ordering from two or three vendors by WhatsApp and paying by mobile money. She will pay a fair fee when busy, unwell, studying or avoiding rain, but not a motorbike fee for a small meal. Jobs: get food from her usual vendor without losing study time; receive personal items discreetly; see what happened and get a fair fix if delivery goes wrong. Doorstep must prove upfront total, reliable timing, sealed package, verified Stepper and safe handover.

**Kwame, route-earning Stepper.** Level 200, walks hostel-to-lectures daily, wants income for data, food and transport without fixed shifts. He accepts when pickup is near his route, destination will not make him late and earnings are clear. He fears fake orders, absent recipients, blame for vendor mistakes, unsafe routes and delayed payment. Jobs: earn from journeys already made; find nearby work in a free hour; be protected when vendor or recipient causes a problem. Doorstep must prove route matching, transparent earnings, prepaid delivery, waiting rules, fast aggregated payout and fair ratings.

**Efua, busy vendor.** Sells food near a market or hostel; customers order by call and WhatsApp. She cannot leave her stall at peak or employ a full-time rider. She wants orders from nearby blocks without a complex system, changing menu uploads or large commission. She fears unpaid delivery, late Steppers, cold food and blame for courier mistakes. Jobs: deliver without leaving the stall; get a verified Stepper quickly; separate product responsibility from delivery responsibility. Doorstep must prove 30-second posting, fast acceptance, sealed-package discipline, clear status and neutral vendor rules.

**Nana, porter, JCR officer or hostel staff.** Not a direct customer, but can enable or block Doorstep. Nana cares about entrance congestion, strangers in residential areas, noise, security and complaints, and must not become unpaid Doorstep support or package storage. Jobs: keep deliveries at the agreed public point; provide a clear incident contact and record. Doorstep must prove verified Steppers, no room entry, orderly handover and respect for rules. Permission must never be implied.

**Akosua, operations admin.** Monitors live jobs, supply by zone, failed acceptance, lateness, disputes, refunds and safety reports. She needs to pause a zone, contact parties through masked channels, review photos and codes, hold earnings where justified and spot patterns such as vendors posting before food is ready. Jobs: see why a job is stuck and the next action; view full dispute evidence in one place; fix weak supply before recipients lose trust.

| User | Functional job | Emotional/social job |
|---|---|---|
| Recipient | Get a small item without leaving study, lecture or hostel | Feel in control, safe and not overcharged |
| Stepper | Earn from a short walk or existing route | Feel respected and fairly paid |
| Vendor | Reach nearby blocks without hiring a rider | Grow sales without losing customers or product control |
| Porter/JCR/hostel staff | Keep entrances safe and orderly | Avoid blame and unpaid work |
| Admin | Keep jobs moving, resolve exceptions | Maintain trust across the network |

## 8. Market sizing with transparent assumptions

A large student population is not revenue. Students differ in residence, income, habits and willingness to pay. The model therefore separates population, occasions, delivery fees and Doorstep revenue, with every assumption stated for challenge and replacement by pilot data.

### 8.1 Revenue per delivery

Planning mix only:

| Journey | Share | Fee | Stepper 95% | Doorstep 5% |
|---|---:|---:|---:|---:|
| Intra-block | 20% | GH₵3.00 | GH₵2.85 | GH₵0.15 |
| Same cluster | 30% | GH₵5.00 | GH₵4.75 | GH₵0.25 |
| Adjacent zone | 35% | GH₵7.00 | GH₵6.65 | GH₵0.35 |
| Cross-campus | 15% | GH₵10.00 | GH₵9.50 | GH₵0.50 |
| **Weighted average** | **100%** | **GH₵6.05** | **GH₵5.75** | **GH₵0.30** |

With the GH₵1 service fee, Doorstep gross revenue is about **GH₵1.30 per completed delivery** before payment fees, messaging, support, incentives, refunds, guarantee costs, taxes and overheads. Average recipient delivery payment is GH₵7.05; average Stepper earning is GH₵5.75 before rain, waiting, batching or promotion adjustments. Doorstep therefore cannot buy each order with heavy discounts, pay tiny earnings job-by-job if transfer fees apply, or offer permanent free delivery. Density, repeat use, route matching and aggregated payouts are essential.

### 8.2 TAM, SAM and SOM

**TAM — theoretical Legon occasions.** Assume 59,000 main-campus students, 6 paid small-delivery occasions per student per teaching month, 8 high-residence months and GH₵1.30 Doorstep revenue per delivery. Monthly occasions are 354,000; annual occasions are 2,832,000; delivery-fee value at GH₵6.05 is about GH₵17.1 million; Doorstep gross revenue is about **GH₵3.68 million**. This is a ceiling, not a forecast: it includes students far from served zones, those who prefer walking, cannot pay, use unserved vendors or need excluded items.

**SAM — serviceable Legon market.** Assume 35% of students, or 20,650, are regularly reachable in served zones; each generates 3 suitable paid occasions monthly for 8 months. That gives 61,950 deliveries monthly and 495,600 annually, or **GH₵644,280** Doorstep gross revenue. This remains ambitious and requires broad coverage, many active vendors, peak Stepper supply and repeat behaviour.

**SOM — first-year obtainable market.** Base this on operations, not population: **60,000 completed deliveries** in year one, averaging 250 per day over 240 days, gives **GH₵78,000** gross revenue. A stretch case of 120,000 deliveries, or 500 per day, gives **GH₵156,000**. These sobering figures show Legon at current pricing is primarily a proof and density market unless volume rises sharply or revenue lines are added. Pilot value is evidence on repeat rate, acceptance time, contribution per delivery, vendor retention, Stepper earnings per hour and disputes.

Expansion arithmetic, not a promise: 10 campuses at 500 deliveries daily over 240 days would produce 1.2 million deliveries and about GH₵1.56 million gross revenue at GH₵1.30; 20 such campuses would produce about GH₵3.12 million. The investment question is whether Doorstep can replicate a low-cost campus playbook.

### 8.3 Sensitivities and investor evidence

The model is most sensitive to orders per active recipient; average fee mix; service-fee level; contribution cost per delivery; and Stepper utilisation. An extra GH₵0.50 service fee adds GH₵30,000 per 60,000 deliveries but may reduce conversion, so price tests must measure both. Payment, messaging, support, refund and incentive costs must stay well below GH₵1.30 per delivery at pilot pricing. If Steppers earn too little per hour, supply disappears; if Doorstep over-incentivises, contribution disappears. Route matching and batching must satisfy both.


## 9. Competitor analysis

Doorstep competes with platforms, emerging campus products, informal arrangements and the student's own feet. Often the strongest competitor is walking, waiting, asking a friend or skipping the purchase.

| Competitor | Strength | Weakness for small intra-campus delivery | Doorstep response |
|---|---|---|---|
| Bolt Food | Brand, restaurant choice, promotions, motorbikes | Listed vendors and city journeys; fees/access may not fit GH₵3–GH₵7 jobs or informal stalls | Informal vendors, WhatsApp orders, intra-block walks |
| Chowdeck | Food/grocery strength, student awareness, tracking | Marketplace/rider model may miss stalls, errands and block handover | Vendor-posted jobs, broader small categories, student couriers |
| Glovo | Multi-category city delivery | City economics and onboarding heavy for micro-jobs | Hyperlocal zones, route matching, single-digit fees |
| UniDash and similar | Campus focus | Coverage, trust, vendor depth and discipline vary; verify current activity | Corridor density, verification, codes, operations |
| KampusCrave | Campus ordering, multi-vendor cart, tracking in public listings | Catalogue model needs vendor maintenance; liquidity must be proven | Start with existing phone orders; catalogue later |
| RunnerX, KNUST | Peer campus couriers, mobile-money positioning | Different campus; proves concept is contested | Legon execution, route matching, trust evidence |
| Informal vendor delivery | Familiar, flexible, no download | Inconsistent, unverified, untracked, weak disputes, cash risk | Keep WhatsApp ordering; add prepayment, codes, ratings |
| Friend/roommate | Free and trusted | Timing, favour fatigue, no accountability | Affordable paid help; group fee sharing |
| Walking yourself | No fee, full control | Time, heat, rain, queues, safety, missed study | Price below value of lost time on urgent occasions |

Recheck public listings before investor use and never claim a competitor lacks a feature without current evidence. The strategic claim is specific: informal vendor posting, intra-block pricing, verified student route matching, sealed handover and hall-entrance delivery form a distinct model.


## 10. Differentiation, moat and social proof

Doorstep differentiates through informal-vendor-first onboarding; verified student-to-student trust; walking-distance economics; route matching; hall-aware public handover; and small-item breadth beyond food.

No moat exists on day one. Build it through liquidity by zone; trust history in ratings, testimonials and completed deliveries; vendor workflow embedding; timed route, lighting, gate and flood data; respectful campus relationships without false endorsement claims; a replicable launch playbook for KNUST, UCC, UPSA, Ashesi and others; and making “Stepper” a recognised, respectable campus role.

Ratings and testimonials are conversion tools. Recipient stories should show time saved, sealed delivery, safety and examination or rain occasions. Stepper stories should show real earnings ranges and lecture compatibility without guaranteeing income. Vendor stories should show extra orders, blocks reached and posting ease. Hall or hostel comments require permission. Never invent testimonials, buy ratings or publish names, photographs, halls or earnings without consent.

## 11. Risks and assumptions to test

| Assumption | Pilot test |
|---|---|
| Recipients prepay delivery plus GH₵1 | Payment conversion by fee and occasion |
| Vendors post jobs themselves | Vendor-posted share; time to post |
| Steppers accept GH₵2.85 intra-block jobs | Acceptance time by fee, distance and route match |
| Route matching raises earnings per hour | Compare matched and unmatched jobs |
| Sealed packages and codes prevent disputes | Tamper, loss, wrong-recipient and denial rates |
| Lunch/evening peaks are predictable | Jobs and acceptance by hour and day |
| Female recipients and Steppers feel safe | Survey, incidents, handover-point audit |
| Vendors do not bypass after matching | Repeat behaviour; on-platform value |
| Sealed OTC-only medicine is safe | Licensed-pharmacy audit; refusal rules |
| Contribution can be positive | Full cost per completed delivery |

## 12. Primary research validation plan

Desk research cannot prove willingness to pay, vendor posting, Stepper acceptance, safe routes or repeat use. Research must answer: ordering frequency and channels; current delivery and payment; acceptable fees by journey; occasions that trigger payment; trusted vendors; Stepper supply, earnings and routes; safety and privacy concerns; permitted handover points; actual walking times; and what makes vendors post every job through Doorstep.

**Student survey:** at least 400 completed responses, including at least 250 from the pilot corridor and nearby zones, with quotas by residence, level and gender where practical. Recruit through permitted QR points, agreed WhatsApp groups and intercepts at varied times; do not survey only Freshspoon customers. Cover frequency, vendors, channels, spend, delivery method, time lost, willingness to pay, prepayment, safety, Stepper interest, earnings, bicycle access and handover preference. Use duplicate and attention checks and analyse pilot residents separately.

**Interviews:** 24–30 semi-structured interviews — 12 recipients, 12 potential Steppers and up to 6 non-users — lasting 25–40 minutes with consent. Explore the last delivery occasion, trust fears, fee reactions, timetables, night safety, medicine privacy and ratings. Use findings to revise personas, notifications, earnings display and safety rules.

**Vendor audit and interviews:** audit at least 40 vendors around the corridor and interview at least 20 across food, provisions, printing, laundry and pharmacy. Record location, hours, channels, categories, order value, preparation time, current delivery, fees, packaging, peaks, staffing, mobile-money acceptance and posting willingness. Use results to select launch vendors and design onboarding and packaging standards.

**Footfall and route timing:** observe Pent Block B, Evandy, Bani and TF entrances, Night Market and Bush Canteen entrances and two academic-core points during morning, lunch, late afternoon and evening on at least two weekdays and one weekend day. Count direction of travel, food/package carrying, queues, bicycles and congestion. Time at least 30 core routes at normal pace, recording distance, lighting, surface, gate delays, flood or heat exposure and safe handover point.

**Stakeholder conversations:** seek hall, JCR, hostel and vendor input on handover points, access rules, congestion, package holding, incident reporting and communication permissions. Do not represent conversations as endorsement without written agreement.

**Price and concept tests:** test recipient totals of GH₵4 intra-block, GH₵8 adjacent-zone and GH₵11 cross-campus, each including the GH₵1 service fee. Confirm students understand the Stepper keeps 95% of the delivery fee. Test Stepper reactions to GH₵2.85, GH₵6.65 and GH₵9.50 with and without route matching. A price recipients accept but Steppers reject is a failed match.

| Decision | Proceed threshold | If not met |
|---|---|---|
| Willingness to pay | ≥45% of pilot-corridor respondents would pay stated total for a regular occasion, supported by interviews | Narrow occasions, revise fees or delay |
| Vendor participation | ≥12 vendors agree to pilot posting across food and non-food | Recruit more, simplify posting or change corridor |
| Stepper supply | ≥80 verified/ready Steppers with lunch and evening availability | Recruit more, adjust earnings, reduce hours/zones |
| Route feasibility | Core routes safely walkable within quoted times | Redraw zones, raise fees, extend times or exclude routes |
| Safety/handover | Public point identified for every pilot destination | Do not launch that destination |
| Prepayment | ≥60% of interested recipients accept mobile-money prepayment | Test alternatives that never expose Steppers to unpaid delivery |
| Unit economics | Plausible contribution path at GH₵1.30 gross revenue | Cut costs, change fee, add vendor revenue or delay scale |

Protect research data. Participants must know the purpose and any use of quotations or photographs. Student IDs, room details, phone numbers, health purchases and precise location need restricted access, retention limits and secure storage. Never ask students to disclose diagnoses or prescription details.

## 13. Implications for the master document

Doorstep's insight is simple: students already move, vendors already take phone orders, and small needs already interrupt study. The business connects those facts with verification, fair pricing and reliable handover. Legon offers scale, dispersed accommodation, food hubs and daily walking routes; the pilot corridor is dense enough to learn quickly and narrow enough to control quality.

## 14. Source notes

1. Graphic Online, hostel rents and UG enrolment: main-campus enrolment about 23,000 in 2012 to about 59,000 in 2024, limited traditional-hall bed growth, private hostel funding. https://www.graphic.com.gh/features/opinion/ghana-news-controlling-hostel-rents-will-it-solve-the-challenges.html
2. Graphic Online, UG matriculation: 46,065 new students in 2024/2025 and 3,941 fresh students securing on-campus accommodation. https://www.graphic.com.gh/news/general-news/ghana-news-university-of-ghana-holds-matriculation-for-46-065-students.html
3. University of Ghana, Legon campus: five traditional halls — Legon, Volta, Commonwealth, Akuafo and Mensah Sarbah. https://www.ug.edu.gh/node/92
4. University of Ghana International Students' Handbook: hall dining, Night Market and Bush Canteen for local dishes, traditional halls and private hostels including Pentagon, Bani, Evandy and TF. https://www.ipo.ug.edu.gh/sites/ipo.ug.edu.gh/files/documents/Int_Students_Handbook.pdf
5. YEN Ghana, UG hostels guide: traditional halls, UGEL residences, Pentagon, Evandy, Bani, TF and nearby areas. Secondary guide only; verify destinations physically. https://yen.com.gh/education/312154-list-popular-hostels-knust-ug-freshers-consider/
6. Modern Ghana, Behind Legon's Bush Canteen: food vendors, provision shops, printing and other services. Older reporting; audit current vendors in the field. https://www.modernghana.com/news/371311/behind-legons-bush-canteen.html
7. Founder-approved Doorstep defaults, 28 December 2026: pilot corridor, Freshspoon anchor, GH₵3 intra-block fee, 95% Stepper share, GH₵1 service fee, recipient prepayment, direct product payment, sealed OTC-only rule, walking/bicycle Steppers, 7:00 a.m.–11:00 p.m. hours.

**End of Part 1.**

---

# Doorstep — Part 2: Product Requirements Document (PRD)

**Product:** Doorstep, student-to-student campus delivery. **Pilot:** University of Ghana, Legon — Pent, Evandy, Bani and TF hostels, plus Night Market and Bush Canteen vendors. **Anchor vendor:** Freshspoon Ghana, Pent Block B. **Vision:** the trusted delivery layer for Ghanaian university campuses, then nationwide student commerce. **Approved defaults:** 28 December 2026.

Where this PRD states a number, timer, fee, cap or rule, the development agent must implement it unless a later written change supersedes it. “Must” is a launch requirement; “should” may be deferred only with a recorded product decision.

## 1. Product definition and principles

Doorstep lets a campus vendor turn an order already placed by call, text or WhatsApp into a tracked delivery job. A verified student courier, a **Stepper**, accepts the job, collects a sealed item, delivers it to a hall/hostel entrance and is paid by Mobile Money (MoMo). In the pilot the vendor keeps the customer relationship and receives product payment directly. Doorstep owns the delivery promise: verified people, transparent distance pricing, payment held until handover, chain of custody, live status, ratings and dispute resolution.

The recipient may use the Doorstep app or no app at all. Without the app, they receive an SMS/WhatsApp tracking link and delivery one-time passcode (OTP). Nobody must install an app to receive an order they placed with a vendor.

**Promise:** order from the campus vendor you already trust; a verified student near you brings it to your hall entrance, at a price shown before dispatch, and nobody is paid until you confirm receipt.

- **PP-01 Trust before growth.** No growth feature may bypass verification, payment-before-dispatch or OTP confirmation.
- **PP-02 Fit existing behaviour.** Vendor job creation must take under 30 seconds for a repeat vendor. No catalogue upload is required in the pilot.
- **PP-03 Show the money.** Stepper offers show exact earnings, distance and estimated time before acceptance. Recipients see delivery fee, service fee and total before MoMo approval. No hidden Stepper deductions.
- **PP-04 Students deliver to students.** Steppers are verified enrolled students at the campus they serve, walking or cycling. They are not presented as employees, motorbike riders or university staff.
- **PP-05 Entrance, never bedroom.** Handover occurs at an approved public point: hall entrance, porters' lodge, hostel reception or security post.
- **PP-06 Small, sealed, traceable.** Pilot items are small and sealed. Every custody change creates a timestamped record.
- **PP-07 Cheap because hyper-local.** Published zone/distance pricing, capped add-ons, no opaque surge pricing.
- **PP-08 Safety is a feature.** Masked contact, job-only location, night cut-offs, report/block, SOS and human support are core surfaces.
- **PP-09 Every failure has a next step.** No Stepper, no-show, damage, payment failure and vendor delay each have a state, timer, message and refund rule.
- **PP-10 Build for the second campus.** Campus, zones, halls, blocks, handover points, vendors, prices and hours are configuration, not hard-coded Legon strings.

## 2. Scope

### 2.1 MVP — Phase 1 pilot

Operating hours **07:00–23:00 Africa/Accra**, daily, subject to campus access and emergency suspension. New jobs stop at 22:30 if completion would pass 23:00.

- **MVP-01 Student app (Android/iOS), two modes.** *Order mode:* track deliveries, view OTP, confirm, rate, report, manage residence. *Step mode:* apply/verify, go online, set route, receive/accept offers, pickup/delivery workflow, earnings and payout. One account may hold both modes, but a student cannot accept their own job or a job from their own vendor.
- **MVP-02 Vendor app and web.** Register/verify, create jobs, send recipient payment link, monitor assignment/pickup/delivery, confirm pickup, masked messaging, history and Stepper rating. Web must work on a low-end Android browser and a counter laptop.
- **MVP-03 Recipient web tracking.** Signed expiring SMS/WhatsApp link showing vendor, category, Stepper first name/photo, status, arrival window, handover point, masked contact, rating and report actions. OTP appears only after entry of the last four digits of the recipient phone number.
- **MVP-04 Admin/operations dashboard.** Verification queues, live-job map/list, zone/handover configuration, intervention, disputes/refunds, suspension, credits, payout batches, finance export and immutable audit log.
- **MVP-05 Payments.** Recipient prepays delivery fee plus **GH₵1.00 Doorstep service fee** by MoMo. Funds are held until a release condition. Stepper earnings enter a wallet and are paid to the verified MoMo number in aggregated batches. Product money goes directly recipient→vendor and is never carried by the Stepper.
- **MVP-06 Categories.** Cooked food/drinks, bakery/yoghurt/parfait, provisions/groceries, toiletries, stationery/printing, sealed laundry, small sealed retail items and sealed over-the-counter (OTC) pharmacy items from a licensed pharmacy.
- **MVP-07 Matching.** Route- and proximity-based offers, first-accept locking, widening search waves, honest wait estimates.
- **MVP-08 Trust.** Student/vendor verification, value caps, pickup code, delivery OTP, sealed-package photo, masked contact, ratings/reviews/testimonials, tiers/badges/strikes.
- **MVP-09 Support.** Job-linked in-app, tracking-link and WhatsApp support during operating hours.

### 2.2 Phase 2 and Phase 3

**Phase 2, after pilot exit criteria:** in-app catalogues/ordering, combined product-plus-delivery checkout and vendor settlement, scheduled delivery, Doorstep Pass, tipping, vendor featured listings, referrals, same-cluster multi-vendor basket, and full Legon expansion to traditional halls, Diaspora/UGEL halls, Jubilee/International Students Hostels and approved off-campus hostels.

**Phase 3:** campus-launch tooling, ambassador/JCR programmes, university partnership dashboards, vendor API/webhooks, WhatsApp ordering, formal insurance products and other tertiary institutions. Non-campus nationwide delivery waits until the model repeats profitably on at least three campuses.

### 2.3 Explicit non-goals

- **NG-01** No prescription-only or pharmacist-consultation medicine, controlled drugs or unsealed medicine.
- **NG-02** No alcohol, tobacco/vaping products, weapons, illegal goods, live animals, hazardous/flammable items.
- **NG-03** No cash collection, cash-on-delivery, money transfer or Stepper carriage of product payment.
- **NG-04** No high-value electronics, jewellery, passports, bank cards, keys, examination scripts or irreplaceable documents.
- **NG-05** No motorbike/car delivery in the pilot.
- **NG-06** No delivery into bedrooms, bathrooms, teaching rooms, examination halls or restricted hall areas.
- **NG-07** No anonymous/shared Stepper accounts or subcontracting jobs.
- **NG-08** No public live map of Steppers/recipients.
- **NG-09** No claim of University of Ghana endorsement without written permission.
- **NG-10** No surge pricing, job bidding or Stepper-set prices.

## 3. Roles and permissions

| Role | May do | Must not do |
|---|---|---|
| Recipient | Pay, track, view OTP after phone check, masked-message Stepper, confirm, rate, dispute | See Stepper phone/ID/room; change drop-off after pickup without Operations |
| Stepper | Go online, set route, accept eligible jobs, masked-contact parties, earn/withdraw | Accept own job, exceed value cap, enter room, share account, carry prohibited items |
| Vendor owner | Create jobs, manage staff, view history/fees, rate Steppers | Mark delivered, bypass payment, see recipient payment credentials |
| Vendor staff | Create/monitor jobs for that vendor | Change business/payout details or view other vendors |
| Operations agent | Monitor/intervene, reassign, cancel, refund within limit, resolve disputes | Edit audit history; view ID images without logged reason |
| Verification reviewer | Approve/reject/request evidence | Approve own or a relative's application without second review |
| Finance admin | Ledger, payout approval, reconciliation, exports | Alter completed fees except by correcting ledger entry |
| Super admin | Configure campus/pricing/roles, emergency suspension | Delete financial/audit records or silently disable safeguards |

**FR-01** Permissions are enforced server-side on every request; hiding a button is not a control.

**FR-02** Admin ID views, refunds, suspensions, overrides and reassignments write immutable audit records: actor, time, account/job, before/after values and reason.

**FR-03** Recipient and Stepper roles may coexist. Vendor membership is separate, with separate permissions/audit.

**FR-04** Accounts are campus-scoped. A Stepper verified for Legon cannot accept another campus's jobs until verified there.

---

## 4. End-to-end flows

### 4.1 Job states

A job is in exactly one primary state. The server validates actor, current state, timers, payment and evidence for every transition.

| State | Entered when |
|---|---|
| `DRAFT` | Vendor starts job creation |
| `AWAITING_RECIPIENT_PAYMENT` | Valid job submitted; payment link sent |
| `PAYMENT_FAILED` | MoMo failed/expired; retry within window |
| `SEARCHING_STEPPER` | Payment confirmed server-side; offers sent |
| `STEPPER_ASSIGNED` | Atomic first acceptance locks job |
| `STEPPER_EN_ROUTE_PICKUP` | Stepper confirms travelling to vendor |
| `AT_PICKUP` | Arrival tap within 150m geofence or vendor confirms arrival |
| `PICKED_UP` | Pickup code verified and sealed-package photo uploaded |
| `EN_ROUTE_DROPOFF` | Custody transferred; travelling to recipient |
| `AT_DROPOFF` | Arrival at handover point; recipient notified |
| `DELIVERED` | Correct recipient OTP entered; earnings released |
| `COMPLETED` | Both ratings submitted or 24h passes with no dispute |
| `CANCELLED` | Defined cancellation succeeds |
| `DISPUTED` | Qualifying dispute freezes settlement |
| `RETURNED_TO_VENDOR` | No-show/unsafe handover; return verified at vendor |
| `EXPIRED_NO_STEPPER` | Search limit reached; refund/retry offered |

**FR-05** Reject invalid transitions, including a second acceptance or `SEARCHING_STEPPER → DELIVERED`.

**FR-06** Store actor, timestamp, app version, relevant location event and a human-readable timeline entry per transition.

**FR-07** Timers survive app closure and server deployment. No paid job may sit without a next automatic action or Operations task.

### 4.2 Vendor posts a job

**FR-08** Required fields: recipient first name and Ghana mobile number; campus, residence, block and approved handover point; category and short description; declared value band (GH₵0–50, 51–100, 101–200, 201–300; above GH₵300 rejected); size/weight band (Small ≤2kg, Medium >2–5kg, Large >5–10kg; above 10kg or 45×35×35cm rejected); ready time (now/+10/+20/+30 minutes); product-payment confirmation; sealed/prohibited-item declaration. Room number is optional, private, never shown to the Stepper, and used only by Operations for no-show/dispute.

The vendor must tick: “Recipient has paid me for the product, or I accept product-payment risk outside Doorstep. The Stepper will not collect product money.”

**FR-09** Before submission, show pickup/drop-off points, walking distance/band, delivery fee, GH₵1.00 service fee, recipient total, Stepper earnings and arrival window. Vendor cannot edit price.

**FR-10** Validate phone, handover point, hours, category, vendor standing and duplicates. Same vendor + recipient phone + similar amount within 10 minutes triggers a duplicate warning requiring explicit confirmation.

**FR-11** Send recipient SMS and, where permitted, WhatsApp: vendor, category, total, payment link, handover point and expiry. Never include room number or full order details.

**FR-12** Vendor sees payment/assignment status live and must not hand the item to anyone before `AT_PICKUP` pickup-code verification.

### 4.3 Recipient pays and confirms

**FR-13** Payment page shows vendor, category, pickup cluster, drop-off point, delivery fee, service fee, total, arrival window after payment, cancellation rule and that product payment is separate.

**FR-14** Pay by MTN MoMo, Telecel Cash or AirtelTigo Money via approved provider. Recipient enters MoMo PIN only in the provider/network flow; Doorstep never requests/stores it.

**FR-15** Payment window is 10 minutes, with retries after failure. Vendor may extend once by 10 minutes. After expiry the job cancels with no charge.

**FR-16** Dispatch begins only on server-side payment confirmation, never a screenshot or assertion.

**FR-17** After payment, recipient receives tracking and a unique 4-digit delivery OTP, rate-limited to five wrong attempts and expiring at completion/cancellation. Instruction: “Give this code to the Stepper only when your sealed item is in your hand.” Doorstep never sends the OTP to the Stepper.

### 4.4 Matching and acceptance

**FR-18** Eligible Steppers are verified, unsuspended, online, in/near the pilot geofence, below active-job and value caps, not recipient/vendor, and not blocked by a party.

**FR-19** Ranking considers route compatibility, distance to pickup, pickup delay, active jobs, completion rate, rating and fairness rotation. Sensitive attributes are not matching inputs, except a legally reviewed, explicit night-safety preference.

**FR-20** Offer waves: Wave 1, best 5 within 600m of pickup or on compatible route; after 45 seconds, Wave 2, next 10 within 1.2km; after 60 more seconds, Wave 3, all eligible pilot Steppers. Declining/ignoring has no penalty.

**FR-21** Offer card shows vendor/pickup point, drop-off residence/block/point, category, size, value band, route distance, estimated total time, exact earnings, add-ons included, ready time and batching eligibility. Recipient full name/phone/room are hidden before acceptance; afterwards only first name and masked contact.

**FR-22** First valid acceptance atomically locks the job; other cards show “Taken”. Active-job limit: one during first 10 completions; up to two batched thereafter if Section 5.6 allows; three only for Trusted tier if Operations enables it.

**FR-23** No acceptance in 8 minutes: recipient/vendor may search 8 more minutes, change ready time, or cancel for full refund. At 16 minutes, job expires and full refund starts automatically. Operations is alerted at minute 5.

**FR-24** Stepper taps “I'm on my way” within 2 minutes and arrives by estimated pickup time +5 minutes. No check-in response within 3 further minutes permits reassignment at no recipient cost and a reliability strike if unjustified.

### 4.5 Pickup and custody

**FR-25** Vendor shows/reads a job-specific 4-digit pickup code, distinct from delivery OTP. Stepper enters it; attempts are rate-limited.

**FR-26** Stepper uploads a clear photo of the sealed package and seal/job label, avoiding faces and room interiors. Images compress for low bandwidth; upload retry must not lose code verification for 10 minutes.

**FR-27** Vendor confirms handover in app/web or by SMS reply. If unavailable, code + photo + pickup location suffices for `PICKED_UP`, subject to audit.

**FR-28** On pickup, recipient receives Stepper first name/photo/rating, arrival window and handover reminder. Vendor/recipient can no longer cancel or change drop-off except through Operations for safety/genuine error.

### 4.6 Delivery and completion

**FR-29** Stepper taps “I've arrived” at the handover point. Recipient is notified by push/SMS/WhatsApp to come out and give OTP only after receiving the sealed item.

**FR-30** Stepper waits 5 minutes, sends a reminder at minute 2 and may masked-call at minute 3. Both parties see the wait timer.

**FR-31** Correct OTP in the recipient's presence marks `DELIVERED`, releases earnings to wallet, stops location sharing, opens ratings and sends receipts.

**FR-32** Dead-phone/no-OTP fallback requires vendor identity check plus Operations override after speaking to both parties or verifying a signed handover-note photo. Overrides are audited and must stay below 2% of completions.

**FR-33** Never mark delivered without OTP/override, leave food/medicine unattended, hand to a friend/roommate unless recipient authorised that named person in app/link, or demand extra cash. Each is a serious strike.

### 4.7 Ratings, reviews, testimonials

**FR-34** Recipient rates Stepper 1–5 with tags (fast, polite, careful, good communication, late, rude, item damaged). Vendor rates pickup punctuality/professionalism. Stepper rates readiness, wait and conduct. Ratings stay blind until both submit or 24h passes.

**FR-35** Optional review ≤280 characters, moderated for abuse/personal data before publication. Marketing testimonial use requires separate explicit, withdrawable consent; a rating is not consent.

**FR-36** Public Stepper profile: first name, photo, campus, residence cluster, tier badge, completed deliveries, rating, on-time rate, up to five consented testimonials. Never phone, ID, room or earnings.

### 4.8 Cancellation, no-show, damage, missing item

- **FR-37 Before payment:** free cancellation, no charge.
- **FR-38 After payment, before acceptance:** full delivery/service refund.
- **FR-39 After acceptance, before pickup:** if Stepper travelled toward pickup, they receive GH₵1.50 inconvenience from the delivery fee. Recipient is refunded the delivery remainder; service fee is retained only where dispatch occurred and Doorstep/vendor did not cause cancellation. Vendor-caused cancellation credits recipient service fee and may be charged to vendor under agreement.
- **FR-40 Stepper cancellation:** before pickup, job returns to priority search at no extra recipient cost. After pickup, only for safety/illness/accident/Operations instruction; item returns to vendor or transfers to another verified Stepper under Operations with new custody record.
- **FR-41 Recipient no-show:** after 5-minute wait, reminder, masked call and Operations notification, Stepper returns item to vendor. Full delivery/service fee is charged; Stepper earns 95% of delivery fee. Second attempt needs a new paid job.
- **FR-42 Vendor not ready:** item unavailable 10 minutes after stated ready time lets Stepper leave with GH₵1.50 wait payment funded by Doorstep and recovered from vendor under terms. Recipient may await reassignment or cancel with full refund.
- **FR-43 Damaged/opened/wrong item:** recipient refuses OTP, photographs package if safe and disputes within 2 hours. Stepper must not argue or demand OTP.
- **FR-44 Missing/late after pickup:** prompts at latest ETA +10 minutes; at +20 minutes without credible update, Operations calls both parties, freezes earnings and may suspend Stepper pending review. Undelivered jobs refund delivery/service fees; product compensation follows Section 9.
- **FR-45 Refunds** go to the original MoMo number, initiated within one business day of approval, with amount retained/reason and reference shown. Provider posting time is explained separately. Credits instead of refund require recipient consent, except promotional credits.

---

## 5. Pricing engine

### 5.1 Rules and formula

**PR-01** Server calculates price from pickup/drop-off handover coordinates, pedestrian route distance, same-block flag, size/weight, category, ready time, rain mode, late flag and pricing-configuration version. Clients display the server quote only.

**PR-02** Distance is walking-route distance, not straight-line. If routing is unavailable, use an Operations-maintained zone matrix from physically walked pilot routes. Store distance, band, version and add-ons with the quote.

**PR-03** `Recipient total = Delivery fee + GH₵1.00 service fee.` Delivery fee includes base plus approved add-ons. Stepper earns **95% of delivery fee**; Doorstep retains **5% plus GH₵1.00**, before provider/SMS/support/refund costs.

**PR-04** Round Stepper earnings to nearest pesewa, half-pesewa up in Stepper's favour. Doorstep delivery share is the remainder, so shares sum exactly to delivery fee.

**PR-05** Promotions are separate discount lines funded by Doorstep/vendor. They must not reduce Stepper earnings; default is earnings on the undiscounted delivery fee.

### 5.2 Distance bands

| Band | Condition | Base fee |
|---|---|---:|
| A | Same named block | GH₵3.00 |
| B | Different block, ≤400m | GH₵4.00 |
| C | 401–800m | GH₵5.00 |
| D | 801–1,200m | GH₵6.00 |
| E | 1,201–1,800m | GH₵8.00 |
| F | 1,801–2,500m | GH₵10.00 |
| G | 2,501–3,500m | GH₵12.00 |
| H | >3,500m | Not in pilot; Operations manual quote ≤GH₵15.00 for approved pair only |

Same-block applies only where Operations configured both points as one block. Pent Block B→Pent Block B entrance is Band A; Pent B→Pent A is priced by route.

### 5.3 Add-ons and caps

| Condition | Add-on |
|---|---:|
| Small ≤2kg, one sealed bag/box | GH₵0.00 |
| Medium >2–5kg or two bags | GH₵2.00 |
| Large >5–10kg within size limit | GH₵4.00 |
| Fragile/upright liquid, sealed and declared | GH₵1.00 |
| Rain mode active | GH₵1.50 |
| Pickup 21:00–22:59 | GH₵1.00 |
| >10kg, oversize, unsealed liquid, unsafe to carry | Reject |

**PR-06** Vendor declares size/weight. At pickup, Stepper may dispute with a photo. Any increase needs recipient approval/payment or vendor payment before custody, or vendor-error cancellation. Never cash to Stepper.

**PR-07** Rain mode is activated by Operations from observed rain/reliable alert, shown before payment, included in earnings and auto-expires after 60 minutes unless renewed with reason.

**PR-08** Rain + late + fragile add-ons cap at GH₵3.00. Total pilot delivery fee caps at GH₵18.00. Above cap: reject/split by default; exception needs Operations approval and recipient confirmation before payment.

**PR-09** No demand surge. Excess demand is handled by queueing, honest waits, ready-time staggering and Doorstep-funded Stepper incentives.

### 5.4 Worked examples

1. **Intra-block:** Freshspoon Pent B→Pent B entrance, Band A GH₵3.00. Recipient pays GH₵3.00+GH₵1.00=**GH₵4.00**. Stepper: 95%×GH₵3.00=**GH₵2.85**. Doorstep: GH₵0.15+GH₵1.00=**GH₵1.15**.
2. **Adjacent hostel:** Night Market→Evandy, 720m, Band C GH₵5.00. Recipient **GH₵6.00**; Stepper **GH₵4.75**; Doorstep GH₵0.25+GH₵1.00=**GH₵1.25**.
3. **Rain:** Bush Canteen→TF, 1,650m, Band E GH₵8.00+rain GH₵1.50=GH₵9.50. Recipient **GH₵10.50**. Stepper 95%×GH₵9.50=GH₵9.025→**GH₵9.03**. Doorstep delivery share GH₵0.47+GH₵1.00=**GH₵1.47**.
4. **Medium + late:** Pent→Bani, 950m, Band D GH₵6.00+medium GH₵2.00+late GH₵1.00=GH₵9.00. Recipient **GH₵10.00**; Stepper **GH₵8.55**; Doorstep **GH₵1.45**.
5. **Cancellation:** Recipient paid GH₵6.00 (GH₵5.00 delivery+GH₵1.00 service). Stepper travelled, recipient cancels before pickup. Stepper gets GH₵1.50; service fee retained; recipient refund GH₵6.00−GH₵1.50−GH₵1.00=**GH₵3.50**. Ledger shows each line.

### 5.5 Batching and route matching

**PR-10** Steppers may set current area, destination, departure window and walking/bicycle mode. Offers may target jobs on that route with detour ≤300m or 5 minutes, whichever is smaller, unless a larger detour is shown and accepted.

**PR-11** Batch only if items are sealed; combined weight ≤8kg walking/≤12kg bicycle with suitable bag; pickups within 400m or second pickup lies en route; drop-offs share cluster/route; hot food reaches recipient within 35 minutes of pickup; recipients see revised arrival windows before second acceptance. Pharmacy items travel in a separate sealed pouch, never loose with food.

**PR-12** Pilot recipients pay standard price per job; Stepper earns 95% of each delivery fee. No batching discount. Server blocks batches breaching time, weight, value or wait rules and warns if job one would become late.

## 6. Payments, escrow, wallet and payouts

**PAY-01** Maintain a ledger per job: recipient payment, provider fee, delivery fee, service fee, Stepper earnings, Doorstep revenue, refund/credit, inconvenience/wait payment, guarantee contribution and payout. Wallet balance must be derivable from ledger entries, never manually editable.

**PAY-02** “Held/escrow” means collected before dispatch and held in Doorstep's provider/settlement account under its terms until release. Do not call funds bank escrow, trust funds or insured deposits without legal confirmation.

**PAY-03** Release on correct OTP, verified Operations override, verified no-show return, cancellation allocation or dispute decision. Earnings enter available wallet at release, subject to hold if a qualifying dispute opens within 2 hours.

**PAY-04** Provider collection/payout fees, SMS/WhatsApp and support are Doorstep costs in the pilot, not deducted from the 95% or added after quote. Finance must model them against 5%+GH₵1.00; any change is a notified pricing change, not a silent deduction.

**PAY-05** Wallet shows available balance, pending active/disputed earnings, today/week totals, payout history and masked verified MoMo number. Manual payout from GH₵10.00 available. Automatic batch daily 20:00 for balances ≥GH₵20.00 and every Monday for any positive balance.

**PAY-06** Payout only to the MoMo number/name verified at onboarding or re-verified after change. Number change needs OTP, name match, 24-hour cooling period and Operations notice. No payout to another person's number.

**PAY-07** Payout states: `QUEUED`, `SENT`, `CONFIRMED`, `FAILED`, with reference/provider reference/failure reason. Failure returns funds to available balance and notifies Stepper. Do not mark success on submission alone where confirmation exists.

**PAY-08** No joining, uniform or bag deposit in the pilot. Issued bag/vest/ID is recorded; loss/damage rules sit in the Stepper agreement and must not create unlawful deductions. Earnings holds require documented dispute/fraud/legal basis, notice and review deadline.

**PAY-09** Vendors pay no product commission in the pilot and must not add an undisclosed Doorstep charge. Vendor-funded free delivery is recorded as a promotion liability. Vendor-caused wait/credit costs appear on a vendor statement and are invoiced/offset only as the signed agreement permits.

**PAY-10** Refunds only to original payment number/method. Different-number exceptions need Finance approval, identity verification and documented fraud/safety reason. Duplicate provider payments and payments after expiry auto-refund after reconciliation; no Stepper is dispatched.

## 7. Verification and KYC

### 7.1 Steppers

**VER-01** Collect legal name, date of birth, OTP-verified phone, campus, programme/level, student ID number, ID front/back photos, live selfie, residence/block, MoMo number/registered name, emergency contact, transport mode, and agreement/safeguarding/privacy acceptance.

**VER-02** Must be 18+ and enrolled at the pilot campus. Under-18 applicants are rejected pending specific legal/safeguarding review.

**VER-03** Check ID legibility/validity, name consistency across ID/application/MoMo, selfie-to-ID match, duplicates by phone/student ID/MoMo/device, residence plausibility and blocklist. Request Ghana Card only if student ID is insufficient or for higher tiers, with reason explained.

**VER-04** Outcomes: `APPROVED`, `REJECTED` with reason category, or `MORE_EVIDENCE_REQUIRED` with specific request and 7-day window. Pilot review target: 24 hours, status visible in app.

**VER-05** Approval lasts to academic-year/ID expiry, whichever is shorter. Re-verify annually, after name/MoMo change, serious incident or credible evidence of non-enrolment. Expired verification blocks going online.

**VER-06** Before first job, complete 20-minute training/quiz: sealed handling, OTP, entrance rule, prohibited items, food hygiene, medicine, harassment, night safety, accidents, cash/room-entry requests. Pass mark 80%, retakes allowed, completion recorded.

### 7.2 Vendors and recipients

**VER-07** Vendor provides trading name, owner/manager name/phone, pickup pin/handover point, shop/stall photo, categories, hours, product-payment MoMo details where shown, and sealed-packaging/ready-time/prohibited-item agreement.

**VER-08** Food vendors provide applicable hygiene/medical certificate, registration or market/association permit. If an informal vendor lacks a document, Operations records the gap, inspects packaging/handling basics and may approve probation with lower limits. Never claim certification that does not exist.

**VER-09** Pharmacy vendors need valid Pharmacy Council premises licence and superintendent pharmacist details, and must hand over sealed OTC items only. Licence expiry disables pharmacy job creation automatically.

**VER-10** Vendor staff are owner-invited, OTP-verified and vendor-scoped. Owners deactivate leavers; quarterly access review prompt required.

**VER-11** App recipients verify phone and give first name/campus/residence. Student-ID verification is optional in pilot, required for credits, Phase 2 Pass or compensation above GH₵100. Link recipients verify by phone possession plus last-four check.

**VER-12** Collect minimum data, explain purpose/retention plainly and comply with Ghana's Data Protection Act, 2012 (Act 843). ID images are encrypted, access-logged, never shown to other parties and retained only under the published schedule.

## 8. Item security, safeguards and safety

**SAF-01** Custody chain: vendor seals → job created → Stepper accepts → arrives → pickup code → package photo → vendor handover → travel → drop-off arrival → recipient inspects seal → OTP → delivered. Each event is timestamped; pickup/drop-off record geofence result.

**SAF-02** Vendors seal bags/boxes with tamper-evident sticker/tape. Doorstep supplies numbered pilot seal stickers where feasible; seal number may be recorded and checked. Hot, cold and pharmacy items are separated against leakage/contamination.

**SAF-03** Stepper must refuse custody of open, leaking, unsealed, materially misdescribed, overweight or suspected prohibited packages. Pre-custody refusal is unpenalised; photograph if safe, select reason, Operations/vendor resolve, recipient refunded if vendor packaging prevents delivery.

**SAF-04** Value caps by tier: New GH₵100, Verified GH₵200, Trusted GH₵300. Jobs above cap are never offered. False low declaration is a vendor violation and caps compensation at declared band.

**SAF-05** Handover points are public, lit and Operations-approved. After 21:00, only points assessed as lit and staffed/regularly populated. Unsafe points can be suspended instantly and active jobs rerouted.

**SAF-06** Numbers are masked via in-app chat/call relay. Personal numbers never appear in job screens, receipts, ratings or other-party transcripts. Chat is job-scoped and closes 24h after completion unless disputed.

**SAF-07** Live location is shared only from acceptance to delivery/cancellation, only with job parties/Operations. Recipient sees progress/arrival window, with exact approach tracking only near arrival. Location history retained 90 days, then deleted/aggregated unless incident requires longer.

**SAF-08** Report, Block and SOS appear on every active job. SOS alerts Operations with job/location/contact options and states it does not replace emergency services. Harassment, threats, discrimination, room-entry/personal-number/social-media requests and cash demands are reportable in two taps.

**SAF-09** Steppers may refuse/abandon for genuine safety without automatic penalty: move to a safe public place, notify Operations if possible, preserve item if safe. Operations directs return/transfer/escalation.

**SAF-10** Bicycle Steppers obey campus traffic rules, use lights after dark and carry nothing impairing control. After an accident: stop, seek help, notify Operations, do not continue until cleared.

**SAF-11** Fraud controls: one account per student ID/phone/MoMo, velocity/device checks, collusion/fake-job detection, OTP/code limits, photo-reuse and GPS-spoof signals, rating-manipulation detection and manual review. No permanent ban by algorithm alone without human review, except immediate safety suspension.

**SAF-12** Prohibited conduct includes vendors moving prohibited goods/harvesting numbers/faking ratings; recipients false-location/no-show abuse/harassment; Steppers soliciting off-platform cash, accepting without intent to complete, or asking recipients to cancel and pay directly.

---

## 9. Trust tiers, strikes, disputes and support

### 9.1 Stepper tiers and badges

| Tier | Entry rule | Privileges/limits |
|---|---|---|
| Probationary | Approved/trained; first 10 completions | One active job; max value GH₵100; no batching |
| Verified | ≥10 completions, rating ≥4.5, completion ≥90%, no serious strike | Up to 2 batched jobs; max GH₵200 |
| Trusted | ≥50 completions, rating ≥4.7, completion ≥95%, on-time ≥90%, no serious strike in 90 days | Priority offers; up to 3 batched if enabled; max GH₵300 |
| Restricted | Rating <4.2, completion <85%, repeated lateness/cancellation or unresolved complaint | Fewer offers, retraining, one job, max GH₵50, no night jobs until review |
| Suspended | Serious safety/fraud allegation or repeated violations | Cannot go online pending review/outcome |

**TRU-01** Recalculate tiers nightly and after serious incidents. Steppers see tier, metrics, next-tier requirements, strikes and appeal route. No secret unappealable score.

**TRU-02** Badges: Verified Student, 50/100 Deliveries, On-Time Star, Careful Carrier, voluntary Night Owl, Hall Hero. Published earning rules; removed when metrics fall or serious strike occurs.

**TRU-03** Minor strikes: late pickup/delivery without update, poor communication, false arrival tap, avoidable cancellation. Three in 30 days → Restricted plus retraining.

**TRU-04** Serious strikes: cash demand, delivered-without-OTP, unauthorised handover, tampering, harassment/discrimination, knowingly carrying prohibited item, account sharing, GPS/OTP fraud, substantiated theft. One suspends pending review; substantiated theft/harassment/fraud means permanent removal and referral where appropriate.

**TRU-05** Vendor/recipient enforcement mirrors this: warning, restriction, suspension, removal. Repeated vendor misdeclaration/delay/poor packaging loses priority. Recipient: two no-shows/30 days requires app verification; three suspends ordering 14 days.

### 9.2 Support and dispute decisions

**SUP-01** Support via app, tracking link and published WhatsApp number, 07:00–23:00. Tickets link to job timeline, payment, masked parties, photos and messages.

**SUP-02** Pilot response targets: safety/SOS human response 5 minutes; active stuck job/payment-no-Stepper 10 minutes; damaged/missing 30 minutes; general/payout 4 operating hours. Outside hours, show emergency guidance and queue for 07:00.

**SUP-03** Categories: not received, damaged/opened, wrong/missing item, late, no-show, vendor not ready, conduct, payment/refund, medicine concern, safety. Evidence: timeline, pickup photo/seal, description, messages, call metadata, location, OTP attempts, history and statements. Rating alone never decides.

**SUP-04** Standard outcomes:
- Doorstep/Stepper non-delivery: full delivery/service refund; Stepper earns nothing; product compensation to declared value where Stepper custody and loss/damage are proved, subject to SUP-06.
- Vendor wrong/damaged/poorly packaged item with proper Stepper custody: vendor refunds/replaces product; Doorstep refunds/credits delivery/service and recovers from vendor where agreed; Stepper earns for proper attempt.
- Recipient no-show/wrong point: Stepper earns; no delivery refund; product is vendor/recipient responsibility.
- Doorstep/Stepper lateness >20 minutes beyond promised window: 50% delivery-fee recipient credit. No undisclosed Stepper pay cut; wilful/repeated lateness earns a strike.
- Medicine concern: direct recipient to supplying pharmacist/health professional, urgent vendor/Operations review, refund delivery where wrong/unsealed item supplied. Doorstep gives no medical advice.
**SUP-05** Decisions state facts, rule, amount, payer, refund reference and appeal route. Appeal reviewed by a different person within 3 business days. Tickets with unresolved refund/safety/missing item cannot close without supervisor reason.

**SUP-06** Allocate GH₵0.10 per completed job from service fee to a guarantee-pool ledger for substantiated loss/damage where responsible party cannot immediately compensate. It is an operational reserve, not insurance, and must not be marketed as insurance. Pool payment needs Operations-manager approval and does not erase liability/strike.

## 10. Notifications matrix

**NOT-01** Push is primary for app users; SMS is fallback for payment, OTP-link, assignment failure, arrival, no-show and refund events; WhatsApp is used where number/consent/template rules permit. In-app inbox retains every notice. Marketing notifications require separate opt-in and never share a transactional template.

| Event | Recipient | Stepper | Vendor |
|---|---|---|---|
| Job created | SMS/WhatsApp payment link | — | In-app confirmation |
| Payment failed/expiring | SMS + payment page | — | Push/web + SMS if expiring |
| Payment confirmed/searching | Push/SMS tracking | Offers by push | Push/web |
| Stepper assigned | Push/SMS: first name, ETA | Job locked, pickup route | Push/web: Stepper first name/photo |
| Stepper at pickup | Push | Pickup-code prompt | Push/web: verify code/seal |
| Picked up | Push/SMS ETA + handover reminder | Drop-off route | Push/web |
| Stepper at drop-off | Push/SMS/WhatsApp: come out, OTP reminder | Wait timer | — |
| Delivered | Receipt + rating | Earnings released + rating | Completion + rating |
| No Stepper/cancellation/refund | Push/SMS with choice/reference | Offer withdrawn/reassignment | Push/SMS with next step |
| Dispute opened/decided | Push/SMS/email if provided | Push + evidence request | Push/web + evidence request |
| Payout sent/failed | — | Push/SMS with reference/action | — |
| Safety/SOS | Operations alert; parties as appropriate | Operations contact | Operations contact |

**NOT-02** Every transactional message includes job short code, amount where relevant, next action and expiry/deadline. No message includes room number, full phone number, ID data or medicine name. Pharmacy messages say “sealed pharmacy item” only.

**NOT-03** Respect quiet preferences for marketing only. Active-job safety, payment and arrival notices cannot be muted by marketing opt-out. Failed push triggers SMS for critical events.

## 11. Admin operations

**ADM-01** Live operations view lists jobs by state, age, cluster, vendor, Stepper, payment status and risk flags, with map pins for pickup/drop-off and active Stepper location. Filters: unassigned >3 minutes, pickup overdue, drop-off wait, disputed, SOS, payment mismatch.

**ADM-02** Authorised actions: message/call parties through masked channels, extend search, reassign before pickup, approve drop-off change, cancel under rule, refund/credit within limit, freeze earnings, suspend/reactivate, suspend handover point/vendor/category, activate rain mode, and create incident. Each requires reason and writes audit.

**ADM-03** Verification queues show evidence side-by-side, duplicate warnings, checklist, decision reasons and reviewer SLA. Identity images open in a watermarked viewer, auto-close after 5 minutes and log access.

**ADM-04** Configuration manages campuses, zones, residences/blocks, handover points, route matrix, pricing version, categories, hours, caps, add-ons and notification templates. Price changes are versioned, scheduled and never alter an already quoted/paid job.

**ADM-05** Finance view reconciles provider collections, ledger revenue, refunds, Stepper liabilities, payout batches, vendor statements, guarantee pool and unmatched payments. Daily exception report must be cleared or assigned before next payout batch.

## 12. Analytics and KPIs

**ANA-01** Instrument every funnel/state transition with campus, cluster, vendor, category, distance band, price components, timestamps, offer wave, acceptance, cancellation/dispute reason and app version. Do not put medicine names, room numbers or ID data in analytics events.

**ANA-02** Pilot dashboard, daily/weekly: jobs created, payment conversion, paid jobs, assignment rate/time, pickup/delivery time, completion rate, repeat recipient/vendor rate, active Steppers, Stepper earnings/hour online and per job, recipient total by band, Doorstep revenue/job, provider/SMS cost/job, refund/dispute/damage/no-show rates, rating distribution, support response/resolution, payout failure rate and safety incidents.

**ANA-03** Pilot success targets for expansion decision: ≥95% paid jobs assigned within 8 minutes; ≥92% completion; median assignment ≤90 seconds; median pickup-to-delivery within quoted window ≥90%; dispute rate <3%; damage/missing <1%; recipient rating ≥4.6; vendor repeat use ≥60% weekly; Stepper median earnings at least GH₵12/hour of active delivery time; positive contribution after provider/SMS/refund/guarantee costs before fixed salaries. Misses require a written fix-or-stop decision, not silent expansion.

**ANA-04** Cohort views by residence cluster, vendor, hour, category and distance band must identify where demand, supply, lateness and losses concentrate. Investor reporting uses the same definitions as the dashboard; no separate spreadsheet definition.

## 13. Acceptance criteria

- **AC-01 Vendor speed:** Given a verified repeat vendor, when they enter recipient, residence, category, value, size and ready time, then quote and payment link are produced in under 30 seconds of vendor interaction on a mid-range Android phone.
- **AC-02 Price correctness:** Given Band A same-block job, then recipient total is GH₵4.00, Stepper earnings GH₵2.85 and Doorstep retention GH₵1.15. Given Example 3 rain job, totals are GH₵10.50/GH₵9.03/GH₵1.47 respectively.
- **AC-03 No payment, no dispatch:** Given unpaid/failed/expired payment, then no Stepper offer is sent and vendor cannot trigger pickup.
- **AC-04 Atomic acceptance:** Given two Steppers accept simultaneously, then exactly one is assigned and the other sees “Taken”; only one earnings liability exists.
- **AC-05 Custody:** Given wrong pickup code or missing package photo, then job cannot enter `PICKED_UP`. Given correct code/photo, recipient receives pickup notice and vendor cancellation is blocked.
- **AC-06 OTP:** Given wrong OTP, then job stays `AT_DROPOFF`, attempts decrement and earnings remain held. Given correct OTP, job becomes `DELIVERED`, location sharing stops and earnings enter wallet.
- **AC-07 No-app recipient:** Given SMS link, when recipient enters correct last four digits, then tracking/OTP display; with wrong digits, OTP remains hidden and attempts are limited.
- **AC-08 Value cap:** Given GH₵250 declared item, then New/Verified Steppers receive no offer and only Trusted Steppers may accept.
- **AC-09 No-show:** Given arrival, reminder, call and 5-minute wait with no recipient, then return flow opens, Stepper earns 95% on verified vendor return and recipient receives no delivery refund.
- **AC-10 Refund:** Given paid job with no Stepper at 16 minutes, then full refund initiates automatically with reference and no manual ticket required.
- **AC-11 Privacy:** Given any job screen/message/receipt, then no party sees another party's full phone, room, student ID or medicine name; location access ends at delivery/cancellation.
- **AC-12 Payout:** Given available balance ≥GH₵10.00 and verified MoMo, when Stepper requests payout, then one payout record is created, duplicate taps do not duplicate payment, and failure returns balance with notice.
- **AC-13 Admin audit:** Given refund, suspension, override or ID view, then immutable audit record exists with actor/reason/before-after values.
- **AC-14 Offline resilience:** Given Stepper loses data after pickup, then job, handover point, masked-contact options and OTP entry remain available from cached job data and sync when connectivity returns without duplicating delivery.

## 14. Edge cases

**EDGE-01 Wrong recipient number:** Vendor may correct before payment. After payment, Operations verifies payer/recipient identity before changing number/OTP; original OTP is invalidated.

**EDGE-02 Recipient orders to another hall:** Before pickup, vendor/recipient may change handover point with repricing and difference paid/refunded. After pickup, Operations only.

**EDGE-03 Vendor closes early/item sold out:** Cancel before acceptance with full refund; after Stepper travel, vendor bears inconvenience/wait cost under agreement.

**EDGE-04 Stepper phone dies after pickup:** Recipient/vendor contact Operations; Operations uses last location, vendor/recipient statements and Stepper check-in from any phone. Earnings freeze until custody is proved. Repeated dead-phone jobs trigger Restricted review.

**EDGE-05 Rain/flooding/campus closure:** Operations may pause new jobs, extend ETAs, suspend unsafe points and refund undelivered paid jobs. Steppers already carrying items go to nearest safe approved point.

**EDGE-06 Duplicate payment/job:** Duplicate payment auto-refunds. Duplicate job warning and vendor confirmation are logged; if both dispatch, recipient may cancel the duplicate before pickup for full refund.

**EDGE-07 Recipient refuses item at handover:** If seal intact and item as described, delivery is attempted; recipient may still dispute product with vendor, but Stepper earns on OTP or verified return. If seal broken/wrong, FR-43 applies.

**EDGE-08 Stepper accident/illness:** Safety first, Operations reassigns/returns item, recipient receives revised ETA or refund choice, no automatic strike.

**EDGE-09 Provider outage:** Stop new payment links with a clear banner, preserve paid-job dispatch, queue payouts/refunds with references, reconcile before reopening payments. Never ask recipients to pay a personal number as workaround.

**EDGE-10 Suspected prohibited item:** Stepper refuses custody or, if discovered after pickup, stops in a safe public place and calls Operations. Doorstep follows legal/university-security guidance; recipient/vendor accounts may be suspended pending review.

## 15. Pilot exit decision

Expand beyond the pilot cluster only when Section 12 targets are met for four consecutive teaching weeks, safety/dispute processes have handled real cases within target, vendor and Stepper interviews confirm willingness to continue, and unit contribution is positive after variable costs. If targets miss, the decision is fix pricing/supply/operations, narrow further, or stop — recorded with data. The product is successful not when the app merely launches, but when a student can order from a familiar vendor, a verified Stepper earns transparently, and both sides trust the handover enough to repeat it tomorrow.

---

# Doorstep — Part 3: Technical Documentation and Master Build Prompt

**Pilot:** University of Ghana, Legon — Pentagon (Pent), Evandy, Bani, TF, Night Market and Bush Canteen

**Vision:** A trusted student-to-student delivery network for universities across Ghana

**Approved model, 28 December 2026:** Vendors post delivery jobs for orders already placed by call, text or WhatsApp. Verified student couriers, called **Steppers**, receive a notification showing exactly what they will earn. The recipient pays the delivery charge by mobile money before dispatch. The Stepper keeps **95% of the delivery fee**. Doorstep also charges the recipient a transparent **GH₵1 service fee**. In the pilot, the product itself is paid directly to the vendor; Doorstep does not hold product money. Intra-block delivery is **GH₵3**. Other prices are distance/zone based. Steppers walk or cycle, operating hours are **07:00–23:00**, and medicine is limited to sealed over-the-counter items from a licensed pharmacy.

Sections 1–15 are the technical specification; Sections 16–17 are the delivery plan and literal master prompt for Dickson’s coding agent. Approved defaults are fixed unless Dickson changes them in writing.

---

## 1. Technical principles and default stack decision

### 1.1 Principles

1. **Trust before scale.** A delivery is not complete because a Stepper says so. It is complete when pickup is proved, the package seal is recorded, location/status events are plausible, and the recipient supplies the delivery one-time passcode (OTP), or an authorised exception is recorded.
2. **Money is a ledger, not a balance field.** Every cedi collected, held, earned, refunded, paid out or written off is an immutable ledger entry linked to a job and a payment-provider reference.
3. **One campus is a configuration, not a hard-coded app.** University of Ghana is the first `campus` record. Halls, hostels, blocks, vendor clusters, zones, prices, hours and category rules are seeded data so KNUST, UCC, UPSA, Ashesi or another campus can be added without forking the code.
4. **Low-data and interrupted connectivity are normal.** Students may be on congested mobile data, in a hall with weak signal, or moving between Wi-Fi and mobile networks. Core actions must be small, retryable and idempotent. A duplicate tap must never create two jobs, two charges or two payouts.
5. **Privacy by minimisation.** Doorstep needs to know that a Stepper is a verified student, where a job starts and ends, and whether it was completed. It does not need continuous background location tracking, access to contacts, or indefinite retention of student-ID images.
6. **Modular monolith first.** Extract services only when measured load/team structure requires it.

### 1.2 Recommended default stack

- **Student app:** Flutter, one app with **Order** and **Step** modes — one install, shared auth, notifications, maps and earnings history.
- **Vendor app/web:** Flutter vendor app (separate flavour/store listing) plus responsive web fallback on the same API, optimised for posting a job in under 30 seconds.
- **Admin:** Next.js operations dashboard for verification, live jobs, disputes, finance and metrics.
- **Backend:** NestJS/TypeScript modular monolith — validation, guards, queues and WebSockets, with types shared with web.
- **Data:** PostgreSQL + PostGIS (relational integrity for money/jobs, geospatial zones), Redis + BullMQ (offer expiry, retries, payout batches, presence, rate limits), S3-compatible private object storage (ID evidence, documents, pickup photos; signed short-lived access only).
- **Providers behind interfaces:** FCM/APNs push; one contracted SMS/WhatsApp provider for recipient links; Paystack primary for mobile-money collection/webhooks/transfers with Hubtel evaluated as fallback (final fees/settlement confirmed before launch); maps/routing provider supplemented by Doorstep-seeded campus places, which matter more than street addresses.
- **Infrastructure:** managed containers/database/Redis/storage in one region, infrastructure as code, structured logs, error tracking and uptime checks.

### 1.3 Alternatives considered

**Supabase** (PostgreSQL, auth, storage, realtime) is a credible fallback if the agent is materially faster with it, but matching, ledger rules, webhooks, background jobs and admin workflows still need custom backend code, and row-level-security policies are harder to audit around money/verification. **Firebase** is used for FCM only; Firestore is a weaker fit for ledger integrity, multi-entity transactions, reporting and PostGIS queries. **FastAPI/Python** is credible; NestJS is default for shared TypeScript contracts. An agent with proven FastAPI expertise may propose it before coding, preserving the same schema, API, ledger and security requirements, and must not switch stacks mid-build.

### 1.4 System architecture

Student, vendor and admin clients and the recipient SMS/WhatsApp link call the NestJS API over HTTPS REST; signed-in apps also use WebSockets, with push/SMS/WhatsApp for alerts and REST polling as fallback. API modules: Auth, Users, Verification, Campuses/Zones, Vendors, Jobs, Matching, Pricing, Payments, Ledger, Notifications, Ratings, Disputes, Admin. PostgreSQL/PostGIS is the system of record; Redis/BullMQ handles offers, retries and payout batches; private object storage holds documents/photos; Paystack/Hubtel, FCM, SMS/WhatsApp and maps sit behind provider interfaces. The server is authoritative for job state, price, earnings, assignment and payment status — a client may cache and display, never decide that a job is assigned or paid.

### 1.5 Environments and configuration

Four environments: `local`, `development`, `staging`, `production`. Staging uses separate database, bucket, payment test keys, push project and SMS sender; production personal data is never copied to staging (seed data may be). Secrets come only from environment variables/a managed secret store — never committed, embedded in a mobile app, or sent in chat. Required names include `DATABASE_URL`, `REDIS_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `OBJECT_STORAGE_ENDPOINT/BUCKET/ACCESS_KEY/SECRET_KEY`, `PAYSTACK_SECRET_KEY/PUBLIC_KEY/WEBHOOK_SECRET`, `HUBTEL_CLIENT_ID/CLIENT_SECRET`, `FCM_SERVICE_ACCOUNT_JSON`, `SMS_PROVIDER_API_KEY`, `WHATSAPP_PROVIDER_API_KEY`, `MAPS_PROVIDER_API_KEY`, `SENTRY_DSN`, `APP_BASE_URL`, `RECIPIENT_LINK_SIGNING_SECRET`. Provider names may be finalised once in Phase 0 and documented in `.env.example` (names/descriptions only, never real values).

### 1.6 Repository structure

Monorepo so contracts/design tokens do not drift: `apps/student`, `apps/vendor`, `apps/admin`, `apps/vendor-web`, `apps/api`; `packages/api-contracts` (OpenAPI-generated clients/enums), `packages/design-tokens`, `packages/config`, `packages/test-fixtures`; `infra/` (infrastructure as code, Docker, runbooks); `docs/` (product, technical, operations, architecture decision records); `scripts/` (campus seed, payment reconciliation, pilot metrics). Every significant choice gets a short decision record (context, decision, alternatives, consequences, date) so a later agent does not reverse a payment/privacy decision unknowingly.

---

## 2. Users, roles and permissions

Actors: **recipient** (ordered by call/text/WhatsApp or later Order mode; pilot interaction may be only via signed SMS/WhatsApp link), **Stepper** (verified student, opted in, within hours, not suspended), **vendor user** (owner/manager/staff with scoped permissions), **operations/admin** (`support`, `verification_reviewer`, `finance`, `operations_manager`, `super_admin`), and **system** (scheduled jobs, webhooks, workers under auditable service identities).

One student account may hold recipient and Stepper capabilities; Stepper capability requires approved verification, Stepper-code acceptance, a name-checked payout mobile-money number and no active suspension. Authorisation is enforced server-side on every request: vendors see only their jobs; Steppers see full recipient details only after acceptance; support can view disputes but not approve payouts; finance can reconcile but not alter ID reviews; super-admin actions require a reason and audit entry. Login is phone OTP for students/vendors, optional email for vendors/admins; admins require strong password/SSO plus MFA. Access tokens are short-lived, refresh tokens rotate and are revocable per device, OTPs are hashed, expiring, rate-limited and never logged.

---

## 3. Database schema

Use UUID primary keys, `created_at` and `updated_at` timestamps in UTC, soft deletion only where recovery or audit requires it, and database constraints for money and state integrity. Money is stored as integer pesewas (`amount_pesewas`), never floating point. Display formatting to GH₵ happens at the edge. Distances are stored in metres; coordinates use PostGIS geography points.

### 3.1 Core entities

**Campus/place/zone:** `campuses` (`id`, name, short_name, city, country_code, timezone default `Africa/Accra`, status `planned/pilot/live/paused`, operating start/end). `places` (`id`, campus_id, name, place_type `hall/hostel/block/vendor_cluster/lecture_area/library/gate/porter_lodge/other`, parent_place_id, zone_id, PostGIS location, entrance_location, access_notes, is_public_meetpoint, status) — e.g. UG → Pentagon → Block B → Block B entrance; delivery defaults to public entrance/porter lodge. `zones` (`id`, campus_id, name, code, boundary polygon nullable in pilot, centre, status). `zone_prices` (`id`, campus_id, from/to_zone_id, base/min/max fee pesewas, effective_from/to, created_by, reason); intra-block same-block rule is GH₵3 and approved bands are editable configuration, not app code.

**Identity/verification:** `users` (`id`, unique phone_e164, nullable unique email, full/preferred name, campus_id, home_place_id, status, last_login_at); do not store Ghana Card number unless a confirmed legal need exists, then encrypt/restrict it. `user_roles` (user, role, campus, granted/revoked by/at). `devices` (user, platform, push_token, app_version, last_seen, revoked_at). `stepper_profiles` (user, verification_status, hall/block place, transport `walking/bicycle`, is_online/since, current zone, last location/at, route from/to/departure, max_item_value_pesewas, trust_tier, completed/cancelled counts, average_rating, strikes, suspended_until, payout phone/name-checked-at). `verification_cases` (user, type `stepper/vendor/pharmacy_vendor`, status `draft/submitted/in_review/approved/rejected/expired/revoked`, salted student_id_number_hash for duplicate detection, institution email, programme/level/graduation year, reviewer, decision reason, submitted/decided/expires at). `verification_documents` (case, type `student_id_front/back/selfie/business_registration/food_hygiene_certificate/pharmacy_licence/shop_photo`, private object_key, mime/size/sha256, retain_until, deleted_at; reviewers get short-lived signed URLs).

**Vendors/jobs:** `vendors` (campus, name, slug, category `food/provisions/pharmacy/printing/laundry/stationery/other_approved`, place/location, phone/WhatsApp, opening hours, status `invited/in_review/approved/paused/suspended`, allows_medicine, pharmacy licence verified-at, rating/completed count) and `vendor_users` (vendor, user, role, can_post_jobs/view_earnings/manage_staff, invited/accepted/revoked). `jobs` is central: public_code, campus/vendor/creator, recipient_user_id nullable, recipient name/phone, pickup/dropoff place and notes, category, item description/count/size/weight bands, declared value, contains_medicine/medicine_class `none/sealed_otc`, status, ready/promised-by, distance_metres, estimated minutes, pricing_snapshot_json, delivery/service/stepper-earning/doorstep-share/total pesewas, assigned Stepper and accepted/picked-up/delivered/completed/cancelled timestamps/reason. The pricing snapshot preserves the exact promise if zone prices later change. `job_status_events` is append-only (job, from/to status, actor, reason, location, metadata). `job_offers` (job, Stepper, offered/expires/responded, response, score/reasons, distance, route fit; partial unique index prevents two accepted offers). `job_proofs` (pickup photo, seal/pickup code, delivery OTP, exception photo; code hashes only). `recipient_links` stores token hash/expiry/open/revoke times, never the raw token.

**Money/trust/ops:** `payments` (job, payer phone, provider, unique provider_reference, provider transaction id, channel, amount/currency, status, unique idempotency_key, initiated/confirmed, webhook event). `ledger_entries` (job/payment, account_type `recipient_payment/stepper_payable/doorstep_revenue/service_fee_revenue/refund_payable/provider_fee/guarantee_pool/adjustment`, user/vendor, debit/credit, amount, status `pending/available/paid/reversed`, reference, available_at) — never edited; corrections are reversing entries. `payout_batches`/`payouts` aggregate earnings, normally daily, so transfer cost does not destroy a GH₵2.85 earning. `ratings` (one per party per job, stars/tags/comment, testimonial consent/moderation), `disputes`, `notifications` (channel/template/status/provider id/failure, minimised payload), and append-only access-controlled `audit_logs`.

### 3.2 Relationships and indexes

Campus → places/zones/vendors/users/jobs; place → parent place + zone; vendor → vendor users/jobs; job → vendor/campus/pickup/dropoff, optional assigned Stepper, many offers/events/payment attempts/ledger entries, defined ratings and disputes.

Create indexes for: `jobs(campus_id, status, created_at)`, `jobs(vendor_id, created_at)`, `jobs(assigned_stepper_id, status)`, `jobs(recipient_phone_e164, created_at)`, `job_offers(stepper_id, response, expires_at)`, `payments(provider_reference)`, `payments(idempotency_key)`, `ledger_entries(user_id, status, available_at)`, `stepper_profiles(is_online, current_zone_id)`, geospatial indexes on `places.location`, `vendors.location`, `stepper_profiles.last_location`, and unique constraints on phone, public job code, provider reference and idempotency key.

### 3.3 Job state machine

```text
draft
  → awaiting_recipient_payment
  → paid_waiting_for_stepper
  → offered
  → accepted
  → stepper_arriving_pickup
  → picked_up
  → en_route_to_recipient
  → arrived_at_dropoff
  → delivered_pending_otp
  → completed

Any pre-pickup state → cancelled_by_vendor / cancelled_by_recipient /
                       cancelled_by_stepper / expired_no_stepper / cancelled_by_ops
Picked-up state      → dispute_open / returned_to_vendor / completed_by_ops_exception
Payment state        → refund_pending → refunded
```

Transitions are validated in one backend service. Clients request an action (`accept`, `confirm_pickup`, `confirm_delivery`); they do not PATCH arbitrary statuses. Every transition checks actor, current state, time window, payment state and proof requirements.

---

## 4. API, realtime events and integrations

### 4.1 API conventions

Use versioned REST under `/api/v1`, JSON, UTC timestamps, integer pesewas, cursor pagination, consistent error objects (`code`, `message`, `details`, `request_id`) and an OpenAPI specification generated from the backend. Mutating endpoints accept an `Idempotency-Key` header. The mobile apps use generated clients from the OpenAPI contract; hand-written duplicate models are prohibited.

### 4.2 Representative endpoints

```text
POST   /auth/phone/request-otp
POST   /auth/phone/verify-otp
POST   /auth/refresh
POST   /auth/logout
GET    /me
PATCH  /me
POST   /me/devices
DELETE /me/devices/:deviceId

GET    /campuses
GET    /campuses/:campusId/places?query=&type=
GET    /campuses/:campusId/zones
POST   /pricing/quote

POST   /verification/stepper
POST   /verification/stepper/documents
GET    /verification/me
POST   /admin/verification/:caseId/approve
POST   /admin/verification/:caseId/reject

GET    /vendors/me
PATCH  /vendors/me
POST   /vendors/me/staff/invite
GET    /vendors/me/jobs
POST   /vendor/jobs
POST   /vendor/jobs/:jobId/cancel
POST   /vendor/jobs/:jobId/ready

POST   /jobs/:jobId/payment/initialise
GET    /jobs/:jobId/payment/status
POST   /webhooks/paystack
POST   /webhooks/hubtel

GET    /stepper/jobs/available
POST   /stepper/online
POST   /stepper/offline
PATCH  /stepper/route
POST   /stepper/jobs/:jobId/accept
POST   /stepper/jobs/:jobId/decline
POST   /stepper/jobs/:jobId/arrive-pickup
POST   /stepper/jobs/:jobId/confirm-pickup
POST   /stepper/jobs/:jobId/arrive-dropoff
POST   /stepper/jobs/:jobId/confirm-delivery
GET    /stepper/earnings
POST   /stepper/payouts/request

GET    /recipient/jobs/:publicCode
POST   /recipient/jobs/:publicCode/confirm-receipt
POST   /jobs/:jobId/ratings
POST   /jobs/:jobId/disputes
POST   /jobs/:jobId/messages

GET    /admin/jobs
GET    /admin/jobs/:jobId/timeline
POST   /admin/jobs/:jobId/reassign
POST   /admin/jobs/:jobId/refund
GET    /admin/finance/reconciliation
GET    /admin/metrics/pilot
```

Recipient-link endpoints require the signed token in an `Authorization: RecipientLink <token>` header or a secure cookie after link exchange; the token must not remain in analytics URLs. Vendor job creation returns the quote, total payable, payment instructions/link for the recipient, public job code and expiry time.

### 4.3 WebSocket events

Authenticated sockets join private rooms: `user:{userId}`, `vendor:{vendorId}`, `job:{jobId}` and, for authorised staff, `ops:{campusId}`. Events include `job.offered`, `job.accepted`, `job.status_changed`, `job.location_updated`, `job.message_created`, `payment.confirmed`, `rating.requested` and `dispute.updated`. Each event carries `event_id`, `job_id`, `occurred_at`, `version` and a minimal payload. Clients reconcile by fetching the job after reconnect; WebSocket delivery is an optimisation, not the source of truth.

Location updates during an active job are throttled, for example no more often than every 10–15 seconds or after meaningful movement, and stop when the job ends or the Stepper goes offline. The recipient sees progress and an estimated arrival window, not a permanent tracking history.


---

## 5. Matching algorithm

Matching starts only after recipient delivery payment is confirmed and the vendor marks the item ready (or gives an allowed ready time). Hard filters: verification approved/unexpired; online within 07:00–23:00; walking/bicycle; within pickup radius/route corridor; declared value at/below trust-tier cap; category allowed (including sealed-OTC-only); capacity available (normally one active job, two–three only for approved same-direction batching); no conflict (Stepper is not recipient/vendor staff/blocked party).

Eligible Steppers are scored with configurable pilot weights, reviewed weekly: 35% distance/time to pickup, 25% route fit, 15% reliability (completion/on-time/rating/cancellations), 10% fairness (time since last job, jobs today), 10% dropoff familiarity, 5% batching efficiency. Offer to a small first wave, not every Stepper. Each offer shows pickup/dropoff areas, distance, estimated minutes, category/size, value band and **exact earnings** — not full recipient phone/room before acceptance. First valid acceptance wins in a database transaction; other offers withdraw. If nobody accepts, expand radius/re-score and alert operations at the escalation threshold. Never silently raise the recipient price after payment; any clearing bonus is Doorstep-funded and ledger-recorded or explicitly re-quoted/approved before dispatch.

Batching only where direction, promised window, separate sealing/labelling and separate recipient OTPs are preserved; never force it. Anti-gaming: acceptance/cancellation monitoring, GPS-spoofing/impossible-speed signals, repeated vendor–Stepper–recipient triangles, duplicate accounts, manual trust-tier review, and fairness so the top-rated Stepper does not take every job.

## 6. Pricing service

The pricing service is a pure, tested backend module. Inputs are campus, pickup place, dropoff place, item size/weight band, category, ready time, weather/operations flags and any approved promotion. Outputs are distance, estimated walking minutes, delivery fee, GH₵1 service fee, Stepper earning, Doorstep delivery share, total payable and a human-readable explanation.

Approved pilot defaults are seeded as configuration:

- **Intra-block:** GH₵3 delivery fee.
- **Same hall/hostel cluster:** GH₵4–5.
- **Adjacent zone:** GH₵6–8.
- **Cross-campus:** GH₵9–12.
- **Off-campus/nearby gate:** distance-quoted within an operations-approved cap; inactive until the zone is opened.

Within a band, price is determined by zone pair first and walking distance second. Straight-line distance alone is insufficient because walls, gates, hills, paths and hall entrances change the real walk. The seed dataset therefore stores place-to-place walking distances/minutes for pilot routes, measured during field validation. Routing-provider estimates may supplement, but Doorstep’s measured campus graph wins where they conflict.

Formula for the pilot:

```text
delivery_fee = zone_or_distance_fee
             + approved_heavy_or_bulky_addon
             + approved_late_or_rain_addon_capped_by_policy

service_fee = GH₵1.00
stepper_earning = round_to_pesewa(delivery_fee × 95%)
doorstep_delivery_share = delivery_fee − stepper_earning
total_payable_by_recipient = delivery_fee + service_fee
doorstep_gross_revenue = doorstep_delivery_share + service_fee
```

Example: intra-block delivery fee GH₵3.00; recipient pays GH₵4.00 in total; Stepper earns GH₵2.85; Doorstep gross revenue is GH₵1.15 before provider fees, SMS, support and refunds. Every quote screen must show this split in plain language before payment. No hidden fee may appear later.

Promotions are explicit ledger events; “free delivery” is Doorstep/sponsor-funded, never unpaid Stepper labour. Price changes need effective date, approver and reason, and apply only to new quotes.

## 7. Geolocation, zones and campus seed data

The pilot seed must contain verified places, not guessed pins. For each place, operations records name, aliases students actually use, parent hall/hostel, block, zone, entrance coordinates, public meetpoint, access restrictions, opening/porter notes and a photo where permission allows. Pent Blocks, Evandy, Bani, TF, Night Market vendor clusters and Bush Canteen are seeded first. Traditional halls, Diaspora/UGEL halls, Balme Library, Business School, Central Cafeteria, lecture areas and gates are seeded as expansion places but remain inactive for ordering until operations opens them.

Seed files live in version control as CSV/GeoJSON plus an idempotent seed script. Running the seed twice must update by stable `code`, not duplicate places. A campus-launch checklist requires walking each pilot route, timing it at normal pace, checking night lighting/access, confirming where Steppers may wait, and recording vendor pickup points. Coordinates collected in the field are reviewed before production import.

Geofences are advisory (indoor GPS drift is expected): arrival combines proximity, manual entrance confirmation, codes and time plausibility; never penalise solely for indoor GPS error.

## 8. Payments, ledger, refunds and payouts

### 8.1 Collection flow

1. Vendor creates the job and enters recipient phone, pickup and dropoff.
2. Backend returns a locked quote with an expiry time.
3. Recipient receives an SMS/WhatsApp link and/or sees the job in Order mode.
4. Recipient pays delivery fee + GH₵1 service fee by mobile money before dispatch.
5. Backend initialises payment with the provider using a unique reference and idempotency key.
6. Provider webhook confirms success or failure. The browser/app return screen is never trusted as proof of payment.
7. On confirmed success, ledger entries record recipient payment, Stepper payable (pending), Doorstep delivery share and service-fee revenue.
8. Matching starts. On OTP-confirmed completion, Stepper payable becomes available for the next payout batch.
9. On cancellation/refund, reversing ledger entries are created and the provider refund is tracked to completion.

Product money remains direct between recipient and vendor in the pilot. The vendor must confirm product payment through its own process before marking the job ready. Doorstep screens must state this clearly so a recipient does not believe Doorstep holds product money.

### 8.2 Webhooks and idempotency

Webhook endpoints verify provider signatures, store the raw event with a hash, return success only after durable storage, and process asynchronously. Duplicate webhooks are ignored by provider event/reference uniqueness. Amount, currency, reference and job linkage are checked before any state change. A successful webhook for the wrong amount creates a finance exception, not a dispatched job.

Every create-job, initialise-payment, accept-job, confirm-pickup, confirm-delivery, refund and payout request is idempotent. If a student taps twice on a weak connection, the second request returns the first result.

### 8.3 Payouts and reconciliation

Stepper earnings accumulate in the ledger and are paid in aggregated batches, normally daily, to the verified mobile-money number. The earnings screen shows pending, available, paid, held for dispute and reversed amounts separately. Minimum payout thresholds and payout days are operations configuration, disclosed before a Stepper accepts a first job.

Finance runs daily reconciliation across provider settlements, payments, ledger entries, refunds and payouts. Exceptions include paid-but-not-dispatched, delivered-but-not-available, duplicate provider references, webhook without payment, payout failure and ledger imbalance. No admin may “fix” money by editing a row; corrections require a reversing/adjustment entry, reason and, above a configured threshold, second-person approval.

Provider fees are recorded as costs. The pilot financial model must not assume the GH₵1 service fee is profit; gateway percentage fees, payout transfer fees, SMS/WhatsApp charges, support time, refunds and guarantee-pool contributions come out of Doorstep gross revenue.

### 8.4 Refund and cancellation rules in code

Refund eligibility is policy configuration enforced by the backend: for example, full delivery refund if no Stepper is found within the promised window or the vendor cancels before pickup; partial/no refund after pickup where the recipient is unreachable after documented attempts; full review where the item is damaged, tampered with or never arrives. The exact customer-facing policy belongs in the operations/legal section, but the code must support full, partial, Stepper-compensation and Doorstep-funded goodwill outcomes without manual database edits.

## 9. Notifications and messaging

Notification priority is: in-app realtime for active users, push for Steppers/vendors, SMS/WhatsApp for recipients without the app and for critical failures. A job offer to a Stepper must include earnings, pickup/dropoff areas, distance/time and expiry. A recipient message must include vendor name, public job code, total paid, tracking link and delivery OTP handling instructions. OTPs are never included in a push notification preview.

Templates are versioned and localised for plain Ghanaian English first, with Twi/Ga/Ewe or other language support added only when translations are reviewed. Messages avoid sensitive item details, especially medicine. “Your sealed pharmacy package” is acceptable; the medicine name is not.

In-app messaging is job-scoped and masked. Phone numbers are revealed only where operationally necessary, preferably through masked calling or after acceptance with audit logging. Chat is retained for dispute handling under the retention policy, then deleted or anonymised. Abuse reporting and blocking are available from every job conversation.

Notification queues use backoff, delivery receipts, dead-letter handling and alerts; if first-wave push fails, expand the wave and alert operations.


---

## 10. Security, privacy and Ghana Data Protection Act considerations

Doorstep processes names, phones, student status, hall/block, job location, ratings, payment references and identity documents. Design around Ghana’s **Data Protection Act, 2012 (Act 843)** and current Data Protection Commission guidance; this is not legal advice. Before public launch, obtain Ghanaian legal review, confirm registration/notification duties, publish a privacy notice, and document lawful bases, retention and data-subject request handling.

Controls: collect only what verification/delivery/payment/safety/disputes need and explain why ID/selfie/hall/location are requested; TLS in transit and managed encryption at rest, extra protection for sensitive fields; private document storage with minute-lived signed URLs, reviewer-only access and download audit; hashed OTPs/link tokens/student-ID duplicate values; never log secrets or collect/store a mobile-money PIN; least-privilege admin roles, staff MFA, session revocation and access reviews; rate limits on OTP/login/job creation/acceptance/link access/exports; server-side validation, parameterised queries, upload type/size/malware checks; re-verification before payout-phone change; incident-response runbook (contain, preserve evidence, assess, notify leadership/legal and meet regulator/user duties); account deletion/export subject to payment/dispute/tax/fraud retention. Retention: verification documents deleted/restricted after the approved period, precise location traces minimised after dispute windows, chat/ratings only as policy requires.

Location is shared only when online for matching or on an active job, with a clear indicator. Recipients see progress, not home/history; admin location access is restricted/audited. Never sell personal data or use student-ID data for advertising.

## 11. Anti-fraud and item-security controls

Technical controls support physical safeguards: sealed/tamper-evident packaging, public job-code label, pickup photo, seal code, recipient OTP, public meetpoints. Handle fake vendor jobs/promotion harvesting, recipient–Stepper non-delivery collusion, accept-then-cancel/offline-after-pickup, package tampering, duplicate ID/phone accounts, payout-number takeover, GPS spoofing, vendor marking unsealed/unpaid items ready, unreachable/wrong-block recipients, requests to enter restricted halls/rooms, and abusive chat/unsafe meetpoints.

Controls: trust-tier value caps, new-account/velocity limits, duplicate ID/phone/device signals, manual review, dispute earnings holds, strikes/suspension with appeal, blocklists, and a capped guarantee pool funded from Doorstep revenue. Earnings holds follow disclosed policy, defined period, notice and appeal. Medicine is enforced in data/UI: only approved pharmacy vendors create `sealed_otc` jobs and attest lawful sealed OTC supply; prescription-only/controlled/injectable/unvalidated-refrigerated items are blocked. Steppers never open packages, advise on medicine or substitute items.

## 12. Observability, analytics and pilot metrics

Every request has a `request_id`; every job event has `job_id/public_code`; logs are structured JSON with personal data redacted. Error tracking includes release version. Uptime checks cover API, database, Redis, webhook ingestion and queues. Alert on webhook failures, matching starvation, queue backlog, payout failures, OTP-failure spikes and admin-login anomalies.

Pilot metrics: jobs created/paid/matched/accepted/picked-up/delivered/cancelled/disputed; payment→offer→acceptance→pickup→delivery times; acceptance by zone/hour/distance/earnings; Stepper earnings/active hour; repeat recipient/vendor rate; refund/dispute reasons; notification failures; vendor posting time; unit economics after provider/messaging/support costs. Dashboards are aggregate; exports with phones/ID data need permission, reason and audit. Investor reporting separates gross delivery value, Doorstep gross revenue, provider costs and net contribution.

## 13. Testing, QA and UAT

Testing is definition of done. Unit: pricing/earnings, state transitions, matching, refunds, OTP, permissions. Integration: first-accept-wins transaction, webhook idempotency, ledger balancing, payout batches, queue retries. Contract: clients against OpenAPI; provider fixtures for success/failure/duplicate/wrong-amount. End-to-end: vendor posts → recipient pays in test mode → Stepper accepts → pickup proof → delivery OTP → rating → earnings available. Security: role boundaries, link/signed-URL expiry, rate limits, admin MFA/revocation, upload validation. Device/network: low-end Android, recent iPhone, weak data, backgrounding during offer, push delay, offline retry, duplicate taps. Field UAT: timed pilot routes, lunch-rush vendor posting, recipient link without app, night meetpoints, rain and unreachable-recipient drills. No phase completes with failing/unexplained skipped tests or a demo only on the developer’s phone; staging test payments are visually obvious.

## 14. CI/CD, app-store release and operations

CI on every pull request: format, lint, types, unit/integration tests, migration checks, secret scanning. Main branch deploys to staging; production needs tagged release, migration review, backup confirmation and rollback plan. Mobile rollout is staged (internal → closed pilot → public), with separate student/vendor bundle IDs, listings and privacy disclosures accurately describing location, verification, payments and medicine limits. Forced upgrade exists for critical security/payment defects without stranding a Stepper mid-job.

Migrations are forward-only in production, backward-compatible where possible, tested without personal data. Feature flags control zones, categories, batching, promotions and provider routing. Runbooks cover no Steppers, disputes, unreachable recipient, payment/SMS outage, suspected fraud, lost/damaged item, Stepper safety incident and campus closure. Backups are automated/encrypted/restore-tested, with explicit pilot recovery objectives (for example service restored within four hours, no confirmed payment/ledger loss) or documented limitations before launch.

## 15. Performance, offline behaviour, accessibility and cost control

Budgets: vendor posting usable on low-end Android; quote normally under one second on campus data; offer dispatched within seconds of payment confirmation; paginated, image-light lists; compressed uploads (original ID evidence only where quality requires). Offline is honest: vendors may draft offline but jobs go live only on server confirmation; Steppers can view active job/meetpoint offline and queue status actions for sync/conflict resolution; payment is never marked successful offline.

Accessibility: readable type, contrast, large one-handed tap targets, screen-reader labels, non-colour-only statuses, text alternatives for instructional media and actionable errors. Cost control: managed services with budgets/alerts, scaling only where needed, log/image lifecycle limits, queue-based provider calls and monthly cost-per-completed-job reporting. Do not buy multi-region active-active before repeat demand; do pay for backups, monitoring, secure storage and support tooling. Campus/place/zone/price seeds are versioned and idempotent; imports are validated/deduplicated; production money/job tables are never hand-edited in spreadsheets — corrections use reviewed scripts, dry runs, backups and audit logs.

## 16. Step-by-step build plan

Each phase ends with a demo Dickson can test; do not skip an earlier phase’s definition of done.

### Phase 0 — Decisions, accounts and foundations

**Tasks:** Confirm stack or propose the FastAPI exception before code; create monorepo; set up environments, secret management, CI, error tracking, database, Redis, private storage; create payment-provider test accounts; confirm SMS/WhatsApp provider route; draft privacy/terms/Stepper code/vendor agreement for legal review; create architecture decision records; define design tokens and app flavours.


**Dependencies:** Business-owned payment/SMS/app-store accounts via secure flows; Dickson approval of stack.

**Definition of done:** A new developer can clone the repo, copy `.env.example`, run local services, pass tests and deploy to staging. No real secret exists in Git history.

**Demo checkpoint:** Staging health page, admin login with MFA, empty student/vendor app shells installed on a test phone.

### Phase 1 — Campus seed, identity and verification

**Tasks:** Implement campuses, places, zones and zone prices; build idempotent UG pilot seed; phone OTP auth; user roles; student profile; Stepper verification submission; document upload to private storage; admin verification queue; vendor onboarding and approval; audit logs.


**Dependencies:** Field-verified pilot places/meetpoints; verification and document-retention policy.

**Definition of done:** A test student can register, submit Stepper verification, be approved/rejected by a reviewer, and see the correct status. A vendor can be invited, approved and assigned staff. Unapproved users cannot access Stepper/vendor job functions.

**Demo checkpoint:** Dickson approves a test Stepper and a test vendor in staging; signed document links expire; audit log shows who decided.

### Phase 2 — Pricing, job creation and recipient link

**Tasks:** Pricing service with unit tests; vendor job-posting flow in under 30 seconds for a repeat job; recipient SMS/WhatsApp link; quote expiry; job state machine; vendor job list; recipient tracking page; cancellation before payment; admin job timeline.


**Dependencies:** Approved zone prices, categories, medicine restrictions and recipient templates.

**Definition of done:** Vendor posts an intra-block job and sees GH₵3 delivery + GH₵1 service = GH₵4 total, Stepper earning GH₵2.85. Recipient without the app opens the link and sees the same total. Duplicate submission does not duplicate the job.

**Demo checkpoint:** Live staging walkthrough using Freshspoon-style test order from Pent Block B to a nearby block, without real payment.

### Phase 3 — Payments and ledger

**Tasks:** Paystack mobile-money integration; webhook verification/storage/processing; payment status polling; ledger entries; refund workflow; finance reconciliation screen; provider-fee recording; payment exception queue; idempotency tests.


**Dependencies:** Provider test credentials, confirmed fees/settlement/payout terms, refund policy.

**Definition of done:** Test payment confirms only by webhook; duplicate webhook changes nothing; wrong-amount webhook creates an exception; cancelled paid job creates a tracked refund; ledger balances for every scenario in automated tests.

**Demo checkpoint:** Dickson watches a test MoMo payment move a job from `awaiting_recipient_payment` to `paid_waiting_for_stepper`, then watches a refund reverse it cleanly.

### Phase 4 — Matching, Stepper app and live delivery

**Tasks:** Stepper online/offline, route setting, eligibility filters, scoring, offer waves, accept/decline, first-accept-wins transaction, push notifications, WebSocket updates, pickup code/photo/seal, en-route status, dropoff arrival, recipient OTP confirmation, masked messaging, unreachable-recipient flow.


**Dependencies:** FCM/APNs setup, notification templates, meetpoints, trust-tier/value-cap policy.

**Definition of done:** Two test Steppers receive an offer showing exact earnings; only one can accept. Pickup cannot be confirmed without required proof. Delivery cannot complete without recipient OTP or authorised exception. Location sharing stops at completion.

**Demo checkpoint:** End-to-end staging delivery on campus with two phones, including one declined offer and one unreachable-recipient drill.

### Phase 5 — Earnings, payouts, ratings, disputes and trust

**Tasks:** Stepper earnings wallet view; payout batches; payout failure/retry; ratings and testimonial consent/moderation; dispute creation and admin resolution; strikes/suspension; trust tiers; guarantee-pool accounting; vendor/Stepper public profiles with privacy-safe aggregates.


**Dependencies:** Payout-provider confirmation, dispute/refund policy, testimonial consent wording.

**Definition of done:** Completed job earnings become available, are included once in a payout batch, and reconcile to provider outcome. A dispute can hold/release/refund money with a full audit trail. Ratings cannot be duplicated or edited silently.

**Demo checkpoint:** Finance user reconciles a day of test jobs; support user resolves a damaged-item dispute; Stepper sees the outcome and appeal route.

### Phase 6 — Admin operations, analytics and hardening

**Tasks:** Operations dashboard for live jobs, stuck jobs, verification, vendors, Steppers, disputes, finance and metrics; feature flags; zone/category controls; alerting; backup/restore test; security review; accessibility pass; low-end-device and weak-network testing; app-store privacy disclosures; runbooks.


**Dependencies:** Pilot staffing rota, support hours, escalation contacts, legal documents.

**Definition of done:** Operations can run a full pilot day without database access. Alerts fire in a simulated payment outage and matching-starvation drill. Restore from backup is proven in staging.

**Demo checkpoint:** Pilot readiness review with go/no-go checklist, known limitations and rollback plan.

### Phase 7 — Closed pilot and iteration

**Tasks:** Onboard anchor vendors and first verified Steppers; train vendors on sealing/labelling; run limited hours/zones; monitor every job; daily reconciliation; weekly pricing/matching review; student/vendor feedback interviews; fix defects by severity; expand only when acceptance time, completion rate and dispute rate meet agreed thresholds.


**Dependencies:** Vendor agreements, Stepper-code acceptance, support coverage, field validation.

**Definition of done for pilot exit:** Repeat vendors and recipients, predictable Stepper earnings, low dispute/refund rate, positive unit contribution after provider/messaging costs, and evidence that students trust the service enough to recommend it.

**Demo checkpoint:** Investor-ready pilot report with anonymised metrics, testimonials with consent, unit economics and expansion plan.

---

## 17. Literal master prompt for Dickson’s coding agent

Copy everything inside the code block to the coding agent. Attach or paste the full Doorstep document with it. The agent should not begin production code until it has read the full document and confirmed the Phase 0 decisions.

```text
You are the lead product engineer for Doorstep, a student-to-student campus
delivery platform. Your job is to build a secure, testable, investor-ready
pilot, not a demo that only works on your machine.

PRODUCT TRUTH — DO NOT CHANGE WITHOUT DICKSON'S WRITTEN APPROVAL
- Pilot campus: University of Ghana, Legon.
- Pilot zones: Pent, Evandy, Bani, TF, Night Market and Bush Canteen.
- Vision: expand to universities nationwide after the pilot proves trust,
  repeat demand and unit economics.
- Vendors receive orders by call, text or WhatsApp as they do today, then
  post a delivery job in Doorstep. Do not force pilot vendors to build a full
  online catalogue before they can post a job.
- Verified student couriers are called Steppers. They walk or cycle.
  Operating hours are 07:00-23:00 campus local time.
- One student app contains Order mode and Step mode. There is a separate
  vendor app plus responsive vendor web fallback, and a web admin dashboard.
- A recipient without the app receives an SMS/WhatsApp tracking link and
  confirms receipt with a delivery OTP.
- Intra-block delivery fee is GH₵3. Same-cluster, adjacent-zone and
  cross-campus fees use the approved zone/distance bands in the document.
  Prices are server-side configuration with an audit trail, never hard-coded
  only in the mobile apps.
- The Stepper keeps 95% of the delivery fee. The recipient also pays a
  transparent GH₵1 Doorstep service fee. Example: GH₵3 delivery + GH₵1
  service = GH₵4 total; Stepper earns GH₵2.85; Doorstep gross revenue is
  GH₵1.15 before provider/messaging/support costs.
- Recipient pays delivery + service fee by mobile money before dispatch.
  In the pilot, product money is paid directly to the vendor. Doorstep does
  not hold product money and must say so clearly in the UI.
- Medicine is sealed over-the-counter items only, from an approved licensed
  pharmacy vendor. Block prescription-only, controlled and other restricted
  categories in the pilot. No alcohol, cash delivery or high-value valuables.
- Delivery is to a public entrance/porter lodge/meetpoint by default, never
  into a student's room.
- Ratings, testimonials with consent, disputes, strikes, trust tiers and
  item-value caps are core trust features, not later extras.

DEFAULT STACK — FOLLOW IT OR CHALLENGE IT BEFORE CODING
- Flutter student app (Order + Step), Flutter vendor app, responsive vendor
  web, Next.js admin dashboard.
- NestJS/TypeScript modular-monolith backend, PostgreSQL + PostGIS, Redis +
  BullMQ, S3-compatible private object storage, FCM push, SMS/WhatsApp
  provider abstraction, Paystack as primary payment integration with Hubtel
  evaluated as fallback.
- If you believe FastAPI or Supabase is materially better for this team,
  stop before writing production code and present a short decision memo:
  speed, money/ledger integrity, geospatial needs, background jobs,
  security/audit, operating cost and migration risk. Wait for Dickson's
  decision. Do not silently switch stacks mid-build.
- Use a monorepo with apps/student, apps/vendor, apps/admin, apps/api,
  shared api-contracts, design-tokens, config, test-fixtures, infra and docs.

NON-NEGOTIABLE ENGINEERING RULES
1. The server is authoritative for price, earnings, assignment, job state,
   payment status, verification status and permissions.
2. Store money as integer pesewas. Never use floating point for money.
3. Every money movement is an immutable ledger entry. Never edit a balance
   or ledger row to fix a mistake; create a reversing/adjustment entry with
   reason and audit log.
4. Payment success is proved by verified provider webhook, never by the
   app/browser return screen. Webhooks must be signature-verified, stored,
   idempotent and checked for amount/currency/reference.
5. Create-job, initialise-payment, accept-job, confirm-pickup,
   confirm-delivery, refund and payout actions must be idempotent.
6. First Stepper acceptance wins through a database transaction. Two
   Steppers must never be assigned to the same single job.
7. A job cannot be matched before recipient delivery payment is confirmed.
   A job cannot complete without recipient OTP or an authorised, audited
   exception.
8. Student-ID/selfie/vendor documents live in private storage with
   short-lived signed URLs, reviewer-only access and audit logs. Never log
   OTPs, secrets, full ID numbers or mobile-money PINs. Never collect a
   mobile-money PIN.
9. Location is shared only when a Stepper is online for matching or on an
   active job, with a clear indicator. Stop sharing at completion/offline.
10. Mask phone numbers by default. Reveal contact details only when
    operationally necessary, after acceptance where possible, with audit.
11. Enforce authorisation on the server for every endpoint. Hiding a button
    in the app is not security. Admin roles are least-privilege; staff use
    MFA; sensitive actions require a reason.
12. Design for low-end Android phones, weak mobile data, duplicate taps,
    app backgrounding, push delay and offline viewing of an active job.
13. No placeholder screens, fake data in production paths, invented prices,
    invented vendor names, invented testimonials or silent feature changes.
    Clearly named environment variables are the only allowed placeholders.
14. Do not ask Dickson for passwords, OTPs, payment PINs or secret keys in
    chat. Use secure account/secret flows and .env.example with names only.

BUILD IN THIS ORDER AND DEMO EACH PHASE
Phase 0: Repo, environments, CI, secret management, database, Redis,
  private storage, error tracking, architecture decision records, app shells.
  Demo: staging health, admin MFA login, test apps installed.
Phase 1: Campus/place/zone/price seed, phone OTP auth, roles, Stepper
  verification, vendor onboarding, admin review queues, audit logs.
  Demo: approve a test Stepper and vendor; signed document links expire.
Phase 2: Pricing service, vendor job posting, recipient SMS/WhatsApp link,
  job state machine, tracking page, admin job timeline.
  Demo: intra-block job shows GH₵3 + GH₵1 = GH₵4 and Stepper earning GH₵2.85.
Phase 3: Mobile-money collection, verified webhooks, ledger, refunds,
  reconciliation and finance exceptions.
  Demo: test payment dispatches the job; duplicate webhook changes nothing;
  refund reverses cleanly.
Phase 4: Matching, offer waves, Stepper accept/decline, push/WebSocket
  updates, pickup proof/seal, live status, delivery OTP, masked messaging.
  Demo: two Steppers are offered the job, only one accepts, delivery
  completes only with recipient OTP.
Phase 5: Earnings, aggregated payouts, ratings/testimonials, disputes,
  strikes, trust tiers, value caps and guarantee-pool accounting.
  Demo: finance reconciles test jobs; support resolves a dispute; Stepper
  sees earnings, hold/release outcome and appeal route.
Phase 6: Operations dashboard, analytics, alerts, feature flags, backup/
  restore test, security/accessibility/low-network hardening, runbooks,
  app-store readiness.
  Demo: simulated payment outage and no-Stepper drill are handled without
  database access.
Phase 7: Closed pilot support, daily reconciliation, weekly pricing/
  matching review, feedback fixes and expansion only after agreed pilot
  thresholds are met.

DEFINITION OF DONE FOR EVERY PHASE
- Code is merged through reviewed pull requests with passing format, lint,
  type checks, unit tests, integration tests and relevant end-to-end tests.
- OpenAPI contract is updated and clients are generated, not hand-duplicated.
- Database migrations are tested, reversible where feasible, and seed data
  is idempotent.
- Security and permission tests cover the new surface.
- Logs, metrics and alerts exist for new failure modes.
- Dickson receives a short demo note: what was built, how to test it, test
  accounts/flows, known limitations, screenshots/video where useful, and
  what decision, if any, is blocking the next phase.
- No phase is "done" because it works once on your phone. It is done when
  Dickson or a tester can repeat the flow in staging from your instructions.

HOW TO WORK WITH DICKSON
- Read the full Doorstep document before coding. Summarise your Phase 0 plan,
  stack confirmation, account/access needs and risks before writing
  production code.
- Ask only blocking questions, grouped together, with your recommended
  default for each. Do not stall the build for non-blocking preferences.
- If a requirement conflicts with safety, law, payment-provider rules or the
  approved pricing model, stop that item, explain the conflict plainly and
  propose the smallest safe alternative.
- Report progress by phase and demo checkpoint, not by vague percentage.
  State what is tested, what is not tested and what could break in the pilot.
- Protect student data as if it were your own. Doorstep wins on trust:
  verified students, sealed packages, clear earnings, fair refunds and
  honest metrics.

Start with Phase 0 only. Present your plan, confirm the stack, list the
accounts/access you need through secure flows, and wait for Dickson's
approval before production implementation.
```

Build and prove the money, identity, custody and safety paths first — including failed connectivity, unreachable recipients, cancellations and duplicate webhooks — then polish the experience around that trustworthy core.

---

# Doorstep — Part 4: Brand, Design, Operations, Marketing, Finance and Investor Plan

**Pilot:** University of Ghana, Legon — Pentagon (Pent), Evandy, Bani and TF hostels, plus Night Market and Bush Canteen vendors. Freshspoon, Pent Block B, is the anchor vendor.

**Vision:** A nationwide student-to-student delivery network for Ghanaian tertiary campuses.

**Approved defaults, 28 December 2026:** Vendors post delivery jobs for orders already placed by call, text or WhatsApp. Verified student couriers, called **Steppers**, are notified with the exact amount they will earn. Delivery is priced by zone and walking distance, starting at **GH₵3 intra-block**. The Stepper keeps **95% of the delivery fee**. The recipient also pays a transparent **GH₵1 Doorstep service fee**. Delivery is paid by Mobile Money before dispatch; in the pilot the product itself is paid directly to the vendor. Only sealed over-the-counter pharmacy items are carried. Steppers walk or cycle, 7am–11pm. Doorstep must not claim University of Ghana endorsement without written permission; hall, JCR and vendor permission must be sought for on-campus activation.

> **Money rule used throughout this document:** On an average GH₵6 delivery, the recipient pays GH₵6 delivery + GH₵1 service fee = **GH₵7.00**. The Stepper earns 95% of GH₵6 = **GH₵5.70**. Doorstep gross revenue is GH₵0.30 commission + GH₵1 service fee = **GH₵1.30 before costs**. Every financial example must reconcile to that logic.

---

## 1. Brand and design system

### 1.1 Name and positioning

**Doorstep** is plain, memorable and describes the benefit. **Stepper** gives couriers a proud student identity — not “rider” or “errand boy/girl”, but a fellow student earning on a route they were already walking.

> **Doorstep is the campus delivery network powered by students already heading your way — cheaper than a motorbike, trusted because every Stepper is verified, and built for the small things campus life actually needs.**

If a feature makes Doorstep look like Bolt Food/Chowdeck with smaller bikes, it is off-strategy. If it makes a verified student route safer, faster or better paid, it is on-strategy.

### 1.2 Tagline options and recommendation

Options considered:

1. **“Delivered by a student heading your way.”**
2. “From campus, to your doorstep.”
3. “Small delivery. Student powered.”
4. “Your hallmate is already on the way.”
5. “Food, essentials, printing — stepped to you.”
6. “Earn on your way to lectures.” — strong for Stepper recruitment, too narrow for recipients.

**Recommended master tagline: “Delivered by a student heading your way.”**

It explains the model in seven words, creates trust, and differentiates Doorstep from anonymous riders. Use “Earn on your way” as the Stepper recruitment sub-tagline, and “From campus, to your doorstep” as a campaign line for posters and social video end cards. Do not use all three at once in one design.

### 1.3 Logo direction

**Recommended:** bold lowercase **doorstep** wordmark, with the “o” or an accompanying mark combining a location pin and footstep, or a route line stepping onto a doorstep slab. It must work in one colour, at 16 pixels, on a counter sticker, vest, phone home screen and sealed-bag sticker.

Avoid motorbikes, winged shopping bags, graduation caps, speed lines, and any UG crest/colours/name use implying endorsement. Avoid Freshspoon’s green identity; Freshspoon is an anchor vendor, not the parent brand.

Designer deliverables: horizontal/stacked/icon logos, monochrome versions, clear-space/minimum-size/misuse rules, app icon, favicon, social avatar, QR sticker, Stepper ID/vest, bag sticker and one-page brand sheet. Complete trademark/business-name searches before printing at scale; this document does not assert legal clearance.

### 1.4 Colours

- **Step Indigo `#3426B8`** — primary, trust/night visibility: headers, primary buttons, app icon.
- **Sunrise Amber `#FFB020`** — earnings and the next action only.
- **Route Teal `#0E8A67`** — verified, paid, completed, safe.
- **Ink `#171A2B`**, **Paper `#FFF8EC`**, **Alert Red `#D92D20`** (danger/failure only), **Muted Grey `#667085`**.

Never communicate status by colour alone; pair with text/icon for colour-blind users and cheap screens in sunlight.

### 1.5 Typography and voice

Use **Plus Jakarta Sans** or **Inter** for product UI, with system-font fallback so low-end Android devices do not wait for web fonts. Headlines: bold, sentence case, short. Body: minimum 15–16px in app, line height at least 1.4. Money must always use tabular numbers where available and be shown as **GH₵5.70**, not “5.7 cedis” in transactional screens.

Voice: warm, direct, campus-real, never corporate and never slang-heavy. Say “You earn GH₵5.70” not “Unlock earning potential”. Say “Meet your Stepper at the porters’ lodge” not “Proceed to the designated rendezvous point”. Ghanaian warmth is welcome — “No stress, we’ll step it to you” — but safety, payment and medicine copy must be plain and unambiguous.

### 1.6 Iconography, photography and app icon

Rounded icons on a consistent grid, always labelled in navigation: route, footstep, sealed bag, hall/block, OTP key, shield-check, MoMo phone, star, bicycle, walking person, sealed pharmacy packet, printer, food and provisions.

Show real routes, vendors and consenting students; no stock motorbike riders, rooms, bathrooms or identifiable pharmacy queues. Testimonial media requires consent (Appendix A8). **App icon:** indigo rounded square, amber footstep/pin, no text, recognisable beside WhatsApp/TikTok/MoMo. Admin adds an “Ops” label.

## 2. UX and screen-by-screen specification

### 2.1 Product surfaces

Doorstep has four surfaces, but one account and one design language:

1. **Student app** — recipient mode and Stepper mode in one app. A student may order in the morning and step in the afternoon.
2. **Vendor app/web** — deliberately simple for a busy counter. Mobile-first web is acceptable for the pilot if it is fast, installable and works on the vendor’s existing phone; a native vendor app can follow.
3. **Recipient web link** — no-download tracking and OTP page sent by SMS/WhatsApp for recipients who do not yet have the app.
4. **Admin/operations dashboard** — verification, live jobs, disputes, payouts, vendor and Stepper management, pricing zones, content and reports.

Design principle: **the busiest person sees the fewest fields.** A vendor posting a job during lunch rush, a Stepper deciding in 45 seconds, and a recipient standing at a hall entrance must each understand the screen in under five seconds.

### 2.2 Student app — shared and recipient screens

**Welcome:** logo, tagline, “Legon pilot”, choices — “I want delivery”, “Earn as a Stepper”, “I’m a vendor”. Explain service/prices before forced signup.

**Login/profile:** Ghana phone + OTP, resend timer; never ask for MoMo PIN. Name, optional recipient photo, university, hall/hostel, block, usual public meeting point, MoMo number for refunds. Room number optional, never public; default is hall entrance/porters’ lodge.

**Recipient home:** active delivery, how it works, pilot zones/price guide, partner vendors with call/WhatsApp, “Track with a code”, safety promise, “Earn as a Stepper” switch. Vendor cards: category, location, opening status if maintained, accurate “from GH₵3 intra-block”.

**Vendor detail:** photo, location/landmark, categories, call/WhatsApp, zones, ratings from completed Doorstep jobs, and: “Pay the vendor directly for items; pay Doorstep only for delivery.” Pharmacy: “Sealed over-the-counter items only.”

**Payment:** itemise delivery, GH₵1 service, total, pickup, drop-off/meeting point, item category and exclusion: “Delivery only — this does not pay for your food/items.” Example GH₵6 + GH₵1 = **GH₵7.00**. Confirm MoMo number/network; show link expiry and help.

**Tracking/arrival:** Finding Stepper → Assigned → Picked up → On the way → Arrived → Delivered. Stepper first name, photo, rating, completed jobs, masked call/chat, estimate; data-light status view must work without map tiles. OTP guidance: “Only share when you have your sealed package.” Arrival actions: received, seal damaged, Stepper not here, help.

**Rating/history/support:** stars for Stepper, optional vendor rating, quick tags, comment, separate unticked testimonial consent. History/receipts/refunds, saved meeting points, block/report, help/safety/privacy/delete-account routes.

### 2.3 Student app — Stepper screens

**Landing:** honest illustrative earnings, labelled as examples: “10 deliveries at average GH₵6 fee = GH₵57.00 before your costs.” Explain walk/cycle, 7am–11pm, verification and value caps; no income promise.

**Verification:** student ID front/back, selfie, ID number, university, hall/block, phone, MoMo payout number/name, code of conduct. Explain purpose/access/retention per step. Statuses: submitted, under review, approved, more information, rejected with reason/appeal. Display honest review target.

**Home/go online:** online toggle, zone, route setter (“Pent → Volta, 5:30pm”), walk/bicycle, max weight/categories, earnings today, rating, acceptance rate. Location permission explained; used for matching/active jobs, not sold.

**Job offer — most important screen:** “**You earn GH₵5.70** — Pent Block B → Evandy Block C • 650m • ~8 min • sealed food, under 2kg • ready now • meet at Evandy entrance. [Accept] [Decline] 45s.” Show distance/time/category/size/value band/ready/access notes. Hide recipient full name/room/phone before acceptance. Decline rules must be visible, not hidden punishment.

**Active job:** checklist — go to pickup, confirm seal, vendor code, pickup photo, start, arrive, recipient OTP, complete. Masked contact, navigation handoff, problem/cancel rules, warnings: never open package or accept item cash.

**Earnings/trust/safety:** today/week/pending/paid, payout schedule/threshold, per-job “Fee GH₵6.00 — you earned GH₵5.70”. Trust levels New/Trusted/Pro, value cap, strikes/appeals; gamification must never encourage rushing or unsafe cycling. Safety centre: public meeting, room-entry refusal, prohibited items, harassment report, verified emergency guidance.

### 2.4 Vendor app/web screens

**Onboarding:** phone OTP, business/owner, category, pickup location/landmark, hours, order phone/WhatsApp, product-payment MoMo, photos, licences where applicable, verification status.

**Post delivery in 30 seconds:** recipient phone; drop-off hall/block/meeting point from controlled list; category/size/weight/value band/sealed confirmation; ready now/10/20/30 min; price preview; send payment link. Vendor confirms recipient ordered, product payment is separate, package is sealed and not prohibited. System calculates fee; vendors cannot invent Doorstep prices.

**Job board:** awaiting payment, finding Stepper, Stepper coming, picked up, delivered, problem. Masked recipient, drop-off, Stepper after assignment, pickup code only for assigned Stepper, timestamps, sound/vibration alerts.

**Records/settings:** jobs posted/completed/cancelled, pickup wait, ratings, daily export — not a product-sales ledger, since pilot product money stays with vendor. Pause jobs, hours/location, staff roles, QR poster, seals, training, support.

### 2.5 Recipient web link

The link must open fast on low-end Android and iPhone, without app install or account creation. It shows vendor, item category, delivery/service/total, MoMo payment, status, Stepper first name/photo/rating after assignment, meeting point, OTP guidance, masked contact and help. Links expire, are single-order, and must not expose room number, full phone number or other orders. After delivery, the page invites rating and app download, but rating must be possible without downloading.

### 2.6 Admin and operations dashboard

Admin is an operations tool, not a vanity dashboard. Required views: live map/list of jobs by status and zone; verification queues for Steppers and vendors with document viewer and approve/reject reasons; user search with privacy-controlled access; dispute centre with timeline, photos, codes, chat/call metadata and payment status; payout batches and reconciliation; pricing-zone editor with change history; prohibited-category and incident flags; broadcast tools for service notices; content management for help pages; audit log for every staff action. Role-based access is mandatory: support cannot approve payouts, finance cannot view ID documents without need, and no staff member should export student ID images to personal devices.

### 2.7 Key copy and notifications

Push in app; SMS/WhatsApp fallback for payment, assignment, arrival and problems. No marketing SMS without consent.

- **Payment:** “Doorstep: [Vendor] can send your order to [Hall/Block]. Delivery GH₵6 + service GH₵1 = GH₵7. Pay by MoMo: [link]. Delivery only.”
- **Job offer:** “New step: Pent Block B → Evandy C. You earn GH₵5.70. Sealed food, 650m. Accept in app.”
- **Assigned:** “Verified Stepper [First name] is picking up. Meet at [point]. Keep your code until you check the seal.”
- **Arrived:** “Your Stepper is at [point]. Check the seal, then share your code.”
- **Delivered:** “Delivered. GH₵5.70 added to pending earnings.”
- **Delay/problem:** “Sorry, new estimate [time]. Message your Stepper or contact support.” / “We’ve paused this delivery and opened a case. Do not pay anyone extra in cash.”

No guilt or false urgency; never claim a Stepper/recipient will lose money/food unless literally vendor-confirmed.

### 2.8 Accessibility and low-end Android

The pilot must assume Tecno, Infinix, Samsung A-series and older iPhones, intermittent data, low storage and bright sunlight. Requirements: app download as small as practical, offline-tolerant status screens, compressed images, no autoplay video, data-light mode, large tap targets at least 48dp, text scaling, screen-reader labels, high contrast, captions on training/marketing video, and critical flows usable one-handed while walking — but with safety prompts not to use the phone while cycling. Test on a low-memory Android device and on throttled 3G before launch. English is the pilot language; copy should be simple enough for later Twi, Ga, Ewe and Hausa localisation where demand and support capacity justify it.

---

## 3. Operations playbook

### 3.1 Pilot launch plan, week by week

**Weeks −4 to −3:** Interview students/vendors (Appendix A); walk/time Pent–Evandy–Bani–TF, Night Market/Bush Canteen and Freshspoon routes; confirm meeting points, lodge/gate rules, lighting/rain issues; seek vendor, hall/JCR and campus permissions. No launch date until payment, verification and support are tested.

**Week −2:** Verify first Steppers, train vendors, place QR/seals, test MoMo payment/refund/payout, run 30+ internal deliveries including failed payment, no Stepper, damaged seal and no-show.

**Week −1:** Soft launch with Freshspoon and friendly vendors, controlled recipient group, founder/ops support, manual matching backup, daily fixes to zones/prices.

**Weeks 1–2:** Public pilot in agreed zones; ambassadors only where permitted; daily review of acceptance, completion, lateness, disputes and Stepper earnings/online hour.

**Weeks 3–4:** Same-direction batching where safe, zone refinement, pilot report with real numbers, consented testimonials, go/fix/pause decision. Expansion is earned by reliability.

### 3.2 Vendor recruitment, onboarding and training

Target first: high-frequency, small-item vendors students already call or WhatsApp — food, provisions, printing/stationery, toiletries and a licensed pharmacy for sealed OTC items. Freshspoon is the anchor and training example, not proof of external demand.

Recruitment pitch must be honest: Doorstep brings a verified student courier and a delivery payment system; it does not guarantee more product sales in the pilot, does not hold product money, and does not replace the vendor’s own customer relationship.

Onboarding checklist: identity and business details, category and prohibited-items agreement, pickup point, product-payment MoMo number, opening hours, staff who may post jobs, counter QR placement, seal/sticker stock, test job, training completion. Training covers: confirm product payment before posting, seal every package, write only order code/category on the outside, never put medicine details on the label, give pickup code only to the assigned Stepper, do not ask Steppers to carry cash or unsealed items, and how to pause jobs when the kitchen/shop is overwhelmed.

Vendor quality standards: accurate ready time, sealed packaging, correct drop-off details, respectful treatment of Steppers, no side deals that bypass safety/payment records. Repeated false ready-times or prohibited items lead to warning, pause or removal.

### 3.3 Stepper recruitment, verification and training

Recruit by hall/block so supply matches routes. A Stepper based in Pent is valuable for Pent/Evandy jobs; a Stepper who lectures near the Business School is valuable at lunch. Recruitment channels: hall/JCR notices with permission, vendor counters, student associations, WhatsApp groups where admins consent, TikTok/Snapchat/Instagram, and referral from verified Steppers.

Verification must be completed before the first paid job: phone OTP, student ID check, selfie match, hall/hostel and block, MoMo payout name check, code of conduct, category restrictions and training quiz. Manual review is required in the pilot; automation may assist but must not silently reject students for poor ID-photo quality without a retry/appeal route.

Training, in person or live online plus short videos: route safety, hall entrance etiquette, sealed-package rule, pickup/delivery OTP, photo evidence, masked communication, prohibited items, medicine privacy, rain/heat, bicycle safety, what to do when recipient is absent, harassment reporting, and the absolute rule: **never enter a recipient’s room, never open a package, never accept product cash, never carry an item you are uncomfortable carrying.** A Stepper may decline or report a suspicious job without penalty.

### 3.4 Campus ambassadors, halls and JCRs

Ambassadors are trust builders, not poster spammers. Recruit one or two respected students per pilot hostel/block where possible, pay a transparent stipend or per-verified-signup rate with fraud controls, and train them on honest claims. Their job: explain prices, help vendors place QR codes, recruit Steppers, collect feedback, report route/access problems and host small demos.

Engage JCRs, hall executives, hostel management and vendor associations early. Offer value: safer hall-entrance delivery, student earning opportunities, feedback reports and a named Doorstep contact. Never use a hall/JCR logo, name or executive’s image without consent. Never imply University of Ghana endorsement unless written approval is obtained.

### 3.5 Standard operating procedures

**Normal:** vendor posts → recipient pays delivery/service MoMo → nearby/on-route offer → accept → seal + pickup code/photo → tracking → public meeting point → seal check + OTP → pending earnings → payout → ratings.

**No Stepper:** widen radius/route pool, update vendor/recipient, allow pre-pickup cancellation/refund. Record decline reasons to fix price/zones; never pressure unsafe acceptance.

**Recipient absent:** grace wait, masked contact, support. Options: collect from vendor, fair re-delivery fee, or return. Food/medicine follows vendor/pharmacy safety instructions; Steppers never eat/use/dispose on own decision.

**Vendor late:** arrival timestamp, revised ready time, recipient update; Stepper may leave after threshold without penalty, job re-offered, repeat delay affects vendor priority.

**Weather/events:** pause zones, extend estimates, approved transparent supplement only, restrict cycling when dangerous. Safety beats completion rate.

### 3.6 Support, incidents, disputes, quality and fraud

**Support:** cover 7am–11pm pilot hours; safety/payment first, active deliveries second. In-app help plus published WhatsApp/phone only when staffed. Outside hours show emergency guidance and reopening time.

**Disputes:** freeze payout if needed, preserve timeline/photos/codes/chat metadata, contact parties separately, decide on evidence, refund delivery/service for Doorstep/Stepper non-delivery, facilitate vendor-led product refund, provide appeal.

**Pre-launch incident playbooks:** theft/missing item, opened seal, wrong recipient, harassment/threat, accident, prohibited item, medicine privacy breach, payment without job, duplicate charge, wrong payout, account takeover, room-entry/off-campus demand. Each names owner, first response, evidence, communication, escalation, closure.

**Fraud/theft:** value caps, seals, dual OTP, photos, masked contact, velocity/device checks, manual pattern review, earnings hold, removal and referral where evidence supports it. No public social-media accusations. Guarantee reserve may compensate proven loss within published limits; it is not insurance unless licensed cover exists.

**Quality:** daily dashboard, weekly vendor/Stepper review, consenting-vendor test orders, route audits, rating-tag analysis. Publish service promises only when operations can keep them.

## 4. Marketing and growth

### 4.1 Positioning and message house

For recipients: “Too tired, busy, sick or stuck in lectures? A verified student heading your way can step it to your hall entrance from GH₵3 intra-block, plus GH₵1 service fee.”

For Steppers: “Earn on your way. See exactly what you’ll earn before you accept. Keep 95% of the delivery fee.”

For vendors: “Your customers already call and WhatsApp you. Doorstep gives you a verified student courier without buying a motorbike or building an app.”

Proof points must be earned. Before pilot results exist, say “pilot”, “verified Steppers”, “sealed package”, “OTP confirmation” and “price shown upfront”. Do not invent delivery counts, earnings, ratings, testimonials, university partnership or “thousands of students”.

### 4.2 Launch campaigns

**Counter-first:** QR poster at every partner vendor — “Order by call/WhatsApp. We’ll step it to your hall.” QR opens that vendor’s page, staff use Appendix A3. Highest intent, likely highest conversion.

**Hall/block demos:** with permission at Pent/Evandy/Bani/TF lunch/evening peaks; show sealed package, job-offer earnings screen and price guide; recruit Steppers by block.

**Freshspoon anchor:** offer Doorstep to Freshspoon Pent Block B customers for pilot blocks, track separately; anchor results must not masquerade as campus demand.

**Stepper recruitment:** “Earn on your way” with illustrative earnings/assumptions, route matching, flexible online/offline, no motorbike, exact payout rules.

**Exam/library:** only after reliability is proven — printing, provisions, food, essentials to public meeting points. Do not launch unproven operations into exam stress.

### 4.3 Channels

- **WhatsApp:** Vendor broadcast lists only with consent, hall/group admins’ permission, status content for ambassadors/vendors, click-to-chat support. No spam blasts to purchased numbers.
- **TikTok:** 20–40 second route videos: “Pent to Evandy in one step”, “What a Stepper sees before accepting”, “Seal, code, doorstep”. Captions always. No filming recipients without consent.
- **Snapchat:** Campus-native, ambassador-led, behind-the-scenes and Q&A. Dickson/Doorstep must control account access and consent; do not ask students for passwords.
- **Instagram:** Vendor spotlights, Stepper profiles with consent, price guide, safety explainers, Reels repurposed from TikTok.
- **On campus:** Counter QR, hall noticeboards with permission, vendor packaging stickers, Stepper vests/ID where appropriate, lecture-hall announcements only with lecturer/association permission.

### 4.4 Referral loops and retention

Recipient referral: give GH₵2 service-fee credit to referrer and new recipient after the new recipient’s first completed paid delivery, capped and fraud-checked. Stepper referral: bonus after the referred Stepper completes a set number of deliveries with good rating, not merely for signing up. Vendor referral: featured placement or seal/sticker credit after the referred vendor completes real jobs.

Retention is reliability plus habit: saved meeting point, favourite vendors, predictable prices, honest estimates, fast refunds, Stepper route schedules, vendor ready-time accuracy and occasional service-fee promotions funded from a capped marketing budget. Loyalty must not train students to expect free delivery forever. A later “Doorstep Pass” may be tested only if unit economics and MoMo recurring-payment rules support it.

### 4.5 Testimonials and social proof

Collect testimonials only from completed deliveries, with explicit consent for name, hall, photo/video and quote. Store consent record, date, order reference and withdrawal route. Edit for length without changing meaning. Label illustrative examples in pitch decks as illustrative. Early social proof can be process proof: verified Stepper count, partner vendor count, pilot zones, average acceptance time and completion rate — only when measured and dated.

---

## 5. Financial model

### 5.1 Unit economics — transparent and reconciled

Doorstep’s pilot revenue is not the product price and not the full delivery fee. It is 5% of the delivery fee plus the GH₵1 service fee.

| Example | Recipient pays | Stepper earns | Doorstep gross |
|---|---:|---:|---:|
| Intra-block delivery GH₵3 | GH₵3 + GH₵1 = **GH₵4.00** | 95% × GH₵3 = **GH₵2.85** | GH₵0.15 + GH₵1 = **GH₵1.15** |
| Average delivery GH₵6 | GH₵6 + GH₵1 = **GH₵7.00** | 95% × GH₵6 = **GH₵5.70** | GH₵0.30 + GH₵1 = **GH₵1.30** |
| Cross-campus delivery GH₵10 | GH₵10 + GH₵1 = **GH₵11.00** | 95% × GH₵10 = **GH₵9.50** | GH₵0.50 + GH₵1 = **GH₵1.50** |

The GH₵1 service fee is what makes small campus deliveries viable. Without it, an intra-block job gives Doorstep GH₵0.15 before payment, SMS, support and dispute costs. With it, Doorstep still keeps the promise that the Stepper receives 95% of the delivery fee.

**Illustrative variable cost per average GH₵7 order:**

- Payment gateway at 1.95% of GH₵7.00 = **GH₵0.14** rounded. Actual provider pricing must be confirmed in writing before launch.
- Payout allocation: **GH₵0.10**, assuming a GH₵1 MoMo payout transfer is batched across an average of 10 completed deliveries. Paying every job separately would destroy the model.
- SMS/WhatsApp/push and maps allocation: **GH₵0.08**.
- Support, dispute and guarantee reserve: **GH₵0.15**.
- **Total illustrative variable cost: GH₵0.47.**
- **Contribution per average order: GH₵1.30 − GH₵0.47 = GH₵0.83.**

Contribution is before fixed staff, marketing, rent, product development, tax and founder time. It is not profit.

### 5.2 Scenarios

Assumptions: 26 operating days per month, average delivery fee GH₵6, GH₵1 service fee, GH₵0.83 contribution per completed order. Fixed costs are illustrative lean operating costs and rise with volume for support/operations.

| Completed deliveries/day | Orders/month | Doorstep gross revenue | Contribution after variable costs | Illustrative fixed costs | Operating result before tax/dev. |
|---:|---:|---:|---:|---:|---:|
| 100 | 2,600 | GH₵3,380 | GH₵2,158 | GH₵9,000 | **−GH₵6,842** |
| 300 | 7,800 | GH₵10,140 | GH₵6,474 | GH₵9,000 | **−GH₵2,526** |
| 500 | 13,000 | GH₵16,900 | GH₵10,790 | GH₵9,000 | **+GH₵1,790** |
| 1,000 | 26,000 | GH₵33,800 | GH₵21,580 | GH₵12,000 | **+GH₵9,580** |

**Break-even:** At GH₵0.83 contribution and GH₵9,000 fixed costs, Doorstep needs about **10,843 completed orders/month**, or **417/day over 26 days**. If founder-led fixed costs are held to GH₵6,000, break-even falls to about **7,229/month**, or **278/day**. The pilot’s job is to prove whether Legon can reach and sustain that density in defined zones, not to pretend the first week will.

Sensitivity matters. If average delivery fee falls to GH₵4 because most jobs are intra-block, Doorstep gross becomes GH₵1.20 and contribution falls after gateway/support costs. If average fee rises to GH₵8 through cross-campus jobs, gross becomes GH₵1.40, but Stepper time per job rises and acceptance may fall. Batching two same-direction jobs is therefore economically powerful: two average orders produce GH₵2.60 Doorstep gross and GH₵11.40 Stepper earnings on one route, provided food quality, timing and recipient consent are protected.

### 5.3 Stepper and vendor economics

A Stepper completing 10 average deliveries earns **10 × GH₵5.70 = GH₵57.00** in delivery earnings. Fifteen average deliveries earn **GH₵85.50**. These are illustrative gross earnings before the Stepper’s own transport, data, food or bicycle costs, and they depend on demand, route, acceptance and time online. Doorstep must never advertise them as guaranteed daily income.

Vendors in the pilot keep their product revenue and product-payment relationship. Their benefit is delivery capacity, fewer “can you deliver?” calls handled by shop staff, and access to students who cannot come to the counter. Their costs are packaging/seals, staff time to post jobs accurately, and any future optional Doorstep vendor fee. Any future vendor commission must be tested against informal-vendor margins; a high commission will push vendors back to phone-and-friend delivery.

### 5.4 Pilot budget categories

Illustrative four-week public pilot budget, excluding major outsourced app-development fees and founder salary:

- Student/vendor research, route timing and survey incentives: **GH₵2,500**
- Brand, design assets, QR posters, stickers and Stepper ID/vest items: **GH₵4,500**
- Legal, registration, tax/data-protection advice and policy drafting: **GH₵4,000**
- Vendor/Stepper onboarding, training and ambassador stipends: **GH₵8,000**
- Launch marketing and referral credits, capped: **GH₵6,000**
- Pilot support/operations staffing: **GH₵8,000**
- Hosting, SMS/WhatsApp, maps, tools and payment testing: **GH₵2,500**
- Refund/guarantee reserve and payment float: **GH₵5,000**
- Contingency: **GH₵4,000**
- **Illustrative total: GH₵44,500**

If the app is outsourced, development, app-store, security testing and maintenance must be budgeted separately with milestones and source-code/IP ownership in writing. Do not spend the guarantee reserve on marketing.

### 5.5 Later revenue stack

After reliability is proven, test in this order: vendor featured placement, vendor subscription for staff tools/reports, campus brand sponsorships that do not compromise student trust, service-fee promotions funded by vendors/brands, in-app ordering commission where Doorstep actually provides demand and payment, printing/laundry/errand categories with clear pricing, and multi-campus licensing or central operations leverage. Do not add a recipient subscription, vendor commission and higher service fee at the same time; students and vendors must understand what changed and why.

---

## 6. Investor narrative and pitch outline

### 6.1 Narrative

Ghanaian campus commerce already happens by call, WhatsApp and MoMo. The missing piece is trusted, affordable movement inside campus. Motorbike delivery is too expensive and often cannot complete the last hundred metres into a hall/block. Informal “send someone” delivery is cheap but unaccountable. Doorstep turns students’ existing walking routes into a verified delivery network: vendors post jobs they already receive, Steppers see exactly what they will earn, recipients pay delivery by MoMo and confirm with an OTP, and every package is sealed.

Legon is the pilot because density, halls/hostels, Night Market/Bush Canteen vendors and Freshspoon’s Pent Block B base allow a narrow, measurable launch. The nationwide vision is a repeatable campus playbook — zones, meeting points, vendor onboarding, Stepper verification, ambassador recruitment and safety operations — adapted campus by campus.

Investors should be told plainly: this is an operations and trust business with software leverage, not a pure app. The moat is verified student supply by block, vendor counter presence, route data, hall/JCR relationships, safety record and brand trust.

### 6.2 Pitch deck outline

1. Problem: small intra-campus delivery; motorbikes costly/inconvenient, informal delivery untrusted.

2. Insight: students already walk the routes.

3. Solution: vendor-posted jobs, verified Steppers, GH₵3 intra-block zone pricing, MoMo, seal + OTP.

4. Pilot: Pent/Evandy/Bani/TF + Night Market/Bush Canteen, Freshspoon anchor, four-week metrics.

5. Money: GH₵6 + GH₵1 = GH₵7; Stepper GH₵5.70; Doorstep GH₵1.30 gross, GH₵0.83 illustrative contribution.

6. Market: Legon density, then criteria-led Ghana campuses; sourced enrolment/residence data, stated assumptions.

7. Competition: Bolt Food/Chowdeck/Glovo, campus apps, informal delivery; wedge is intra-campus informal-vendor/small-errand delivery.

8. Trust: verification, caps, seal, OTP, masked contact, ratings, disputes, OTC-only rule.

9. Traction: real dated pilot metrics only; before launch call it validation plan.

10. Financials/break-even, expansion playbook, team/ask tied to milestones.

Do not seek nationwide-expansion funding before Legon reliability is proven.

## 7. Risks, legal and regulatory

Not legal advice; obtain Ghanaian legal, tax, pharmacy, food-safety and data-protection advice before launch.

**Business/tax:** registration, TIN, receipts, VAT/levies/withholding as advised, daily MoMo/bank reconciliation, separation from Freshspoon/personal funds, and Stepper classification advice matching actual working arrangements.

**University permission:** private service unless UG agrees otherwise. Seek permission for posters, activation and campus-space use; respect hall/hostel/JCR/vendor/security rules.

**Data/privacy:** ID/selfie/phone/hall/location/MoMo data are sensitive. Minimise collection, encrypt, restrict staff access, retention/deletion rules, privacy notice, user rights, and compliance with Ghana’s Data Protection Act, 2012 (Act 843) as advised. Limit location to matching/active jobs.

**Pharmacy:** sealed OTC only from a licensed pharmacy/appropriate licensed seller as advised; no prescription/controlled medicine, medical advice, substitution, opening, or medicine name on outside label. Verify partner licence/pharmacist responsibility; if requirements cannot be met, remove medicine from pilot.

**Food safety:** vendor owns preparation, allergens, hygiene and packaging; Doorstep enforces seal, delivery-time/temperature-risk rules and may pause repeat-complaint vendors.

**Payments/fraud:** licensed provider, written fees/settlement/refunds, daily reconciliation, duplicate-charge/social-engineering controls, never ask MoMo PIN, block/review payout-name mismatch.

**Safety/insurance/safeguarding:** night/rain/traffic/harassment risk, meeting points, incident reporting, emergency guidance, insurance assessment for people/goods, harassment/discrimination/alcohol/prohibited-item policies, bans/appeals and campus referral. Guarantee reserve is not insurance; disclose limits and cap category/value accordingly.

**Business risks:** low density, peak supply, vendor ready-time, GH₵1 fee resistance, payment failure, theft, permission delay, copying, holiday/exam seasonality — each with owner and pilot metric.

## 8. Nationwide expansion roadmap and KPIs

### 8.1 Expansion criteria

Do not expand because a campus is famous. Expand when Legon proves: completion rate, acceptance time, repeat recipient use, vendor retention, Stepper earnings per online hour, dispute rate and contribution per order within targets set before the pilot. A new campus must have: dense residential blocks, informal vendors who take phone/WhatsApp orders, safe public meeting points, a local ambassador/operations lead, vendor anchor partners, payment/support coverage, and a route/zone map validated by walking it.

Candidate sequence to evaluate, not a promise: **KNUST** for scale and residential density, **UCC** and **UPSA** for distinct campus structures, **Ashesi** for a smaller controlled campus and founder familiarity, then other public/private tertiary institutions where criteria are met. Each campus gets its own zones and prices; Legon prices must not be copied blindly.

Expansion playbook per campus: research and route mapping, vendor anchor recruitment, hall/JCR/hostel engagement, Stepper recruitment by block, soft launch, four-week pilot metrics, then scale or stop. Centralise product, payments, brand, training and data; localise ambassadors, vendor relationships, meeting points and support escalation.

### 8.2 KPIs and dashboard

**North-star metric:** Completed, on-time, dispute-free deliveries per operating day.

Daily dashboard: jobs posted, payment conversion, acceptance rate/time, completion rate, cancellation by reason, median pickup wait, median delivery time by zone, late rate, dispute rate, refund value, active Steppers by block/hour, Stepper earnings per online hour, vendor active/retention, recipient repeat rate, average delivery fee, Doorstep gross and contribution per order, support response time and safety incidents.

Weekly review: cohort repeat use, vendor concentration, Stepper churn, rating distribution, fraud flags, zone profitability, marketing cost per first completed delivery, referral quality and testimonial consent count. Every KPI needs a definition, owner and target. Vanity downloads must never outrank completed deliveries.

---

## Appendix A: Pitch scripts, research guides and checklists

### A1. Vendor pitch script — 60 seconds

“Good afternoon, I’m [name] from Doorstep. We’re piloting a student delivery service around Pent, Evandy, Bani, TF, Night Market and Bush Canteen. Your customers can still order from you by call or WhatsApp and pay you directly for the food/items as they do now. When the order is ready, you post the delivery on Doorstep in about 30 seconds. The student pays delivery by MoMo — from GH₵3 intra-block plus GH₵1 service fee — and a verified student Stepper nearby picks up the sealed package and meets them at their hall entrance. You don’t need a motorbike or a new app for your customers. We’ll set up your counter QR code, train your staff, and give you seal stickers. We’re starting with a small pilot and measuring reliability before expanding. Can we onboard you for the pilot and do one test delivery today?”

If the vendor asks about cost: “In the pilot, Doorstep does not take a commission from your product sales. The recipient pays the delivery fee and GH₵1 service fee. If we introduce an optional vendor fee later, we’ll discuss it before it applies.” Only say this if it remains the approved pilot policy at launch.

### A2. Stepper pitch — 45 seconds

“Doorstep lets verified students earn money delivering sealed packages on routes they already walk. You go online when you’re free, set your route, and see exactly what you’ll earn before you accept — for example, a GH₵6 delivery pays you GH₵5.70. Intra-block starts at GH₵3 delivery, so you earn GH₵2.85. You keep 95% of the delivery fee. You walk or cycle, meet recipients at hall entrances, never enter rooms, never open packages and never carry cash for items. Earnings depend on demand and how many deliveries you complete; we won’t promise a fixed daily amount. Verification is student ID, selfie, hall/block and MoMo name check, plus short training.”

### A3. Recipient counter script

“Order from us by call or WhatsApp and pay us for your items. Then we’ll send you a Doorstep link to pay delivery by MoMo. A verified student will bring your sealed package to your hall entrance and you’ll confirm with a code.”

### A4. Student survey questions

Use a short survey, with consent and no unnecessary personal data. Ask: university/hall/block; how often you order food, provisions, printing or pharmacy items; how you order now; what delivery costs now; longest acceptable wait; price sensitivity at GH₵4 total intra-block and GH₵7 total average example; preferred meeting point; safety concerns; whether you would deliver as a Stepper; routes/times you walk most; bicycle access; MoMo network; what would stop you using Doorstep; open comment. Separate recipient and Stepper interest. Report sample size, date and recruitment method with results; a WhatsApp-group survey is directional, not representative proof.

### A5. Vendor interview guide

Ask: orders per day by call/WhatsApp/walk-in; peak times; current delivery method and cost; who delivers now; failed delivery problems; average order value; packaging/sealing; ready-time accuracy; staff phone access; MoMo product payment; areas customers request; categories you would not send with a student; what would make you stop using Doorstep; training/QR placement needs. Observe the counter during peak if the vendor agrees.

### A6. Stepper interview guide

Ask: hall/block, lecture routes and times, walking/cycling, phone/data constraints, minimum acceptable earning for 10, 20 and 30 minutes, safety concerns by time/place, categories you would refuse, payout timing preference, verification documents available, and what would make you quit. Do not lead with promised earnings.

### A7. Launch checklists

**Before soft launch:** Business/payment accounts ready; pricing zones walked and timed; vendor and Stepper verification working; MoMo payment, refund and payout tested; support rota staffed; incident playbooks printed/shared with ops; QR posters and seals delivered; privacy/terms published; emergency guidance verified; internal test deliveries completed; rollback/manual matching plan ready.

**Daily pilot checklist:** Active vendors and Steppers by zone, payment provider status, support queue, weather/campus events, unresolved disputes, payout batch, seal/sticker stock, yesterday’s completion/late/dispute metrics, one fix for today.

**Before expansion:** Pilot report with real metrics, unit economics reconciled to bank/MoMo records, safety/dispute review, vendor and Stepper retention, campus permission lessons, updated training, and a written go/no-go decision.

### A8. Testimonial consent wording

“I agree that Doorstep may use my quote, first name, hall/hostel and photo/video in its app, website, social media and investor materials. I understand I can withdraw consent by contacting Doorstep, and Doorstep will stop future use within a reasonable time.” Record name, contact, date, order reference, exact approved quote/media and any limits. Do not offer a reward that pressures a positive review; any incentive must be disclosed and must not depend on five stars.

---

## Appendix B: Terms and policy outlines

These outlines are for drafting with qualified Ghanaian counsel. They are not final legal terms.

**Recipient terms:** Service description, pilot zones/hours, price itemisation, delivery-only payment in pilot, product payment to vendor, meeting point duty, OTP duty, absent-recipient rules, prohibited items, refunds, liability limits, ratings, account suspension and complaint route.

**Stepper agreement:** Eligibility and verification, independent status as advised, code of conduct, sealed-package and prohibited-item rules, safety duties, earnings calculation — 95% of delivery fee, service fee retained by Doorstep — payout timing/threshold, taxes, insurance/guarantee limits, strikes/appeals, confidentiality and termination.

**Vendor agreement:** Accurate job posting, product-payment responsibility, packaging/sealing, ready times, licences, food/pharmacy compliance, prohibited items, staff access, ratings, pause/removal, data use and future-fee notice.

**Privacy notice:** Data collected, purpose, lawful basis as advised, location use, ID/selfie retention, sharing with payment/support providers, security, user rights, children/vulnerable users, contact for privacy requests.

**Safety and prohibited-items policy:** No prescription/controlled medicine in pilot, no alcohol where prohibited, no cash/valuables, no weapons/illegal items, no unsealed food, no item a Stepper reasonably believes is unsafe. Right to refuse and report without penalty.

**Refund and guarantee policy:** Delivery/service refund triggers, product-refund responsibility, evidence, timelines, guarantee reserve limits and exclusions, duplicate-charge handling and appeal.

**Community guidelines:** Respect, no harassment/discrimination, masked communication, no room entry, no off-platform payment pressure, rating honesty, testimonial consent and reporting.

---

## Part 4 decision summary

Doorstep should launch as a trusted, student-powered, intra-campus network — not as a cheaper copy of motorbike delivery. The brand promise is **“Delivered by a student heading your way.”** The operating promise is sealed package, verified Stepper, public meeting point, OTP confirmation and honest prices. The financial promise is equally clear: **GH₵6 delivery + GH₵1 service = GH₵7 paid; Stepper earns GH₵5.70; Doorstep gross is GH₵1.30 before costs.**

If the Legon pilot proves density, reliability and repeat use, Doorstep earns the right to expand campus by campus across Ghana. If it does not, the pilot data will show whether pricing, supply, vendor readiness or trust must be fixed before more money is spent.
