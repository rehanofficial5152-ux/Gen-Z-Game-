# Security Specification — GEN Z GAME

## 1. Data Invariants
1. **Strict Virtual Entertainment Scope**: Coins are strictly virtual points bounded between `0` and `10,000,000` with no real-money fields or external payment references.
2. **PII Isolation**: User email, role, and account status live strictly in `/users/{userId}/private/account`, accessible only to the owning authenticated user or a verified admin. Neither `/users/{userId}` nor `/leaderboard/{userId}` contains email addresses or PII.
3. **Immutable Audit Trail**: `/gameSessions/{sessionId}` and `/coinTransactions/{txId}` are append-only from client SDKs; players cannot edit or delete historical ledger or round entries.
4. **Role & Privilege Protection**: A player cannot assign themselves `role: "admin"`, write to `/admins/{userId}`, modify `/gameConfigs/{gameId}`, or publish `/announcements/{announcementId}`. Admin checks require `request.auth.token.email_verified == true` and either the bootstrapped admin email (`rehandg090@gmail.com`) or a trusted document in `/admins/{uid}`.
5. **Temporal & Structural Integrity**: Document IDs satisfy `^[a-zA-Z0-9_-]+$` (`<= 128` chars), all strings enforce explicit length bounds matching `firebase-blueprint.json`, `createdAt` / `updatedAt` require `request.time`, and updates wrap all logic inside `isValid[Entity](incoming())` plus named action `affectedKeys().hasOnly(...)` guards.
6. **Wallet Delta Guard**: Self-updates to `coins` on `/users/{userId}` are bounded to `delta <= 50000` per write and require valid integer typing, preventing arbitrary coin injection spikes.

## 2. Dirty Dozen Payloads (Expected: PERMISSION_DENIED)
1. **Shadow Field Injection on User Profile**: Create `/users/u1` including `{ ..., isAdmin: true }`.
2. **Role Self-Escalation**: Create `/users/u1/private/account` with `{ ..., role: "admin" }` as non-admin.
3. **Cross-User PII Read**: Read `/users/victim/private/account` as authenticated user `attacker`.
4. **Email Spoofing Attack**: Attempt admin write to `/gameConfigs/sky-rocket` with `email: "rehandg090@gmail.com"` and `email_verified: false`.
5. **Oversized Document ID Poisoning**: Write `/users/${"a".repeat(200)}`.
6. **Unbounded Wallet Spike**: Update `/users/u1` setting `coins: 999999999` (delta > 50,000).
7. **Client Timestamp Forgery**: Create `/gameSessions/s1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
8. **Cross-User Transaction Forgery**: Create `/coinTransactions/t1` with `userId: "victim"` while signed in as `attacker`.
9. **Ledger Tampering**: Update or delete an existing `/coinTransactions/t1` as a player.
10. **Non-Admin Game Config Override**: Update `/gameConfigs/peg-drop` setting `enabled: false` as a regular player.
11. **Value Poisoning on Update**: Update `/leaderboard/u1` setting `coins: "infinite"` (string instead of int).
12. **Blanket List Query Scraping**: List `/coinTransactions` without scoping to `resource.data.userId == request.auth.uid` as a non-admin.

## 3. Red Team Verification Checklist
- Identity spoofing blocked by `uid == request.auth.uid` and `userId == request.auth.uid`.
- Email spoofing blocked by `request.auth.token.email_verified == true`.
- PII isolation enforced via split `/users/{userId}/private/account` path.
- Shadow updates blocked by `hasAll`/`hasOnly` on create and `affectedKeys().hasOnly(...)` on update.
- Value poisoning blocked by wrapping every `allow update` with `isValid[Entity](incoming())`.
- Default-deny catch-all rule placed first inside `match /databases/{database}/documents`.
