# Auth And Permissions

Session resolution is centralized in [src/lib/auth/session.ts](../../src/lib/auth/session.ts). `getSessionFromRequest()` reads `x-demo-user-id` and `x-demo-tenant-slug`, resolves them against the static directory in [src/lib/auth/demo-users.ts](../../src/lib/auth/demo-users.ts), and returns a typed `SessionContext`. In the browser, [src/lib/http/api-client.ts](../../src/lib/http/api-client.ts) injects those demo headers for every fetch so the UI uses the same session flow as the API.

Authentication (in this demo, really *identification*: the headers are caller-controlled and carry no secret, and a request with no headers at all is resolved as the default `ORG_OWNER`; see the corrections below) is enforced in [src/lib/guards/require-session.ts](../../src/lib/guards/require-session.ts). Each route calls `requireSession(request)` near the top of the handler before validation or service code. For example, [app/api/workers/route.ts](../../app/api/workers/route.ts) resolves the session before listing or creating workers, and [app/api/internal/jobs/expire-grants/route.ts](../../app/api/internal/jobs/expire-grants/route.ts) does the same before running the internal job.

Authorization is centralized in [src/lib/permissions/permissions.ts](../../src/lib/permissions/permissions.ts) and [src/lib/guards/require-permission.ts](../../src/lib/guards/require-permission.ts). The policy vocabulary lives in the `permissions` object, the role-to-permission map lives in `rolePermissions`, and routes call `requirePermission(session, permission)` before handing off to services. Example: [app/api/grant-requests/[requestId]/approve/route.ts](../../app/api/grant-requests/[requestId]/approve/route.ts) checks `permissions.grantRequestsApprove` before the approval logic reaches [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts).

Tenant isolation is first-class. [src/lib/guards/require-permission.ts](../../src/lib/guards/require-permission.ts) defines `requireTenantContext()` and `assertTenantAccess()`, but **neither is called anywhere in the repo**; instead every service method repeats an inline `if (!session.organizationId) throw new HttpError(400, ...)` check (for example `src/services/accessRequestService.ts:38-40`). Repositories repeat the tenant filter in the actual query shapes. The clearest examples are [src/repositories/workerRepository.ts](../../src/repositories/workerRepository.ts) in `findById()` and [src/repositories/accessRequestRepository.ts](../../src/repositories/accessRequestRepository.ts) in `getBundleById()` and `findGrantRequestById()`, where `organizationId` is always part of the lookup.

Platform-level and org-level powers are separated in the role map. `PLATFORM_ADMIN` gets every permission in [src/lib/permissions/permissions.ts](../../src/lib/permissions/permissions.ts), including `internal-jobs:run`, while org actors such as `ORG_OWNER`, `HR_MANAGER`, and `SECURITY_REVIEWER` get only the capability slices needed for their jobs. This separation is exercised in [tests/auth/permissionGuard.test.ts](../../tests/auth/permissionGuard.test.ts), where an HR manager is rejected for grant approval.

If you wanted to replace demo auth with a real IdP later, the minimal swap point is [src/lib/auth/session.ts](../../src/lib/auth/session.ts). The route handlers, guards, services, and repositories would not need a rewrite as long as the replacement still produces the same `SessionContext` shape.

## Verified corrections to the text above

Each item was checked against the code; items marked "Reproduced" were run with `node --test` on a verbatim copy (see `docs/learning/testing-rationale.md`).

1. **No headers means `ORG_OWNER` (Reproduced).** `resolveDemoSession(null, null)` returned `user-org-owner-acme ORG_OWNER` because of the fallbacks at `src/lib/auth/session.ts:26-27`. The 401 at `:36` fires only for an *unknown* user id or a slug that contradicts the user's own.
2. **The tenant-slug binding has two holes (Reproduced).** `user-hr-acme` with *no* slug resolved to `HR_MANAGER`, because the slug defaults to `acme-global`. `user-auditor-zenith` with no slug was rejected with 401. `user-platform-admin` was accepted with the slug `no-such-tenant`, because `null ?? fallbackOrgSlug` always equals `fallbackOrgSlug` (`:32`).
3. **`requireTenantContext()` and `assertTenantAccess()` are dead code.** `grep -rn` finds only their definitions (`src/lib/guards/require-permission.ts:22-38`). Tenant context is enforced by 8 copy-pasted `if (!session.organizationId)` checks across the 3 services. The cross-tenant guard is never needed in practice, because a session's tenant *is* its org id and repositories always filter by it.
4. **`getSessionFromHeaders()` (`session.ts:42-48`) is never called**; only `getSessionFromRequest()` is used.
5. **The swap point is two files, not one.** Replacing demo auth means changing `session.ts` *and* `src/lib/http/api-client.ts:33-34`, which hard-codes the owner's headers into every browser call.
6. **Two of the eight roles cannot be reached.** `MANAGER` and `WORKER` have permission sets (`src/lib/permissions/permissions.ts:62-74`) but no entry in `DEMO_SESSIONS` (`src/lib/auth/demo-users.ts:27-76`), so they are policy without users.
7. **Permission checks never look at the specific record.** `requirePermission()` checks only role membership (`permissions.ts:77-79`). Whether *this* user may approve *this* request (requester vs approver) is never asked (README finding F2).

## Role matrix (computed, not hand-copied)

`rolePermissions` was copied into a scratch script and printed. The cells below combine that output with the per-service org check. Y = allowed; 403 = permission missing; 400 = passes the permission check but fails `!session.organizationId` in the service; "-" = no demo session exists for the role.

| Handler (permission) | PLATFORM_ADMIN | ORG_OWNER | HR_MANAGER | IT_ADMIN | SECURITY_REVIEWER | AUDITOR | MANAGER | WORKER |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `GET /api/workers` (`workers:read`) | 400 | Y | Y | Y | Y | Y | - | - |
| `POST /api/workers` (`workers:write`) | 400 | Y | Y | 403 | 403 | 403 | - | - |
| `POST /api/workers/[id]/grant-requests` (`grant-requests:submit`) | 400 | Y | 403 | Y | 403 | 403 | - | - |
| `GET /api/grant-requests` (`grant-requests:read`) | 400 | Y | Y | Y | Y | Y | - | - |
| `POST /api/grant-requests/[id]/approve` (`grant-requests:approve`) | 400 | Y | 403 | 403 | Y | 403 | - | - |
| `GET`/`POST /api/review-cycles` (`review-cycles:manage`) | 400 | Y | 403 | 403 | Y | Y | - | - |
| `POST .../items/[itemId]/decision` (`review-items:decide`) | 400 | Y | 403 | 403 | Y | 403 | - | - |
| `POST /api/internal/jobs/expire-grants` (`internal-jobs:run`) | Y | 403 | 403 | 403 | 403 | 403 | - | - |

Permission counts per role, from the run: `PLATFORM_ADMIN` 13, `ORG_OWNER` 12, `SECURITY_REVIEWER` 7, `HR_MANAGER` 6, `IT_ADMIN` 5, `MANAGER` 4, `AUDITOR` 4, `WORKER` 1. The roles holding both `submit` and `approve` are `PLATFORM_ADMIN` and `ORG_OWNER`; only `ORG_OWNER` can actually use both.

Things the matrix makes visible:

- **The intended separation exists only between roles, not between people.** IT submits and Security approves, which is a real two-person split. But `ORG_OWNER` does both alone, and it is also the default identity.
- `AUDITOR` can *open* review cycles (`review-cycles:manage`) but cannot decide items. An auditor is normally read-only, so opening cycles is an odd power. The seeded auditor belongs to `org-zenith`, which has no grants, so that user's `POST` gets 409.
- `HR_MANAGER` can onboard workers but cannot request access for them, so onboarding and access are handled by different roles.

## Goal / Check ladder

**Goal:** be able to answer "who can do X, and is it enforced?" from the code alone.

1. **Check:** Without running anything, predict the response to `curl -X POST localhost:3000/api/workers -H 'content-type: application/json' -d '{}'` with no demo headers. (Answer: 422. The caller resolves as `ORG_OWNER`, who holds `workers:write`, so the request reaches Zod.)
2. **Check:** Predict the same request with `-H 'x-demo-user-id: user-auditor-zenith'`. (Answer: 401, because the slug defaults to `acme-global` and does not match `zenith-payroll`.)
3. **Check:** Predict the result with `-H 'x-demo-user-id: user-platform-admin'`. (Answer: 422. The admin passes `requirePermission`, and Zod runs before the service's 400 check. With a valid body it would be 400.)
4. **Check:** Find where in `src/services/accessRequestService.ts` you would add the requester-is-not-approver rule, and what status to return. (Answer: after `assertRequestApprovable(request)` at `:120`; `request.requestedByUserId` is already loaded; 403 or 409.)
5. **Check:** List the permission strings no route ever checks. (Answer: `contracts:write`, `compliance:write`, `bundles:read`, `bundles:write`, `audit:read`.)
6. **Stretch:** Explain why adding real authentication would not by itself fix README finding F2. (Answer: F2 is about authorization on a specific record, not about who the caller is.)
