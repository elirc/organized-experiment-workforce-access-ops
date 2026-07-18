# Testing Rationale

## `tests/auth/permissionGuard.test.ts` — `rejects an HR manager attempting to approve a grant request`
This test is worth having because permission boundaries are easy to bypass accidentally when teams rely too much on UI affordances. The route can hide or disable the Approve button, but the backend must still reject a direct API call from an `HR_MANAGER`. In production, this catches the class of bug where a role map or guard check quietly expands a sensitive capability.

A more complete production suite would hit [app/api/grant-requests/[requestId]/approve/route.ts](/c:/Users/Owner/Desktop/ww1/app/api/grant-requests/[requestId]/approve/route.ts) end-to-end with multiple roles and assert the exact response body and audit behavior.

## `tests/validation/createGrantRequestSchema.test.ts` — `rejects a temporary request that omits durationDays`
This test matters because temporary access is only temporary if the expiration information is present at the validation boundary. If a caller can submit `TEMPORARY` without `durationDays`, the downstream service has to guess what to do, and the most common bad outcome is silent indefinite access. This test guards the input contract defined in [src/lib/validation/grantRequestSchemas.ts](/c:/Users/Owner/Desktop/ww1/src/lib/validation/grantRequestSchemas.ts).

A stronger production suite would add cases for permanent requests incorrectly including `durationDays`, overlong durations, and malformed bundle ids or justifications.

## `tests/services/accessRequestService.test.ts` — `rejects approving a request that is already rejected`
This test targets the most dangerous type of CRUD bug in enterprise systems: invalid state transitions. Approval is a privileged action, and stale review queues or double-clicks should not be able to resurrect a request once it is `REJECTED`. The test exercises [src/services/accessRequestService.ts](/c:/Users/Owner/Desktop/ww1/src/services/accessRequestService.ts) directly so the core rule stays protected even if more routes or background paths are added later.

A fuller production suite would cover every legal and illegal transition, including approval of `SUBMITTED`, rejection-after-provisioning, duplicate approvals, and audit-log assertions inside the transaction.

## `tests/repositories/workerRepository.test.ts` — `scopes worker lookup by organizationId`
This is the highest-value lightweight repository test in the repo because multi-tenant isolation often fails through a single omitted filter. The test inspects the query shape emitted by [src/repositories/workerRepository.ts](/c:/Users/Owner/Desktop/ww1/src/repositories/workerRepository.ts) and ensures `organizationId` travels with the worker lookup. That catches the exact category of bug where someone refactors a repository function and accidentally turns it into a global id lookup.

A more complete production suite would run against a real test database with data from multiple organizations and assert that cross-tenant reads return empty results across workers, bundles, requests, and review items.
