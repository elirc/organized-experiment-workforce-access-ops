# Request Lifecycle

Request: Create a worker with an active contract and starter compliance tasks
1. [app/api/workers/route.ts](/c:/Users/Owner/Desktop/ww1/app/api/workers/route.ts) — `POST` resolves the actor session and checks `workers:write`.
2. [src/lib/guards/require-session.ts](/c:/Users/Owner/Desktop/ww1/src/lib/guards/require-session.ts) — `requireSession()` converts headers into a `SessionContext`.
3. [src/lib/guards/require-permission.ts](/c:/Users/Owner/Desktop/ww1/src/lib/guards/require-permission.ts) — `requirePermission()` blocks actors without worker-write permission.
4. [src/lib/validation/workerSchemas.ts](/c:/Users/Owner/Desktop/ww1/src/lib/validation/workerSchemas.ts) — `createWorkerSchema.parse()` validates the incoming payload.
5. [src/services/workerService.ts](/c:/Users/Owner/Desktop/ww1/src/services/workerService.ts) — `createWorker()` opens a transaction and enforces the onboarding workflow.
6. [src/repositories/workerRepository.ts](/c:/Users/Owner/Desktop/ww1/src/repositories/workerRepository.ts) — `create()` inserts the worker row scoped to `organizationId`.
7. [src/repositories/employmentRepository.ts](/c:/Users/Owner/Desktop/ww1/src/repositories/employmentRepository.ts) — `createContract()` and `createComplianceTasks()` persist related onboarding records.
8. [src/repositories/auditLogRepository.ts](/c:/Users/Owner/Desktop/ww1/src/repositories/auditLogRepository.ts) — `create()` records `worker.created`.
9. Returns `201` with `{ worker }`

Request: Approve a submitted access request and provision the entitlement
1. [app/api/grant-requests/[requestId]/approve/route.ts](/c:/Users/Owner/Desktop/ww1/app/api/grant-requests/[requestId]/approve/route.ts) — `POST` resolves the session and checks `grant-requests:approve`.
2. [src/lib/guards/require-session.ts](/c:/Users/Owner/Desktop/ww1/src/lib/guards/require-session.ts) — `requireSession()` resolves the acting reviewer.
3. [src/lib/guards/require-permission.ts](/c:/Users/Owner/Desktop/ww1/src/lib/guards/require-permission.ts) — `requirePermission()` rejects low-privilege actors.
4. [src/lib/validation/grantRequestSchemas.ts](/c:/Users/Owner/Desktop/ww1/src/lib/validation/grantRequestSchemas.ts) — `approveGrantRequestSchema.parse()` validates the reviewer note shape.
5. [src/services/accessRequestService.ts](/c:/Users/Owner/Desktop/ww1/src/services/accessRequestService.ts) — `approveGrantRequest()` checks that the request is still `SUBMITTED`.
6. [src/repositories/accessRequestRepository.ts](/c:/Users/Owner/Desktop/ww1/src/repositories/accessRequestRepository.ts) — `findGrantRequestById()` loads the tenant-scoped request, `updateGrantRequestApproval()` marks it approved, `createAccessGrant()` provisions the grant, and `markGrantRequestProvisioned()` finalizes the transition.
7. [src/repositories/auditLogRepository.ts](/c:/Users/Owner/Desktop/ww1/src/repositories/auditLogRepository.ts) — `create()` records `grant.provisioned`.
8. Returns `200` with `{ result: { requestId, grantId, status } }`

Request: Open a certification cycle from currently active grants
1. [app/api/review-cycles/route.ts](/c:/Users/Owner/Desktop/ww1/app/api/review-cycles/route.ts) — `POST` authenticates the caller and checks `review-cycles:manage`.
2. [src/lib/validation/reviewSchemas.ts](/c:/Users/Owner/Desktop/ww1/src/lib/validation/reviewSchemas.ts) — `createReviewCycleSchema.parse()` validates the cycle name.
3. [src/services/reviewCycleService.ts](/c:/Users/Owner/Desktop/ww1/src/services/reviewCycleService.ts) — `createReviewCycle()` reads the current active grants and rejects empty cycles.
4. [src/repositories/accessRequestRepository.ts](/c:/Users/Owner/Desktop/ww1/src/repositories/accessRequestRepository.ts) — `listActiveGrantsForOrganization()` builds the review snapshot input set.
5. [src/repositories/reviewCycleRepository.ts](/c:/Users/Owner/Desktop/ww1/src/repositories/reviewCycleRepository.ts) — `createCycle()` inserts the cycle and `createItems()` inserts one review item per active grant.
6. [src/repositories/auditLogRepository.ts](/c:/Users/Owner/Desktop/ww1/src/repositories/auditLogRepository.ts) — `create()` records `review-cycle.opened`.
7. Returns `201` with `{ reviewCycle }`

Request: Reject an unauthorized grant approval attempt
1. [app/api/grant-requests/[requestId]/approve/route.ts](/c:/Users/Owner/Desktop/ww1/app/api/grant-requests/[requestId]/approve/route.ts) — `POST` begins approval handling.
2. [src/lib/guards/require-session.ts](/c:/Users/Owner/Desktop/ww1/src/lib/guards/require-session.ts) — `requireSession()` resolves the actor.
3. [src/lib/guards/require-permission.ts](/c:/Users/Owner/Desktop/ww1/src/lib/guards/require-permission.ts) — `requirePermission()` throws `HttpError(403)` when the role lacks `grant-requests:approve`.
4. [src/lib/http/route.ts](/c:/Users/Owner/Desktop/ww1/src/lib/http/route.ts) — `handleRouteError()` serializes the failure.
5. Returns `403` with `{ error: "Missing permission: grant-requests:approve" }`
