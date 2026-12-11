# docs/PAYMENTS.md — Nexum-Store Payments (Pakistan)

> Product: Nexum-Store · Stage: STAGE 2 blueprint  
> Currency: PKR (integer cents) · Methods: COD, JazzCash manual, Easypaisa manual, Bank transfer  
> Status: DESIGN LOCKED (no source implementation yet)

---

## 1. Currency & money handling

- **Currency:** PKR (Pakistani Rupee).
- **Storage:** all monetary values as integer **cents** (minor unit) in D1. No floats.
- **Display:** formatted with `Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR' })`.
- **Server-calculated only:** subtotal, discount, coupon, shipping, tax, final total computed server-side at checkout. Client never sends a total.

---

## 2. Payment methods

### COD (Cash on Delivery)
- Customer pays cash on delivery.
- `payments.method = 'cod'`, `payments.status = 'pending'` → marked `paid` by admin/fulfillment team on delivery confirmation.
- No payment proof required.

### JazzCash manual transfer
- Customer sends money to store's JazzCash mobile number via JazzCash app/USSD/agent.
- Customer uploads payment proof (screenshot/PDF) → R2 private bucket.
- `payments.method = 'jazzcash'`, `payments.status = 'pending_proof'` until admin reviews proof.
- Admin approves/rejects proof → `payments.status` = `paid` or `failed`; `payment_proofs.status` updated.

### Easypaisa manual transfer
- Customer sends money to store's Easypaisa mobile number.
- Customer uploads payment proof → R2 private bucket.
- `payments.method = 'easypaisa'`, `payments.status = 'pending_proof'` until admin review.
- Admin approves/rejects proof → `paid` / `failed`.

### Bank transfer
- Customer transfers to store's bank account (account details shown at checkout).
- Customer uploads payment proof (receipt screenshot/PDF) → R2 private bucket.
- `payments.method = 'bank_transfer'`, `payments.status = 'pending_proof'` until admin verifies bank credit.
- Admin approves/rejects → `paid` / `failed`.

**No real-time payment gateway integration in MVP.** All digital methods are "manual transfer + proof upload + admin verification" per master specification. This keeps free-tier and avoids gateway approval complexity.

---

## 3. Checkout data collection (server-validated)

Required fields (Zod validated server-side):
- fullName
- phone (Pakistan format, e.g. +923xxxxxxxxx or 03xxxxxxxxx normalized)
- email (optional)
- province (Punjab, Sindh, KPK, Balochistan, Gilgit-Baltistan, Azad Kashmir, Islamabad)
- city
- area
- streetAddress (full address)
- postalCode (optional)
- notes (optional)

Server calculates:
- subtotalCents (from cart items × current price)
- discountCents (from valid coupon)
- shippingCents (from shipping zone/rate by province/city + subtotal)
- taxCents
- totalCents = subtotal - discount + shipping + tax


---

## 4. Order & payment lifecycle

1. Customer submits checkout → server validates cart, stock, coupon, address; computes totals server-side; creates `orders` (status `pending`, `paymentStatus` per method) + `order_items` snapshots + `payments` row; decrements/reserves inventory atomically; returns order + payment method instructions.
2. COD: order `paymentStatus` = `unpaid`/`pending`; admin marks `paid` on delivery.
3. JazzCash/Easypaisa/Bank: `paymentStatus` = `pending_proof`; customer uploads proof → `payment_proofs` (R2 private, status `pending`); admin reviews → `paid`/`failed`.
4. On `paid`: inventory reserved → converted to sold (released from reservation); order `status` → `processing`; email notification optional.
5. On cancellation: reserved stock released back (`order_released` movement).

---

## 5. Idempotency & duplication prevention

- `orders.idempotencyKey` unique — client generates per checkout attempt; duplicate submission rejected.
- `payment_events.idempotencyKey` unique — replayed payment events/webhooks rejected.
- One `payments` row per `order` (unique constraint).
- Duplicate payment proofs for same payment prevented by application logic (one active pending proof).

---

## 6. Payment proof (R2 private)

- Uploaded to private R2 bucket via server-generated presigned POST/PUT or direct server proxy.
- Stored in `payment_proofs.r2Key` (private, not public URL).
- MIME: image/jpeg, image/png, image/webp, application/pdf; max 5MB.
- Admin views proof via server-generated time-limited presigned GET URL after ownership/admin check.
- Approved/rejected status + reviewer + note stored in `payment_proofs`.

---

## 7. Refunds (manual, MVP)

- Admin marks order `refunded`; `payment_status` = `refunded`; stock returned (`order_returned` movement).
- No automatic gateway refund (manual methods). Admin records refund note.

---

## 8. Decisions requiring no user input

- PKR currency + integer cents (defined by master specification).
- Four methods: COD, JazzCash manual, Easypaisa manual, Bank transfer (defined by master specification).
- Payment proof upload + admin verification for non-COD methods (defined by master specification).
- Private R2 bucket for proofs (defined by master specification).
- Server-calculated totals; no client-trusted totals (defined by master specification).

---

## 9. Decisions requiring user input

- Store's JazzCash mobile number, Easypaisa number, bank account details (set via `site_settings`/admin settings).
- Whether to integrate a real gateway (Stripe/PayPal) later — not in MVP.
- Free shipping threshold configuration.

---

## 10. Phone number normalization (Pakistan)

- Accept: `03XXXXXXXXX`, `+923XXXXXXXXX`, `00923XXXXXXXXX`, `3XXXXXXXXX`.
- Normalize to `+923XXXXXXXXX` (E.164) for storage in `users.phone`, `addresses.phone`.
- Validate length (10-11 digits mobile) and prefix `3` after country code.

---

## 11. Pakistan provinces & cities (data-driven, in D1)

Provinces: Punjab, Sindh, Khyber Pakhtunkhwa (KPK), Balochistan, Gilgit-Baltistan, Azad Jammu & Kashmir, Islamabad Capital Territory.
- `shipping_zones.provinces` JSON array maps provinces to zones.
- Cities stored per zone (e.g. Lahore, Karachi, Peshawar, Quetta, Islamabad, Rawalpindi, Faisalabad, Multan).
- Admin manages zones/rates in D1; not hardcoded in UI.

---

*End of docs/PAYMENTS.md (Stage 2 blueprint — design locked).*
Client sends only: items, coupon code, payment method, address id/fields, idempotency key.