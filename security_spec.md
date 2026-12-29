# KaizenOS Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Single-Owner Isolation**: Every document lives under `/users/{userId}` and is strictly readable and writable only by an authenticated, email-verified user whose `request.auth.uid == userId`.
2. **PII Isolation**: `email` lives strictly in `/users/{userId}` which denies `list` and denies non-owner `get`.
3. **Referential Integrity**: A `Topic`, `StudyTask`, or `StudySession` cannot be created unless its `subjectId` references an existing document in `/users/{userId}/subjects/{subjectId}`. A `RedemptionRecord` cannot be created unless its `rewardId` exists in `/users/{userId}/rewards/{rewardId}`.
4. **Mastery Confirmation**: A `Topic` may only have `status == 'Mastered'` when `understandingConfirmed == true`.
5. **Deduplicated & Bounded XP Ledger**: Every `XpEvent` has an exact amount matching its `sourceType` (`task`: 20, `focus_session`: 15, `revision_session`: 15, `reflection`: 10, `topic_mastered`: 50, `streak_7`: 100, `weekly_goal`: 75) and cannot be updated after creation.
6. **Immutable Audit Records & Timestamps**: `createdAt` and `ownerId`/`uid` are immutable; `createdAt` and `updatedAt` must equal `request.time`. `RedemptionRecord` cannot be updated or deleted.
7. **Strict Schema Enforcement**: Every write rejects unknown shadow fields (`hasOnly`), validates types, enforces string length limits, and validates document IDs via `^[a-zA-Z0-9_-]+$`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with `PERMISSION_DENIED`)
1. **Cross-user read**: User B attempts `get('/users/userA/subjects/sub1')`.
2. **Unverified email write**: User A with `email_verified: false` attempts `create('/users/userA/subjects/sub1')`.
3. **Identity spoofing**: User A creates `/users/userA/tasks/t1` with `ownerId: 'userB'`.
4. **Shadow field injection**: User A creates `/users/userA/subjects/s1` with extra key `isAdmin: true`.
5. **Orphaned topic**: User A creates `/users/userA/topics/top1` with non-existent `subjectId: 'ghost'`.
6. **Unconfirmed mastery**: User A creates `/users/userA/topics/top1` with `status: 'Mastered', understandingConfirmed: false`.
7. **Spoofed XP amount**: User A creates `/users/userA/xpEvents/e1` with `sourceType: 'task', amount: 9999`.
8. **XP tampering update**: User A attempts `update('/users/userA/xpEvents/task_1')`.
9. **Client timestamp forgery**: User A creates `/users/userA/tasks/t1` with `createdAt` set to a past timestamp instead of `request.time`.
10. **ID poisoning**: User A creates `/users/userA/subjects/invalid$id!with*badchars`.
11. **Value poisoning on update**: User A updates `/users/userA/tasks/t1` with `plannedMinutes: 'abc'` or `title` > 160 chars.
12. **Blanket user enumeration**: User B attempts `list('/users')`.
