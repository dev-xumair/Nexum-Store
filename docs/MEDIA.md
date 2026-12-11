# docs/MEDIA.md — Nexum-Store R2 Media Architecture

> Product: Nexum-Store · Stage: STAGE 2 blueprint  
> Storage: Cloudflare R2 (private buckets) · Access: presigned URLs / server proxy  
> Status: DESIGN LOCKED (no source implementation yet)

---

## 1. R2 bucket strategy

- **One private R2 bucket** for all media (simpler free-tier: one bucket).
- Bucket is **private** — no public access, no public object URLs.
- Objects organized by prefix:
  - `products/<productId>/` — product images
  - `products/<productId>/variants/<variantId>/` — variant images
  - `categories/<categoryId>/` — category images
  - `banners/` — homepage banners
  - `payment-proofs/<paymentId>/` — payment proof uploads (PRIVATE, admin/owner only)
  - `uploads/<userId>/` — general media assets
- Each object key = `<ULID>.<originalExtension>` (sanitized, no user-controlled filename path).

## 2. Media types & handling

| Type | Bucket prefix | Access | Max size | MIME allowlist |
|---|---|---|---|---|
| Product images | `products/...` | Presigned GET (public readable via short-lived URL) | 2MB | image/jpeg, image/png, image/webp |
| Variant images | `products/.../variants/...` | Presigned GET | 2MB | image/jpeg, image/png, image/webp |
| Category images | `categories/...` | Presigned GET | 2MB | image/jpeg, image/png, image/webp |
| Homepage banners | `banners/` | Presigned GET | 2MB | image/jpeg, image/png, image/webp |
| Payment proofs | `payment-proofs/...` | Presigned GET (owner/admin only) | 5MB | image/jpeg, image/png, image/webp, application/pdf |
| Media assets | `uploads/...` | Presigned GET (authenticated) | 5MB | image/*, video/mp4 (optional) |

**Payment proofs are NEVER public.** Access requires:
- order owner (`orders.userId === session.userId`) for their own proof, or
- admin/staff role.
Access granted via server-generated time-limited presigned GET URL after authorization check.

## 3. Upload flow (server-mediated)

1. Client requests upload intent (file name, MIME, size) → server validates (MIME allowlist, size limit).
2. Server generates object key (`<ULID>.<ext>`) + presigned POST/PUT URL (short TTL, e.g. 5 min) OR accepts file via server API route and writes to R2 directly.
3. Client uploads directly to R2 via presigned URL (offloads bandwidth from Workers).
4. Client confirms upload → server records `media_assets` row (r2Key, mimeType, sizeBytes, width/height, alt, uploadedBy) or `payment_proofs` row.
5. On product/variant deletion, orphaned R2 objects cleaned up (server-side delete or lifecycle rule).

## 4. Image serving (storefront)

- Storefront product images served via short-lived presigned GET URLs generated server-side at render time, OR via a Next.js image proxy route (`/api/media/[key]`) that fetches from R2 and streams.
- This avoids exposing R2 bucket names and allows access control / analytics.
- Consider Cloudflare Images or R2 custom domain only if needed later (not in MVP/free-tier).

## 5. Validation & safety

- MIME type validated against allowlist (not just extension).
- File size enforced (2MB images, 5MB proofs/media).
- Filename sanitized: ULID + safe extension; no `../`, no executable extensions (`.html`, `.js`, `.php`, `.svg` treated carefully).
- Image dimension extraction (width/height) stored in `media_assets` for layout.
- Optional: image optimization (resize) at upload — free-tier friendly, done client-side or via lightweight server transform if within limits.

## 6. Deletion & cleanup

- Product deleted → `isActive = 0` (soft delete); images retained for historical orders OR hard-deleted with R2 object cleanup after retention period.
- Order payment proof retained forever (financial record) even if order cancelled.
- Media asset deleted → R2 object deleted + `media_assets` row soft-deleted.
- R2 lifecycle rule: optional expiration for temporary uploads (not payment proofs).

## 7. Decisions requiring no user input

- Single private R2 bucket (free-tier efficient).
- Payment proofs private + owner/admin presigned access (defined by master specification).
- ULID-based sanitized object keys (security).
- MIME + size limits (security).

## 8. Decisions requiring user input

- Whether to use R2 custom domain for public product images (simpler: presigned/proxy in MVP).
- Image optimization/resize requirements.
- R2 retention policy for soft-deleted product images.

---

*End of docs/MEDIA.md (Stage 2 blueprint — design locked).*