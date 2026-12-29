# SpendWise AI — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Ownership Isolation**: Every document in `workspaces`, `campaigns`, `creators`, `trends`, and campaign subcollections MUST carry `ownerId == request.auth.uid`.
2. **Email Verification Gate**: All authenticated reads/writes require `request.auth.token.email_verified == true`.
3. **Master Gate Sync**: Subcollections (`allocations`, `audits`, `revisions`, `approvals`) MUST verify parent `/campaigns/{campaignId}` exists and belongs to `request.auth.uid`.
4. **Immutable Audit Logs**: `revisions` and `approvals` are create-only (`update` and `delete` denied).
5. **Terminal State Protection**: Once a campaign reaches `status == 'Approved'`, direct client updates are blocked (preventing post-approval silent edits).
6. **Temporal Integrity**: `createdAt` and `updatedAt` timestamps MUST equal `request.time`.
7. **Zero PII & Anonymization**: No creator real names, emails, or phone numbers are persisted; creator IDs follow `^[a-zA-Z0-9_\-]+$`.
8. **Strict Key Allowlists**: Every `create` verifies `hasAll` + `hasOnly`, and every `update` verifies `affectedKeys().hasOnly(...)` inside the `isValid[Entity]` guard.

## 2. The "Dirty Dozen" Attack Payloads

1. Unauthenticated read of `/campaigns/CMP-2027-01` -> `PERMISSION_DENIED`.
2. Unverified email user writing `/campaigns/CMP-2027-01` -> `PERMISSION_DENIED`.
3. Cross-tenant spoof: User B setting `ownerId: userA.uid` on campaign create -> `PERMISSION_DENIED`.
4. Blanket collection list without `where('ownerId', '==', uid)` -> `PERMISSION_DENIED`.
5. Shadow field injection (`isAdmin: true` or `verifiedOverride: true`) on campaign create -> `PERMISSION_DENIED`.
6. Ghost field injection on campaign update -> `PERMISSION_DENIED`.
7. Invalid ID poisoning (`../evil/id` or 200-char ID) on single-doc create -> `PERMISSION_DENIED`.
8. Client-forged timestamp (`createdAt: "2020-01-01"`) instead of `request.time` -> `PERMISSION_DENIED`.
9. Value poisoning: setting `totalBudget: -500` or 5KB string in `title` -> `PERMISSION_DENIED`.
10. Post-approval tampering: modifying `totalSpend` when existing campaign `status == 'Approved'` -> `PERMISSION_DENIED`.
11. Mutating an immutable `revisions` or `approvals` log record -> `PERMISSION_DENIED`.
12. Orphaned subcollection write under non-existent parent `campaignId` -> `PERMISSION_DENIED`.
