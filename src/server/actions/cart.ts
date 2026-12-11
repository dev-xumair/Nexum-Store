// Cart actions - structural implementation for D1-backed cart
import { db } from "@/lib/db";
import { carts, cartItems } from "@/server/db/schema";

/**
 * Get cart items for a user/guest
 */
export async function getCart(userId: string, guestId: string, d1: any) {
  const database = d1 ? d1 : db;
  const cart = await database.query.carts.findFirst({
    where: (c, { or, and }) => 
      or(
        eq(c.userId, userId),
        eq(c.guestId, guestId)
      )
  });
  
  if (!cart) {
    const [newCart] = await database.insert(carts).values({
      userId,
      guestId,
    }).returning();
    return { ...newCart, items: [] };
  }
  
  return cart;
}

/** Add item to cart with server-side stock validation */
export async function addItemToCart(
  cartId: string, 
  { productId, variantId, quantity }: { productId: string; variantId?: string; quantity: number },
  d1: any
) {
  const database = d1 ? d1 : db;
  // Find product and check stock
  const product = await database.query.products.findFirst({
    where: (p) => p.id === productId,
  });
  
  if (!product || !product.isActive) {
    throw new Error("Product not found or inactive");
  }
  
  // Determine available stock
  let available = 0;
  if (variantId) {
    const variant = await database.query.productVariants.findFirst({
      where: (v) => v.id === variantId && v.productId === productId,
    });
    if (variant && variant.isActive) {
      available = variant.isAvailable ? (variant.quantity ?? 0) : 0;
    }
  } else {
    const inv = await database.query.inventory.findFirst({
      where: (i) => i.productId === productId,
    });
    if (inv) available = (inv.quantity ?? 0) - (inv.reserved ?? 0);
  }
  
  // Check existing cart item
  const existingItem = await database.query.cartItems.findFirst({
    where: (ci) => ci.cartId === cartId && ci.productId === productId && ci.variantId === variantId,
  });
  
  const newQuantity = existingItem ? existingItem.quantity + quantity : quantity;
  
  if (newQuantity > available) {
    throw new Error(`Only ${available} items in stock`);
  }
  
  if (existingItem) {
    await database
      .update(cartItems)
      .set({ quantity: newQuantity })
      .where((e) => e.id === existingItem.id);
  } else {
    await database.insert(cartItems).values({
      cartId,
      productId,
      variantId,
      quantity: newQuantity,
      unitPriceCents: product.discountedPriceCents ?? product.basePriceCents,
    });
  }
  
  return await getCart(userId, undefined, d1);
}

/** Update cart item quantity with stock validation */
export async function updateCartItemQuantity(cartId: string, itemId: string, quantity: number, d1: any) {
  const database = d1 ? d1 : db;
  const existing = await database.query.cartItems.findFirst({
    where: (ci) => ci.cartId === cartId && ci.id === itemId,
  });
  
  if (!existing) throw new Error("Cart item not found");
  
  const delta = quantity - existing.quantity;
  if (delta > 0) {
    const product = await database.query.products.findFirst({
      where: (p) => p.id === existing.productId,
    );
    if (!product) throw new Error("Product not found");
    
    let available = 0;
    const variant = await database.query.productVariants.findFirst({
      where: (v) => v.id === existing.variantId && v.productId === existing.productId,
    });
    if (variant && variant.isAvailable) {
      available = variant.isAvailable ? (variant.quantity ?? 0) : 0;
    } else {
      const inv = await database.query.inventory.findFirst({
        where: (i) => i.productId === existing.productId,
      });
      if (inv) available = (inv.quantity ?? 0) - (inv.reserved ?? 0);
    }
    
    if (existing.quantity + delta > available) {
      throw new Error(`Only ${available} items available in stock`);
    }
  }
  
  await database
    .update(cartItems)
    .set({ quantity })
    .where((e) => e.id === itemId);
    
  return await getCart(undefined, undefined, d1);
}

/** Remove item from cart */
export async function removeCartItem(cartId: string, itemId: string, d1: any) {
  const database = d1 ? d1 : db;
  await database.delete(cartItems).where((e) => e.cartId === cartId && e.id === itemId);
  
  return await getCart(undefined, undefined, d1);
}
