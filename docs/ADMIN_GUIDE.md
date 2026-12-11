# docs/ADMIN_GUIDE.md — Nexum-Store Admin Architecture

> Product: Nexum-Store · Stage: STAGE 2 blueprint  
> Roles: customer / staff / admin / super_admin · Admin on desktop + mobile  
> Status: DESIGN LOCKED (no source implementation yet)

---

## 1. Admin route group

- Route group: `src/app/(admin)/` — all admin routes role-guarded.
- Admin layout (`(admin)/layout.tsx`): server-side role check (`admin` or `super_admin` for most; `staff` for limited). Sidebar navigation, mobile-responsive drawer.
- Access: `customer` role → 403. Unauthenticated → 401 (redirect to sign-in).
- Super-admin-only actions: role management, user activation/deactivation, system settings. Admin cannot promote/demote roles.

## 2. Admin modules (exact)

| Module | Path | Actions |
|---|---|---|
| Dashboard | `(admin)/dashboard` | Overview stats: total orders, revenue, pending orders, low-stock alerts, recent orders |
| Products | `(admin)/products` | CRUD products; toggle active/featured/new; view variants |
| Variants | `(admin)/products/[id]/variants` | CRUD variants; price adjustment, SKU, active, sort |
| Categories | `(admin)/categories` | CRUD categories; parent/child tree; slug, active, sort |
| Brands | `(admin)/brands` | CRUD brands; name, slug, image, active |
| Inventory | `(admin)/inventory` | View stock per product/variant; adjust stock; view movements |
| Orders | `(admin)/orders` | List/filter orders; view detail; change status; mark COD paid |
| Customers | `(admin)/customers` | List users; view profiles; activate/deactivate (super_admin) |
| Coupons | `(admin)/coupons` | CRUD coupons; code, type, value, limits, dates, active |
| Shipping | `(admin)/shipping` | CRUD zones & rates; provinces, cities, price, free-above |
| Payment proofs | `(admin)/payment-proofs` | Review pending proofs; approve/reject; view proof image (presigned) |
| Homepage | `(admin)/homepage` | Edit homepage sections/banners/content (site_settings/homepage_content) |
| Media | `(admin)/media` | Upload/list/delete media assets; view R2 keys |
| Settings | `(admin)/settings` | Store name, contact, bank details, JazzCash/Easypaisa numbers, low-stock threshold |
| Audit logs | `(admin)/audit-logs` | View admin actions (read-only) |

## 3. Role-based module access

| Module | customer | staff | admin | super_admin |
|---|---|---|---|---|
| Dashboard | — | view | full | full |
| Products | — | — | full | full |
| Variants | — | — | full | full |
| Categories | — | — | full | full |
| Brands | — | — | full | full |
| Inventory | — | view | adjust | adjust |
| Orders | — | view/process | full | full |
| Customers | — | view | view | activate/deactivate |
| Coupons | — | — | full | full |
| Shipping | — | — | full | full |
| Payment proofs | — | approve/reject | approve/reject | approve/reject |
| Homepage | — | — | full | full |
| Media | — | — | full | full |
| Settings | — | — | view | full |
| Audit logs | — | — | view | view |

## 4. Desktop & mobile

- Desktop: full sidebar + main content grid.
- Mobile: collapsible drawer navigation; tables become stacked cards; modals full-width.
- Built with existing Tailwind v4 utilities; responsive prefixes (`sm:`, `md:`, `lg:`).

## 5. Destructive operations

- Delete/disable product, category, brand, coupon, user → confirmation dialog (two-step: select + confirm).
- Stock adjustment, order cancellation, payment proof rejection → confirmation + reason note.
- All destructive/sensitive actions create `admin_audit_logs` entries (adminId, action, entityType, entityId, oldValues, newValues, ipAddress, createdAt).

## 6. Audit logging

- Every admin create/update/delete/logical state change logged in `admin_audit_logs`.
- Admin can view audit logs (read-only); super_admin can export.
- Logs immutable (soft-delete not applied to audit logs).

## 7. Decisions requiring no user input

- Module list defined by master specification.
- Role matrix as above (staff limited to orders/shipping/proofs).
- Destructive ops require confirmation + audit log (security best practice).
- Admin routes role-guarded server-side (security).

## 8. Decisions requiring user input

- Default dashboard widget set.
- Whether staff can create/edit coupons or only view.
- Default page size for admin lists.

---

*End of docs/ADMIN_GUIDE.md (Stage 2 blueprint — design locked).*