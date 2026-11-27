# Noor Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. A learner's `UserProfile` at `/users/{userId}` can only be read, created, or updated by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`). No cross-user profile or email reads are permitted.
2. `UserLearningState` at `/users/{userId}/state/{stateId}` (`stateId == "main"`) cannot exist without a parent `/users/{userId}` document (`exists(/databases/$(database)/documents/users/$(userId))`) and must strictly belong to `ownerId == request.auth.uid`.
3. `RecitationHistoryRecord` at `/users/{userId}/recitationHistory/{entryId}` cannot exist without a parent `/users/{userId}` document, must enforce `ownerId == request.auth.uid`, valid `surah` (`1..114`), valid `score` (`0..100`), and immutable history records (append/delete only, no tampering with past timestamps or ownerId).
4. Timestamps (`createdAt`, `updatedAt`) must equal `request.time`; `uid`, `ownerId`, and `createdAt` are immutable after creation.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read/write** on `/users/u1` or `/users/u1/state/main`.
2. **Unverified email spoof** (`email_verified == false`) attempting to write `/users/u1`.
3. **Cross-user PII read** (`auth.uid == "u2"` reading `/users/u1`).
4. **Identity spoofing on create** (`/users/u1/state/main` with `ownerId: "u2"`).
5. **Shadow / Ghost field injection** (`{ ...validProfile, isAdmin: true, role: "admin" }`).
6. **Document ID poisoning** (`/users/${"a".repeat(200)}` or `/users/bad$id`).
7. **Orphaned subcollection write** (`/users/u1/state/main` created when `/users/u1` does not exist).
8. **State shortcutting / invalid stateId** (`/users/u1/state/other` instead of `main`).
9. **Client timestamp forgery** (`createdAt: 1700000000` instead of `request.time`).
10. **Immutable field mutation** (updating `createdAt` or `ownerId` on `/users/u1/state/main`).
11. **Value poisoning / resource exhaustion** (`name` > 80 chars, `transcript` > 4000 chars, or `readKeys` > 7000 items).
12. **Blanket collection list scraping** (`list` on `/users` or `/users/u1/recitationHistory` as another user).
