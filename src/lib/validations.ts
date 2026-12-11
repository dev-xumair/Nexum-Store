import { z } from "zod";

/* ============================================================================
   Common field schemas
   ============================================================================ */

export const emailSchema = z.string().email("Invalid email address").toLowerCase().trim();

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password too long");

export const nameSchema = z.string().min(1, "Name is required").max(100).trim();

export const phoneSchema = z
  .string()
  .min(1, "Phone is required")
  .refine(
    (v) => /^\+?92\d{10}$|^03\d{9}$|^3\d{9}$/.test(v.replace(/\s/g, "")),
    "Invalid Pakistan phone number (e.g. 03001234567 or +923001234567)"
  );

export const ulidSchema = z.string().cuid().optional().nullable(); // accept any text ID

/* ============================================================================
   Auth
   ============================================================================ */

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: nameSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

/* ============================================================================
   Profile & Address
   ============================================================================ */

export const profileSchema = z.object({
  phone: phoneSchema.optional(),
});

export const addressSchema = z.object({
  label: z.string().max(50).optional(),
  fullName: nameSchema,
  phone: phoneSchema,
  province: z.string().min(1, "Province is required"),
  city: z.string().min(1, "City is required"),
  area: z.string().min(1, "Area is required"),
  streetAddress: z.string().min(1, "Street address is required").max(200),
  postalCode: z.string().max(10).optional().nullable(),
  isDefault: z.boolean().default(false),
});

/* ============================================================================
   Cart
   ============================================================================ */

export const cartItemSchema = z.object({
  productId: z.string().min(1, "Product ID is required"),
  variantId: z.string().optional().nullable(),
  quantity: z
    .number()
    .int()
    .min(1, "Quantity must be at least 1")
    .max(99, "Quantity too high"),
});

export const cartUpdateSchema = z.object({
  cartItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(99),
});

/* ============================================================================
   Checkout
   ============================================================================ */

export const checkoutSchema = z.object({
  fullName: nameSchema,
  phone: phoneSchema,
  email: emailSchema.optional().nullable(),
  province: z.string().min(1, "Province is required"),
  city: z.string().min(1, "City is required"),
  area: z.string().min(1, "Area is required"),
  streetAddress: z.string().min(1, "Street address is required").max(200),
  postalCode: z.string().max(10).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
  paymentMethod: z.enum(["cod", "jazzcash", "easypaisa", "bank_transfer"]),
  idempotencyKey: z.string().min(1, "Idempotency key is required"),
});

/* ============================================================================
   Coupon
   ============================================================================ */

export const couponApplySchema = z.object({
  code: z.string().min(1, "Coupon code is required").toUpperCase().trim(),
});

/* ============================================================================
   Product
   ============================================================================ */

export const productQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  category: z.string().optional(),
  brand: z.string().optional(),
  search: z.string().optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  featured: z.coerce.boolean().optional(),
  isNew: z.coerce.boolean().optional(),
  isBestSeller: z.coerce.boolean().optional(),
  sort: z.enum(["price_asc", "price_desc", "newest", "name"]).default("newest"),
});

/* ============================================================================
   Review
   ============================================================================ */

export const reviewSchema = z.object({
  productId: z.string().min(1, "Product ID is required"),
  rating: z.number().int().min(1).max(5),
  title: z.string().max(100).optional().nullable(),
  body: z.string().max(1000).optional().nullable(),
});

/* ============================================================================
   Media / Upload
   ============================================================================ */

export const uploadSchema = z.object({
  fileName: z.string().min(1),
  mimeType: z.string(),
  sizeBytes: z.number().int().nonnegative(),
});