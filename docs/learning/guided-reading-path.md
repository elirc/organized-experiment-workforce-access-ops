# Guided Reading Path

## Step 1 — app/dashboard/page.tsx
**Why read this:** It summarizes the intended architecture and the product surface in one place.
**What to look for:** The major decisions section mirrors the real backend choices made elsewhere in the repo.
**What to trace:** Follow links conceptually into [src/services/workerService.ts](../../src/services/workerService.ts), [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts), and [src/services/reviewCycleService.ts](../../src/services/reviewCycleService.ts).
**What a junior would likely miss:** That this page is not just marketing copy; it tells you what invariants the rest of the code is trying to protect.

## Step 2 — src/lib/auth/session.ts
**Why read this:** Everything else depends on how actor context is constructed.
**What to look for:** `resolveDemoSession()` and the `SessionContext` shape.
**What to trace:** Called by [src/lib/guards/require-session.ts](../../src/lib/guards/require-session.ts) and indirectly by every route in [app/api/](../../app/api).
**What a junior would likely miss:** The tenant slug check matters just as much as the user id in a multi-tenant app. (Correction: the check is skipped for `PLATFORM_ADMIN`, whose slug is `null`, and a missing header falls back to `acme-global`; see `session.ts:26-32`.)

## Step 3 — src/lib/permissions/permissions.ts
**Why read this:** It is the single source of truth for RBAC policy.
**What to look for:** The `permissions` vocabulary, `rolePermissions`, and `hasPermission()`.
**What to trace:** Used by [src/lib/guards/require-permission.ts](../../src/lib/guards/require-permission.ts), which is then called by route files like [app/api/grant-requests/[requestId]/approve/route.ts](../../app/api/grant-requests/[requestId]/approve/route.ts).
**What a junior would likely miss:** The risk of scattering permission strings into routes or UI code.

## Step 4 — app/api/workers/route.ts
**Why read this:** It is the cleanest example of the route boundary.
**What to look for:** The order of session resolution, permission check, Zod parsing, and service delegation.
**What to trace:** Calls [src/lib/guards/require-session.ts](../../src/lib/guards/require-session.ts), [src/lib/validation/workerSchemas.ts](../../src/lib/validation/workerSchemas.ts), and [src/services/workerService.ts](../../src/services/workerService.ts).
**What a junior would likely miss:** Why the route does not create contracts or compliance tasks itself.

## Step 5 — src/services/workerService.ts
**Why read this:** It shows the service layer owning a multi-record business workflow.
**What to look for:** `createWorker()`, the transaction boundary, and `buildComplianceDueDates()`.
**What to trace:** Called by [app/api/workers/route.ts](../../app/api/workers/route.ts); calls [src/repositories/workerRepository.ts](../../src/repositories/workerRepository.ts), [src/repositories/employmentRepository.ts](../../src/repositories/employmentRepository.ts), and [src/repositories/auditLogRepository.ts](../../src/repositories/auditLogRepository.ts).
**What a junior would likely miss:** The whole point of the transaction is to preserve the onboarding invariant, not just to look “enterprise.”

## Step 6 — src/repositories/workerRepository.ts
**Why read this:** It demonstrates what tenant-scoped repositories look like in practice.
**What to look for:** `listByOrganization()` and `findById()` both carry `organizationId` into the query.
**What to trace:** Called by [src/services/workerService.ts](../../src/services/workerService.ts) and [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts).
**What a junior would likely miss:** That “unique id” is not enough when the response itself contains sensitive tenant-owned data.

## Step 7 — src/lib/validation/grantRequestSchemas.ts
**Why read this:** It shows a useful Zod refinement, not just field-type checks.
**What to look for:** The temporary-vs-permanent grant rule in `superRefine`.
**What to trace:** Parsed in [app/api/workers/[workerId]/grant-requests/route.ts](../../app/api/workers/[workerId]/grant-requests/route.ts) and exercised by [tests/validation/createGrantRequestSchema.test.ts](../../tests/validation/createGrantRequestSchema.test.ts).
**What a junior would likely miss:** Cross-field invariants are the difference between valid JSON and valid business input.

## Step 8 — src/services/accessRequestService.ts
**Why read this:** It owns the most important state machine in the repo.
**What to look for:** `createGrantRequest()`, `approveGrantRequest()`, `assertRequestApprovable()`, and `expireTemporaryGrants()`.
**What to trace:** Called by [app/api/workers/[workerId]/grant-requests/route.ts](../../app/api/workers/[workerId]/grant-requests/route.ts), [app/api/grant-requests/[requestId]/approve/route.ts](../../app/api/grant-requests/[requestId]/approve/route.ts), and [src/jobs/expireTemporaryGrantsJob.ts](../../src/jobs/expireTemporaryGrantsJob.ts); calls [src/repositories/accessRequestRepository.ts](../../src/repositories/accessRequestRepository.ts).
**What a junior would likely miss:** Approval is not the final state; provisioning the actual grant is the meaningful side effect.

## Step 9 — src/repositories/accessRequestRepository.ts
**Why read this:** It contains most of the sensitive authorization-domain queries.
**What to look for:** Tenant filters in `getBundleById()` and `findGrantRequestById()`, plus the grant lifecycle methods.
**What to trace:** Called by [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts) and [src/services/reviewCycleService.ts](../../src/services/reviewCycleService.ts).
**What a junior would likely miss:** The subtle difference between reading by tenant and updating by previously scoped unique id.

## Step 10 — src/services/reviewCycleService.ts
**Why read this:** It shows how a certification workflow sits on top of live grants.
**What to look for:** `createReviewCycle()` generating snapshot items and `decideItem()` revoking access inside the same transaction when needed.
**What to trace:** Called by [app/api/review-cycles/route.ts](../../app/api/review-cycles/route.ts) and [app/api/review-cycles/[cycleId]/items/[itemId]/decision/route.ts](../../app/api/review-cycles/[cycleId]/items/[itemId]/decision/route.ts); calls [src/repositories/reviewCycleRepository.ts](../../src/repositories/reviewCycleRepository.ts) and [src/repositories/accessRequestRepository.ts](../../src/repositories/accessRequestRepository.ts).
**What a junior would likely miss:** Review decisions are not just annotations; `REVOKED` changes the live entitlement state too.

## Step 11 — src/jobs/expireTemporaryGrantsJob.ts
**Why read this:** It is the async workflow entrypoint and shows how jobs should reuse domain services.
**What to look for:** The job delegates straight back to `accessRequestService.expireTemporaryGrants()`.
**What to trace:** Called by [app/api/internal/jobs/expire-grants/route.ts](../../app/api/internal/jobs/expire-grants/route.ts); calls [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts).
**What a junior would likely miss:** Background jobs should not quietly fork business logic into a second implementation.

## Step 12 — tests/services/accessRequestService.test.ts
**Why read this:** It shows what behavior the architecture considers load-bearing.
**What to look for:** The rejected transition case for `approveGrantRequest()`.
**What to trace:** Tests [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts) without a real database by injecting fake dependencies.
**What a junior would likely miss:** Service tests get easier once transaction and repository dependencies are explicit instead of hard-coded.

## Goal / Check ladder for the reading path

Each step above has one Goal and one Check. The Check is an answer you can confirm in the file, so you know you have read it rather than skimmed it.

| Step | Goal | Check (answer in parentheses) |
| --- | --- | --- |
| 1 `app/dashboard/page.tsx` | Separate claims from code | Which of the four cards ("Workers", "Grant Requests", "Temporary Grants", "Certification") have no UI action that creates their data? ("Grant Requests" and "Temporary Grants": nothing in the UI submits a request) |
| 2 `src/lib/auth/session.ts` | Know who the caller is | What session does a request with no headers get? (`ORG_OWNER`, `:26-27`) |
| 3 `src/lib/permissions/permissions.ts` | Know who may do what | Which roles hold both submit and approve? (`PLATFORM_ADMIN`, `ORG_OWNER`; line 37 gives the owner everything except `internal-jobs:run`) |
| 4 `app/api/workers/route.ts` | See the route order | Why does an unauthorised caller never see Zod errors? (`requirePermission` at `:37` runs before `parse` at `:39`; see the note at `:47-48`) |
| 5 `src/services/workerService.ts` | Find the transaction edges | Which validation in this file can never fire? (`Invalid hireDate.` at `:52-54`, because Zod `datetime()` has already rejected bad dates) |
| 6 `src/repositories/workerRepository.ts` | See tenant scoping | What does `listByOrganization` return that a `WORKER` role should probably not see? (Active contract with `annualSalaryUsd`, `:42-45`) |
| 7 `src/lib/validation/grantRequestSchemas.ts` | Read cross-field rules | How many messages does `durationDays: 0` produce? (2; Reproduced) |
| 8 `src/services/accessRequestService.ts` | Trace the state machine | Which line would you add to block self-approval, and which field is already loaded? (After `:120`; `request.requestedByUserId`) |
| 9 `src/repositories/accessRequestRepository.ts` | Spot unguarded writes | List the `update` calls whose `where` is `id` only. (`:101`, `:109`, `:150-153`, `:176-179`) |
| 10 `src/services/reviewCycleService.ts` | See revocation as a side effect | What happens to the grant if the decision is `CERTIFIED`? (Nothing; only `REVOKED` touches it, `:126-133`) |
| 11 `src/jobs/expireTemporaryGrantsJob.ts` | Understand "background" | What schedules this job? (Nothing in the repo; it runs only when someone calls the internal route) |
| 12 `tests/services/accessRequestService.test.ts` | Judge test value | Can the `REJECTED` state this test uses be produced by any route? (No) |

**Suggested extra step (13): `src/lib/http/route.ts`.** Goal: know what a client sees on failure. Check: which three error classes map to which codes? (`ZodError` to 422, `HttpError` to its own status, everything else to 500, `:32-59`.)
