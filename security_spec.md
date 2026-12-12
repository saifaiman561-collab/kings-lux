# Security Specification (`security_spec.md`) — Kings Lux Store

## 1. Data Invariants

1. **Default-Deny Catch-All**: All paths not explicitly matched (`/{document=**}`) deny all `read` and `write` operations unconditionally.
2. **Path Variable Hardening**: Every single-document operation (`get`, `create`, `update`, `delete`) validates its path ID parameter using `isValidId(id)` (`id is string && id.size() >= 1 && id.size() <= 128 && id.matches('^[a-zA-Z0-9_\\-]+$')`).
3. **Verified Identity**: All Firestore write operations require `isSignedIn() && request.auth.token.email_verified == true`.
4. **Bootstrapped & DB-Backed Admin Check**: `isAdmin()` requires `isSignedIn() && request.auth.token.email_verified == true` and either `exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or `request.auth.token.email == 'saifaiman561@gmail.com'`. Admin panel authentication uses a dedicated Express `/api/admin/*` layer backed by salted `crypto.scrypt` password hashes, rate limiting, and revocable HMAC-signed sessions.
5. **Product Integrity (`/products/{productId}`)**:
   - Only `isAdmin()` can create, update, or delete products.
   - `get` and `list` are allowed when `resource.data.visible == true` or `isAdmin()`.
   - Supports discount & coupon pricing (`price >= 0`, `originalPrice >= 0`, `discountPercent <= 95`), variant `options`, and bounded multi-image galleries (`images` list <= 30 items).
   - `authorId` must equal `request.auth.uid` on creation and remain immutable on update.
   - `createdAt` must equal `request.time` on creation and remain immutable on update; `updatedAt` must equal `request.time`.
6. **Order PII Isolation & Lifecycle (`/orders/{orderId}`)**:
   - Contains PII (`customerName`, `customerPhone`, `governorate`, `cityArea`, `shippingAddress`) and transfer verification fields (`transferSenderName`, `transferReference`, `transferReceiptUrl`, `transferReviewStatus`, `rejectionReason`). `get` and `list` are strictly restricted to `resource.data.userId == request.auth.uid || isAdmin()`.
   - On `create`, `userId == request.auth.uid`, initial `status` is strictly restricted to pending states (`'بانتظار دفع رسوم التوصيل'`, `'بانتظار مراجعة التحويل'`, `'قيد انتظار تحويل رسوم الشحن'`), `ageConfirmed == true`, `shippingFee == 50`, `totalAmount == subtotal + 50`, and `createdAt == request.time && updatedAt == request.time`.
   - Customer Updates: Owner can either cancel pending order (`['بانتظار دفع رسوم التوصيل', 'بانتظار مراجعة التحويل', 'قيد انتظار تحويل رسوم الشحن'] -> 'ملغي أو مرفوض'`) OR submit/re-submit Vodafone Cash receipt proof forcing `status == 'بانتظار مراجعة التحويل'` and `transferReviewStatus == 'pending_review'`.
   - Admin Updates: Only `isAdmin()` can accept/reject transfers (`transferReviewStatus`, `rejectionReason`) or advance orders across the 8 lifecycle stages.
7. **Live Store Settings & Storefront CMS (`/settings/store`, `/settings/store_cms`)**:
   - Public single-doc `get` permitted (`allow list: if false`) so customers read the active Vodafone Cash wallet number (`store`) and real-time storefront CMS configuration (`store_cms`) updated by admin.
   - Only `isAdmin()` may create or update `settings/store` or `settings/store_cms`, enforcing `updatedAt == request.time`.

---

## 2. The "Dirty Dozen" Payloads

1. **Shadow Field Injection on Order (`isVerified: true`)**: Customer sends valid order payload plus undeclared field `"isVerified": true` -> `PERMISSION_DENIED` (`hasOnly` check fails).
2. **Unverified Admin Email Spoof**: Attacker has `email == 'saifaiman561@gmail.com'` with `email_verified == false` and attempts admin write -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Order (`userId` mismatch)**: User `uid_A` creates an order with `userId: "uid_B"` -> `PERMISSION_DENIED`.
4. **State Shortcutting on Order Creation**: Customer creates an order with initial `status: "تم قبول التحويل"` or `"الطلب مؤكد"` -> `PERMISSION_DENIED`.
5. **PII Horizontal Privilege Escalation (`get` / `list` Order)**: Authenticated user `uid_B` attempts to `get` or `list` an order belonging to `uid_A` -> `PERMISSION_DENIED`.
6. **Resource Poisoning (Oversized `shippingAddress` > 300 chars)**: Customer sends a 500-character string in `shippingAddress` -> `PERMISSION_DENIED`.
7. **ID Poisoning Attack**: Attacker attempts `create` on `/orders/invalid$id!@#` -> `PERMISSION_DENIED` (`isValidId` regex fails).
8. **Terminal State Mutation**: Customer attempts to mutate an order whose `existing().status` is already `'تم التسليم'` -> `PERMISSION_DENIED`.
9. **Immortal Field Mutation (`createdAt` / `userId` change)**: Update payload attempts to modify `createdAt` or `userId` -> `PERMISSION_DENIED`.
10. **Forged Client Timestamp**: Create or update payload supplies a past/future timestamp instead of `request.time` -> `PERMISSION_DENIED`.
11. **Underage Checkout Bypass (`ageConfirmed: false`)**: Customer submits an order with `ageConfirmed: false` -> `PERMISSION_DENIED`.
12. **Total Amount Math Mismatch**: Customer sends `shippingFee: 0` or `totalAmount` != `subtotal + 50` -> `PERMISSION_DENIED`.
