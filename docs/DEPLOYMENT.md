# docs/DEPLOYMENT.md — Nexum-Store Deployment Plan

> Product: Nexum-Store · Stage: STAGE 2 blueprint  
> Target: Cloudflare Pages (Workers) + D1 + R2 · Free-tier  
> Status: PLAN LOCKED (no deployment performed yet; credentials not yet available)

---

## 1. Deployment path

```
Local development (wrangler dev + next dev)
        │
        ▼
GitHub push (main branch)
        │
        ▼
Cloudflare Pages (via wrangler pages deploy / CI)
        │
        ▼
D1 migrations (wrangler d1 migrations apply)
        │
        ▼
R2 bucket created + bound
        │
        ▼
Environment secrets configured (Cloudflare dashboard / wrangler secret)
        │
        ▼
Production deployment
        │
        ▼
Production smoke tests
```

## 2. Local development

- `wrangler.jsonc` configures local D1 (`wrangler d1 create nexum-store-dev`) + local R2 bucket.
- `npm run dev` runs `next dev` (Turbopack) + `wrangler dev` for Pages Functions local emulation.
- `.env` (gitignored) holds local secrets mirroring `.env.example`.
- Drizzle: `drizzle-kit generate` creates migrations from schema; `drizzle-kit apply` applies to local D1.

## 3. Cloudflare compatibility (verified path)

- **Adapter:** `@cloudflare/next-on-pages` — officially supported for Next.js on Cloudflare Pages.
- **Runtime:** Cloudflare Pages Functions (Workers). D1 + R2 exposed via `env` bindings in Functions and server actions.
- **Not using:** Vercel, OpenNext, standalone server. Next.js App Router preserved end-to-end.
- **Verification pending:** actual `wrangler pages deploy` + D1 bind requires a Cloudflare account. Cannot claim deployment works until credentials available and a deploy is attempted.

## 4. D1 migrations

- `drizzle.config.ts` points to D1 driver, output `./drizzle/migrations`.
- Stage 3: write schema (`src/server/db/schema.ts` or `drizzle/schema.ts`), run `drizzle-kit generate` → SQL files in `drizzle/migrations/`.
- Apply: `wrangler d1 execute nexum-store-prod --file=./drizzle/migrations/0001.sql`.
- Seed: seed script (brands, categories, products, shipping zones, admin user) applied after migrations.

## 5. R2 setup

- Create R2 bucket (e.g. `nexum-store-media`) via wrangler/dashboard.
- Bind in `wrangler.jsonc` as `BUCKET`.
- Free tier: 10 GB storage, 1,000,000 Class A operations, 10,000,000 Class B operations/month — sufficient for MVP.

## 6. Environment secrets (Cloudflare)

Set via `wrangler secret put` or Cloudflare dashboard (never commit):
- `BETTER_AUTH_SECRET`
- `TURNSTILE_SECRET_KEY`
- `RESEND_API_KEY` (optional)
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (public, safe)
- `NEXT_PUBLIC_SITE_URL`

D1/R2 bindings configured in `wrangler.jsonc`, not secrets.

## 7. Production deployment commands (Stage 3)

```bash
# Build
npm run build
# Deploy Pages
npx wrangler pages deploy . --project-name nexum-store --commit-main
# Apply D1 migrations (production D1 DB)
npx wrangler d1 execute nexum-store-prod --file=./drizzle/migrations/0001_initial.sql
# Seed
npx tsx scripts/seed.ts  (against prod D1 via binding)
```

## 8. Production smoke tests

After deploy:
- Homepage loads; shop lists products from D1 (not static).
- Sign-up → email verification → sign-in works (Better Auth).
- Add to cart → persists (D1).
- Checkout → server-calculated totals → order created → payment proof upload → admin review.
- Admin login (admin role) → dashboard + product CRUD.
- Unauthorized access attempts → 401/403.
- Turnstile blocks bot-like checkout attempts.

**Deployment cannot be claimed successful until a real deploy + smoke test is executed with Cloudflare credentials.**

---

## 9. CI (GitHub)

- GitHub Actions: on push to `main`, run `npm ci`, `npm run lint`, `npm run build` (Pages adapter build), `wrangler pages deploy`.
- Secrets (Cloudflare API token) stored in GitHub repository secrets.
- D1 migrations applied via workflow or manually.

---

## 10. Decisions requiring no user input

- Cloudflare Pages + Workers target (defined by master specification).
- `@cloudflare/next-on-pages` adapter (official Next.js-on-Cloudflare path).
- D1 + R2 bindings via `wrangler.jsonc`.
- Free-tier design (no paid infra required).

## 11. Decisions requiring user input / external dependencies

- Cloudflare account credentials (API token, account ID) — not yet available.
- Production D1 database name + R2 bucket name.
- Turnstile site key/secret (Cloudflare dashboard).
- Domain configuration (Pages custom domain) — optional.
- Resend account (optional email).

---

*End of docs/DEPLOYMENT.md (Stage 2 blueprint — plan locked).*