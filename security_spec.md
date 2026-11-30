# Coach Wendy Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Verified Identity Gate**: All user-owned reads/writes, subscriptions, consultations, and community actions require `request.auth != null && request.auth.token.email_verified == true`.
2. **Admin Privilege Boundary**: Admin access is verified solely via `isAdminEmail()` (`request.auth.token.email == 'uzorbenny51@gmail.com' && request.auth.token.email_verified == true`) or a trusted `/admins/{uid}` record managed strictly by existing admins.
3. **Self-Privilege Prevention**: Non-admin users cannot set `subscriptionPlan: 'monthly-20000'` with `subscriptionStatus: 'active'`, nor alter `accountStatus`, nor write `/siteSettings/{id}` or `/admins/{id}`.
4. **PII Isolation**: Email addresses in `/users/{uid}/private/info` and `/consultations/{id}` are readable only by the owning user or Admin.
5. **Server Timestamp Integrity**: `createdAt`, `updatedAt`, and `lastLoginAt` are validated against `request.time`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unverified email user creating `/users/{uid}` (`email_verified == false`).
2. User creating `/users/{uid}` with `subscriptionStatus: "active"` to bypass ₦20,000 payment review.
3. Non-admin updating `/users/{uid}` with `accountStatus: "active"` after suspension or setting `subscriptionStatus: "active"`.
4. Non-admin reading `/users/{otherUid}/private/info`.
5. Non-admin listing `/subscriptions` belonging to another user.
6. User creating `/subscriptions/{id}` with `status: "active"` instead of `"pending"`.
7. User updating `/subscriptions/{id}` to `status: "active"` or changing `amountNgn` below `20000`.
8. Non-admin writing `/siteSettings/config` to change `monthlyPriceNgn` or unlock premium controls.
9. User creating `/admins/{uid}` to escalate themselves to admin.
10. User creating `/consultations/{id}` with `status: "completed"` or pre-populated `coachNotes`.
11. Shadow update injecting ghost key `isAdmin: true` into `/users/{uid}`.
12. Unauthenticated user listing `/consultations` or `/users`.
