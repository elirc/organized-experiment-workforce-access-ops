# Flow Traces

## Flow: Create worker from the dashboard
1. [app/dashboard/workers/page.tsx](../../app/dashboard/workers/page.tsx) — renders `WorkersPageClient`.
2. [src/components/workers-page-client.tsx](../../src/components/workers-page-client.tsx) — form submit calls `useCreateWorker().mutateAsync()`.
3. [src/hooks/useWorkers.ts](../../src/hooks/useWorkers.ts) — `useCreateWorker()` fires `POST /api/workers`.
4. [app/api/workers/route.ts](../../app/api/workers/route.ts) — `POST()` route handler.
5. [src/lib/guards/require-session.ts](../../src/lib/guards/require-session.ts) — `requireSession()` resolves the actor.
6. [src/lib/guards/require-permission.ts](../../src/lib/guards/require-permission.ts) — `requirePermission()` checks `workers:write`.
7. [src/lib/validation/workerSchemas.ts](../../src/lib/validation/workerSchemas.ts) — `createWorkerSchema.parse()`.
8. [src/services/workerService.ts](../../src/services/workerService.ts) — `createWorker()` applies onboarding rules.
9. [src/repositories/workerRepository.ts](../../src/repositories/workerRepository.ts) — `create()` writes the worker row.
10. [src/repositories/employmentRepository.ts](../../src/repositories/employmentRepository.ts) — `createContract()` and `createComplianceTasks()` add related records.
11. [src/repositories/auditLogRepository.ts](../../src/repositories/auditLogRepository.ts) — `create()` logs `worker.created`.
12. Returns created worker payload and invalidates the `workers` query.

## Flow: Approve a submitted access request
1. [app/dashboard/access-requests/page.tsx](../../app/dashboard/access-requests/page.tsx) — renders `AccessRequestsPageClient`.
2. [src/components/access-requests-page-client.tsx](../../src/components/access-requests-page-client.tsx) — Approve button calls `useApproveGrantRequest().mutateAsync()`.
3. [src/hooks/useGrantRequests.ts](../../src/hooks/useGrantRequests.ts) — `useApproveGrantRequest()` fires `POST /api/grant-requests/[requestId]/approve`.
4. [app/api/grant-requests/[requestId]/approve/route.ts](../../app/api/grant-requests/[requestId]/approve/route.ts) — `POST()` route handler.
5. [src/lib/guards/require-session.ts](../../src/lib/guards/require-session.ts) — `requireSession()`.
6. [src/lib/guards/require-permission.ts](../../src/lib/guards/require-permission.ts) — `requirePermission()` checks `grant-requests:approve`.
7. [src/lib/validation/grantRequestSchemas.ts](../../src/lib/validation/grantRequestSchemas.ts) — `approveGrantRequestSchema.parse()`.
8. [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts) — `approveGrantRequest()` validates the `SUBMITTED` transition.
9. [src/repositories/accessRequestRepository.ts](../../src/repositories/accessRequestRepository.ts) — `findGrantRequestById()`, `updateGrantRequestApproval()`, `createAccessGrant()`, and `markGrantRequestProvisioned()`.
10. [src/repositories/auditLogRepository.ts](../../src/repositories/auditLogRepository.ts) — `create()` logs provisioning.
11. Returns `{ result }` and invalidates `grant-requests` plus `review-cycles`.

## Flow: Open a certification cycle
1. [app/dashboard/reviews/page.tsx](../../app/dashboard/reviews/page.tsx) — renders `ReviewCyclesPageClient`.
2. [src/components/review-cycles-page-client.tsx](../../src/components/review-cycles-page-client.tsx) — Open Review button calls `useCreateReviewCycle().mutateAsync()`.
3. [src/hooks/useReviewCycles.ts](../../src/hooks/useReviewCycles.ts) — `useCreateReviewCycle()` fires `POST /api/review-cycles`.
4. [app/api/review-cycles/route.ts](../../app/api/review-cycles/route.ts) — `POST()` route handler.
5. [src/lib/guards/require-session.ts](../../src/lib/guards/require-session.ts) — `requireSession()`.
6. [src/lib/guards/require-permission.ts](../../src/lib/guards/require-permission.ts) — `requirePermission()` checks `review-cycles:manage`.
7. [src/lib/validation/reviewSchemas.ts](../../src/lib/validation/reviewSchemas.ts) — `createReviewCycleSchema.parse()`.
8. [src/services/reviewCycleService.ts](../../src/services/reviewCycleService.ts) — `createReviewCycle()` loads active grants and creates the snapshot.
9. [src/repositories/accessRequestRepository.ts](../../src/repositories/accessRequestRepository.ts) — `listActiveGrantsForOrganization()`.
10. [src/repositories/reviewCycleRepository.ts](../../src/repositories/reviewCycleRepository.ts) — `createCycle()` and `createItems()`.
11. [src/repositories/auditLogRepository.ts](../../src/repositories/auditLogRepository.ts) — `create()` logs cycle creation.
12. Returns `{ reviewCycle }`.

## Flow: Revoke a grant during certification
1. [src/components/review-cycles-page-client.tsx](../../src/components/review-cycles-page-client.tsx) — Revoke button calls `handleDecision()` and passes a note.
2. [src/hooks/useReviewCycles.ts](../../src/hooks/useReviewCycles.ts) — `useDecideReviewItem()` fires `POST /api/review-cycles/[cycleId]/items/[itemId]/decision`.
3. [app/api/review-cycles/[cycleId]/items/[itemId]/decision/route.ts](../../app/api/review-cycles/[cycleId]/items/[itemId]/decision/route.ts) — `POST()` route handler.
4. [src/lib/validation/reviewSchemas.ts](../../src/lib/validation/reviewSchemas.ts) — `reviewDecisionSchema.parse()` enforces a note for revocation.
5. [src/services/reviewCycleService.ts](../../src/services/reviewCycleService.ts) — `decideItem()` checks that the cycle is `OPEN` and the item is still `PENDING`.
6. [src/repositories/reviewCycleRepository.ts](../../src/repositories/reviewCycleRepository.ts) — `findReviewItem()` and `decideItem()`.
7. [src/repositories/accessRequestRepository.ts](../../src/repositories/accessRequestRepository.ts) — `revokeGrant()` updates the live access grant.
8. [src/repositories/auditLogRepository.ts](../../src/repositories/auditLogRepository.ts) — `create()` logs the review decision.
9. Returns `{ reviewItem }`.

## Flow: Expire temporary grants in the background workflow
1. [app/api/internal/jobs/expire-grants/route.ts](../../app/api/internal/jobs/expire-grants/route.ts) — internal trigger route receives `POST`.
2. [src/lib/guards/require-session.ts](../../src/lib/guards/require-session.ts) — `requireSession()`.
3. [src/lib/guards/require-permission.ts](../../src/lib/guards/require-permission.ts) — `requirePermission()` checks `internal-jobs:run`.
4. [src/jobs/expireTemporaryGrantsJob.ts](../../src/jobs/expireTemporaryGrantsJob.ts) — `expireTemporaryGrantsJob()` delegates to the service layer.
5. [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts) — `expireTemporaryGrants()` finds expired grants and transitions them.
6. [src/repositories/accessRequestRepository.ts](../../src/repositories/accessRequestRepository.ts) — `listExpiringActiveGrants()` and `expireGrant()`.
7. [src/repositories/auditLogRepository.ts](../../src/repositories/auditLogRepository.ts) — `create()` records `grant.expired`.
8. Returns `{ result: { expiredCount, grants } }`.

## Flow: Reject an unauthorized approval attempt
1. [app/api/grant-requests/[requestId]/approve/route.ts](../../app/api/grant-requests/[requestId]/approve/route.ts) — approval request enters the route.
2. [src/lib/guards/require-session.ts](../../src/lib/guards/require-session.ts) — `requireSession()` resolves the actor.
3. [src/lib/guards/require-permission.ts](../../src/lib/guards/require-permission.ts) — `requirePermission()` throws before validation or service code runs.
4. [src/lib/http/route.ts](../../src/lib/http/route.ts) — `handleRouteError()` serializes the 403.
5. The caller receives a permission rejection with no access to the underlying business transition path.

## Flow: Submit an access request (API only; no UI calls it)

1. `curl -X POST /api/workers/{workerId}/grant-requests` with a JSON body. With no demo headers, the caller is `ORG_OWNER` (`src/lib/auth/session.ts:26-27`).
2. `app/api/workers/[workerId]/grant-requests/route.ts:23-24`: session, then `grant-requests:submit`.
3. `:27`: `createGrantRequestSchema.parse()`.
4. `src/services/accessRequestService.ts:50-66`: worker and bundle are loaded tenant-scoped, *outside* the transaction.
5. `:73-101`: the request row and the `grant-request.submitted` audit row are written in one transaction.
6. Returns `201 { grantRequest }`, including `worker` and `requestedBundle` (`src/repositories/accessRequestRepository.ts:67-70`).

## Failure flows

**Approval race (README F4).** Two approvers click Approve on the same request within milliseconds.
1. Both transactions read the request as `SUBMITTED` (`accessRequestService.ts:110-120`).
2. Transaction A updates the row (`:127-137`) and takes the row lock. B's update blocks.
3. A inserts the grant, marks the request `PROVISIONED`, writes the audit row and commits.
4. B's update now runs (the `where` is `id` only, `accessRequestRepository.ts:101`) and overwrites `reviewerUserId` and `approvedAt`. B's grant insert then violates `sourceRequestId @unique` (`prisma/schema.prisma:230`), and B rolls back. Because of the rollback, A's values survive.
5. B's caller gets `500 Unexpected server error.` (`src/lib/http/route.ts:53-58`). The UI shows that message from `approveRequest.error` (`src/components/access-requests-page-client.tsx:36`).

**Contradictory certification (README F5).** One reviewer revokes and another certifies the same item.
1. Both read the item as `PENDING` (`src/services/reviewCycleService.ts:95-112`).
2. Revoke updates the item and the grant to `REVOKED` (`:114-133`) and commits.
3. Certify's item update, which was blocked on the row lock, then overwrites `decision` with `CERTIFIED`. There is no unique key to stop it.
4. End state: the item says `CERTIFIED`, the grant says `REVOKED`, and there are two audit rows (`review-item.revoked` and `review-item.certified`).

**Expiry clobbers a revocation (README F6).**
1. The job lists `ACTIVE` grants past `expiresAt` outside any transaction (`accessRequestService.ts:178`).
2. A reviewer revokes one of them in the meantime.
3. `expireGrant()` updates by `id` (`accessRequestRepository.ts:148-157`), and the status becomes `EXPIRED`. The audit log now holds `review-item.revoked` followed by `grant.expired` for the same grant.

**Malformed body (README F7).** `POST /api/grant-requests/{id}/approve` with no body: `request.json()` throws a `SyntaxError` (`route.ts:28-30`), which becomes a 500. Reproduced: both `""` and `"{"` gave 500.

**Cancelled revoke prompt.** Clicking Revoke and then Cancel in `window.prompt` sends `note: ""` (`src/components/review-cycles-page-client.tsx:32-35`). `reviewDecisionSchema` rejects it with `422 Invalid request payload.` (`src/lib/validation/reviewSchemas.ts:23-28`). Reproduced: `{"note":["Revocations require a note."]}`. The UI shows only the top-level message, through `src/lib/http/api-client.ts:17-18`.

## Debugging scenarios (symptom to line)

| Symptom | First line to read | Why |
| --- | --- | --- |
| Every request acts as Olivia Owner, even from curl with no headers | `src/lib/auth/session.ts:26-27` | `DEFAULT_DEMO_HEADERS` fallback |
| `401 Unauthenticated request.` for the Zenith auditor | `session.ts:32`; `demo-users.ts:24` | No slug header, so it defaults to `acme-global` |
| Platform admin gets `400 Organization context required.` everywhere except the expiry job | `src/services/*Service.ts` (8 inline checks, e.g. `accessRequestService.ts:105-107`) | Admin `organizationId` is `null` |
| "Open Review" says `Cannot open a review cycle with no active grants.` on a fresh seed | `reviewCycleService.ts:46-48`; `prisma/seed.ts` | The seed creates no workers or grants, and no UI submits requests |
| Access-request page is always empty | `src/components/access-requests-page-client.tsx` (approve only) | Nothing in the UI calls the submit route |
| `500` when creating a worker with a `managerUserId` | `src/services/workerService.ts:64` | A nonexistent user id is a foreign-key error, not an `HttpError` |
| `422` creating a worker from a script with `hireDate: "2026-10-06"` | `src/lib/validation/workerSchemas.ts:23` | `datetime()` requires a full ISO timestamp ending in `Z` |
| Approve returns `500` and you only clicked once | `accessRequestService.ts:140-148` with `schema.prisma:230` | A second tab or user won the race; `P2002` is unmapped |
| Item shows `CERTIFIED` but the grant is `REVOKED` | `reviewCycleRepository.ts:93-99` | The update by `id` has no `decision: "PENDING"` guard |
| A revoked grant later shows `EXPIRED` | `accessRequestRepository.ts:148-157` | No `status: "ACTIVE"` guard |
| A temporary grant is still `ACTIVE` after its expiry date | `app/api/internal/jobs/expire-grants/route.ts` | Nothing schedules the job; someone must POST as `PLATFORM_ADMIN` |
| A temporary grant expires later than "submitted + N days" | `accessRequestService.ts:122-125` | Expiry is recomputed from approval time |
