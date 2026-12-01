# Security Specification & Payload-First TDD (`edunext.site`)

## 1. Data Invariants
1. **Identity Integrity**: Every document in `/users/{userId}`, `/orders/{orderId}`, and `/licenses/{licenseKey}` must belong to an authenticated, email-verified user (`request.auth.uid`), with `uid`/`ownerUid` strictly equal to `request.auth.uid`.
2. **PII Isolation**: User emails, phone numbers, and tax invoice addresses are stored only inside owner-scoped documents (`/users/{userId}` and `/orders/{orderId}`), never readable by other users (`allow list` on `/users` is denied; `allow list` on `/orders` and `/licenses` enforces `resource.data.ownerUid == request.auth.uid`).
3. **Immutability & Terminal State Protection**: Orders cannot be modified or deleted by clients after creation. License renewals can only modify `planId`, `planName`, `expiresAt`, `lastOrderNumber`, and `updatedAt` (validated against `request.time`).
4. **Resource Poisoning Guards**: All path IDs match `^[a-zA-Z0-9_\-]+$` (`size() <= 128`), and every string and list field enforces strict `.size()` upper bounds.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. Unauthenticated read on `/orders/{orderId}` -> Rejected by `isSignedIn()`.
2. Unverified email write (`email_verified: false`) on `/orders/{orderId}` -> Rejected by `isVerifiedUser()`.
3. Identity spoofing on `/orders/{orderId}` (`ownerUid: "other-uid"`) -> Rejected by `data.ownerUid == request.auth.uid`.
4. Shadow field injection on `/orders/{orderId}` (`isAdmin: true`) -> Rejected by `data.keys().hasOnly(...)`.
5. Oversized string DoS on `/orders/{orderId}` (`customerName: "A" * 5000`) -> Rejected by `size() <= 150`.
6. Unbounded array injection on `/orders/{orderId}` (`items` length > 20) -> Rejected by `data.items.size() <= 20`.
7. Client-forged timestamp on `/orders/{orderId}` (`createdAt` != `request.time`) -> Rejected by `incoming().createdAt == request.time`.
8. Order tampering via `update` on `/orders/{orderId}` -> Rejected by `allow update: if false;`.
9. Blanket `list` scraping on `/users` -> Rejected by `allow list: if false;`.
10. Cross-user `list` query on `/licenses` without `ownerUid == request.auth.uid` -> Rejected by `allow list: if isSignedIn() && existing().ownerUid == request.auth.uid;`.
11. License key hijack via `update` changing `ownerUid` or `productId` -> Rejected by `affectedKeys().hasOnly(['planId', 'planName', 'expiresAt', 'lastOrderNumber', 'updatedAt'])`.
12. Path poisoning with invalid ID (`orderId: "../../etc/passwd"`) -> Rejected by `isValidId(orderId)`.
