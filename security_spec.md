# OrderBlock Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: Every unmatched path is denied (`match /{document=**} { allow read, write: if false; }`).
2. **Verified Gmail Identity**: Every read/write requires `request.auth != null` and `request.auth.token.email_verified == true`.
3. **Bootstrapped Primary Admin**: `vasad36@gmail.com` (verified) is always an active administrator. Additional administrators exist only in `/allowed_users/{memberId}` with `role == 'admin'` and `status == 'active'`.
4. **Strict PII Isolation**: A non-admin user may `get` **only** `/allowed_users/{emailToId(request.auth.token.email)}` to check their own access status. Non-admins can **never** `get` another user's record, `list` `/allowed_users`, or write any document.
5. **Document ID Integrity**: Every `memberId` must pass `isValidId(memberId)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars) and equal `emailToId(data.email)` on create and update.
6. **Immutable Audit Fields & Server Timestamps**: `email`, `addedByUid`, `addedByEmail`, and `createdAt` are immutable after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.

## 2. The "Dirty Dozen" Payloads (Must Return `PERMISSION_DENIED`)
1. **Unauthenticated Read**: `get(/allowed_users/vasad36_gmail_com)` with `auth == null`.
2. **Unverified Admin Email Spoof**: `list(/allowed_users)` with `email: 'vasad36@gmail.com'`, `email_verified: false`.
3. **Cross-User PII Read**: Basic user `alice@gmail.com` calls `get(/allowed_users/bob_gmail_com)`.
4. **Non-Admin Directory Scrape**: Basic user `alice@gmail.com` calls `list(/allowed_users)`.
5. **Self-Registration Escalation**: Uninvited user creates `/allowed_users/attacker_gmail_com` with `role: 'admin'`.
6. **Self-Promotion Update**: Basic user updates their own doc `{ role: 'admin', updatedAt: request.time }`.
7. **Shadow Field Injection**: Admin creates `/allowed_users/user_gmail_com` with extra ghost key `isSuperUser: true`.
8. **ID Poisoning**: Admin creates `/allowed_users/../../bad$id` or 200-char ID.
9. **Mismatched Email & Doc ID**: Admin creates `/allowed_users/alice_gmail_com` with `email: 'bob@gmail.com'`.
10. **Client-Forged Timestamp**: Admin creates record with `createdAt: Timestamp(2020-01-01)` instead of `request.time`.
11. **Value Poisoning**: Admin updates `role` to `'superadmin'` or `displayName` to a 500-char string.
12. **Immutable Field Tampering**: Admin updates `addedByUid` or `createdAt` on an existing `allowed_users` record.

## 3. Red Team Audit Summary
- **Identity Spoofing**: Blocked (`addedByUid == request.auth.uid`, `email_verified == true`).
- **PII Blanket Leak**: Blocked (`get` restricted to `isAdmin() || isOwnEmailId(memberId)`, `list` restricted to `isAdmin()`).
- **Shadow Update / Value Poisoning**: Blocked (`isValidAllowedUser` wraps create and update, strict `hasOnly` + `affectedKeys().hasOnly(...)`).
- **Resource Poisoning**: Blocked (`isValidId` + `.size()` limits on every string field).
