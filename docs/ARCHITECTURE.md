# docs/ARCHITECTURE.md — Nexum-Store Final Architecture

> Product: Nexum-Store · Developer: NazimX_NX · Owner: Pushpa's Shop  
> Stage: STAGE 2 — Architecture Reconciliation & Execution Blueprint  
> Status: DECISIONS LOCKED (no source implementation yet)

---

## 1. Target Architecture (locked by master specification)

```
Browser / Mobile
        │
        ▼
Next.js 16 App Router  (TypeScript, Tailwind v4)
        │  Server Actions + API Routes under Cloudflare Pages
        ▼
Cloudflare Workers  (Pages Functions)
        │
        ▼
Cloudflare D1  (relational database, via Drizzle ORM)
Cloudflare R2  (object storage, private buckets)
```

Supporting systems:
- **Better Auth** — authentication, sessions, roles (customer / staff / admin / super_admin)
- **Turnstile** — bot protection on auth + checkout
- **Cloudflare Web Analytics** — privacy-friendly analytics
- **Resend (optional)** — transactional email (order confirmations, password resets)
- **GitHub** — source control + CI
- **Cloudflare Pages** — deployment target (Workers runtime)

The application remains a **real Next.js application**. It is NOT converted to Vite, SPA, Supabase, Firebase, Bolt, or a separate Express/admin app.

---

## 2. Cloudflare adapter decision (LOCKED)

**Adapter:** `@cloudflare/next-on-pages` (officially supported Next.js → Cloudflare Pages adapter).  
**Runtime:** Cloudflare Pages Functions (Workers).  
**Config:** `wrangler.jsonc` at repo root.  
**Build:** `next build` → `npx @cloudflare/next-on-pages` (generates `_worker.js` + `_routes.json`) → `wrangler pages deploy`.

Why: officially supported by Cloudflare; keeps Next.js App Router, server actions, API routes intact; D1/R2 bindings exposed via `env`; free-tier compatible.

**Not chosen:** Vercel, OpenNext, standalone Node/Express backend. Requires no user input — defined by master specification.

---

## 3. ORM / query layer decision (LOCKED)

**ORM:** Drizzle ORM + `drizzle-orm/d1` driver + `drizzle-kit` migrations.  
**Why:** D1 is SQLite-compatible but `better-sqlite3` is unavailable on Workers. Drizzle's D1 driver works over HTTP via `db.prepare(...)`. Better Auth integrates via its Drizzle adapter. Avoids Prisma (no native D1) and raw SQL (less type safety).

---

---

## 4. Reuse / Adapt / Replace / Remove / Preserve (NextMerce code)

| Asset | Decision | Rationale |
|---|---|---|
| Header, Footer, Home, Shop, ShopDetails, ProductItem, Breadcrumb | REUSE | Existing good UI; keep as presentational components |
| QuickViewModal, PreviewSlider, CartSidebarModal | REUSE | Transient UI modals; keep |
| Fonts, public images | REUSE | Assets; keep |
| Tailwind CSS v4 + `src/app/css/*` | REUSE | Styling foundation; keep |
| `src/app/(site)/layout.tsx` structure | ADAPT | Keep layout shell; wire Better Auth session provider |
| Cart (Redux `cart-slice`) | REPLACE | Move to D1-backed server cart; Redux only for transient UI |
| Wishlist (Redux `wishlist-slice`) | REPLACE | Move to D1-backed server wishlist |
| Checkout (hardcoded `$1072.00` totals) | REPLACE | Server-calculated totals; keep UI layout |
| Signin/Signup (static forms, next-auth unused) | REPLACE | Better Auth real auth; keep form UI layout |
| MyAccount (hardcoded user) | REPLACE | Real profiles/addresses/orders from D1 |
| Catalog (`shopData.ts` hardcoded) | REPLACE | D1 products + seed |
| Orders (`ordersData.tsx` hardcoded) | REPLACE | D1 orders |
| Blog data (`blogData.ts`) | ADAPT | Keep UI; optionally move content to D1/site_settings |
| next-auth, next-sanity, sanity, nodemailer | REMOVE | Unused; replace with Better Auth / Resend optional |
| `next.config.js` (empty) | ADAPT | Add Pages adapter output config |
| `tsconfig.json` (`strict: false`) | ADAPT | Enable `strict: true` (migration) |
| README upstream attribution | PRESERVE | Keep NextMerce license/attribution where legally required |

---

## 5. Final directory structure

```
nexum-store/
├── .env.example
├── .gitignore
├── next.config.js              (Pages adapter output)
├── package.json
├── tsconfig.json               (strict: true)
├── wrangler.jsonc              (D1 + R2 bindings, Pages deploy)
├── drizzle.config.ts           (D1 driver, migrations output)
├── src/
│   ├── app/
│   │   ├── (site)/             (storefront route group)
│   │   ├── (admin)/            (Admin routes, role-guarded)
│   │   └── api/                (webhooks, upload endpoints)
│   ├── lib/                    (auth.ts, db.ts, r2.ts, turnstile.ts, validations.ts)
│   ├── server/                 (catalog.ts, cart.ts, checkout.ts, orders.ts, coupons.ts, admin.ts, payments.ts)
│   ├── components/             (site/, admin/, common/, ui/)
│   └── types/                  (db.ts, generated)
├── drizzle/
│   ├── meta/
│   └── migrations/             (versioned SQL)
├── public/images/              (existing assets, preserved)
└── docs/                       (all spec documents)
```

No unnecessary folders. `src/lib` and `src/server` separate to enforce server-only boundary. `drizzle/migrations/` holds versioned SQL.

---

## 6. Technology versions (target)

| Tool | Version | Purpose |
|---|---|---|
| next | 16.4.6 | Framework (kept) |
| react / react-dom | 19.3.1 | UI (kept) |
| tailwindcss | 4.3.5 | Styling (kept) |
| @tailwindcss/postcss | 4.3.5 | Tailwind v4 plugin (kept) |
| typescript | 5.2.2 → latest 5.x | Type check (strict) |
| drizzle-orm | latest | ORM |
| drizzle-kit | latest | Migrations |
| drizzle-orm/d1 | latest | D1 driver |
| better-auth | latest | Auth + sessions + roles |
| @cloudflare/next-on-pages | latest | Pages adapter |
| wrangler | latest | Cloudflare CLI/dev |
| zod | latest | Validation |
| react-hot-toast | 2.6.1 | Toasts (kept) |
| swiper | 14.4.0 | Carousel (kept) |
| @reduxjs/toolkit, react-redux | kept | Transient UI only |
| nodemailer | removed | unused |
| next-auth, next-sanity, sanity | removed | unused |

Install in Stage 3: `better-auth`, `drizzle-orm`, `drizzle-kit`, `zod`, `wrangler`, `@cloudflare/next-on-pages`, `@types/node`, `eslint-config-next`. Remove `next-auth`, `next-sanity`, `sanity`, `nodemailer` (email via Resend optional).

---

## 7. Configuration decisions

- `wrangler.jsonc`: D1 database binding (`DB`), R2 bucket binding (`BUCKET`), Turnstile secret, Better Auth secret, Resend key (optional), deployment project name.
- `.env.example`: all required secrets with placeholder values; no real secrets committed.
- `tsconfig.json`: `strict: true`, path alias `@/*` → `./src/*`.
- `next.config.js`: output for Pages adapter, image domains if needed.

---

*End of docs/ARCHITECTURE.md (Stage 2 blueprint — decisions locked).*
