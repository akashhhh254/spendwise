/**
 * SpendWise AI — Dirty Dozen Firestore Security Test Specification
 * Designed for execution with @firebase/rules-unit-testing against the local Firestore emulator.
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated campaign read', path: '/campaigns/CMP-2027-01', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified email campaign create', path: '/campaigns/CMP-2027-01', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Cross-tenant ownerId spoof on create', path: '/campaigns/CMP-2027-99', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Unscoped list query on /campaigns', path: '/campaigns', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow field injection (isAdmin: true)', path: '/campaigns/CMP-2027-01', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Ghost field injection on update', path: '/campaigns/CMP-2027-01', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Invalid ID poisoning (>128 chars or special chars)', path: '/campaigns/bad$id', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Forged client timestamp on createdAt', path: '/campaigns/CMP-2027-02', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Negative totalBudget value poisoning', path: '/campaigns/CMP-2027-03', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Post-approval update on Approved campaign', path: '/campaigns/CMP-2027-01', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Mutation of immutable revision/approval record', path: '/campaigns/CMP-2027-01/revisions/REV-1', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Orphaned subcollection write without parent campaign', path: '/campaigns/NO-PARENT/allocations/CR-101', expected: 'PERMISSION_DENIED' },
] as const;
