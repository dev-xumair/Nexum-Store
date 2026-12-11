# docs/SECURITY.md — Nexum-Store Security Architecture

> Product: Nexum-Store · Stage: STAGE 2 blueprint  
> Status: DESIGN LOCKED (no source implementation yet)

---

## 1. Threat model & enforcement layers

Every control is assigned to one or more layers: CLIENT (browser — never trusted), SERVER (Next.js server actions / API routes), DATABASE (D1 constraints), CLOUDFLARE (WAF/Pages/Turnstile). Authorization decisions are **never** made solely on the client.

---

## 2. Control matrix (part 1)

| Threat | Defense | Layer | Notes |
|---|---|---|---|
| IDOR (access another user's order/address/cart) | Ownership check: `resource.userId === session.userId`; admin routes require admin role | SERVER | Applied in every server action reading user-scoped resources |
| Unauthorized admin access | Role check `session.user.role in [admin, super_admin]` on all `(admin)` routes; layout-level guard | SERVER | Middleware-equivalent wrapper; role never client-set |
| Client-side price manipulation | Totals recalculated server-side from D1 cart + coupon + shipping rate; order total never from client | SERVER + DATABASE | Client sends only item IDs/quantities |
| Client-side stock manipulation | Stock decremented atomically in D1 during order placement; `quantity - reserved >= requested` enforced server-side | SERVER + DATABASE | Client cannot set stock |
| Client-side role manipulation | Role stored only in server session cookie; client never receives a role token; role checked per request | SERVER + CLOUDFLARE | Cookie httpOnly, secure |
| Payment status manipulation | `payments.status` set only by server after proof review or COD logic; client cannot mark paid | SERVER | Payment proof reviewed by admin before `paid` |

| Unauthorized media access | R2 bucket private; payment proofs and served images via presigned URLs or server proxy; ownership check before presign | SERVER + CLOUDFLARE (R2) | No public R2 bucket |
| Unauthorized order access | `orders.userId === session.userId` OR admin role; order snapshot protects history | SERVER | |
| Duplicate order submission | `orders.idempotencyKey` unique; client must send idempotency key; duplicate key rejected | SERVER + DATABASE | |
| Duplicate payment events | `payment_events.idempotencyKey` unique; replayed webhooks rejected | SERVER + DATABASE | |
| Negative stock / overselling | Inventory reservation + atomic decrement; CHECK `quantity >= 0`; oversell blocked at order placement | SERVER + DATABASE | |
| Unsafe uploads | MIME allowlist (image/*, application/pdf), max 5MB, filename sanitized to ULID + extension, no execution path | SERVER | R2 private; metadata stored in `payment_proofs`/`media_assets` |
| SQL injection | Drizzle ORM parameterized queries; no string-concatenated SQL | SERVER | |
| Secret leakage | Secrets only in `.env` (gitignored) + Cloudflare secrets; never in client code; `.env.example` has placeholders only | SERVER + CLOUDFLARE | `NEXT_PUBLIC_*` only for truly public values |
| Unsafe errors | Server returns generic error messages to client; detailed errors logged server-side only; no stack traces to browser | SERVER | Next.js error handling configured |

---

## 3. Input validation (Zod)

All server actions / API routes validate input with Zod schemas (`src/lib/validations.ts`):
- Email, phone (Pakistan format), password strength, postal code, quantity (positive int, max 99), price (never accepted from client for catalog), coupon code format, ULID IDs, status enums.
- Invalid input → 400 with generic message; never reveals internal structure.

---

## 4. Rate limiting & bot protection

- **Turnstile:** widget on sign-in, sign-up, checkout. Server verifies `secretKey` + `response` via Cloudflare Turnstile siteverify. Fail → 400.
- **Auth rate limiting:** failed sign-in attempts limited per email + IP (server-side counter). Generic failure message (no user enumeration).
- **Checkout rate limiting:** per IP + per user to prevent cart exhaustion / order spam.
- **Upload rate limiting:** per user per hour for payment proofs/media.

---

## 5. Secrets & environment

| Secret | Source | Client visible? |
|---|---|---|
| BETTER_AUTH_SECRET | `.env` / Cloudflare secret | No |
| D1 database binding | wrangler.jsonc + `env.DB` | No (server only) |
| R2 bucket binding | wrangler.jsonc + `env.BUCKET` | No |
| TURNSTILE_SECRET_KEY | `.env` / Cloudflare secret | No (site key is public) |
| RESEND_API_KEY | `.env` / Cloudflare secret (optional) | No |
| NEXT_PUBLIC_SITE_URL | `.env` | Yes (public URL only) |

No `NEXT_PUBLIC_*` secrets. `.env` gitignored; `.env.example` committed with placeholders.

---

## 6. Error handling

- Server catches all errors, logs detailed message + stack server-side.
- Client receives `{ error: "generic message" }` with HTTP status; never database errors, file paths, or stack traces.
- Validation errors return field-level messages without exposing schema internals.

---

## 7. Headers & transport

- HTTPS enforced by Cloudflare Pages (TLS).
- Recommended headers via `next.config.js` / Pages `_headers`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Content-Security-Policy` (strict, allows self + trusted CDNs).
- Cookies: `Secure`, `HttpOnly`, `SameSite=Lax`, `Domain` scoped.

---

## 8. Decisions requiring no user input

- Authorization enforced server-side only (defined by security best practice + master specification).
- Private R2 bucket for payment proofs (defined by master specification).
- Idempotency keys for orders/payment events (defined by master specification).
- Integer cents for money (defined by master specification).
- No client-trusted totals/roles/stock (defined by master specification).

---

## 9. Decisions requiring user input

- Specific CSP directives (may need to adjust for fonts/images/CDN).
- Turnstile site key / secret values (obtained from Cloudflare dashboard).
- Whether to enable Cloudflare WAF rules (free tier includes some).
- Email verification requirement before login.

---

*End of docs/SECURITY.md (Stage 2 blueprint — design locked).*
| Coupon manipulation | Coupon validity (dates, usage limit, min order, active) validated server-side; discount computed server-side | SERVER + DATABASE | Coupon code + order matched server-side |