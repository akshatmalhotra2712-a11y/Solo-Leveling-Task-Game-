# Security Specification — Solo Leveling System Cloud Sync

## 1. Relationship Mapping & Data Invariants
- **Master Source of Truth**: Firebase Authentication (`request.auth.uid`) with verified Google email (`request.auth.token.email_verified == true`).
- **Single Private Collection**: `/hunterStates/{userId}` where `{userId}` MUST equal `request.auth.uid` and match `^[a-zA-Z0-9_\-]+$` (max 128 chars).
- **Zero PII Stored in Firestore**: Email addresses, display photos, and phone numbers are never written to Firestore documents. Only game progression data (`hunterName`, `lifetimeXp`, `lifetimeCoins`, sessions, quests, etc.) is stored.
- **No List Queries Allowed**: `allow list: if false;` on `/hunterStates` so no authenticated or unauthenticated caller can enumerate or scrape other users' documents.
- **Immutable Identity & Timestamps**: `ownerId` and `createdAt` are immutable after document creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
- **Strict Volumetric Bounds**: Every string has explicit `.size()` bounds; every array has explicit `.size() <= MAX` bounds (`categories <= 30`, `rewardsCatalog <= 40`, `quests <= 100`, `sessions <= 400`, `transactions <= 400`, `penaltyHistory <= 100`) and index-0 element type validation when non-empty.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)

1. **Unauthenticated Read/Write**: `request.auth == null` attempting `get` or `create` on `/hunterStates/uid_123`.
2. **Unverified Email Spoof**: Authenticated user with `request.auth.token.email_verified == false` attempting `create` or `update` on `/hunterStates/{ownUid}`.
3. **Cross-User Read (IDOR)**: User A (`uid_a`) attempting `get` on `/hunterStates/uid_b`.
4. **Cross-User Write / Identity Spoofing**: User A (`uid_a`) attempting `create` on `/hunterStates/uid_a` with `ownerId: "uid_b"`.
5. **Blanket Collection Scrape (`list`)**: Authenticated user attempting `list` query on `/hunterStates`.
6. **Shadow Field Injection (Create)**: Valid payload plus ghost field `{ "isAdmin": true }` or `{ "role": "superadmin" }`.
7. **Shadow Field Injection (Update)**: Update payload adding ghost field `{ "isVerified": true }` not in `affectedKeys().hasOnly(...)`.
8. **Immutable Field Hijack (Update)**: Update attempting to mutate `ownerId` or backdate `createdAt`.
9. **Client-Forged Timestamp**: Create or update sending a client-generated timestamp instead of `request.time` (`serverTimestamp()`).
10. **Path Variable Poisoning**: Document ID containing invalid characters (`../admin`, spaces, or >128 chars).
11. **Value Poisoning & Negative Economy Exploit**: Setting `hunterName` to a 5,000-character string, `lifetimeCoins: -999`, or `lastActiveIstDate: "not-a-date"`.
12. **Array / Map Denial-of-Wallet Exhaustion**: Sending `sessions` with 401 items, `categories` with 31 items, `categories: ["not-a-map"]`, or `dailyBonusTracker` with >365 keys.
