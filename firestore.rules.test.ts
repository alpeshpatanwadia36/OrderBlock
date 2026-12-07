/**
 * Phase 0 Security Test Specification for OrderBlock Firestore Rules.
 * Verifies all 12 "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read of allowed_users',
    operation: 'get',
    path: '/allowed_users/vasad36_gmail_com',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified admin email spoofing attack',
    operation: 'list',
    path: '/allowed_users',
    auth: { uid: 'spoof-uid', email: 'vasad36@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-user PII get by basic user',
    operation: 'get',
    path: '/allowed_users/bob_gmail_com',
    auth: { uid: 'alice-uid', email: 'alice@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Non-admin list query scraping emails',
    operation: 'list',
    path: '/allowed_users',
    auth: { uid: 'alice-uid', email: 'alice@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Self-registration privilege escalation',
    operation: 'create',
    path: '/allowed_users/attacker_gmail_com',
    auth: { uid: 'attacker-uid', email: 'attacker@gmail.com', email_verified: true },
    payload: {
      email: 'attacker@gmail.com',
      displayName: 'Attacker',
      role: 'admin',
      status: 'active',
      addedByUid: 'attacker-uid',
      addedByEmail: 'attacker@gmail.com',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Basic user self-promotion update',
    operation: 'update',
    path: '/allowed_users/alice_gmail_com',
    auth: { uid: 'alice-uid', email: 'alice@gmail.com', email_verified: true },
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Shadow field injection on create',
    operation: 'create',
    path: '/allowed_users/newuser_gmail_com',
    auth: { uid: 'admin-uid', email: 'vasad36@gmail.com', email_verified: true },
    payload: {
      email: 'newuser@gmail.com',
      displayName: 'New User',
      role: 'basic',
      status: 'active',
      addedByUid: 'admin-uid',
      addedByEmail: 'vasad36@gmail.com',
      isSuperUser: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Path ID poisoning with invalid characters',
    operation: 'create',
    path: '/allowed_users/invalid@id.com',
    auth: { uid: 'admin-uid', email: 'vasad36@gmail.com', email_verified: true },
    payload: { email: 'invalid@id.com' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Doc ID and email mismatch on create',
    operation: 'create',
    path: '/allowed_users/alice_gmail_com',
    auth: { uid: 'admin-uid', email: 'vasad36@gmail.com', email_verified: true },
    payload: {
      email: 'bob@gmail.com',
      displayName: 'Bob',
      role: 'basic',
      status: 'active',
      addedByUid: 'admin-uid',
      addedByEmail: 'vasad36@gmail.com',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Client-forged createdAt timestamp',
    operation: 'create',
    path: '/allowed_users/forged_gmail_com',
    auth: { uid: 'admin-uid', email: 'vasad36@gmail.com', email_verified: true },
    payload: {
      email: 'forged@gmail.com',
      displayName: 'Forged',
      role: 'basic',
      status: 'active',
      addedByUid: 'admin-uid',
      addedByEmail: 'vasad36@gmail.com',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value poisoning with invalid role enum and oversized name',
    operation: 'update',
    path: '/allowed_users/alice_gmail_com',
    auth: { uid: 'admin-uid', email: 'vasad36@gmail.com', email_verified: true },
    payload: {
      role: 'superadmin',
      displayName: 'A'.repeat(250),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Immutable audit field tampering on update',
    operation: 'update',
    path: '/allowed_users/alice_gmail_com',
    auth: { uid: 'admin-uid', email: 'vasad36@gmail.com', email_verified: true },
    payload: {
      addedByUid: 'different-uid',
    },
    expected: 'PERMISSION_DENIED',
  },
];
