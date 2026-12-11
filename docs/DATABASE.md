# docs/DATABASE.md — Nexum-Store D1 Schema

> Product: Nexum-Store · Stage: STAGE 2 blueprint  
> ORM: Drizzle ORM · Driver: `drizzle-orm/d1` · Migrations: `drizzle-kit`  
> Status: SCHEMA LOCKED (no migrations created yet)

---

## 1. Design principles

- Single relational database: Cloudflare D1 (SQLite-compatible).
- All money stored as integer **cents** (PKR minor unit) to avoid float error.
- Soft deletion via `deletedAt` timestamp; no hard deletes on referenced entities.
- Ownership: every user-owned row carries `userId` FK to `users`.
- Snapshots: order line items snapshot name/SKU/price at order time (price immutability).
- Status fields use CHECK constraints where D1/SQLite supports them; otherwise enforced in application + migration checks.
- Indexes on all FK columns, all status columns, and all query/sort columns.
- Internal cost price is **never** exposed to the storefront schema queries (admin-only view).

---

## 2. Naming conventions

- Tables: `snake_case`, plural (`users`, `order_items`).
- Columns: `snake_case`.
- PK: `id` TEXT PRIMARY KEY (ULID/UUID generated server-side).
- Timestamps: `createdAt` TEXT (ISO-8601), `updatedAt` TEXT, `deletedAt` TEXT nullable.
- FK columns: `<singularTable>Id` (e.g. `userId`, `productId`).
- Indexes: `idx_<table>_<column(s)>`.

---

## 3. Tables (authoritative list)

### Core auth & access

**users**
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| email | TEXT | UNIQUE, NOT NULL | lowercased |
| emailVerified | TEXT | nullable | ISO-8601 |
| passwordHash | TEXT | NOT NULL | bcrypt/argon |
| name | TEXT | nullable | |
| image | TEXT | nullable | avatar URL |
| role | TEXT | NOT NULL DEFAULT 'customer' | customer\|staff\|admin\|super_admin (CHECK) |
| isActive | INTEGER | NOT NULL DEFAULT 1 | 0 = soft-banned |
| createdAt | TEXT | NOT NULL | |
| updatedAt | TEXT | NOT NULL | |
| deletedAt | TEXT | nullable | soft delete |

Indexes: `idx_users_email`, `idx_users_role`, `idx_users_isActive`, `idx_users_deletedAt`.

**sessions** (Better Auth managed)
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | |
| userId | TEXT | FK users.id | |
| token | TEXT | UNIQUE | |
| expiresAt | TEXT | NOT NULL | |
| ipAddress | TEXT | nullable | |
| userAgent | TEXT | nullable | |
| createdAt | TEXT | NOT NULL | |

Indexes: `idx_sessions_userId`, `idx_sessions_token`, `idx_sessions_expiresAt`.

**accounts** (Better Auth managed — OAuth)
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | |
| userId | TEXT | FK users.id | |
| providerId | TEXT | NOT NULL | |
| providerAccountId | TEXT | NOT NULL | |
| accessToken | TEXT | nullable | |
| refreshToken | TEXT | nullable | |
| expiresAt | TEXT | nullable | |

Indexes: `idx_accounts_userId`, `idx_accounts_provider`.

**verifications** (Better Auth managed — email verify / reset)
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | |
| identifier | TEXT | NOT NULL | email |
| value | TEXT | NOT NULL | token/code |
| expiresAt | TEXT | NOT NULL | |
| createdAt | TEXT | NOT NULL | |

Index: `idx_verifications_identifier`.

### Profiles & addresses

**profiles**
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | |
| userId | TEXT | FK users.id UNIQUE | one profile per user |
| phone | TEXT | nullable | Pakistan format |
| dateOfBirth | TEXT | nullable | |
| gender | TEXT | nullable | |
| createdAt | TEXT | NOT NULL | |
| updatedAt | TEXT | NOT NULL | |

Index: `idx_profiles_userId` (unique).

**addresses**
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | |
| userId | TEXT | FK users.id | NOT NULL |
| label | TEXT | nullable | e.g. Home, Office |
| fullName | TEXT | NOT NULL | |
| phone | TEXT | NOT NULL | Pakistan format |
| province | TEXT | NOT NULL | |
| city | TEXT | NOT NULL | |
| area | TEXT | NOT NULL | |
| streetAddress | TEXT | NOT NULL | |
| postalCode | TEXT | nullable | |
| isDefault | INTEGER | NOT NULL DEFAULT 0 | |
| createdAt | TEXT | NOT NULL | |
| updatedAt | TEXT | NOT NULL | |
| deletedAt | TEXT | nullable | |

Indexes: `idx_addresses_userId`, `idx_addresses_userId_default`, `idx_addresses_province_city`.

---

---

## 4. Catalog tables

### brands
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| name | TEXT | NOT NULL | |
| slug | TEXT | UNIQUE, NOT NULL | |
| description | TEXT | nullable | |
| image | TEXT | nullable | R2 key or URL |
| isActive | INTEGER | NOT NULL DEFAULT 1 | |
| createdAt | TEXT | NOT NULL | |
| updatedAt | TEXT | NOT NULL | |
| deletedAt | TEXT | nullable | |

Indexes: `idx_brands_slug`, `idx_brands_isActive`, `idx_brands_deletedAt`.

### categories
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| name | TEXT | NOT NULL | |
| slug | TEXT | UNIQUE, NOT NULL | |
| parentId | TEXT | FK categories.id | nullable (top-level) |
| description | TEXT | nullable | |
| image | TEXT | nullable | R2 key or URL |
| isActive | INTEGER | NOT NULL DEFAULT 1 | |
| sortOrder | INTEGER | NOT NULL DEFAULT 0 | |
| createdAt | TEXT | NOT NULL | |
| updatedAt | TEXT | NOT NULL | |
| deletedAt | TEXT | nullable | |

Indexes: `idx_categories_slug`, `idx_categories_parentId`, `idx_categories_isActive`, `idx_categories_sortOrder`, `idx_categories_deletedAt`.

### products
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| brandId | TEXT | FK brands.id | nullable |
| categoryId | TEXT | FK categories.id | NOT NULL |
| name | TEXT | NOT NULL | |
| slug | TEXT | UNIQUE, NOT NULL | |
| sku | TEXT | UNIQUE, NOT NULL | |
| shortDescription | TEXT | nullable | |
| description | TEXT | nullable | rich text |
| basePriceCents | INTEGER | NOT NULL | PKR cents; admin-only, not exposed to storefront |
| discountedPriceCents | INTEGER | nullable | PKR cents; sale price |
| isActive | INTEGER | NOT NULL DEFAULT 1 | |
| isFeatured | INTEGER | NOT NULL DEFAULT 0 | |
| isNew | INTEGER | NOT NULL DEFAULT 0 | |
| stockStatus | TEXT | NOT NULL DEFAULT 'in_stock' | in_stock\|out_of_stock\|preorder (CHECK) |
| weightGrams | INTEGER | nullable | for shipping calc |
| createdAt | TEXT | NOT NULL | |
| updatedAt | TEXT | NOT NULL | |
| deletedAt | TEXT | nullable | |

Indexes: `idx_products_slug`, `idx_products_sku`, `idx_products_categoryId`, `idx_products_brandId`, `idx_products_isActive`, `idx_products_isFeatured`, `idx_products_isNew`, `idx_products_stockStatus`, `idx_products_deletedAt`, `idx_products_name` (search).

### product_variants
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| productId | TEXT | FK products.id | NOT NULL |
| sku | TEXT | UNIQUE, NOT NULL | |
| name | TEXT | NOT NULL | e.g. 128GB / Blue |
| priceAdjustmentCents | INTEGER | NOT NULL DEFAULT 0 | added to base price |
| weightGrams | INTEGER | nullable | |
| isActive | INTEGER | NOT NULL DEFAULT 1 | |
| sortOrder | INTEGER | NOT NULL DEFAULT 0 | |
| createdAt | TEXT | NOT NULL | |
| updatedAt | TEXT | NOT NULL | |
| deletedAt | TEXT | nullable | |

Indexes: `idx_product_variants_productId`, `idx_product_variants_sku`, `idx_product_variants_isActive`, `idx_product_variants_deletedAt`.

### product_attributes (compatibility & filter attributes)
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| productId | TEXT | FK products.id | nullable |
| variantId | TEXT | FK product_variants.id | nullable |
| key | TEXT | NOT NULL | e.g. brand, model, connector, capacity, wattage, color, compatibility |
| value | TEXT | NOT NULL | e.g. "Apple iPhone 14", "USB-C" |
| isFilterable | INTEGER | NOT NULL DEFAULT 1 | |
| createdAt | TEXT | NOT NULL | |

Indexes: `idx_product_attributes_productId`, `idx_product_attributes_variantId`, `idx_product_attributes_key`, `idx_product_attributes_key_value`.

### product_images
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| productId | TEXT | FK products.id | nullable |
| variantId | TEXT | FK product_variants.id | nullable |
| r2Key | TEXT | NOT NULL | private R2 object key |
| alt | TEXT | nullable | |
| sortOrder | INTEGER | NOT NULL DEFAULT 0 | |
| isPrimary | INTEGER | NOT NULL DEFAULT 0 | |
| createdAt | TEXT | NOT NULL | |

Indexes: `idx_product_images_productId`, `idx_product_images_variantId`, `idx_product_images_isPrimary`.

---

## 5. Inventory tables

### inventory
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| productId | TEXT | FK products.id | nullable |
| variantId | TEXT | FK product_variants.id | nullable |
| quantity | INTEGER | NOT NULL DEFAULT 0 | current physical stock |
| reserved | INTEGER | NOT NULL DEFAULT 0 | held in pending carts/orders |
| lowStockThreshold | INTEGER | NOT NULL DEFAULT 5 | |
| createdAt | TEXT | NOT NULL | |
| updatedAt | TEXT | NOT NULL | |

Indexes: `idx_inventory_productId` (unique), `idx_inventory_variantId` (unique).

**availableStock = quantity - reserved** (computed server-side, never trusted from client).

### inventory_movements
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| productId | TEXT | FK products.id | nullable |
| variantId | TEXT | FK product_variants.id | nullable |
| type | TEXT | NOT NULL | purchase\|restock\|manual_adjustment\|order_reserved\|order_released\|order_cancelled\|order_returned\|damaged (CHECK) |
| quantity | INTEGER | NOT NULL | signed delta |
| referenceId | TEXT | nullable | orderId or adjustment id |
| note | TEXT | nullable | |
| createdAt | TEXT | NOT NULL | |
| createdBy | TEXT | FK users.id | nullable (admin who adjusted) |

Indexes: `idx_inventory_movements_productId`, `idx_inventory_movements_variantId`, `idx_inventory_movements_type`, `idx_inventory_movements_createdAt`, `idx_inventory_movements_referenceId`.

---


---

## 6. Cart & wishlist tables

### carts
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| userId | TEXT | FK users.id | nullable (guest carts) |
| guestId | TEXT | nullable | device cookie id for guests |
| expiresAt | TEXT | NOT NULL | TTL for guest carts |
| createdAt | TEXT | NOT NULL | |
| updatedAt | TEXT | NOT NULL | |

Indexes: `idx_carts_userId`, `idx_carts_guestId`, `idx_carts_expiresAt` (TTL).

### cart_items
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| cartId | TEXT | FK carts.id | NOT NULL |
| productId | TEXT | FK products.id | NOT NULL |
| variantId | TEXT | FK product_variants.id | nullable |
| quantity | INTEGER | NOT NULL DEFAULT 1 | CHECK > 0 |
| unitPriceCents | INTEGER | NOT NULL | snapshot at add time |
| createdAt | TEXT | NOT NULL | |
| updatedAt | TEXT | NOT NULL | |

Indexes: `idx_cart_items_cartId`, `idx_cart_items_productId`, `idx_cart_items_variantId`.

**Stock reservation:** reserved when cart created/updated; released on expiry or order placement. Server enforces max quantity and available stock.

### wishlists
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| userId | TEXT | FK users.id | UNIQUE, NOT NULL |
| createdAt | TEXT | NOT NULL | |
| updatedAt | TEXT | NOT NULL | |

Index: `idx_wishlists_userId` (unique).

### wishlist_items
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| wishlistId | TEXT | FK wishlists.id | NOT NULL |
| productId | TEXT | FK products.id | NOT NULL |
| variantId | TEXT | FK product_variants.id | nullable |
| createdAt | TEXT | NOT NULL | |

Indexes: `idx_wishlist_items_wishlistId`, `idx_wishlist_items_productId`. Unique: (wishlistId, productId, variantId).

---

## 7. Order tables

### orders
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| userId | TEXT | FK users.id | NOT NULL |
| orderNumber | TEXT | UNIQUE, NOT NULL | human-readable (e.g. NX-202612-0001) |
| status | TEXT | NOT NULL DEFAULT 'pending' | pending\|processing\|shipped\|delivered\|cancelled\|refunded (CHECK) |
| paymentStatus | TEXT | NOT NULL DEFAULT 'unpaid' | unpaid\|paid\|failed\|refunded\|pending_proof (CHECK) |
| subtotalCents | INTEGER | NOT NULL | server-calculated |
| discountCents | INTEGER | NOT NULL DEFAULT 0 | server-calculated |
| shippingCents | INTEGER | NOT NULL DEFAULT 0 | server-calculated |
| taxCents | INTEGER | NOT NULL DEFAULT 0 | server-calculated |
| totalCents | INTEGER | NOT NULL | server-calculated = subtotal - discount + shipping + tax |
| paymentMethod | TEXT | NOT NULL | cod\|jazzcash\|easypaisa\|bank_transfer |
| paymentProofUrl | TEXT | nullable | R2 private URL (returned via presigned) |
| shippingAddress | TEXT | NOT NULL | JSON snapshot of address at order time |
| notes | TEXT | nullable | customer notes |
| idempotencyKey | TEXT | UNIQUE | prevents duplicate order submission |
| createdAt | TEXT | NOT NULL | |
| updatedAt | TEXT | NOT NULL | |
| deletedAt | TEXT | nullable | |

Indexes: `idx_orders_userId`, `idx_orders_orderNumber`, `idx_orders_status`, `idx_orders_paymentStatus`, `idx_orders_createdAt`, `idx_orders_idempotencyKey`, `idx_orders_deletedAt`.

**Never trust browser totals.** All monetary fields recalculated server-side from cart + coupon + shipping rate at checkout.

### order_items
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| orderId | TEXT | FK orders.id | NOT NULL |
| productId | TEXT | FK products.id | NOT NULL |
| variantId | TEXT | FK product_variants.id | nullable |
| name | TEXT | NOT NULL | snapshot |
| sku | TEXT | NOT NULL | snapshot |
| unitPriceCents | INTEGER | NOT NULL | snapshot |
| quantity | INTEGER | NOT NULL | CHECK > 0 |
| totalCents | INTEGER | NOT NULL | snapshot |
| createdAt | TEXT | NOT NULL | |

Indexes: `idx_order_items_orderId`, `idx_order_items_productId`, `idx_order_items_variantId`.

### order_status_history
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| orderId | TEXT | FK orders.id | NOT NULL |
| status | TEXT | NOT NULL | |
| note | TEXT | nullable | |
| changedBy | TEXT | FK users.id | nullable (admin/customer/system) |
| createdAt | TEXT | NOT NULL | |

Indexes: `idx_order_status_history_orderId`, `idx_order_status_history_createdAt`.

---

## 8. Payment tables

### payments
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| orderId | TEXT | FK orders.id | UNIQUE, NOT NULL |
| transactionId | TEXT | UNIQUE | provider transaction ref (manual ref for COD/bank) |
| method | TEXT | NOT NULL | cod\|jazzcash\|easypaisa\|bank_transfer |
| amountCents | INTEGER | NOT NULL | |
| currency | TEXT | NOT NULL DEFAULT 'PKR' | |
| status | TEXT | NOT NULL DEFAULT 'pending' | pending\|paid\|failed\|refunded\|under_review (CHECK) |
| providerReference | TEXT | nullable | JazzCash/Easypaisa ref |
| paidAt | TEXT | nullable | |
| createdAt | TEXT | NOT NULL | |
| updatedAt | TEXT | NOT NULL | |

Indexes: `idx_payments_orderId`, `idx_payments_transactionId`, `idx_payments_status`, `idx_payments_method`.

### payment_events
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| paymentId | TEXT | FK payments.id | NOT NULL |
| eventType | TEXT | NOT NULL | created\|paid\|failed\|refunded\|proof_uploaded\|proof_approved\|proof_rejected |
| providerReference | TEXT | nullable | |
| rawPayload | TEXT | nullable | JSON webhook/manual entry |
| idempotencyKey | TEXT | UNIQUE | prevents duplicate payment events |
| createdAt | TEXT | NOT NULL | |

Indexes: `idx_payment_events_paymentId`, `idx_payment_events_eventType`, `idx_payment_events_idempotencyKey`, `idx_payment_events_createdAt`.

### payment_proofs
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| paymentId | TEXT | FK payments.id | NOT NULL |
| r2Key | TEXT | NOT NULL | private R2 object (NOT public) |
| mimeType | TEXT | NOT NULL | image/\* or application/pdf |
| sizeBytes | INTEGER | NOT NULL | max 5MB |
| status | TEXT | NOT NULL DEFAULT 'pending' | pending\|approved\|rejected (CHECK) |
| uploadedAt | TEXT | NOT NULL | |
| reviewedBy | TEXT | FK users.id | nullable (admin) |
| reviewedAt | TEXT | nullable | |
| reviewNote | TEXT | nullable | |

Indexes: `idx_payment_proofs_paymentId`, `idx_payment_proofs_status`, `idx_payment_proofs_uploadedAt`.

**Access:** private R2 bucket; only admins and the order owner (via presigned URL) can view. Never public.

---

## 9. Coupon tables

### coupons
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| code | TEXT | UNIQUE, NOT NULL | uppercased |
| type | TEXT | NOT NULL | percentage\|fixed_amount (CHECK) |
| valueCents | INTEGER | NOT NULL | percent value or fixed discount cents |
| minOrderCents | INTEGER | NOT NULL DEFAULT 0 | |
| maxDiscountCents | INTEGER | nullable | cap for percentage coupons |
| usageLimit | INTEGER | nullable | total uses allowed |
| usedCount | INTEGER | NOT NULL DEFAULT 0 | |
| startsAt | TEXT | NOT NULL | |
| expiresAt | TEXT | NOT NULL | |
| isActive | INTEGER | NOT NULL DEFAULT 1 | |
| createdAt | TEXT | NOT NULL | |
| updatedAt | TEXT | NOT NULL | |
| deletedAt | TEXT | nullable | |

Indexes: `idx_coupons_code`, `idx_coupons_isActive`, `idx_coupons_expiresAt`, `idx_coupons_deletedAt`.

### coupon_redemptions
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| couponId | TEXT | FK coupons.id | NOT NULL |
| orderId | TEXT | FK orders.id | NOT NULL |
| userId | TEXT | FK users.id | NOT NULL |
| createdAt | TEXT | NOT NULL | |

Indexes: `idx_coupon_redemptions_couponId`, `idx_coupon_redemptions_orderId`, `idx_coupon_redemptions_userId`. Unique: (couponId, userId) if one-per-user.

---

## 10. Shipping tables

### shipping_zones
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| name | TEXT | NOT NULL | e.g. Punjab, Sindh, Nationwide |
| provinces | TEXT | NOT NULL | JSON array of province names |
| isActive | INTEGER | NOT NULL DEFAULT 1 | |
| sortOrder | INTEGER | NOT NULL DEFAULT 0 | |
| createdAt | TEXT | NOT NULL | |
| updatedAt | TEXT | NOT NULL | |

Index: `idx_shipping_zones_isActive`.

### shipping_rates
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| zoneId | TEXT | FK shipping_zones.id | NOT NULL |
| name | TEXT | NOT NULL | e.g. Standard, Express |
| minOrderCents | INTEGER | NOT NULL DEFAULT 0 | |
| maxOrderCents | INTEGER | nullable | |
| priceCents | INTEGER | NOT NULL | |
| freeAboveCents | INTEGER | nullable | free shipping above this |
| isActive | INTEGER | NOT NULL DEFAULT 1 | |
| createdAt | TEXT | NOT NULL | |
| updatedAt | TEXT | NOT NULL | |

Indexes: `idx_shipping_rates_zoneId`, `idx_shipping_rates_isActive`.

**Shipping cost:** server-selected based on customer's province/city zone + order subtotal. Never from client.

---

## 11. Reviews tables

### reviews
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| productId | TEXT | FK products.id | NOT NULL |
| userId | TEXT | FK users.id | NOT NULL |
| rating | INTEGER | NOT NULL | CHECK 1..5 |
| title | TEXT | nullable | |
| body | TEXT | nullable | |
| isApproved | INTEGER | NOT NULL DEFAULT 0 | admin moderation |
| createdAt | TEXT | NOT NULL | |
| updatedAt | TEXT | NOT NULL | |
| deletedAt | TEXT | nullable | |

Indexes: `idx_reviews_productId`, `idx_reviews_userId`, `idx_reviews_isApproved`, `idx_reviews_rating`. Unique: (productId, userId) one review per product per user.

### review_votes
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| reviewId | TEXT | FK reviews.id | NOT NULL |
| userId | TEXT | FK users.id | NOT NULL |
| vote | TEXT | NOT NULL | helpful\|not_helpful (CHECK) |
| createdAt | TEXT | NOT NULL | |

Indexes: `idx_review_votes_reviewId`, `idx_review_votes_userId`. Unique: (reviewId, userId).

---

## 12. Site settings, content, media

### site_settings
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| key | TEXT | UNIQUE, NOT NULL | e.g. store_name, low_stock_threshold |
| value | TEXT | NOT NULL | |
| type | TEXT | NOT NULL DEFAULT 'string' | string\|number\|boolean\|json |
| updatedAt | TEXT | NOT NULL | |

Index: `idx_site_settings_key`.

### homepage_content
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| section | TEXT | NOT NULL | e.g. hero, promos, categories |
| key | TEXT | NOT NULL | |
| value | TEXT | NOT NULL | JSON |
| sortOrder | INTEGER | NOT NULL DEFAULT 0 | |
| isActive | INTEGER | NOT NULL DEFAULT 1 | |
| updatedAt | TEXT | NOT NULL | |

Indexes: `idx_homepage_content_section`, `idx_homepage_content_isActive`.

### media_assets
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| r2Key | TEXT | NOT NULL | private R2 object key |
| originalName | TEXT | NOT NULL | |
| mimeType | TEXT | NOT NULL | |
| sizeBytes | INTEGER | NOT NULL | |
| width | INTEGER | nullable | for images |
| height | INTEGER | nullable | for images |
| alt | TEXT | nullable | |
| uploadedBy | TEXT | FK users.id | nullable |
| createdAt | TEXT | NOT NULL | |

Indexes: `idx_media_assets_uploadedBy`, `idx_media_assets_mimeType`, `idx_media_assets_createdAt`.

---

## 13. Notifications, contact, audit logs

### notifications
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| userId | TEXT | FK users.id | NOT NULL |
| type | TEXT | NOT NULL | order\|payment\|coupon\|system |
| title | TEXT | NOT NULL | |
| body | TEXT | NOT NULL | |
| read | INTEGER | NOT NULL DEFAULT 0 | |
| createdAt | TEXT | NOT NULL | |

Index: `idx_notifications_userId`, `idx_notifications_read`, `idx_notifications_createdAt`.

### contact_messages
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| name | TEXT | NOT NULL | |
| email | TEXT | NOT NULL | |
| phone | TEXT | nullable | |
| subject | TEXT | NOT NULL | |
| message | TEXT | NOT NULL | |
| status | TEXT | NOT NULL DEFAULT 'new' | new\|read\|replied\|closed (CHECK) |
| createdAt | TEXT | NOT NULL | |

Index: `idx_contact_messages_status`, `idx_contact_messages_createdAt`.

### admin_audit_logs
| Column | Type | Null | Notes |
|---|---|---|---|
| id | TEXT | PK | ULID |
| adminId | TEXT | FK users.id | NOT NULL |
| action | TEXT | NOT NULL | e.g. product_create, order_cancel, proof_approve |
| entityType | TEXT | NOT NULL | e.g. product, order, coupon |
| entityId | TEXT | nullable | |
| oldValues | TEXT | nullable | JSON snapshot |
| newValues | TEXT | nullable | JSON snapshot |
| ipAddress | TEXT | nullable | |
| createdAt | TEXT | NOT NULL | |

Indexes: `idx_admin_audit_logs_adminId`, `idx_admin_audit_logs_entityType_entityId`, `idx_admin_audit_logs_createdAt`.

---

## 14. Deletion & safety rules

- **Soft delete only:** `deletedAt` on users, addresses, products, brands, categories, variants, orders, coupons, reviews. No `DELETE FROM` on referenced rows.
- **Cascading inactivation:** when a user is soft-deleted, their orders remain (snapshots preserved); their carts/wishlists removed.
- **No negative stock:** `inventory.quantity >= 0` enforced in application + CHECK constraint; reservation checks `quantity - reserved >= requested`.
- **Overselling prevention:** stock decremented atomically within order placement transaction; inventory row locked via single D1 statement per item.
- **Internal cost price:** `basePriceCents` is admin-only; storefront queries never select cost fields; no cost column exposed in public APIs.
- **Historical snapshots:** `order_items` snapshots name/SKU/price; `orders.shippingAddress` snapshots address; protects against later product/address changes altering order records.
- **Unique constraints prevent duplicates:** coupon code, order number, payment transactionId, payment event idempotencyKey, order idempotencyKey, one review per product/user.

---

*End of docs/DATABASE.md (Stage 2 blueprint — schema locked).*
