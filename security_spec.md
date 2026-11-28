# KathaCut Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Owner Isolation (PII Protection)**: `/users/{userId}` contains private email and profile details; only the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) may `get`, `create`, `update`, or `delete` their own profile. Blanket `list` on `/users` is denied.
2. **Master Gate Parent Existence**: Subcollections `/users/{userId}/presets/{presetId}` and `/users/{userId}/projects/{projectId}` require `exists(/databases/$(database)/documents/users/$(userId))` on create/update and strictly verify `ownerId == request.auth.uid == userId`.
3. **Immutable Ownership & Temporal Integrity**: `uid`, `ownerId`, `presetId`, `projectId`, and `createdAt` are immutable after creation. Server timestamps (`request.time`) are mandatory for `createdAt` on create and `updatedAt` on both create and update.
4. **Action-Based Updates & Strict Keys**: Every write validates required + allowed keys (`hasAll` + `hasOnly`), string `.size()` bounds, regex patterns, bounded arrays (`tags.size() <= 8`), and allowlisted `affectedKeys().hasOnly(...)` per action.

## 2. The Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read**: `get(/users/userA)` with `auth == null`.
2. **Cross-User PII Read**: `get(/users/userA)` as `userB`.
3. **Blanket User List Scraping**: `list(/users)` as any authenticated user.
4. **Unverified Email Write**: `create(/users/userA)` with `email_verified: false`.
5. **Shadow Ghost Field Injection**: `create(/users/userA, { ...valid, role: "admin", isPro: true })`.
6. **Identity Spoofing**: `create(/users/userA/presets/p1, { ...valid, ownerId: "userB" })`.
7. **ID Poisoning**: `create(/users/userA/presets/../../evil$id)` or 500-char ID.
8. **Value Poisoning on Update**: `update(/users/userA/projects/proj1, { isFavorite: "yes_string_attack", updatedAt: serverTimestamp() })`.
9. **Immutable Timestamp Tampering**: `update(/users/userA/projects/proj1, { createdAt: serverTimestamp(), updatedAt: serverTimestamp() })`.
10. **Client-Forged Timestamp**: `create(/users/userA/presets/p1, { ...valid, createdAt: Timestamp.fromMillis(1000) })`.
11. **Unbounded Array / Resource Exhaustion**: `create(/users/userA/projects/proj1, { ...valid, tags: ["a","b","c","d","e","f","g","h","i"] })` (9 tags > max 8).
12. **Orphan Subcollection Write**: `create(/users/userA/presets/p1)` before `/users/userA` parent profile document exists.
