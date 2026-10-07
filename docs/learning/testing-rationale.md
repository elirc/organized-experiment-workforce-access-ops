# Testing Rationale

## `tests/auth/permissionGuard.test.ts` — `rejects an HR manager attempting to approve a grant request`
This test is worth having because permission boundaries are easy to bypass accidentally when teams rely too much on UI affordances. The UI never hides the Approve button by role (it only disables it when the request is not `SUBMITTED`, `src/components/access-requests-page-client.tsx:59`), so the backend must still reject a direct API call from an `HR_MANAGER`. In production, this catches the class of bug where a role map or guard check quietly expands a sensitive capability.

A more complete production suite would hit [app/api/grant-requests/[requestId]/approve/route.ts](../../app/api/grant-requests/[requestId]/approve/route.ts) end-to-end with multiple roles and assert the exact response body and audit behavior.

## `tests/validation/createGrantRequestSchema.test.ts` — `rejects a temporary request that omits durationDays`
This test matters because temporary access is only temporary if the expiration information is present at the validation boundary. If a caller can submit `TEMPORARY` without `durationDays`, the downstream service has to guess what to do, and the most common bad outcome is silent indefinite access. This test guards the input contract defined in [src/lib/validation/grantRequestSchemas.ts](../../src/lib/validation/grantRequestSchemas.ts).

A stronger production suite would add cases for permanent requests incorrectly including `durationDays`, overlong durations, and malformed bundle ids or justifications.

## `tests/services/accessRequestService.test.ts` — `rejects approving a request that is already rejected`
This test targets the most dangerous type of CRUD bug in enterprise systems: invalid state transitions. Approval is a privileged action, and stale review queues or double-clicks should not be able to resurrect a request once it is `REJECTED`. (Correction: no code path ever writes `REJECTED` today, so the test guards a future state; and it runs one call against a mock, so it says nothing about two *concurrent* approvals. See finding F4 in `docs/architecture/README.md`.) The test exercises [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts) directly so the core rule stays protected even if more routes or background paths are added later.

A fuller production suite would cover every legal and illegal transition, including approval of `SUBMITTED`, rejection-after-provisioning, duplicate approvals, and audit-log assertions inside the transaction.

## `tests/repositories/workerRepository.test.ts` — `scopes worker lookup by organizationId`
This is the highest-value lightweight repository test in the repo because multi-tenant isolation often fails through a single omitted filter. The test inspects the query shape emitted by [src/repositories/workerRepository.ts](../../src/repositories/workerRepository.ts) and ensures `organizationId` travels with the worker lookup. That catches the exact category of bug where someone refactors a repository function and accidentally turns it into a global id lookup.

A more complete production suite would run against a real test database with data from multiple organizations and assert that cross-tenant reads return empty results across workers, bundles, requests, and review items.

## Counted inventory

| File | `it` blocks | What it really exercises | Needs a DB? |
| --- | --- | --- | --- |
| `tests/auth/permissionGuard.test.ts` | 1 | `requirePermission()` for one role and one permission | no |
| `tests/validation/createGrantRequestSchema.test.ts` | 1 | One `superRefine` branch (TEMPORARY without `durationDays`) | no |
| `tests/services/accessRequestService.test.ts` | 1 | `approveGrantRequest()` against a mock returning `REJECTED`; asserts the 409 | no |
| `tests/repositories/workerRepository.test.ts` | 1 | The `findFirst` argument shape of `findById()` | no |
| **Total** | **4** | No test imports a route handler, `reviewCycleService`, `workerService`, the expiry path, `session.ts` or `handleRouteError` | |

`vitest.config.ts:7-10` runs in the `node` environment with globals, and `@` is aliased to the repo root (`:11-15`). The suite was not run for this revision, because `node_modules` is absent and installs were out of scope. The pure logic it targets was re-run directly instead, as described below.

## Checks actually run for these docs (`node --test`)

The functions below were copied verbatim (TypeScript types removed) into two scratch `.mjs` files and run with Node 22.16.0. Zod 3.25.76 was imported from another local project's `node_modules`; this repo pins `^3.23.8`. Results: **13 tests, 13 pass**.

| ID | Copied from | Input | Observed output |
| --- | --- | --- | --- |
| C1 | `session.ts:25-40` + `demo-users.ts:22-76` | `resolveDemoSession(null, null)` | `user-org-owner-acme ORG_OWNER` |
| C2 | same | `("user-platform-admin", "no-such-tenant")` | `PLATFORM_ADMIN` |
| C3 | same | `("user-hr-acme", "zenith-payroll")`; `("user-hr-acme", null)`; `("user-auditor-zenith", null)` | 401; `HR_MANAGER`; 401 |
| C4 | `permissions.ts:15-79` | print each role's list; filter submit and approve | counts 13/12/6/5/7/4/4/1; `submit+approve: PLATFORM_ADMIN,ORG_OWNER` |
| C5 | `route.ts:28-59` | body `""` and `"{"` through `parseJson` + `handleRouteError` | `500 Unexpected server error.` for both |
| C6 | `grantRequestSchemas.ts:13-36` | 7 payloads | TEMPORARY/none: fail; TEMPORARY/0: fail with 2 messages; TEMPORARY/91: fail (`<= 90`); TEMPORARY/90: pass; PERMANENT/5: fail; PERMANENT/none: pass; padded 5-char justification: fail (`at least 20`) |
| C7 | `reviewSchemas.ts:17-30` | REVOKED with `""` and `"   "`; CERTIFIED without a note | `false false true`; `{"note":["Revocations require a note."]}` |
| C8 | `workerSchemas.ts:18-27` | `countryCode:"us"`, `currency:"usd"`; `hireDate` with `+02:00`; date-only | pass (kept lowercase); fail; fail |
| C9 | `workerService.ts:20-27` | hire date `2026-10-06T00:00:00Z` | `ID_VERIFICATION=2026-10-08 RIGHT_TO_WORK=2026-10-10 PAYROLL_SETUP=2026-10-13 SECURITY_TRAINING=2026-10-20` |
| S1 | `accessRequestService.ts:104-175` + in-memory repositories | owner approves owner's request | `PROVISIONED`, with requestedBy = reviewer = grantedBy = `user-org-owner-acme` |
| S2 | same | two approvals with reads interleaved | `fulfilled,fulfilled`, 2 grants, 2 audit rows (the fake has no unique index; in PostgreSQL, `schema.prisma:230` would roll back the second) |
| S3 | `accessRequestService.ts:177-207` + fakes | grant revoked between scan and update | `expiredCount 1`, final status `EXPIRED` |
| S4 | `accessRequestService.ts:104-107` | admin session (`organizationId: null`) | `400 Organization context required.` |

## Check ladder (do these yourself)

1. **Check:** Copy `resolveDemoSession` and `DEMO_SESSIONS` into `s.mjs`, call it with `(null, null)`, and confirm you get `ORG_OWNER`. Then delete the `??` fallback on line 26 and confirm you get 401.
2. **Check:** Copy `rolePermissions` and print the roles for which both `grant-requests:submit` and `grant-requests:approve` are true. Expect `PLATFORM_ADMIN,ORG_OWNER`.
3. **Check:** Using `new Request(url, { method: "POST", body: "" })`, show that `await request.json()` throws a `SyntaxError`, and explain why `handleRouteError` turns that into a 500.
4. **Check:** Run `createGrantRequestSchema.safeParse` with `durationDays: 0` and count the messages on `durationDays`. Expect 2.
5. **Check:** Copy `approveGrantRequest` with fake repositories whose `findGrantRequestById` waits on a shared promise, start two approvals, and observe that both pass `assertRequestApprovable`. Then add `if (request.requestedByUserId === session.userId) throw ...` and re-run S1 to see it rejected.

## Tests worth adding (ordered by risk)

1. **Self-approval is rejected.** A service test like the existing one, with `requestedByUserId === session.userId`. It fails today (README F2).
2. **Approval race maps to 409.** Needs a real PostgreSQL database: fire two approvals with `Promise.all` and expect one 200 and one 409. Today the second is a 500.
3. **`expireGrant` does not touch non-`ACTIVE` grants.** Assert the `where` shape, in the same style as `workerRepository.test.ts`.
4. **Review decisions are single-writer.** Assert `decideItem` updates with `decision: "PENDING"` in `where`.
5. **Missing headers are 401.** Once F1 is fixed, a `resolveDemoSession(null, null)` test keeps it fixed.
6. **Malformed JSON is 400.** A `handleRouteError(new SyntaxError())` expectation, after mapping it.
7. **Route-level role matrix.** Call each of the 9 handlers with each demo user and compare the results with the matrix in `docs/architecture/auth-and-permissions.md`.
