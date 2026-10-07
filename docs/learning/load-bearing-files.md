# Load-Bearing Files

## [src/lib/auth/session.ts](../../src/lib/auth/session.ts)
- What it does: Turns request headers into the `SessionContext` every protected path depends on.
- What calls it: [src/lib/guards/require-session.ts](../../src/lib/guards/require-session.ts).
- What it calls: [src/lib/auth/demo-users.ts](../../src/lib/auth/demo-users.ts) and [src/lib/http/errors.ts](../../src/lib/http/errors.ts).
- What would break or become insecure if this file were wrong: Actors could impersonate the wrong tenant or become unauthenticated without being rejected. (As written, both already happen by design: any caller can send any `x-demo-user-id`, and a request with no headers resolves to `ORG_OWNER` via `session.ts:26-27`.)
- What a junior engineer would likely miswrite here: Trusting only a user id and forgetting to bind the session to tenant context.

## [src/lib/permissions/permissions.ts](../../src/lib/permissions/permissions.ts)
- What it does: Defines the permission vocabulary and role mapping.
- What calls it: [src/lib/guards/require-permission.ts](../../src/lib/guards/require-permission.ts), plus tests in [tests/auth/permissionGuard.test.ts](../../tests/auth/permissionGuard.test.ts).
- What it calls: Nothing.
- What would break or become insecure if this file were wrong: Routes would authorize the wrong actors, and policy reviews would become guesswork.
- What a junior engineer would likely miswrite here: Duplicating permission strings in routes instead of using one shared map.

## [src/services/workerService.ts](../../src/services/workerService.ts)
- What it does: Creates workers, active contracts, compliance tasks, and audit logs inside one transaction.
- What calls it: [app/api/workers/route.ts](../../app/api/workers/route.ts).
- What it calls: [src/repositories/workerRepository.ts](../../src/repositories/workerRepository.ts), [src/repositories/employmentRepository.ts](../../src/repositories/employmentRepository.ts), and [src/repositories/auditLogRepository.ts](../../src/repositories/auditLogRepository.ts).
- What would break or become insecure if this file were wrong: Worker onboarding could leave the org with incomplete payroll or compliance setup.
- What a junior engineer would likely miswrite here: Splitting the onboarding flow across route code and multiple requests.

## [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts)
- What it does: Owns access-request submission, approval, provisioning, and expiry.
- What calls it: [app/api/workers/[workerId]/grant-requests/route.ts](../../app/api/workers/[workerId]/grant-requests/route.ts), [app/api/grant-requests/route.ts](../../app/api/grant-requests/route.ts), [app/api/grant-requests/[requestId]/approve/route.ts](../../app/api/grant-requests/[requestId]/approve/route.ts), and [src/jobs/expireTemporaryGrantsJob.ts](../../src/jobs/expireTemporaryGrantsJob.ts).
- What it calls: [src/repositories/accessRequestRepository.ts](../../src/repositories/accessRequestRepository.ts), [src/repositories/workerRepository.ts](../../src/repositories/workerRepository.ts), and [src/repositories/auditLogRepository.ts](../../src/repositories/auditLogRepository.ts).
- What would break or become insecure if this file were wrong: Invalid request transitions, stranded approvals, or temporary grants that never expire.
- What a junior engineer would likely miswrite here: Treating approval as a single row update and skipping the actual grant creation.

## [src/repositories/accessRequestRepository.ts](../../src/repositories/accessRequestRepository.ts)
- What it does: Performs tenant-scoped reads and writes for bundles, grant requests, and access grants.
- What calls it: [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts) and [src/services/reviewCycleService.ts](../../src/services/reviewCycleService.ts).
- What it calls: Prisma queries through the injected db client.
- What would break or become insecure if this file were wrong: A single missing `organizationId` filter could leak another org’s workers, bundles, or entitlements.
- What a junior engineer would likely miswrite here: Reusing a global “find by id” helper for tenant-owned records.

## [src/services/reviewCycleService.ts](../../src/services/reviewCycleService.ts)
- What it does: Opens review cycles from active grants and applies certification or revocation decisions.
- What calls it: [app/api/review-cycles/route.ts](../../app/api/review-cycles/route.ts) and [app/api/review-cycles/[cycleId]/items/[itemId]/decision/route.ts](../../app/api/review-cycles/[cycleId]/items/[itemId]/decision/route.ts).
- What it calls: [src/repositories/reviewCycleRepository.ts](../../src/repositories/reviewCycleRepository.ts), [src/repositories/accessRequestRepository.ts](../../src/repositories/accessRequestRepository.ts), and [src/repositories/auditLogRepository.ts](../../src/repositories/auditLogRepository.ts).
- What would break or become insecure if this file were wrong: Review cycles would not represent a stable snapshot, or revoked access would stay active.
- What a junior engineer would likely miswrite here: Forgetting that `REVOKED` must update the access grant as well as the review item.

## [src/jobs/expireTemporaryGrantsJob.ts](../../src/jobs/expireTemporaryGrantsJob.ts)
- What it does: Runs the async expiration workflow for temporary grants.
- What calls it: [app/api/internal/jobs/expire-grants/route.ts](../../app/api/internal/jobs/expire-grants/route.ts).
- What it calls: [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts).
- What would break or become insecure if this file were wrong: Temporary elevated access would outlive its approved window.
- What a junior engineer would likely miswrite here: Duplicating expiry logic instead of routing it back through the service layer.

## Senior review table

What a senior reviewer would flag in each load-bearing file, with the line and the smallest fix. Every line was checked with `cat -n`.

| File | Line(s) | Issue | Severity | Smallest fix |
| --- | --- | --- | --- | --- |
| `src/lib/auth/session.ts` | 26-27 | Missing headers become `ORG_OWNER` | High (demo only, but it ships) | Throw 401 when either header is missing |
| `src/lib/auth/session.ts` | 32 | Slug check is skipped when the record slug is `null` (`PLATFORM_ADMIN`) | Medium | Compare against the header itself, not `?? fallback` |
| `src/lib/permissions/permissions.ts` | 37 | `ORG_OWNER` = everything except jobs, so one person can submit, approve and certify | High (separation of duties) | Remove `grant-requests:approve` from the owner, or add a requester-is-not-approver rule in the service |
| `src/lib/guards/require-permission.ts` | 22-38 | Two exported guards are never called | Low | Use them in the services, or delete them |
| `src/services/accessRequestService.ts` | 120, 127-137 | Check-then-act; no requester-is-not-approver check | High | `updateMany({ where: { id, organizationId, status: "SUBMITTED" } })`, then assert `count === 1`; compare user ids |
| `src/services/accessRequestService.ts` | 178-201 | Expiry scan outside a transaction; per-grant update unguarded; a partial run reports 500 | Medium | Guard on `status: "ACTIVE"`; catch per grant and collect failures |
| `src/repositories/accessRequestRepository.ts` | 99-103, 107-113, 148-157, 174-184 | Updates by `id` only, and the `organizationId` parameter is ignored | Medium | Use `updateMany` with `organizationId` and an expected-status filter |
| `src/services/reviewCycleService.ts` | 106-133 | Same check-then-act; no check that the grant is still `ACTIVE`; reviewer may be the grant's approver | High | Guarded update; reject if `item.accessGrant.status !== "ACTIVE"`; compare `grantedByUserId` |
| `src/services/reviewCycleService.ts` | 41-50 | Snapshot read outside the transaction | Low | Move the read inside `runInTransaction` |
| `src/services/workerService.ts` | 64 | `managerUserId` not checked against the tenant | Medium | Load the user with `organizationId` first, or 404 |
| `src/lib/http/route.ts` | 28-30, 53-58 | JSON `SyntaxError` and Prisma `P2002`/`P2003` become 500 | Medium | Map `SyntaxError` to 400, `P2002` to 409 and `P2003` to 422 |
| `src/jobs/expireTemporaryGrantsJob.ts` | 13-15 | No scheduler, no lock against overlapping runs | Medium | Use an advisory lock or an external cron with a single runner |
| `src/repositories/auditLogRepository.ts` | 14-28 | `metadata` is untyped; no request-level approval event | Low | Add a `grant-request.approved` event against the request entity |

**What is genuinely well done** (verified, so worth keeping): every route checks a permission before parsing (`app/api/workers/route.ts:36-39`); every tenant-facing read is scoped by `organizationId` (the only unscoped read is the platform-only expiry scan); approve, provision and audit share one transaction (`accessRequestService.ts:109-174`); audit rows always use the transaction client; and revocation changes the grant in the same transaction as the decision (`reviewCycleService.ts:126-133`).
