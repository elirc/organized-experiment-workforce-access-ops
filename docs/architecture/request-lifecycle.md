# Request Lifecycle

Request: Create a worker with an active contract and starter compliance tasks
1. [app/api/workers/route.ts](../../app/api/workers/route.ts) — `POST` resolves the actor session and checks `workers:write`.
2. [src/lib/guards/require-session.ts](../../src/lib/guards/require-session.ts) — `requireSession()` converts headers into a `SessionContext`.
3. [src/lib/guards/require-permission.ts](../../src/lib/guards/require-permission.ts) — `requirePermission()` blocks actors without worker-write permission.
4. [src/lib/validation/workerSchemas.ts](../../src/lib/validation/workerSchemas.ts) — `createWorkerSchema.parse()` validates the incoming payload.
5. [src/services/workerService.ts](../../src/services/workerService.ts) — `createWorker()` opens a transaction and enforces the onboarding workflow.
6. [src/repositories/workerRepository.ts](../../src/repositories/workerRepository.ts) — `create()` inserts the worker row scoped to `organizationId`.
7. [src/repositories/employmentRepository.ts](../../src/repositories/employmentRepository.ts) — `createContract()` and `createComplianceTasks()` persist related onboarding records.
8. [src/repositories/auditLogRepository.ts](../../src/repositories/auditLogRepository.ts) — `create()` records `worker.created`.
9. Returns `201` with `{ worker }`

Request: Approve a submitted access request and provision the entitlement
1. [app/api/grant-requests/[requestId]/approve/route.ts](../../app/api/grant-requests/[requestId]/approve/route.ts) — `POST` resolves the session and checks `grant-requests:approve`.
2. [src/lib/guards/require-session.ts](../../src/lib/guards/require-session.ts) — `requireSession()` resolves the acting reviewer.
3. [src/lib/guards/require-permission.ts](../../src/lib/guards/require-permission.ts) — `requirePermission()` rejects low-privilege actors.
4. [src/lib/validation/grantRequestSchemas.ts](../../src/lib/validation/grantRequestSchemas.ts) — `approveGrantRequestSchema.parse()` validates the reviewer note shape.
5. [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts) — `approveGrantRequest()` checks that the request is still `SUBMITTED`.
6. [src/repositories/accessRequestRepository.ts](../../src/repositories/accessRequestRepository.ts) — `findGrantRequestById()` loads the tenant-scoped request, `updateGrantRequestApproval()` marks it approved, `createAccessGrant()` provisions the grant, and `markGrantRequestProvisioned()` finalizes the transition.
7. [src/repositories/auditLogRepository.ts](../../src/repositories/auditLogRepository.ts) — `create()` records `grant.provisioned`.
8. Returns `200` with `{ result: { requestId, grantId, status } }`

Request: Open a certification cycle from currently active grants
1. [app/api/review-cycles/route.ts](../../app/api/review-cycles/route.ts) — `POST` authenticates the caller and checks `review-cycles:manage`.
2. [src/lib/validation/reviewSchemas.ts](../../src/lib/validation/reviewSchemas.ts) — `createReviewCycleSchema.parse()` validates the cycle name.
3. [src/services/reviewCycleService.ts](../../src/services/reviewCycleService.ts) — `createReviewCycle()` reads the current active grants and rejects empty cycles.
4. [src/repositories/accessRequestRepository.ts](../../src/repositories/accessRequestRepository.ts) — `listActiveGrantsForOrganization()` builds the review snapshot input set.
5. [src/repositories/reviewCycleRepository.ts](../../src/repositories/reviewCycleRepository.ts) — `createCycle()` inserts the cycle and `createItems()` inserts one review item per active grant.
6. [src/repositories/auditLogRepository.ts](../../src/repositories/auditLogRepository.ts) — `create()` records `review-cycle.opened`.
7. Returns `201` with `{ reviewCycle }`

Request: Reject an unauthorized grant approval attempt
1. [app/api/grant-requests/[requestId]/approve/route.ts](../../app/api/grant-requests/[requestId]/approve/route.ts) — `POST` begins approval handling.
2. [src/lib/guards/require-session.ts](../../src/lib/guards/require-session.ts) — `requireSession()` resolves the actor.
3. [src/lib/guards/require-permission.ts](../../src/lib/guards/require-permission.ts) — `requirePermission()` throws `HttpError(403)` when the role lacks `grant-requests:approve`.
4. [src/lib/http/route.ts](../../src/lib/http/route.ts) — `handleRouteError()` serializes the failure.
5. Returns `403` with `{ error: "Missing permission: grant-requests:approve" }`

## Line-numbered trace: submit, then approve (with transaction boundaries)

There is no middleware (`middleware.ts` does not exist), so every request goes straight to its route handler.

**Submit:** `POST /api/workers/{workerId}/grant-requests`

| # | File:line | What happens | Inside a transaction? |
| --- | --- | --- | --- |
| 1 | `app/api/workers/[workerId]/grant-requests/route.ts:23` | `requireSession()`: headers are resolved to a session, or 401 | no |
| 2 | `:24` | `requirePermission(grant-requests:submit)`, or 403 | no |
| 3 | `:27` | `createGrantRequestSchema.parse(await parseJson(request))`: a bad body gives 500 (JSON) or 422 (Zod) | no |
| 4 | `src/services/accessRequestService.ts:46-48` | No `organizationId`, so 400 (`PLATFORM_ADMIN`) | no |
| 5 | `:50-53` | `workerRepository.findById(prisma, org, workerId)`, tenant-scoped, or 404 | no (global client) |
| 6 | `:55-57` | Worker not `ACTIVE`, so 409 (unreachable today: every worker is created `ACTIVE`) | no |
| 7 | `:59-66` | `getBundleById(prisma, org, bundleId)`, tenant-scoped, or 404 | no |
| 8 | `:73` | **`runInTransaction` opens** | yes |
| 9 | `:74-85` | Insert `AccessGrantRequest` with `status: "SUBMITTED"` | yes |
| 10 | `:87-98` | Insert `AuditLog` `grant-request.submitted` | yes |
| 11 | `:101` | **commit** | 201 `{ grantRequest }` (`route.ts:29`) |

**Approve:** `POST /api/grant-requests/{requestId}/approve`

| # | File:line | What happens | Inside a transaction? |
| --- | --- | --- | --- |
| 1 | `app/api/grant-requests/[requestId]/approve/route.ts:23-24` | Session, then `grant-requests:approve`, or 401/403 | no |
| 2 | `:27` | `approveGrantRequestSchema.parse(...)`: a missing body gives 500 (README F7) | no |
| 3 | `src/services/accessRequestService.ts:105-107` | No org, so 400 | no |
| 4 | `:109` | **`runInTransaction` opens** | yes |
| 5 | `:110-118` | `findGrantRequestById(db, org, id)`, or 404 | yes, but a plain `SELECT` with no `FOR UPDATE` |
| 6 | `:120` | `assertRequestApprovable()`: not `SUBMITTED` gives 409 | yes |
| 7 | `:127-137` | Update by `id` only to `APPROVED`, `reviewerUserId`, `approvedAt`, `expiresAt` | yes |
| 8 | `:140-148` | Insert `AccessGrant`; `sourceRequestId @unique` can raise `P2002` | yes |
| 9 | `:150-154` | Update to `PROVISIONED` | yes |
| 10 | `:156-167` | Insert `AuditLog` `grant.provisioned` | yes |
| 11 | `:174` | **commit** | 200 `{ result: { requestId, grantId, status: "PROVISIONED" } }` |

Note: the original list above puts the `SUBMITTED` check (its step 5) before the read (its step 6). In the code, the read comes first (`:110`), then the check (`:120`).

## What a failure leaves behind

| Failure point | Left in the database | Caller sees |
| --- | --- | --- |
| Submit, steps 1-7 | nothing | 401/403/422/500/400/404/409 |
| Submit, step 9 or 10 throws | nothing (rollback) | 500 |
| Approve, step 8 unique violation (concurrent approval) | nothing from the loser; the winner's grant stands | 500, not 409 |
| Approve, any step 7-10 throws | nothing (rollback); request stays `SUBMITTED` | 500 |
| Worker create, any of the 4 writes throws (`src/services/workerService.ts:56-102`) | nothing (rollback) | 500, e.g. an unknown `managerUserId` (foreign-key error) |
| Review cycle create: grants change between the read at `src/services/reviewCycleService.ts:41-44` and the transaction at `:50` | a cycle whose items include a grant that is no longer `ACTIVE` | 201 |
| Expiry job: grant *k* of *n* throws (`accessRequestService.ts:181-201`) | grants 1..k-1 committed as `EXPIRED`, k..n untouched | 500; the `expiredCount` of the partial run is lost |

## Status codes this API really returns

Counted from `throw new HttpError(` sites plus `src/lib/http/route.ts`:

| Code | Source |
| --- | --- |
| 200 | `jsonOk` (GET lists, approve, decision, expiry job) |
| 201 | `jsonCreated` (`POST /api/workers`, submit, `POST /api/review-cycles`) |
| 400 | No org context: 8 inline checks in the 3 services |
| 401 | `session.ts:36`: unknown user, or a slug that does not match the user |
| 403 | `require-permission.ts:18` |
| 404 | Worker, bundle, request or review item not found in the caller's tenant |
| 409 | Not `SUBMITTED`; worker not `ACTIVE`; no active grants; cycle not `OPEN`; item already decided |
| 422 | Any `ZodError` (`route.ts:33-41`), plus the `Invalid hireDate.` `HttpError` at `workerService.ts:52-54` (unreachable, because `z.string().datetime()` has already rejected bad dates) |
| 500 | Anything else: malformed JSON, Prisma errors (`P2002`, foreign key), DB down |

`jsonNoContent()` (`route.ts:24-26`) is defined but never used, so no route returns 204.
