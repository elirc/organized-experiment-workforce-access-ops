# Architecture Overview

Workforce Access Ops combines Employer of Record workflows with identity and entitlement management in one multi-tenant SaaS codebase. The main product surface lives in [app/](../../app), where route handlers such as [app/api/workers/route.ts](../../app/api/workers/route.ts) stay thin and pages such as [app/dashboard/workers/page.tsx](../../app/dashboard/workers/page.tsx) mount UI-specific components.

The backend domain layers live under [src/](../../src). Business rules sit in services like [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts), tenant-scoped persistence sits in repositories like [src/repositories/workerRepository.ts](../../src/repositories/workerRepository.ts), and auth, guards, validation, and HTTP helpers live in focused libraries such as [src/lib/auth/session.ts](../../src/lib/auth/session.ts), [src/lib/guards/require-permission.ts](../../src/lib/guards/require-permission.ts), and [src/lib/validation/grantRequestSchemas.ts](../../src/lib/validation/grantRequestSchemas.ts).

The database contract is defined in [prisma/schema.prisma](../../prisma/schema.prisma), with sample tenant and catalog data in [prisma/seed.ts](../../prisma/seed.ts). Tests live in [tests/](../../tests), where each file targets a different boundary: authorization, validation, transition safety, and tenant isolation.

Top-level folder responsibilities:

- [app/](../../app) contains route handlers and page entrypoints. Example: [app/api/grant-requests/[requestId]/approve/route.ts](../../app/api/grant-requests/[requestId]/approve/route.ts) verifies auth and delegates approval to the service layer.
- [src/services/](../../src/services) owns workflow and state changes. Example: [src/services/reviewCycleService.ts](../../src/services/reviewCycleService.ts) opens review cycles and revokes grants on review decisions.
- [src/repositories/](../../src/repositories) owns data access. Example: [src/repositories/accessRequestRepository.ts](../../src/repositories/accessRequestRepository.ts) scopes bundle, request, and grant reads by `organizationId`.
- [src/lib/](../../src/lib) contains cross-cutting boundaries. Example: [src/lib/permissions/permissions.ts](../../src/lib/permissions/permissions.ts) is the single RBAC policy file.
- [src/hooks/](../../src/hooks) bridges the UI to REST APIs. Example: [src/hooks/useReviewCycles.ts](../../src/hooks/useReviewCycles.ts) calls the review endpoints and invalidates query caches.
- [src/components/](../../src/components) contains thin dashboard components. Example: [src/components/access-requests-page-client.tsx](../../src/components/access-requests-page-client.tsx) renders the review queue but does not own approval rules.
- [src/jobs/](../../src/jobs) contains background workflow entrypoints. Example: [src/jobs/expireTemporaryGrantsJob.ts](../../src/jobs/expireTemporaryGrantsJob.ts) reuses the same access service used by interactive routes.
- [docs/](../../docs) is the learning layer tied to real code paths.

## Which directory is live: `app/`, not `src/app/`

The repo has both an `app/` and a `src/` directory at the root, which looks like it could be two competing App Router trees. It is not. There is **no `src/app/` directory**: `src/` only holds `components/`, `hooks/`, `jobs/`, `lib/`, `repositories/` and `services/`. Next.js looks for a root `app/` first and only falls back to `src/app/` when no root `app/` exists, so the root `app/` is the only router tree. It holds 7 `route.ts` files (9 exported handlers) and 7 page/layout files. Everything under `src/` is plain modules that `app/` imports through the `@/*` alias, which `tsconfig.json:25-29` maps to the repo root (so imports read `@/src/lib/...`).

## How to run it (from `package.json`)

| Script | Command | What it does |
| --- | --- | --- |
| `dev` | `next dev` | Web app and REST API |
| `prisma:migrate` | `prisma migrate dev` | **There is no `prisma/migrations/` folder in the repo**, so the first run generates the initial migration from `prisma/schema.prisma` |
| `prisma:seed` | `tsx prisma/seed.ts` | Upserts 2 organizations (`org-acme`, `org-zenith`), 6 users and 2 access bundles (`prisma/seed.ts:6-97`). It creates **no workers, requests or grants** |
| `test` | `vitest run` | 4 test files with one `it` each (see `docs/learning/testing-rationale.md`) |

You need a PostgreSQL `DATABASE_URL` (`prisma/schema.prisma:5-8`). There is no `.env.example` in the repo, and `.gitignore` ignores `.env` files.

**What you can do from the UI alone on a fresh seed:** create workers (`/dashboard/workers`). The access-request page can only *approve*. No component calls `POST /api/workers/[workerId]/grant-requests`, and that route's own header comment says its caller is "Future worker access-request UI" (`app/api/workers/[workerId]/grant-requests/route.ts:5`). So the queue stays empty, and "Open Review" returns `409 Cannot open a review cycle with no active grants.` (`src/services/reviewCycleService.ts:46-48`) until you submit a request with curl and approve it. Every browser call goes out as `ORG_OWNER` (`src/lib/http/api-client.ts:33-34`, `src/lib/auth/demo-users.ts:22-25`).

## Implemented vs implied (verified)

| Capability the UI/docs suggest | Status | Evidence |
| --- | --- | --- |
| Multi-tenant isolation on reads | **Yes.** Every repository read takes `organizationId` | `src/repositories/workerRepository.ts:37,56`, `src/repositories/accessRequestRepository.ts:20,29,38,77,163` |
| Tenant guards `requireTenantContext` / `assertTenantAccess` | **Defined, never called** | `src/lib/guards/require-permission.ts:22-38`; `grep -rn` finds no callers |
| Authentication | **No.** Caller-chosen headers, default identity when absent | `src/lib/auth/session.ts:25-40` (finding F1) |
| RBAC on every route | **Yes.** All 9 handlers call `requireSession` then `requirePermission` | the 7 `app/api/**/route.ts` files |
| Separation of duties on approval | **No** | `src/services/accessRequestService.ts:104-175` (F2) |
| Reject a request | **No route, no code writes `REJECTED`** | `grep -rn REJECTED src app` finds nothing; the value exists only in the schema enum and one test |
| Revoke outside a review cycle | **No.** `revokeGrant()` is called only from `decideItem()` | `src/services/reviewCycleService.ts:126-133` |
| Close a review cycle | **No.** `CLOSED` and `closedAt` are never written | `prisma/schema.prisma:86,252` |
| Worker leave/termination | **No.** Workers are only ever created `ACTIVE` | `src/services/workerService.ts:66` |
| Bundle catalog management (`bundles:read/write`) | **Permission exists, no route.** `listBundles()` has no caller | `src/repositories/accessRequestRepository.ts:16-24` |
| Audit log viewing (`audit:read`) | **Permission exists, no route** | `src/lib/permissions/permissions.ts:27` |
| Contracts / compliance editing | **Permission exists, no route** | `src/lib/permissions/permissions.ts:18-19` |
| Temporary-grant expiry | **Yes, but only when someone calls the internal route.** There is no scheduler | `app/api/internal/jobs/expire-grants/route.ts:17-27` |
| Atomic approve + provision + audit | **Yes, one transaction** | `src/services/accessRequestService.ts:109-174` |

Of the 13 permission strings, 8 are checked by a route; `contracts:write`, `compliance:write`, `bundles:read`, `bundles:write` and `audit:read` are never checked.

## Verified findings (read these before changing access flows)

"Reproduced" means the code was copied verbatim (types stripped) into a scratch `.mjs` file and run with `node --test`. Where a service needed repositories, those were replaced by in-memory fakes, so database behaviour in those rows is still "Traced". "Traced" means followed by hand through the code. The commands and outputs are in `docs/learning/testing-rationale.md`.

- **F1: identity is whatever the caller says, and no headers means `ORG_OWNER` (Reproduced).** `resolveDemoSession()` substitutes `DEFAULT_DEMO_HEADERS` for missing headers (`src/lib/auth/session.ts:26-27`), so `resolveDemoSession(null, null)` returned `user-org-owner-acme ORG_OWNER`. `PLATFORM_ADMIN` has a `null` slug, so `(record.organizationSlug ?? fallbackOrgSlug) === fallbackOrgSlug` (`:32`) is always true and the admin was accepted with the slug `no-such-tenant`. The file says it is demo-only (`:57-58`), but any curl from any network position gets owner powers.
- **F2: a requester can approve their own request (Reproduced with fakes).** `approveGrantRequest()` never compares `session.userId` with `request.requestedByUserId` (`src/services/accessRequestService.ts:104-175`). `ORG_OWNER` holds both `grant-requests:submit` and `grant-requests:approve` (`src/lib/permissions/permissions.ts:37`). Running the copied service as the owner on a request the owner submitted gave `PROVISIONED`, with `requestedBy`, `reviewer` and `grantedBy` all equal to `user-org-owner-acme`. Through the UI this is the *only* possible path, because every browser call is the owner.
- **F3: `PLATFORM_ADMIN` passes every permission check but can use only one endpoint (Reproduced).** The admin has `organizationId: null` (`src/lib/auth/demo-users.ts:30`). Every service method except `expireTemporaryGrants()` starts with `if (!session.organizationId) throw new HttpError(400, ...)`. The copied `approveGrantRequest()` returned `400 Organization context required.` for the admin. Only `POST /api/internal/jobs/expire-grants` works for that role.
- **F4: two simultaneous approvals both pass the status check (Reproduced with fakes; DB outcome Traced).** The `SUBMITTED` check (`accessRequestService.ts:120`) reads a row that `updateGrantRequestApproval()` later updates by `id` alone, with no `status: "SUBMITTED"` condition (`src/repositories/accessRequestRepository.ts:99-103`). With the two reads interleaved, the copied service let both calls through and created 2 grants. In PostgreSQL, the second `createAccessGrant()` hits `sourceRequestId @unique` (`prisma/schema.prisma:230`) and its transaction rolls back. So you get one grant, but the losing caller sees a Prisma `P2002` error. That is not an `HttpError`, so it becomes `500 Unexpected server error.` (`src/lib/http/route.ts:53-58`) instead of a 409.
- **F5: simultaneous review decisions can leave an item `CERTIFIED` while its grant is `REVOKED` (Traced).** `decideItem()` checks `item.decision !== "PENDING"` (`src/services/reviewCycleService.ts:110-112`), then updates by `id` alone (`src/repositories/reviewCycleRepository.ts:93-99`). There is no unique key to stop a second writer. If Revoke and Certify arrive together, the Certify transaction's update waits on the Revoke transaction's row lock and then overwrites it. The result is item `CERTIFIED`, grant `REVOKED` (from `:126-133`), and two contradictory audit rows.
- **F6: the expiry job can turn `REVOKED` into `EXPIRED` (Reproduced with fakes).** `listExpiringActiveGrants()` runs outside any transaction (`accessRequestService.ts:178`). `expireGrant()` then updates by `id` with no `status: "ACTIVE"` guard (`accessRequestRepository.ts:148-157`). In the run, a grant revoked after the scan ended as `EXPIRED`, with a `grant.expired` audit row, so the record of a deliberate revocation was overwritten.
- **F7: an empty or malformed JSON body is a 500, not a 4xx (Reproduced).** `parseJson()` is `await request.json()` (`src/lib/http/route.ts:28-30`). The resulting `SyntaxError` is neither `ZodError` nor `HttpError`, so both `""` and `"{"` produced `500 Unexpected server error.` For example, `curl -X POST .../approve` with no body fails this way even though `note` is optional.
- **F8: no separation of duties in certification either (Traced).** `decideItem()` never compares the reviewer with `accessGrant.grantedByUserId`, so the person who approved a grant can certify it. It also never checks the grant's current status, so an `EXPIRED` grant can be "revoked" (`EXPIRED -> REVOKED`) or certified.
- **F9: audit coverage has gaps (Traced).** Approval writes a single audit row against `AccessGrant` with action `grant.provisioned` (`accessRequestService.ts:156-167`). Nothing is written against the `AccessGrantRequest` entity, so a query on the `(organizationId, entityType, entityId)` index (`prisma/schema.prisma:291`) for a request shows `grant-request.submitted` and never its approval. Denied attempts (401/403/409) are never logged. No route reads `AuditLog`.
- **F10: `managerUserId` is not tenant-checked (Traced).** `createWorker()` writes `input.managerUserId` as given (`src/services/workerService.ts:64`). The foreign key only requires *some* `AppUser`, so a Zenith user can be set as manager of an Acme worker, and an unknown id is a foreign-key error, which surfaces as a 500.
- **F11: every role with `workers:read` sees salaries (Traced).** `listByOrganization()` includes the active contract (`src/repositories/workerRepository.ts:42-45`), and `annualSalaryUsd` is in the response. All 8 roles hold `workers:read`, including `WORKER` and `AUDITOR`.

## About these docs

This revision took the ten architecture and learning docs from 4,790 to 12,397 words (`wc -w`, about 2.6x). Absolute local-machine links were replaced with repo-relative links, and the wrong claims listed above were corrected in place. The codebase is 3,283 lines across all tracked non-Markdown files (UI, config and seed included), with 4 one-case tests. The 5-7x expansion this pass aimed for would have meant restating the same few services in more words, so it was deliberately capped at about 2.6x. Everything added is a line-referenced trace, a verified finding, or a check that was actually run.
