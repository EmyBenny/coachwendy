# Coach Wendy Security Specification

## 1. Data Invariants
1. User private records (`users/{userId}/private/*`, `dailyLogs/*`, `mealLogs/*`, `progressPhotos/*`) can only be read, queried, created, updated, or deleted by the authenticated owner whose `request.auth.uid == userId` and `email_verified == true`.
2. PII (`email`) is strictly isolated in `users/{userId}/private/info` and never stored on public challenge boards or leaderboards.
3. Every document write enforces strict key allowlisting (`hasAll` + `hasOnly`), field types, string `.size()` bounds, regex ID checks, and server-side `request.time` timestamps.
4. `ChallengeParticipant` documents require the parent `/challenges/{challengeId}` document to exist (`exists(...)`), and only the owner can mutate their own score/streak, while other verified participants can only increment `cheersReceived` by exactly `+1`.
5. `createdAt` / `joinedAt` and `uid` fields are immutable after creation.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read/write**: Read `/users/alice/progressPhotos/p1` with `auth: null`.
2. **Cross-user private photo theft**: Authenticated as `bob`, `get` `/users/alice/progressPhotos/p1`.
3. **Cross-user meal log list scraping**: Authenticated as `bob`, `list` `/users/alice/mealLogs`.
4. **UID spoofing on create**: Authenticated as `bob`, `create` `/users/bob/dailyLogs/2026-11-30` with `uid: "alice"`.
5. **Shadow field injection on profile**: `create` `/users/bob` with extra `"isAdmin": true` ghost field.
6. **Unverified email write**: Authenticated with `email_verified: false`, `create` `/users/bob/mealLogs/m1`.
7. **ID poisoning**: `create` `/users/bob/mealLogs/bad$id!!` violating `^[a-zA-Z0-9_\-]+$`.
8. **1MB string resource exhaustion**: `create` `/users/bob/dailyLogs/2026-11-30` with `focusNote` > 500 chars.
9. **Client-forged timestamp**: `create` `/users/bob/mealLogs/m1` with `createdAt` != `request.time`.
10. **Immutable field tampering**: `update` `/users/bob/mealLogs/m1` changing `createdAt` or `uid`.
11. **Leaderboard score tampering by another user**: Authenticated as `bob`, `update` `/challenges/c1/participants/alice` modifying `points: 99999`.
12. **Cheer count manipulation (> +1)**: Authenticated as `bob`, `update` `/challenges/c1/participants/alice` setting `cheersReceived: existing + 50`.
