# Concepts Demonstrated

## Service layer
Where to look: [src/services/workerService.ts](../../src/services/workerService.ts) — `createWorker()` owns the worker onboarding workflow instead of the route handler.
Also see: [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts) for a more explicit state machine.
Risk if wrong: Business rules get duplicated across routes, jobs, and components until behavior diverges.

## Repository pattern
Where to look: [src/repositories/workerRepository.ts](../../src/repositories/workerRepository.ts) — `findById()` and `listByOrganization()` encapsulate tenant-scoped queries.
Also see: [src/repositories/accessRequestRepository.ts](../../src/repositories/accessRequestRepository.ts) for authorization-domain persistence.
Risk if wrong: Query shapes become scattered and tenant isolation becomes hard to review.

## Zod validation boundary
Where to look: [src/lib/validation/grantRequestSchemas.ts](../../src/lib/validation/grantRequestSchemas.ts) — `createGrantRequestSchema` uses `superRefine()` to enforce temporary-grant rules.
Also see: [app/api/workers/route.ts](../../app/api/workers/route.ts) for where parsing happens.
Risk if wrong: Invalid payloads leak into service logic and create ambiguous or partial state.

## Auth/session flow
Where to look: [src/lib/auth/session.ts](../../src/lib/auth/session.ts) — `getSessionFromRequest()` resolves the actor into a typed `SessionContext`.
Also see: [src/lib/guards/require-session.ts](../../src/lib/guards/require-session.ts) for the reusable request guard.
Risk if wrong: The wrong user or tenant can be attached to a request before authorization even starts.

## Role-based access control
Where to look: [src/lib/permissions/permissions.ts](../../src/lib/permissions/permissions.ts) — `rolePermissions` maps each role to explicit capabilities.
Also see: [src/lib/guards/require-permission.ts](../../src/lib/guards/require-permission.ts) for enforcement.
Risk if wrong: Protected endpoints become reachable by roles that should only have read or operational access.

## Status and state transitions
Where to look: [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts) — `assertRequestApprovable()` and `approveGrantRequest()` enforce the `SUBMITTED -> APPROVED -> PROVISIONED` path. (Both updates happen inside one transaction, so `APPROVED` is never visible to another reader after commit; `DRAFT` and `REJECTED` are never written by any code path.)
Also see: [src/services/reviewCycleService.ts](../../src/services/reviewCycleService.ts) for `PENDING -> CERTIFIED/REVOKED`.
Risk if wrong: Stale or already-rejected records can be reactivated through unsafe transitions.

## Audit logging
Where to look: [src/repositories/auditLogRepository.ts](../../src/repositories/auditLogRepository.ts) — `create()` records privileged actions.
Also see: [src/services/reviewCycleService.ts](../../src/services/reviewCycleService.ts) where each decision writes an audit event inside the transaction.
Risk if wrong: Sensitive actions happen without a reliable operational or compliance trail.

## Background job design
Where to look: [src/jobs/expireTemporaryGrantsJob.ts](../../src/jobs/expireTemporaryGrantsJob.ts) — the async entrypoint delegates to `accessRequestService.expireTemporaryGrants()`.
Also see: [app/api/internal/jobs/expire-grants/route.ts](../../app/api/internal/jobs/expire-grants/route.ts) for the internal trigger.
Risk if wrong: Expiry logic forks away from the interactive path and temporary access lives longer than approved.

## Multi-tenancy
Where to look: [src/repositories/workerRepository.ts](../../src/repositories/workerRepository.ts) — `organizationId` is part of every worker query.
Also see: [src/repositories/accessRequestRepository.ts](../../src/repositories/accessRequestRepository.ts) for the same pattern on bundles, requests, and grants.
Risk if wrong: Cross-tenant data leakage becomes a security incident, not just a bug.

## Transaction boundary abstraction
Where to look: [src/lib/db/transaction.ts](../../src/lib/db/transaction.ts) — `TransactionRunner` lets services stay testable while still using real Prisma transactions in production.
Also see: [tests/services/accessRequestService.test.ts](../../tests/services/accessRequestService.test.ts) for dependency injection in practice.
Risk if wrong: Complex workflows become hard to test and partial writes become easier to introduce.

## Mechanism, limit and Check for each concept

The sections above say *where* each concept lives. This section says *how* it works in this code, where it stops working, and gives one exercise to confirm it. File:line references were checked with `cat -n`.

### Service layer
- **Mechanism:** Each service is built by a factory over injected dependencies (`createAccessRequestService(deps)`, `src/services/accessRequestService.ts:35`), and a default instance is exported at `:211-216`. Routes import only the default.
- **Limit:** Reads before the transaction use the module-level `prisma` import (`:14`, used at `:42,50,60,178`), not an injected dependency. So the "testable without a database" claim holds only for the parts that go through `deps`.
- **Check:** Count the `prisma` (not `db`) arguments in `accessRequestService.ts`. (Answer: 4, at lines 42, 50, 60 and 178.)

### Repository pattern
- **Mechanism:** Plain object literals of async functions that take a `DbClient` (`PrismaClient | Prisma.TransactionClient`, `src/lib/db/transaction.ts:15`), so the same function works inside or outside a transaction.
- **Limit:** Every *write* updates by `id` alone (`accessRequestRepository.ts:101,109,152,178`, `reviewCycleRepository.ts:96`). The comments say the caller "already scoped" the read, but that also drops the state guard, which causes the races in README F4-F6.
- **Check:** For each `update` in `accessRequestRepository.ts`, write down what `where` would make it state-safe.

### Zod validation boundary
- **Mechanism:** Routes call `schema.parse()`, and a thrown `ZodError` becomes 422 with `error.flatten()` (`src/lib/http/route.ts:33-41`). Cross-field rules use `superRefine` (`grantRequestSchemas.ts:20-36`, `reviewSchemas.ts:22-30`).
- **Limit (Reproduced):** With the zod 3.25.76 used for the check, `durationDays: 0` produced *two* messages (`"Number must be greater than 0"` and `"Temporary grants must include durationDays."`), because the refinement uses truthiness. `countryCode: "us"` and `currency: "usd"` pass unnormalised. A `hireDate` with an offset (`+02:00`) or date-only string is rejected, because `z.string().datetime()` allows only `Z`. The UI sends `toISOString()`, which is fine.
- **Check:** Predict `reviewDecisionSchema.safeParse({ decision: "REVOKED", note: "   " }).success`. (Answer: `false`. `.trim()` runs first, so `!""` is true.)

### Auth/session flow
- **Mechanism:** A header lookup into a static array (`src/lib/auth/session.ts:25-40`).
- **Limit (Reproduced):** Missing headers fall back to `ORG_OWNER`, and the slug check is skipped for `PLATFORM_ADMIN`. See `docs/architecture/auth-and-permissions.md`.
- **Check:** Which single line would you delete to make a missing header a 401? (Answer: line 26's `?? DEFAULT_DEMO_HEADERS.userId` fallback.)

### Role-based access control
- **Mechanism:** `rolePermissions[session.role].includes(permission)` (`src/lib/permissions/permissions.ts:77-79`), called by each route before parsing.
- **Limit:** Role-level only, with no ownership or record-level rule. 5 of the 13 permissions are never checked.
- **Check:** Use the role matrix in `auth-and-permissions.md` to find the role that can open review cycles but cannot decide them. (Answer: `AUDITOR`.)

### Status and state transitions
- **Mechanism:** One guard function (`assertRequestApprovable`, `accessRequestService.ts:22-26`) and inline guards in `decideItem()` (`reviewCycleService.ts:106-112`).
- **Limit:** These are check-then-act guards. They are correct for one caller at a time and unsafe under concurrency (README F4, F5). There is no central transition table, and several states are unreachable (`domain-model.md`).
- **Check:** Name the two `GrantRequestStatus` values no code writes. (Answer: `DRAFT`, `REJECTED`.)

### Audit logging
- **Mechanism:** `auditLogRepository.create(db, ...)` is called with the *transaction* client in all 6 mutating service paths (one call site each): `workerService.ts:89`, `accessRequestService.ts:87,156,184` and `reviewCycleService.ts:68,135`. Audit rows therefore commit or roll back with the change.
- **Limit:** There is no audit row on the request entity at approval, no logging of denied attempts and no read path (README F9). `metadata` is free-form `Json?` with no schema.
- **Check:** `grep -n "auditLogRepository.create" src/services/*.ts`. How many hits? (Answer: 6.)

### Background job design
- **Mechanism:** An HTTP-triggered function (`src/jobs/expireTemporaryGrantsJob.ts:13-15`) that calls the same service.
- **Limit:** There is no scheduler, lock, batching or idempotency key. Two overlapping runs can both expire the same grant and write two `grant.expired` rows. A mid-loop failure leaves a partial run (see `request-lifecycle.md`). The query is cross-tenant by design (`accessRequestRepository.ts:133-146` has no `organizationId`), which is why only `PLATFORM_ADMIN` may trigger it.
- **Check:** Explain why `expireTemporaryGrants()` is the only service method that does not throw for a session without an org. (Answer: it takes an `actorUserId`, not a session, at `:177`.)

### Multi-tenancy
- **Mechanism:** Every tenant-owned row carries `organizationId`, every read filters on it, and the session's org comes from the demo lookup.
- **Limit:** Writes trust ids that were already scoped. `managerUserId` is never scoped (README F10), and foreign keys do not encode tenant (`domain-model.md`).
- **Check:** Find the one repository read with no `organizationId` filter, and say who can reach it. (Answer: `listExpiringActiveGrants`, only through the internal job route.)

### Transaction boundary abstraction
- **Mechanism:** `TransactionRunner.runInTransaction(work)` wraps `prisma.$transaction(async (tx) => work(tx))` (`src/lib/db/transaction.ts:21-25`). Tests pass `work({})`.
- **Limit:** No isolation level is set, so it uses the PostgreSQL default, `READ COMMITTED`. That is why the reads inside the approval transaction do not prevent the race.
- **Check:** Rewrite `runInTransaction` to pass `{ isolationLevel: "Serializable" }` and explain which README finding that would turn into a retryable error. (Answer: F4 and F5.)
