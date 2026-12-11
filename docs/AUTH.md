# docs/AUTH.md — Nexum-Store Authentication (Better Auth)

> Product: Nexum-Store · Stage: STAGE 2 blueprint  
> Auth: Better Auth + D1 (via Drizzle adapter) · Roles: customer / staff / admin / super_admin  
> Status: DESIGN LOCKED (no source implementation yet)

---

## 1. Integration choice

- **Library:** `better-auth` (latest).
- **Database adapter:** Better Auth Drizzle adapter, Drizzle pointed at Cloudflare D1 via `drizzle-orm/d1`.
- **Session storage:** D1 `sessions` table (Better Auth managed).
- **Account storage:** D1 `accounts` table (OAuth, optional future).
- **Verification storage:** D1 `verifications` table (email verification, password reset).
- **Cookie-based sessions:** secure, httpOnly, sameSite=lax, domain-scoped to the production domain.
- **No JWT in client:** session token in cookie only; server validates on each request.

---

## 2. Roles (enforced server-side)

| Role | Can |
|---|---|
| customer | browse, cart, wishlist, checkout, own orders, own profile/addresses |
| staff | view orders, process shipping, approve payment proofs (limited) |
| admin | full catalog, orders, customers, coupons, shipping, media, settings, audit logs |
| super_admin | all admin + role management, user activation/deactivation, system settings |

Roles stored on `users.role` (TEXT CHECK constraint). Role changes are server-only; client can never set or escalate role. Admin/super_admin routes guarded by server middleware/checking `session.user.role`.

---

## 3. Auth flows

### Registration
1. Client submits email + password (+ optional name) to Better Auth `signUp` API route.
2. Server validates email format, password strength (min 8), unique email.
3. Better Auth hashes password (bcrypt), creates `users` row with role `customer`, emailVerified null.
4. Better Auth creates `verifications` entry + sends email verification (Resend optional / console in dev).
5. Session created only after email verification (optional config; dev may auto-verify).
6. Turnstile token verified on signup endpoint (bot protection).

### Login
1. Client submits email + password + Turnstile token.
2. Server verifies Turnstile, validates credentials via Better Auth `signIn`.
3. On success: Better Auth creates `sessions` row + session cookie.
4. Failed attempts: rate-limit by email + IP (server-side); generic error message (no user enumeration).
5. Role returned only in server session, never in a client-trusted token.

### Logout
1. Better Auth `signOut` API route clears session cookie + deletes `sessions` row.
2. Server invalidates all sessions for user on password change / role change / ban (security).

### Sessions
- Session cookie: `secure`, `httpOnly`, `sameSite=lax`, `maxAge` (e.g. 30 days), refresh on activity.
- Server reads `Authorization`/cookie in every server action + API route; resolves user + role from `sessions` + `users`.
- Session expiry enforced in D1; expired sessions cleaned up periodically.

### Profile & addresses
- `profiles` (one-to-one with `users`) stores phone, DOB, gender.
- `addresses` (one-to-many) stores customer addresses; `isDefault` flag.
- All profile/address writes server-side; ownership enforced (`address.userId === session.userId`).
- Addresses required at checkout; snapshot into `orders.shippingAddress` at order time.

### Authorization
- Every server action / API route: `const session = await auth.api.getSession({ headers })`; if null → 401.
- Admin routes: additionally `session.user.role` must be `admin` or `super_admin` (or `staff` for limited actions) → else 403.
- Customer routes: resource ownership check (`order.userId === session.userId`, `address.userId === session.userId`) → else 403.
- Role changes: only `super_admin`; logged in `admin_audit_logs`.

### Admin protection
- Admin route group `(admin)` protected by a layout-level server check (middleware-equivalent in Pages Functions / wrapper).
- `super_admin` can promote/demote users; `admin` cannot change roles.
- Staff scoped to orders/shipping/payment-proofs only.

### Session security
- Password change invalidates all existing sessions (Better Auth `signOut` all).
- Email change triggers re-verification; old email sessions not auto-carried.
- Session token rotated on login; sensitive operations (payment proof approval, role change) require re-auth / recent session.
- No session data in localStorage; no role in client-trusted storage.

---

## 4. Endpoints (Better Auth routes)

- `GET/POST /api/auth/sign-up`
- `GET/POST /api/auth/sign-in`
- `GET/POST /api/auth/sign-out`
- `GET/POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`
- `GET /api/auth/verify-email`
- `GET/POST /api/auth/session` (custom wrapper to return role + profile)

All under `/api/auth/` handled by Better Auth handler in Next.js Pages Functions adapter.

---

## 5. Decisions requiring no user input

- Better Auth chosen (defined by master specification; replaces unused next-auth).
- D1 as auth database (defined by master specification).
- Roles fixed to customer/staff/admin/super_admin (defined by master specification).
- Cookie-based sessions (Better Auth default, secure-by-default).
- Email verification on signup (Better Auth default behavior).

---

## 6. Decisions requiring user input

- Email provider: Resend (optional) vs console-log in dev vs nodemailer SMTP. Resend is free-tier friendly but requires account setup.
- Whether email verification is required before login (dev convenience vs production security).
- Session maxAge / refresh policy values.
- OAuth providers (Google/GitHub) — optional future; not in MVP.

---

*End of docs/AUTH.md (Stage 2 blueprint — design locked).*