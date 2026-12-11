import { db } from "@/lib/db";
import { db as directDb } from "@/server/db";
import { payments, paymentEvents, paymentProofs, orders, orderItems, carts, cartItems } from "@/server/db/schema";
import { eq, eq as eqOp, gte, lte, sql } from "drizzle-orm";
import { z } from "zod";

/** Payment method types */
export type PaymentMethod = 
  | "cod" 
  | "jazzcash" 
  | "easypaisa" 
  | "bank_transfer" 
  | "raast";

/** Payment status types */
export type PaymentStatus = 
  | "pending" 
  | "processing" 
  | "paid" 
  | "failed" 
  | "refunded" 
  | "pending_verification";

/** Payment method capabilities */
export type PaymentMethodCapabilities = {
  supportsOnline: boolean;
  supportsCOD: boolean;
  requiresProof: boolean;
  supportsRefund: boolean;
  supportsPartialRefund: boolean;
};

/** Payment method information */
export type PaymentMethodInfo = {
  name: string;
  description: string;
  method: PaymentMethod;
  capabilities: PaymentMethodCapabilities;
};

/** Payment method configuration */
export type PaymentMethodConfig = {
  name: string;
  description: string;
  /** For COD: phone number, delivery notes */
  /** For online payments: gateway-specific config */
  config?: Record<string, any>;
);

/** Webhook event types */
export type PaymentEventType = 
  | "created" 
  | "paid" 
  | "failed" 
  | "refunded" 
  | "proof_uploaded" 
  | "proof_approved" 
  | "proof_rejected";

/** Webhook event */
export type PaymentWebhookEvent = {
  id: string;
  type: PaymentEventType;
  providerReference?: string;
  amount?: number;
  currency: string;
  orderId: string;
  status?: string;
  metadata?: Record<string, any>;
};

/** Payment method configuration */
export type PaymentMethodConfig = {
  name: string;
  description: string;
  /** For COD: phone number, delivery notes */
  /** For online payments: gateway-specific config */
  config?: Record<string, any>;
};

/** Payment verification result */
export type PaymentVerificationResult = {
  success: boolean;
  status: PaymentStatus;
  referenceId?: string;
  error?: string;
};

/** Payment verification result */
export type PaymentVerificationResult = {
  success: boolean;
  status: PaymentStatus;
  referenceId?: string;
  error?: string;
};

/** Payment verification result */
export type PaymentVerificationResult = {
  success: boolean;
  status: PaymentStatus;
  referenceId?: string;
  error?: string;
};

/** Payment verification result */
export type PaymentVerificationResult = {
  success: boolean;
  status: PaymentStatus;
  referenceId?: string;
  error?: string;
};

/** Payment verification result */
export type PaymentVerificationResult = {
  success: boolean;
  status: PaymentStatus;
  referenceId?: string;
  error?: string;
};

/** Payment verification result */
export type PaymentVerificationResult = {
  success: boolean;
  status: PaymentStatus;
  referenceId?: string;
  error?: string;
};

export const PAYMENT_METHODS: Record<PaymentMethod, PaymentMethodInfo> = {
  cod: {
    name: "Cash on Delivery",
    description: "Pay when order is delivered",
    capabilities: {
      supportsOnline: false,
      supportsCOD: true,
      requiresProof: false,
      supportsRefund: false,
    },
  },
  jazzcash: {
    name: "JazzCash",
    description: "Mobile money transfer",
    capabilities: {
      supportsOnline: true,
      supportsCOD: true,
      requiresProof: true,
      supportsRefund: true,
    },
  },
  easypaisa: {
    name: "Easypaisa",
    description: "Mobile money transfer",
    capabilities: {
      supportsOnline: true,
      supportsCOD: true,
      requiresProof: true,
      supportsRefund: true,
    },
  },
  bank_transfer: {
    name: "Bank Transfer",
    description: "Direct bank transfer",
    capabilities: {
      supportsOnline: true,
      supportsCOD: true,
      requiresProof: true,
      supportsRefund: true,
    },
  },
  raast: {
    name: "Raast",
    description: "Instant payment system",
    capabilities: {
      supportsOnline: true,
      supportsCOD: false,
      requiresProof: true,
      supportsRefund: true,
    },
  };
EOF
echo "Payment provider abstraction created successfully"
