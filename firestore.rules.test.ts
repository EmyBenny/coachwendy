/**
 * Adversarial Security Verification Matrix for Coach Wendy Firestore Rules.
 * Verifies all "Dirty Dozen" attack vectors against DRAFT_firestore.rules / firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean; email?: string } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  enforcedByRule: string;
}

export const dirtyDozenSecurityMatrix: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read on private progress photo',
    operation: 'get',
    path: '/users/alice/progressPhotos/p1',
    auth: null,
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isOwner(userId) requires isVerifiedUser() && request.auth != null',
  },
  {
    id: 2,
    name: 'Cross-user private photo theft',
    operation: 'get',
    path: '/users/alice/progressPhotos/p1',
    auth: { uid: 'bob', email_verified: true, email: 'bob@example.com' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isOwner(userId) enforces request.auth.uid == userId',
  },
  {
    id: 3,
    name: 'Cross-user meal log list scraping',
    operation: 'list',
    path: '/users/alice/mealLogs',
    auth: { uid: 'bob', email_verified: true, email: 'bob@example.com' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'allow list: if isOwner(userId) && existing().uid == request.auth.uid',
  },
  {
    id: 4,
    name: 'UID spoofing on dailyLog create',
    operation: 'create',
    path: '/users/bob/dailyLogs/2026-11-30',
    auth: { uid: 'bob', email_verified: true, email: 'bob@example.com' },
    payload: { uid: 'alice', dateId: '2026-11-30' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidDailyLog enforces data.uid == userId',
  },
  {
    id: 5,
    name: 'Shadow field injection on user profile create',
    operation: 'create',
    path: '/users/bob',
    auth: { uid: 'bob', email_verified: true, email: 'bob@example.com' },
    payload: { uid: 'bob', displayName: 'Bob', isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidUserProfile enforces data.keys().hasOnly([...])',
  },
  {
    id: 6,
    name: 'Unverified email write attempt',
    operation: 'create',
    path: '/users/bob/mealLogs/m1',
    auth: { uid: 'bob', email_verified: false, email: 'bob@example.com' },
    payload: { uid: 'bob', title: 'Salad' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isVerifiedUser() requires request.auth.token.email_verified == true',
  },
  {
    id: 7,
    name: 'Path ID poisoning on mealLog create',
    operation: 'create',
    path: '/users/bob/mealLogs/bad$id!!',
    auth: { uid: 'bob', email_verified: true, email: 'bob@example.com' },
    payload: { uid: 'bob', title: 'Salad' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidId(logId) enforces ^[a-zA-Z0-9_\\-]+$',
  },
  {
    id: 8,
    name: 'String size exhaustion (>500 chars focusNote)',
    operation: 'create',
    path: '/users/bob/dailyLogs/2026-11-30',
    auth: { uid: 'bob', email_verified: true, email: 'bob@example.com' },
    payload: { uid: 'bob', dateId: '2026-11-30', focusNote: 'x'.repeat(1024) },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidDailyLog enforces data.focusNote.size() <= 500',
  },
  {
    id: 9,
    name: 'Client-forged createdAt timestamp',
    operation: 'create',
    path: '/users/bob/mealLogs/m1',
    auth: { uid: 'bob', email_verified: true, email: 'bob@example.com' },
    payload: { uid: 'bob', createdAt: '1999-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().createdAt == request.time',
  },
  {
    id: 10,
    name: 'Immutable createdAt tampering on mealLog update',
    operation: 'update',
    path: '/users/bob/mealLogs/m1',
    auth: { uid: 'bob', email_verified: true, email: 'bob@example.com' },
    payload: { createdAt: '2026-12-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().createdAt == existing().createdAt && affectedKeys().hasOnly(...)',
  },
  {
    id: 11,
    name: 'Cross-user challenge leaderboard score tampering',
    operation: 'update',
    path: '/challenges/wendy-10k-steps/participants/alice',
    auth: { uid: 'bob', email_verified: true, email: 'bob@example.com' },
    payload: { points: 99999 },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'Tier 2 community update only permits cheersReceived + 1 & updatedAt',
  },
  {
    id: 12,
    name: 'Cheer inflation (+50 instead of +1)',
    operation: 'update',
    path: '/challenges/wendy-10k-steps/participants/alice',
    auth: { uid: 'bob', email_verified: true, email: 'bob@example.com' },
    payload: { cheersReceived: 51 },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().cheersReceived == existing().cheersReceived + 1',
  },
  {
    id: 13,
    name: 'Self-activation of ₦20,000 subscription by non-admin',
    operation: 'create',
    path: '/subscriptions/sub1',
    auth: { uid: 'bob', email_verified: true, email: 'bob@example.com' },
    payload: { uid: 'bob', status: 'active', amountNgn: 20000 },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'Non-admin subscriptions must start with status == "pending"',
  },
  {
    id: 14,
    name: 'Non-admin modifying website configuration',
    operation: 'update',
    path: '/siteSettings/config',
    auth: { uid: 'bob', email_verified: true, email: 'bob@example.com' },
    payload: { monthlyPriceNgn: 0, requireSubscriptionForPremium: false },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'siteSettings create/update strictly requires isAdmin()',
  },
  {
    id: 15,
    name: 'Privilege escalation into /admins registry',
    operation: 'create',
    path: '/admins/bob',
    auth: { uid: 'bob', email_verified: true, email: 'bob@example.com' },
    payload: { uid: 'bob', email: 'bob@example.com' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: '/admins writes strictly require isAdmin()',
  },
];
