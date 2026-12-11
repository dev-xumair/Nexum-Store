# docs/TESTING.md — Nexum-Store Test Matrix

> Product: Nexum-Store · Stage: STAGE 2 blueprint  
> Status: MATRIX LOCKED (no tests written yet)

---

## 1. Test layers

| Layer | Tool (proposed) | Scope |
|---|---|---|
| Unit | vitest | Pure functions: validations, price calc, phone normalization, Zod schemas |
| Integration | vitest + D1 local / supertest-like | Server actions, API routes, DB queries, auth session resolution |
| E2E | Playwright | Full browser flows (storefront + admin) |
| Security | custom + Playwright | IDOR, privilege escalation, price/stock/role/payment tampering, upload safety |
| Production smoke | Playwright (against deployed prod) | Critical path after every deploy |

No test framework installed yet (Stage 3 decision: vitest + Playwright).

---

## 2. Customer E2E (Playwright)

1. **Browse** — homepage loads, products listed from D1.
2. **Search** — search by product name / SKU / brand / category returns results.
3. **Filter** — category, brand, price, availability, compatibility filters apply server-side.
4. **Product detail** — product page loads; variant selectors (color/storage) work; add to cart.
5. **Variant** — selecting variant updates price/stock UI; cart uses variant.
6. **Cart** — add/update quantity/remove; persists across sessions (D1); guest cart works.
7. **Wishlist** — add/remove; persists (D1, logged-in).
8. **Checkout** — fill address; totals recalculated server-side; choose payment method.
9. **COD** — place COD order → order created, `paymentStatus` pending, confirmation shown.
10. **Manual payment** — place JazzCash/Easypaisa/Bank order → upload payment proof → success page.
11. **Account** — sign up/sign in; view profile; add/edit address; view own orders.
12. **Orders** — view own order detail; cannot view another user's order (IDOR negative test).

---

## 3. Admin E2E (Playwright)

1. **Login** — admin credentials sign in; dashboard loads with stats.
2. **Dashboard** — stats reflect real data; low-stock alerts show.
3. **Products** — create/edit/disable product; variant CRUD works.
4. **Variants** — add variant; price adjustment reflects on storefront.
5. **Stock** — adjust inventory; movements recorded; low-stock flagged.
6. **Orders** — list orders; change status; mark COD order paid.
7. **Payment proof** — review pending proof; approve/reject; order status updates.
8. **Customers** — list users; super_admin activates/deactivates.
9. **Coupons** — create coupon; verify it applies at checkout.
10. **Shipping** — create zone/rate; checkout shipping cost reflects zone.
11. **Settings** — update store name/bank details; reflected on storefront/checkout.
12. **Audit** — sensitive action (e.g. approve proof) creates audit log entry.

---

## 4. Security tests

| # | Test | Expected |
|---|---|---|
| S1 | Customer accesses `/admin/*` directly | 403 / redirect |
| S2 | Customer accesses another user's order (`/account/orders/[otherId]`) | 403 |
| S3 | Customer modifies price in checkout request | Server total unchanged (recalculated) |
| S4 | Customer sets negative quantity / qty > stock | Rejected; stock not oversold |
| S5 | Customer attempts role escalation (sets admin in request) | Role unchanged; 403 if admin action |
| S6 | Customer tampers payment status to `paid` | Payment remains `pending_proof`/`unpaid` |
| S7 | Unauthorized access to payment proof R2 object | 403 / no public URL |
| S8 | Invalid IDs (non-ULID) in requests | 400 |
| S9 | Invalid quantity (0, negative, non-integer) | 400 |
| S10 | Coupon abuse: expired coupon, over limit, min-order not met | Rejected; discount not applied |
| S11 | Duplicate order submission (same idempotency key) | Second rejected |
| S12 | Duplicate payment event replay | Rejected (idempotencyKey) |
| S13 | Malformed upload (wrong MIME, .html, .php) | Rejected |
| S14 | Oversized upload (>5MB proof, >2MB image) | Rejected |
| S15 | Failed sign-in rate limiting | Generic message; no user enumeration |
| S16 | SQL injection attempt in search/filter | Parameterized; no error leakage |

---

## 5. Production smoke tests (post-deploy)

- Homepage loads < 3s; products from D1.
- Sign-up → verify → sign-in → add to cart → checkout (COD) → order confirmation.
- Admin login → dashboard → create product → appears on storefront.
- Unauthorized route → 401/403.
- Turnstile present on sign-in/checkout.

---

## 6. Free-tier considerations for tests

- Vitest unit tests run locally (no D1 needed for pure functions).
- Integration tests use local D1 (`wrangler d1`) — no production D1 writes.
- Playwright E2E runs against a staging/preview deployment or local `wrangler dev` — avoid production D1 writes in CI.
- Limit E2E test count to keep CI fast and cheap.

---

## 7. Decisions requiring no user input

- Test matrix scope defined by master specification (unit/integration/E2E/security/production smoke).
- Customer + admin E2E flows as listed.
- Security test list as listed.

## 8. Decisions requiring user input

- Final test tool selection (vitest + Playwright proposed; Cypress alternative).
- CI test execution schedule.
- Staging environment URL for E2E.

---

*End of docs/TESTING.md (Stage 2 blueprint — matrix locked).*