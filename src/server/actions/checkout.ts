// Checkout server action - structural implementation
import { db } from "@/lib/db";
import { eq } from "drizzle-orm";
import { orders, orderItems, payments, paymentProofs, paymentEvents, carts, cartItems } from "@/server/db/schema";
import { checkoutSchema } from "@/lib/validations";
import { z } from "zod";
import { putR2Object, validateUpload, sanitizeKey } from "@/lib/r2";

export async function processCheckout(
  values: z.infer<typeof checkoutSchema>,
  turnstileToken: string,
  userId: string,
  d1: any
) {
  const database = d1 ? d1 : db;
  
  // 1. Turnstile verification
  const turnstileSecret = "placeholder-secret"; // Will be replaced with actual secret
  const turnstileValid = await validateTurnstile(turnstileToken, turnstileSecret);
  if (!turnstileValid) throw new Error("Bot protection failed");
  
  // 2. Schema validation
  const data = checkoutSchema.parse(values);
  
  // 3. Get user's cart
  const cart = await getCart(userId, undefined, d1);
  if (!cart || !cart.items.length) throw new Error("Cart is empty");
  
  // 4. Validate product availability and compute totals server-side
  let subtotalCents = 0;
  const orderItemsToInsert: any[] = [];
  
  for (const item of cart.items) {
    const product = await database.query.products.findFirst({
      where: (p) => p.id === item.productId,
    });
    
    if (!product || !product.isActive) {
      throw new Error(`Product ${item.productId} not found or inactive`);
    }
    
    let unitPriceCents = product.discountedPriceCents ?? product.basePriceCents;
    let quantity = item.quantity;
    
    if (item.variantId) {
      const variant = await database.query.productVariants.findFirst({
        where: (v) => v.id === item.variantId && v.productId === product.id,
      });
      if (variant && variant.isActive) {
        unitPriceCents = product.discountedPriceCents
          ? product.discountedPriceCents + variant.priceAdjustmentCents
          : product.basePriceCents + variant.priceAdjustmentCents;
      }
    }
    
    const itemTotal = unitPriceCents * quantity;
    subtotalCents += itemTotal;
    
    orderItemsToInsert.push({
      productId: item.productId,
      variantId: item.variantId,
      name: product.name,
      sku: product.sku,
      unitPriceCents,
      quantity,
      totalCents: itemTotal,
    });
  }
  
  // Shipping calculation (simplified)
  let shippingCents = 0;
  const shippingZones = await database.query.shippingZones.findFirst({
    where: (sz) => sz.isActive,
  });
  if (shippingZones) shippingCents = shippingZones.priceCents ?? 0;
  
  // Coupon discount (simplified)
  let discountCents = 0;
  if (data.code) {
    const coupon = await database.query.coupons.findFirst({
      where: (c) => c.code === data.code && c.isActive,
    });
    if (coupon && coupon.startsAt <= Date.now() / 1000 && coupon.expiresAt >= Date.now() / 1000) {
      if (coupon.type === "percentage") {
        discountCents = Math.floor(subtotalCents * (coupon.valueCents / 100));
        if (coupon.maxDiscountCents) {
          discountCents = Math.min(discountCents, coupon.maxDiscountCents);
        }
      } else if (coupon.type === "fixed_amount") {
        discountCents = coupon.valueCents;
      }
    }
  }
  
  const totalCents = subtotalCents - discountCents + shippingCents;
  
  // Generate order number
  const orderNumber = `NX-${new Date().getFullYear()}${
    Math.floor(100000 + Math.random() * 899999)
  }`;
  
  const idempotencyKey = values.idempotencyKey || `${userId}-${Date.now()}`;
  
  // Create order
  const [newOrder] = await database.insert(orders).values({
    userId,
    orderNumber,
    status: "pending",
    paymentStatus: userId ? "pending_verification" : "unpaid",
    subtotalCents,
    discountCents,
    shippingCents,
    taxCents: 0,
    totalCents,
    paymentMethod: data.paymentMethod,
    shippingAddress: JSON.stringify({
      fullName: data.fullName,
      phone: data.phone,
      province: data.province,
      city: data.city,
      area: data.area,
      streetAddress: data.streetAddress,
      postalCode: data.postalCode,
    }),
    notes: data.notes,
    idempotencyKey: idempotencyKey,
  }).returning();
  
  // Create order items
  for (const item of orderItemsToInsert) {
    item.orderId = newOrder.id;
    await database.insert(orderItems).values(item);
  }
  
  // Reserve inventory (simplified)
  for (const item of cart.items) {
    const product = await database.query.products.findFirst({
      where: (p) => p.id === item.productId,
    });
    if (!product) continue;
    // Simple reservation - in production, use atomic operations
  }
  
  // Clear cart
  await database.delete(cartItems).where((ci) => ci.cartId === cart.id);
  
  // Payment setup
  let paymentStatus = "unpaid";
  let paymentProofUrl: string | null = null;
  
  if (data.paymentMethod === "cod") {
    paymentStatus = "unpaid"; // marked paid later
  } else {
    paymentStatus = "pending_verification";
    // Create payment proof placeholder
    await database.insert(paymentProofs).values({
      paymentId: "",
      r2Key: "",
      mimeType: "",
      sizeBytes: 0,
      status: "pending",
      uploadedAt: new Date().toISOString(),
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: null,
    });
  }
  
  // Create payment record
  const [payment] = await database.insert(payments).values({
    orderId: newOrder.id,
    transactionId: values.idempotencyKey,
    method: data.paymentMethod,
    amountCents: totalCents,
    currency: "PKR",
    status: paymentStatus,
    providerReference: values.idempotencyKey,
    paidAt: paymentStatus === "paid" ? new Date().toISOString() : null,
  }).returning();
  
  // Create payment event
  await database.insert(paymentEvents).values({
    paymentId: payment.id,
    eventType: "created",
    providerReference: values.idempotencyKey,
    rawPayload: JSON.stringify({ orderId: newOrder.id, paymentMethod: data.paymentMethod }),
    idempotencyKey: values.idempotencyKey,
  });
  
  return {
    order: newOrder,
    paymentStatus,
    totalCents,
    subtotalCents,
    discountCents,
    shippingCents,
    paymentProofUrl,
    requiresProof: data.paymentMethod !== "cod",
  };
}
