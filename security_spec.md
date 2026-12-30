# Security Specification — Ark Algo User Cloud Sync

## 1. Data Invariants
1. **Strict Ownership Isolation**: A document under `/users/{userId}/settings/preferences` or `/users/{userId}/alerts/{alertId}` can ONLY be read, created, updated, or deleted by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Immutable Ownership & Timestamps**: `ownerId` MUST match `request.auth.uid` on create and remain unchanged on update. `updatedAt` MUST equal `request.time`. On alerts, `createdAt` MUST equal `request.time` on create and remain unchanged on update.
3. **Strict Schema & Allowlisted Keys**: No shadow/ghost fields are allowed on create (`hasAll` + `hasOnly`) or update (`affectedKeys().hasOnly(...)`). Every string has explicit `.size()` bounds and regex/enum validation.
4. **Path ID Hardening**: Single-document operations validate `userId`, `settingId == 'preferences'`, and `alertId` against `^[a-zA-Z0-9_\-]+$` with length <= 128.
5. **Verified Identity Gate**: All reads and writes require `request.auth != null && request.auth.token.email_verified == true`.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read** of `/users/u1/settings/preferences` (`request.auth == null`).
2. **Cross-user read** of `/users/u2/settings/preferences` while signed in as `u1`.
3. **Cross-user write** to `/users/u2/alerts/a1` while signed in as `u1`.
4. **Unverified email write** where `email_verified == false`.
5. **Spoofed `ownerId`** on create (`ownerId: "u2"` at `/users/u1/settings/preferences`).
6. **Shadow ghost field** on create (`{ ..., isAdmin: true }`).
7. **Shadow ghost field** on update (`{ soundEnabled: false, role: "owner" }`).
8. **Invalid enum value** (`timeframe: "99m"` or `signalEngineMode: "hack"`).
9. **Oversized string / ID poisoning** (`alertId` > 128 chars or `note` > 140 chars).
10. **Invalid numeric bounds** (`lotSize: -5` or `lotSize: 99999` or `targetPrice: 0`).
11. **Mutating immutable field** on alert update (`createdAt` changed or `ownerId` changed).
12. **Client-forged timestamp** (`updatedAt` != `request.time`).
