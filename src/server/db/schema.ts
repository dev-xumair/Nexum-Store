import {
  sqliteTable,
  text,
  integer,
  index,
} from "drizzle-orm/sqlite-core";

// Helper: timestamps using plain string defaults (will be overridden by D1 strftime)
const timestamps = () => ({
  createdAt: text("created_at")
    .notNull()
    .default(sql`(strftime('%s','now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(strftime('%s','now'))`),
);

/* ============================================================================
   CORE: USERS, SESSIONS, ACCOUNTS, VERIFICATIONS
   ============================================================================ */

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey().notNull(),
    email: text("email").notNull().unique(),
    emailVerified: integer("email_verified", { mode: "boolean" }).default(false),
    passwordHash: text("password_hash").notNull(),
    name: text("name"),
    image: text("image"),
    role: text("role", { enum: ["customer", "staff", "admin", "super_admin"] })
      .notNull()
      .default("customer"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    deletedAt: text("deleted_at"),
    ...timestamps(),
  },
  (t) => ({
    emailIdx: index("idx_users_email").on(t.email),
    roleIdx: index("idx_users_role").on(t.role),
    isActiveIdx: index("idx_users_is_active").on(t.isActive),
    deletedAtIdx: index("idx_users_deleted_at").on(t.deletedAt),
  })
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey().notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    token: text("token").notNull().unique(),
    expiresAt: text("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: text("created_at").notNull(),
  },
  (t) => ({
    userIdIdx: index("idx_sessions_user_id").on(t.userId),
    tokenIdx: index("idx_sessions_token").on(t.token),
    expiresAtIdx: index("idx_sessions_expires_at").on(t.expiresAt),
  })
);

export const accounts = sqliteTable(
  "accounts",
  {
    id: text("id").primaryKey().notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    providerId: text("provider_id").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    expiresAt: text("expires_at"),
  },
  (t) => ({
    userIdIdx: index("idx_accounts_user_id").on(t.userId),
    providerIdx: index("idx_accounts_provider").on(t.providerId),
  })
);

export const verifications = sqliteTable(
  "verifications",
  {
    id: text("id").primaryKey().notNull(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => ({
    identifierIdx: index("idx_verifications_identifier").on(t.identifier),
  })
);

/* ============================================================================
   PROFILES & ADDRESSES
   ============================================================================ */

export const profiles = sqliteTable(
  "profiles",
  {
    id: text("id").primaryKey().notNull(),
    userId: text("user_id")
      .notNull()
      .unique()
      .references(() => users.id),
    phone: text("phone"),
    dateOfBirth: text("date_ofBirth"),
    gender: text("gender"),
    ...timestamps(),
  },
  (t) => ({
    userIdIdx: index("idx_profiles_user_id").on(t.userId),
  })
);

export const addresses = sqliteTable(
  "addresses",
  {
    id: text("id").primaryKey().notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    label: text("label"),
    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),
    province: text("province").notNull(),
    city: text("city").notNull(),
    area: text("area").notNull(),
    streetAddress: text("street_address").notNull(),
    postalCode: text("postalCode"),
    isDefault: integer("is_default", { mode: "boolean" }).notNull().default(false),
    deletedAt: text("deleted_at"),
    ...timestamps(),
  },
  (t) => ({
    userIdIdx: index("idx_addresses_user_id").on(t.userId),
    provinceCityIdx: index("idx_addresses_province_city").on(t.province, t.city),
    deletedAtIdx: index("idx_addresses_deleted_at").on(t.deletedAt),
  })
);

/* ============================================================================
   CATALOG: BRANDS, CATEGORIES
   ============================================================================ */

export const brands = sqliteTable(
  "brands",
  {
    id: text("id").primaryKey().notNull(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description"),
    image: text("image"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    deletedAt: text("deleted_at"),
    ...timestamps(),
  },
  (t) => ({
    slugIdx: index("idx_brands_slug").on(t.slug),
    isActiveIdx: index("idx_brands_is_active").on(t.isActive),
    deletedAtIdx: index("idx_brands_deleted_at").on(t.deletedAt),
  })
);

export const categories = sqliteTable(
  "categories",
  {
    id: text("id").primaryKey().notNull(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    parentId: text("parent_id").references(() => categories.id),
    description: text("description"),
    image: text("image"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    deletedAt: text("deleted_at"),
    ...timestamps(),
  },
  (t) => ({
    slugIdx: index("idx_categories_slug").on(t.slug),
    parentIdIdx: index("idx_categories_parent_id").on(t.parentId),
    isActiveIdx: index("idx_categories_is_active").on(t.isActive),
    sortOrderIdx: index("idx_categories_sort_order").on(t.sortOrder),
    deletedAtIdx: index("idx_categories_deleted_at").on(t.deletedAt),
  })
);

/* ============================================================================
   CATALOG: PRODUCTS, VARIANTS, ATTRIBUTES, IMAGES
   ============================================================================ */

export const products = sqliteTable(
  "products",
  {
    id: text("id").primaryKey().notNull(),
    brandId: text("brand_id").references(() => brands.id),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    sku: text("sku").notNull().unique(),
    shortDescription: text("short_description"),
    description: text("description"),
    basePriceCents: integer("base_price_cents").notNull(),
    discountedPriceCents: integer("discounted_price_cents"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    isFeatured: integer("is_featured", { mode: "boolean" }).notNull().default(false),
    isNew: integer("is_new", { mode: "boolean" }).notNull().default(false),
    isBestSeller: integer("is_best_seller", { mode: "boolean" }).notNull().default(false),
    stockStatus: text("stock_status", { enum: ["in_stock", "out_of_stock", "preorder"] })
      .notNull()
      .default("in_stock"),
    weightGrams: integer("weight_grams"),
    warranty: text("warranty"),
    returnEligible: integer("return_eligible", { mode: "boolean" }).notNull().default(true),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    deletedAt: text("deleted_at"),
    ...timestamps(),
  },
  (t) => ({
    slugIdx: index("idx_products_slug").on(t.slug),
    skuIdx: index("idx_products_sku").on(t.sku),
    categoryIdIdx: index("idx_products_category_id").on(t.categoryId),
    brandIdIdx: index("idx_products_brand_id").on(t.brandId),
    isActiveIdx: index("idx_products_is_active").on(t.isActive),
    isFeaturedIdx: index("idx_products_is_featured").on(t.isFeatured),
    isNewIdx: index("idx_products_is_new").on(t.isNew),
    isBestSellerIdx: index("idx_products_is_best_seller").on(t.isBestSeller),
    stockStatusIdx: index("idx_products_stock_status").on(t.stockStatus),
    deletedAtIdx: index("idx_products_deleted_at").on(t.deletedAt),
  })
);

export const productVariants = sqliteTable(
  "product_variants",
  {
    id: text("id").primaryKey().notNull(),
    productId: text("product_id")
      .notNull()
      .references(() => products),
    sku: text("sku").notNull().unique(),
    name: text("name").notNull(),
    priceAdjustmentCents: integer("price_adjustment_cents").notNull().default(0),
    weightGrams: integer("weight_grams"),
    barcode: text("barcode"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    deletedAt: text("deleted_at"),
    ...timestamps(),
  },
  (t) => ({
    productIdIdx: index("idx_product_variants_product_id").on(t.productId),
    skuIdx: index("idx_product_variants_sku").on(t.sku),
    isActiveIdx: index("idx_product_variants_is_active").on(t.isActive),
    deletedAtIdx: index("idx_product_variants_deleted_at").on(t.deletedAt),
  })
);

export const productAttributes = sqliteTable(
  "product_attributes",
  {
    id: text("id").primaryKey().notNull(),
    productId: text("product_id").references(() => products),
    variantId: text("variant_id").references(() => productVariants),
    key: text("key").notNull(),
    value: text("value").notNull(),
    isFilterable: integer("is_filterable", { mode: "boolean" }).notNull().default(true),
    ...timestamps(),
  },
  (t) => ({
    productIdIdx: index("idx_product_attributes_product_id").on(t.productId),
    variantIdIdx: index("idx_product_attributes_variant_id").on(t.variantId),
    keyIdx: index("idx_product_attributes_key").on(t.key),
    keyValueIdx: index("idx_product_attributes_key_value").on(t.key, t.value),
  })
);

export const productImages = sqliteTable(
  "product_images",
  {
    id: text("id").primaryKey().notNull(),
    productId: text("product_id").references(() => products),
    variantId: text("variant_id").references(() => productVariants),
    r2Key: text("r2_key").notNull(),
    alt: text("alt"),
    sortOrder: integer("sort_order").notNull().default(0),
    isPrimary: integer("is_primary", { mode: "boolean" }).notNull().default(false),
    ...timestamps(),
  },
  (t) => ({
    productIdIdx: index("idx_product_images_product_id").on(t.productId),
    variantIdIdx: index("idx_product_images_variant_id").on(t.variantId),
    isPrimaryIdx: index("idx_product_images_is_primary").on(t.isPrimary),
  })
);

/* ============================================================================
   INVENTORY
   ============================================================================ */

export const inventory = sqliteTable(
  "inventory",
  {
    id: text("id").primaryKey().notNull(),
    productId: text("product_id").unique().references(() => products),
    variantId: text("variant_id").unique().references(() => productVariants),
    quantity: integer("quantity").notNull().default(0),
    reserved: integer("reserved").notNull().default(0),
    lowStockThreshold: integer("low_stock_threshold").notNull().default(5),
    ...timestamps(),
  },
  (t) => ({
    productIdIdx: index("idx_inventory_product_id").on(t.productId),
    variantIdIdx: index("idx_inventory_variant_id").on(t.variantId),
  })
);

export const inventoryMovements = sqliteTable(
  "inventory_movements",
  {
    id: text("id").primaryKey().notNull(),
    productId: text("product_id").references(() => products),
    variantId: text("variant_id").references(() => productVariants),
    type: text("type", {
      enum: [
        "purchase",
        "restock",
        "manual_adjustment",
        "order_reserved",
        "order_released",
        "order_cancelled",
        "order_returned",
        "damaged",
      ],
    }).notNull(),
    quantity: integer("quantity").notNull(),
    referenceId: text("reference_id"),
    note: text("note"),
    createdBy: text("created_by").references(() => users),
    createdAt: text("created_at").notNull(),
  },
  (t) => ({
    productIdIdx: index("idx_inventory_movements_product_id").on(t.productId),
    variantIdIdx: index("idx_inventory_movements_variant_id").on(t.variantId),
    typeIdx: index("idx_inventory_movements_type").on(t.type),
    createdAtIdx: index("idx_inventory_movements_created_at").on(t.createdAt),
    referenceIdIdx: index("idx_inventory_movements_reference_id").on(t.referenceId),
  })
);

/* ============================================================================
   CARTS & WISHLISTS
   ============================================================================ */

export const carts = sqliteTable(
  "carts",
  {
    id: text("id").primaryKey().notNull(),
    userId: text("user_id").references(() => users),
    guestId: text("guest_id"),
    expiresAt: text("expires_at").notNull().default("1700000000"),
    ...timestamps(),
  },
  (t) => ({
    userIdIdx: index("idx_carts_user_id").on(t.userId),
    guestIdIdx: index("idx_carts_guest_id").on(t.guestId),
    expiresAtIdx: index("idx_carts_expires_at").on(t.expires_at),
  })
);

export const cartItems = sqliteTable(
  "cart_items",
  {
    id: text("id").primaryKey().notNull(),
    cartId: text("cart_id")
      .notNull()
      .references(() => carts),
    productId: text("product_id")
      .notNull()
      .references(() => products),
    variantId: text("variant_id").references(() => productVariants),
    quantity: integer("quantity").notNull().default(1),
    unitPriceCents: integer("unit_price_cents").notNull().default(0),
    ...timestamps(),
  },
  (t) => ({
    cartIdIdx: index("idx_cart_items_cart_id").on(t.cartId),
    productIdIdx: index("idx_cart_items_product_id").on(t.productId),
    variantIdIdx: index("idx_cart_items_variant_id").on(t.variantId),
  })
);

export const wishlists = sqliteTable(
  "wishlists",
  {
    id: text("id").primaryKey().notNull(),
    userId: text("user_id").notNull().unique().references(() => users),
    ...timestamps(),
  },
  (t) => ({
    userIdIdx: index("idx_wishlists_user_id").on(t.userId),
  })
);

export const wishlistItems = sqliteTable(
  "wishlist_items",
  {
    id: text("id").primaryKey().notNull(),
    wishlistId: text("wishlist_id")
      .notNull()
      .references(() => wishlists),
    productId: text("product_id")
      .notNull()
      .references(() => products),
    variantId: text("variant_id").references(() => productVariants),
    ...timestamps(),
  },
  (t) => ({
    wishlistIdIdx: index("idx_wishlist_items_wishlist_id").on(t.wishlistId),
    productIdIdx: index("idx_wishlist_items_product_id").on(t.productId),
  })
);

/* ============================================================================
   ORDERS
   ============================================================================ */

export const orders = sqliteTable(
  "orders",
  {
    id: text("id").primaryKey().notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users),
    orderNumber: text("order_number").notNull().unique(),
    status: text("status", {
      enum: [
        "pending",
        "confirmed",
        "processing",
        "packed",
        "shipped",
        "out_for_delivery",
        "delivered",
        "cancelled",
        "returned",
        "refunded",
      ],
    }).notNull().default("pending"),
    paymentStatus: text("payment_status", {
      enum: ["pending", "paid"],
    }).notNull().default("pending"),
    subtotalCents: integer("subtotal_cents").notNull().default(0),
    discountCents: integer("discount_cents").notNull().default(0),
    shippingCents: integer("shipping_cents").notNull().default(0),
    taxCents: integer("tax_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull().default(0),
    paymentMethod: text("payment_method", {
      enum: ["cod"],
    }).notNull(),
    paymentProofUrl: text("payment_proof_url"),
    shippingAddress: text("shipping_address").notNull(),
    notes: text("notes"),
    idempotencyKey: text("idempotency_key").unique(),
    deletedAt: text("deleted_at"),
    ...timestamps(),
  },
  (t) => ({
    userIdIdx: index("idx_orders_user_id").on(t.userId),
    orderNumberIdx: index("idx_orders_order_number").on(t.orderNumber),
    statusIdx: index("idx_orders_status").on(t.status),
    paymentStatusIdx: index("idx_orders_payment_status").on(t.paymentStatus),
    createdAtIdx: index("idx_orders_created_at").on(t.createdAt),
    idempotencyKeyIdx: index("idx_orders_idempotency_key").on(t.idempotencyKey),
    deletedAtIdx: index("idx_orders_deleted_at").on(t.deleted_at),
  })
);

export const orderItems = sqliteTable(
  "order_items",
  {
    id: text("id").primaryKey().notNull(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders),
    productId: text("product_id").notNull().references(() => products),
    variantId: text("variant_id"),
    name: text("name").notNull(),
    sku: text("sku").notNull(),
    unitPriceCents: integer("unit_price_cents").notNull().default(0),
    quantity: integer("quantity").notNull().default(1),
    totalCents: integer("total_cents").notNull().default(0),
    ...timestamps(),
  },
  (t) => ({
    orderIdIdx: index("idx_order_items_order_id").on(t.orderId),
    productIdIdx: index("idx_order_items_product_id").on(t.productId),
    variantIdIdx: index("idx_order_items_variant_id").on(t.variantId),
  })
);

export const orderStatusHistory = sqliteTable(
  "order_status_history",
  {
    id: text("id").primaryKey().notNull(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders),
    status: text("status").notNull(),
    note: text("note"),
    changedBy: text("changed_by").references(() => users),
    createdAt: text("created_at").notNull(),
  },
  (t) => ({
    orderIdIdx: index("idx_order_status_history_order_id").on(t.orderId),
    createdAtIdx: index("idx_order_status_history_created_at").on(t.createdAt),
  })
);

/* ============================================================================
   PAYMENTS (SIMPLIFIED - COD ONLY)
   ============================================================================ */

export const payments = sqliteTable(
  "payments",
  {
    id: text("id").primaryKey().notNull(),
    orderId: text("order_id")
      .notNull()
      .unique()
      .references(() => orders),
    transactionId: text("transaction_id").unique(),
    method: text("method", {
      enum: ["cod"],
    }).notNull(),
    amountCents: integer("amount_cents").notNull().default(0),
    currency: text("currency").notNull().default("PKR"),
    status: text("status", {
      enum: ["pending", "paid"],
    }).notNull().default("pending"),
    providerReference: text("provider_reference"),
    paidAt: text("paid_at"),
    ...timestamps(),
  },
  (t) => ({
    orderIdIdx: index("idx_payments_order_id").on(t.orderId),
    transactionIdIdx: index("idx_payments_transaction_id").on(t.transactionId),
    statusIdx: index("idx_payments_status").on(t.status),
    methodIdx: index("idx_payments_method").on(t.method),
  }
);

/* ============================================================================
   PAYMENT EVENTS
   ============================================================================ */

export const paymentEvents = sqliteTable(
  "payment_events",
  {
    id: text("id").primaryKey().notNull(),
    paymentId: text("payment_id")
      .notNull()
      .references(() => payments),
    eventType: text("event_type", {
      enum: ["created", "paid"],
    }).notNull(),
    providerReference: text("provider_reference"),
    rawPayload: text("raw_payload"),
    idempotencyKey: text("idempotency_key").unique(),
    createdAt: text("created_at").notNull(),
  },
  (t) => ({
    paymentIdIdx: index("idx_payment_events_payment_id").on(t.paymentId),
    eventTypeIdx: index("idx_payment_events_event_type").on(t.eventType),
    idempotencyKeyIdx: index("idx_payment_events_idempotency_key").on(t.idempotencyKey),
    createdAtIdx: index("idx_payment_events_created_at").on(t.createdAt),
  }
);

/* ============================================================================
   COUPONS
   ============================================================================ */

export const coupons = sqliteTable(
  "coupons",
  {
    id: text("id").primaryKey().notNull(),
    code: text("code").notNull().unique(),
    type: text("type", { enum: ["percentage", "fixed_amount"] }).notNull(),
    valueCents: integer("value_cents").notNull().default(0),
    minOrderCents: integer("min_order_cents").notNull().default(0),
    maxDiscountCents: integer("max_discount_cents"),
    usageLimit: integer("usageLimit"),
    usedCount: integer("used_count").notNull().default(0),
    startsAt: text("starts_at").notNull().default("1700000000"),
    expiresAt: text("expires_at").notNull().default("1800000000"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    deletedAt: text("deleted_at"),
    ...timestamps(),
  },
  (t) => ({
    codeIdx: index("idx_coupons_code").on(t.code),
    isActiveIdx: index("idx_coupons_is_active").on(t.isActive),
    expiresAtIdx: index("idx_coupons_expires_at").on(t.expires_at),
    deletedAtIdx: index("idx_coupons_deleted_at").on(t.deleted_at),
  }
);

/* ============================================================================
   SHIPPING
   ============================================================================ */

export const shippingZones = sqliteTable(
  "shipping_zones",
  {
    id: text("id").primaryKey().notNull(),
    name: text("name").notNull(),
    provinces: text("provinces").notNull(),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps(),
  },
  (t) => ({
    isActiveIdx: index("idx_shipping_zones_is_active").on(t.isActive),
  })
);

export const shippingRates = sqliteTable(
  "shipping_rates",
  {
    id: text("id").primaryKey().notNull(),
    zoneId: text("zone_id")
      .notNull()
      .references(() => shippingZones),
    name: text("name").notNull(),
    minOrderCents: integer("min_order_cents").notNull().default(0),
    maxOrderCents: integer("max_order_cents"),
    priceCents: integer("price_cents").notNull().default(0),
    freeAboveCents: integer("freeAboveCents").notNull().default(0),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    ...timestamps(),
  },
  (t) => ({
    zoneIdIdx: index("idx_shipping_rates_zone_id").on(t.zoneId),
    isActiveIdx: index("idx_shipping_rates_is_active").on(t.isActive),
  }
);

/* ============================================================================
   REVIEWS
   ============================================================================ */

export const reviews = sqliteTable(
  "reviews",
  {
    id: text("id").primaryKey().notNull(),
    productId: text("product_id")
      .notNull()
      .references(() => products),
    userId: text("user_id")
      .notNull()
      .references(() => users),
    rating: integer("rating").notNull().default(0),
    title: text("title"),
    body: text("body"),
    isApproved: integer("is_approved", { mode: "boolean" }).notNull().default(false),
    deletedAt: text("deleted_at"),
    ...timestamps(),
  },
  (t) => ({
    productIdIdx: index("idx_reviews_product_id").on(t.productId),
    userIdIdx: index("idx_reviews_user_id").on(t.userId),
    isApprovedIdx: index("idx_reviews_is_approved").on(t.isApproved),
    ratingIdx: index("idx_reviews_rating").on(t.rating),
    deletedAtIdx: index("idx_reviews_deleted_at").on(t.deleted_at),
  )
);

export const reviewVotes = sqliteTable(
  "review_votes",
  {
    id: text("id").primaryKey().notNull(),
    reviewId: text("review_id")
      .notNull()
      .references(() => reviews),
    userId: text("user_id")
      .notNull()
      .references(() => users),
    vote: text("vote", { enum: ["helpful", "not_helpful"] }).notNull().default("helpful"),
    createdAt: text("created_at").notNull().default("1700000000"),
  },
  (t) => ({
    reviewIdIdx: index("idx_review_votes_review_id").on(t.review_id),
    userIdIdx: index("idx_review_votes_user_id").on(t.user_id),
  }
);

/* ============================================================================
   SITE SETTINGS, HOMEPAGE, MEDIA
   ============================================================================ */

export const siteSettings = sqliteTable(
  "site_settings",
  {
    id: text("id").primaryKey().notNull(),
    key: text("key").notNull().unique(),
    value: text("value").notNull(),
    type: text("type", { enum: ["string", "number", "boolean", "json"] })
      .notNull()
      .default("string"),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => ({
    keyIdx: index("idx_site_settings_key").on(t.key),
  }
);

export const homepageContent = sqliteTable(
  "homepage_content",
  {
    id: text("id").primaryKey().notNull(),
    section: text("section").notNull(),
    key: text("key").notNull(),
    value: text("value").notNull(),
    sortOrder: integer("sortOrder").notNull().default(0),
    isActive: integer("isActive", { mode: "boolean" }).notNull().default(true),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => ({
    sectionIdx: index("idx_homepage_content_section").on(t.section),
    isActiveIdx: index("idx_homepage_content_isActive").on(t.isActive),
  }
);

/* ============================================================================
   NOTIFICATIONS, CONTACT, AUDIT LOGS
   ============================================================================ */

export const notifications = sqliteTable(
  "notifications",
  {
    id: text("id").primaryKey().notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users),
    type: text("type", {
      enum: ["order", "payment", "coupon", "system"],
    }).notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    read: integer("read", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
  },
  (t) => ({
    userIdIdx: index("idx_notifications_user_id").on(t.userId),
    readIdx: index("idx_notifications_read").on(t.read),
    createdAtIdx: index("idx_notifications_created_at").on(t.created_at),
  )
);

export const contactMessages = sqliteTable(
  "contactMessages",
  {
    id: text("id").primaryKey().notNull(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    subject: text("subject").notNull(),
    message: text("message").notNull(),
    status: text("status", {
      enum: ["new", "read", "replied", "closed"],
    }).notNull().default("new"),
    createdAt: text("created_at").notNull(),
  },
  (t) => ({
    statusIdx: index("idx_contactMessages_status").on(t.status),
    createdAtIdx: index("idx_contactMessages_created_at").on(t.created_at),
  )
);

export const adminAuditLogs = sqliteTable(
  "adminAuditLogs",
  {
    id: text("id").primaryKey().notNull(),
    adminId: text("adminId")
      .notNull()
      .references(() => users),
    action: text("action").notNull(),
    entityType: text("entityType").notNull(),
    entityId: text("entityId"),
    oldValues: text("oldValues"),
    newValues: text("newValues"),
    ipAddress: text("ipAddress"),
    createdAt: text("created_at").notNull(),
  },
  (t) => ({
    adminIdIdx: index("idx_adminAuditLogs_adminId").on(t.adminId),
    entityTypeIdx: index("idx_adminAuditLogs_entityType").on(t.entityType),
    entityIdIdx: index("idx_adminAuditLogs_entityId").on(t.entityId),
    createdAtIdx: index("idx_adminAuditLogs_created_at").on(t.created_at),
  )
);

/* ============================================================================
   TYPE EXPORTS
   ============================================================================ */

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type Account = typeof accounts.$inferSelect;
export type Verification = typeof verifications.$inferInsert;
export type Profile = typeof profiles.$inferSelect;
export type Address = typeof addresses.$inferSelect;
export type Brand = typeof brands.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Product = typeof products.$inferSelect;
export type ProductVariant = typeof productVariants.$inferSelect;
export type ProductAttribute = typeof productAttributes.$inferSelect;
export type ProductImage = typeof productImages.$inferSelect;
export type Inventory = typeof inventory.$inferSelect;
export type InventoryMovement = typeof inventoryMovements.$inferSelect;
export type Cart = typeof carts.$inferSelect;
export type CartItem = typeof cartItems.$inferSelect;
export type Wishlist = typeof wishlists.$inferSelect;
export type WishlistItem = typeof wishlistItems.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type OrderStatusHistory = typeof orderStatusHistory.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type PaymentEvent = typeof paymentEvents.$inferSelect;
export type PaymentProof = typeof paymentProofs.$inferSelect;
export type Coupon = typeof coupons.$inferSelect;
export type CouponRedemption = typeof couponRedemptions.$inferSelect;
export type ShippingZone = typeof shippingZones.$inferSelect;
export type ShippingRate = typeof shippingRates.$inferSelect;
export type Review = typeof reviews.$inferSelect;
export type ReviewVote = typeof reviewVotes.$inferSelect;
export type SiteSetting = typeof siteSettings.$inferSelect;
export type HomepageContent = typeof homepageContent.$inferSelect;
export type MediaAsset = typeof mediaAssets.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type ContactMessage = typeof contactMessages.$inferSelect;
export type AdminAuditLog = typeof adminAuditLogs.$inferSelect;
EOF
echo "Schema file created successfully"
