# Concepts Demonstrated

## Service layer
Where to look: [src/services/workerService.ts](/c:/Users/Owner/Desktop/ww1/src/services/workerService.ts) — `createWorker()` owns the worker onboarding workflow instead of the route handler.
Also see: [src/services/accessRequestService.ts](/c:/Users/Owner/Desktop/ww1/src/services/accessRequestService.ts) for a more explicit state machine.
Risk if wrong: Business rules get duplicated across routes, jobs, and components until behavior diverges.

## Repository pattern
Where to look: [src/repositories/workerRepository.ts](/c:/Users/Owner/Desktop/ww1/src/repositories/workerRepository.ts) — `findById()` and `listByOrganization()` encapsulate tenant-scoped queries.
Also see: [src/repositories/accessRequestRepository.ts](/c:/Users/Owner/Desktop/ww1/src/repositories/accessRequestRepository.ts) for authorization-domain persistence.
Risk if wrong: Query shapes become scattered and tenant isolation becomes hard to review.

## Zod validation boundary
Where to look: [src/lib/validation/grantRequestSchemas.ts](/c:/Users/Owner/Desktop/ww1/src/lib/validation/grantRequestSchemas.ts) — `createGrantRequestSchema` uses `superRefine()` to enforce temporary-grant rules.
Also see: [app/api/workers/route.ts](/c:/Users/Owner/Desktop/ww1/app/api/workers/route.ts) for where parsing happens.
Risk if wrong: Invalid payloads leak into service logic and create ambiguous or partial state.

## Auth/session flow
Where to look: [src/lib/auth/session.ts](/c:/Users/Owner/Desktop/ww1/src/lib/auth/session.ts) — `getSessionFromRequest()` resolves the actor into a typed `SessionContext`.
Also see: [src/lib/guards/require-session.ts](/c:/Users/Owner/Desktop/ww1/src/lib/guards/require-session.ts) for the reusable request guard.
Risk if wrong: The wrong user or tenant can be attached to a request before authorization even starts.

## Role-based access control
Where to look: [src/lib/permissions/permissions.ts](/c:/Users/Owner/Desktop/ww1/src/lib/permissions/permissions.ts) — `rolePermissions` maps each role to explicit capabilities.
Also see: [src/lib/guards/require-permission.ts](/c:/Users/Owner/Desktop/ww1/src/lib/guards/require-permission.ts) for enforcement.
Risk if wrong: Protected endpoints become reachable by roles that should only have read or operational access.

## Status and state transitions
Where to look: [src/services/accessRequestService.ts](/c:/Users/Owner/Desktop/ww1/src/services/accessRequestService.ts) — `assertRequestApprovable()` and `approveGrantRequest()` enforce the `SUBMITTED -> APPROVED -> PROVISIONED` path.
Also see: [src/services/reviewCycleService.ts](/c:/Users/Owner/Desktop/ww1/src/services/reviewCycleService.ts) for `PENDING -> CERTIFIED/REVOKED`.
Risk if wrong: Stale or already-rejected records can be reactivated through unsafe transitions.

## Audit logging
Where to look: [src/repositories/auditLogRepository.ts](/c:/Users/Owner/Desktop/ww1/src/repositories/auditLogRepository.ts) — `create()` records privileged actions.
Also see: [src/services/reviewCycleService.ts](/c:/Users/Owner/Desktop/ww1/src/services/reviewCycleService.ts) where each decision writes an audit event inside the transaction.
Risk if wrong: Sensitive actions happen without a reliable operational or compliance trail.

## Background job design
Where to look: [src/jobs/expireTemporaryGrantsJob.ts](/c:/Users/Owner/Desktop/ww1/src/jobs/expireTemporaryGrantsJob.ts) — the async entrypoint delegates to `accessRequestService.expireTemporaryGrants()`.
Also see: [app/api/internal/jobs/expire-grants/route.ts](/c:/Users/Owner/Desktop/ww1/app/api/internal/jobs/expire-grants/route.ts) for the internal trigger.
Risk if wrong: Expiry logic forks away from the interactive path and temporary access lives longer than approved.

## Multi-tenancy
Where to look: [src/repositories/workerRepository.ts](/c:/Users/Owner/Desktop/ww1/src/repositories/workerRepository.ts) — `organizationId` is part of every worker query.
Also see: [src/repositories/accessRequestRepository.ts](/c:/Users/Owner/Desktop/ww1/src/repositories/accessRequestRepository.ts) for the same pattern on bundles, requests, and grants.
Risk if wrong: Cross-tenant data leakage becomes a security incident, not just a bug.

## Transaction boundary abstraction
Where to look: [src/lib/db/transaction.ts](/c:/Users/Owner/Desktop/ww1/src/lib/db/transaction.ts) — `TransactionRunner` lets services stay testable while still using real Prisma transactions in production.
Also see: [tests/services/accessRequestService.test.ts](/c:/Users/Owner/Desktop/ww1/tests/services/accessRequestService.test.ts) for dependency injection in practice.
Risk if wrong: Complex workflows become hard to test and partial writes become easier to introduce.
