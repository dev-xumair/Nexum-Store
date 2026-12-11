# docs/FREE_TIER_LIMITS.md — Nexum-Store Free-Tier Discipline

> Product: Nexum-Store · Stage: STAGE 2 blueprint  
> Target: Cloudflare Pages / D1 / R2 free tiers · No paid infrastructure  
> Status: POLICY LOCKED (no implementation yet)

---

## 1. Free-tier quotas (Cloudflare, as of specification)

| Service | Free tier | MVP fit |
|---|---|---|
| Cloudflare Pages | Unlimited builds, 500MB deployment, 100k requests/day | Sufficient |
| D1 | 5GB storage, 100k reads/day, 10k writes/day, 1GB egress/month | Sufficient for MVP |
| R2 | 10GB storage, 1M Class A ops, 10M Class B ops/month | Sufficient |
| Turnstile | 1M requests/month free | Sufficient |
| Cloudflare Web Analytics | Free | Included |
| Resend | ~3k emails/month free | Optional; sufficient for MVP |

---

## 2. Design rules to stay free

1. **Pagination everywhere:** catalog, orders, admin lists, media — default page size 20, max 100. No full catalog loads.
2. **Indexes on all query/sort columns:** prevents full table scans; keeps D1 reads cheap.
3. **Server calculations:** totals, discounts, shipping computed server-side; no client fetching large datasets to compute.
4. **Efficient queries:** select only needed columns; avoid `SELECT *`; filter in SQL not in memory.
5. **Small payloads:** API responses trimmed; images sized appropriately (2MB limit).
6. **Minimal D1 writes:** cart updates batched; inventory decremented once per order; no polling.
7. **Minimal R2 operations:** direct presigned uploads (client→R2) bypass Workers for bytes; one presigned GET per image render.
8. **No unnecessary third-party services:** email optional (Resend free or console); analytics = Cloudflare Web Analytics (built-in).
9. **No paid-only infrastructure:** no VPS, no separate backend, no paid gateway in MVP.

---

## 3. What to avoid

- Unbounded queries (`SELECT * FROM products` without limit).
- Polling (no long-polling cart/order status; use page navigation).
- Full catalog loads on homepage (limit featured/new to ~12).
- Excessive D1 writes per user action (batch cart writes).
- Unnecessary R2 operations (no re-uploading unchanged images).
- Paid gateways (Stripe/PayPal) in MVP — manual methods only.
- Large video files (optional videos only; not in MVP).

---

## 4. Monitoring free-tier usage

- Cloudflare dashboard: D1 reads/writes, R2 ops/storage, Pages requests.
- Set alerts at 70% of free-tier limits.
- Log slow queries; add indexes.

---

## 5. Decisions requiring no user input

- Free-tier design is mandatory (defined by master specification).
- Pagination + indexes + server calculation rules apply globally.

## 6. Decisions requiring user input

- Specific alert thresholds.
- Whether to upgrade to paid D1/R2 if MVP outgrows free tier (future decision, not now).

---

*End of docs/FREE_TIER_LIMITS.md (Stage 2 blueprint — policy locked).*