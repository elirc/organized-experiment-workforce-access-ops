# Domain Model

```mermaid
erDiagram
  Organization ||--o{ AppUser : has
  Organization ||--o{ Worker : owns
  Worker ||--o{ EmploymentContract : has
  Worker ||--o{ ComplianceTask : has
  Organization ||--o{ AccessBundle : defines
  Worker ||--o{ AccessGrantRequest : receives
  AccessBundle ||--o{ AccessGrantRequest : requested_as
  AccessGrantRequest ||--o| AccessGrant : provisions
  Worker ||--o{ AccessGrant : holds
  Organization ||--o{ ReviewCycle : runs
  ReviewCycle ||--o{ ReviewItem : contains
  AccessGrant ||--o{ ReviewItem : reviewed_in
  AppUser ||--o{ AuditLog : acts_in
```

Entity ownership map:

- `Organization`
  Schema: [prisma/schema.prisma](../../prisma/schema.prisma)
  Primary service: [src/services/workerService.ts](../../src/services/workerService.ts) and [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts) both use `organizationId` as the tenant boundary.
- `AppUser`
  Schema: [prisma/schema.prisma](../../prisma/schema.prisma)
  Primary service: none. [src/lib/auth/session.ts](../../src/lib/auth/session.ts) resolves the acting user from the static `DEMO_SESSIONS` array in `src/lib/auth/demo-users.ts`, **not** from this table; no code under `src/` or `app/` reads `AppUser`. The rows matter only as foreign-key targets (`createdByUserId`, `requestedByUserId`, `grantedByUserId`, `actorUserId`, ...), so an unseeded database makes every write fail.
- `Worker`
  Schema: [prisma/schema.prisma](../../prisma/schema.prisma)
  Primary service: [src/services/workerService.ts](../../src/services/workerService.ts) owns worker creation and initial onboarding setup.
- `EmploymentContract`
  Schema: [prisma/schema.prisma](../../prisma/schema.prisma)
  Primary service: [src/services/workerService.ts](../../src/services/workerService.ts) creates the active contract in the same onboarding transaction.
- `ComplianceTask`
  Schema: [prisma/schema.prisma](../../prisma/schema.prisma)
  Primary service: [src/services/workerService.ts](../../src/services/workerService.ts) generates initial compliance tasks from the hire date.
- `AccessBundle`
  Schema: [prisma/schema.prisma](../../prisma/schema.prisma)
  Primary service: [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts) validates that requested bundles belong to the same tenant before submission.
- `AccessGrantRequest`
  Schema: [prisma/schema.prisma](../../prisma/schema.prisma)
  Primary service: [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts) owns submission and approval transitions.
- `AccessGrant`
  Schema: [prisma/schema.prisma](../../prisma/schema.prisma)
  Primary service: [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts) provisions grants, and [src/services/reviewCycleService.ts](../../src/services/reviewCycleService.ts) can revoke them during certification.
- `ReviewCycle`
  Schema: [prisma/schema.prisma](../../prisma/schema.prisma)
  Primary service: [src/services/reviewCycleService.ts](../../src/services/reviewCycleService.ts) opens cycles from the current active-grant snapshot.
- `ReviewItem`
  Schema: [prisma/schema.prisma](../../prisma/schema.prisma)
  Primary service: [src/services/reviewCycleService.ts](../../src/services/reviewCycleService.ts) records certification or revocation decisions.
- `AuditLog`
  Schema: [prisma/schema.prisma](../../prisma/schema.prisma)
  Primary service: [src/repositories/auditLogRepository.ts](../../src/repositories/auditLogRepository.ts) is called from all three main services.

## Constraints the database actually enforces

The schema has 11 models and 13 enums (`prisma/schema.prisma`). The constraints below are the only ones PostgreSQL enforces. Everything else is a service-level check that the database does not back up.

| Constraint | Where | What it buys you | What it does not |
| --- | --- | --- | --- |
| `Organization.slug @unique` | `prisma/schema.prisma:98` | Seed upserts by slug (`prisma/seed.ts:7,18`) | Nothing reads organizations at runtime; the slug is checked against the static `DEMO_SESSIONS` |
| `AppUser.email @unique` | `:116` | Unique login identifiers | `Worker.email` (`:134`) has **no** uniqueness, so the same person can be onboarded twice |
| `AccessBundle @@unique([organizationId, systemName])` | `:196` | No duplicate system names per tenant | No bundle-write route exists anyway |
| `AccessGrant.sourceRequestId @unique` | `:230` | **At most one grant per request.** This is the last line of defence in the approval race (README finding F4) | Turns the losing approval into a Prisma `P2002`, so a 500 instead of a 409 |
| `ReviewItem @@unique([reviewCycleId, accessGrantId])` | `:275` | A grant appears once per cycle | Nothing stops two cycles being `OPEN` at once with the same grant in both |
| Foreign keys on every `*UserId` | e.g. `:141,146`, `:204,217` | Writes fail without seeded `AppUser` rows | They do not check tenant: `Worker.managerUserId` can point at another org's user (finding F10) |

**Not enforced anywhere (service-only or not at all):**

- "One active grant per worker per bundle". Nothing prevents two `PERMANENT` requests for the same worker and bundle from both being approved, which gives two `ACTIVE` grants.
- "A `TEMPORARY` grant has an `expiresAt`". The Zod schema requires `durationDays` (`src/lib/validation/grantRequestSchemas.ts:21-27`), and the service only derives `expiresAt` when `durationDays` is truthy (`src/services/accessRequestService.ts:122-125`). The database has no check constraint.
- "Tenant ids agree across a row's relations". `AccessGrantRequest` stores `organizationId`, `workerId` and `requestedBundleId` independently. The service makes them agree by loading the worker and the bundle tenant-scoped first (`accessRequestService.ts:50,59-63`). A direct insert could mix tenants.
- The cascade policy is Prisma's default (no `onDelete` anywhere), and no code deletes anything.

## Enum values nothing ever writes

Counted with `grep -rn` over `src/` and `app/` (seed included where relevant):

| Enum | Values written by code | Never written |
| --- | --- | --- |
| `UserRole` | 6 seeded (`prisma/seed.ts:28-71`) | `MANAGER`, `WORKER`: they have permission sets (`permissions.ts:62-74`) but no demo session, so no request can ever run as them |
| `WorkerStatus` | `ACTIVE` (`workerService.ts:66`) | `DRAFT` (schema default, always overridden), `LEAVE_OF_ABSENCE`, `TERMINATED` (accepted as list *filters* only, `workerSchemas.ts:14`) |
| `OnboardingStatus` | `IN_PROGRESS` (`workerService.ts:67`) | `NOT_STARTED`, `COMPLETE` |
| `ContractStatus` | `ACTIVE` (`workerService.ts:77`) | `DRAFT`, `SUPERSEDED` |
| `ComplianceTaskStatus` | default `PENDING` | `COMPLETE`, `WAIVED` (no route updates tasks) |
| `GrantRequestStatus` | `SUBMITTED`, `APPROVED`, `PROVISIONED` | `DRAFT`, `REJECTED`. `APPROVED` is written and overwritten inside the same transaction (`accessRequestService.ts:127-154`), so no other reader ever sees it |
| `AccessGrantStatus` | `ACTIVE`, `EXPIRED`, `REVOKED` | (all used) |
| `ReviewCycleStatus` | `OPEN` (`reviewCycleService.ts:54`) | `DRAFT`, `CLOSED` |
| `ReviewDecision` | `PENDING`, `CERTIFIED`, `REVOKED` | (all used) |

**Consequence:** the dashboard copy promises onboarding, compliance tracking, rejection and cycle closure, but the code only ever moves rows *forward into* `ACTIVE` / `PROVISIONED` / `OPEN`. A terminated worker keeps every grant, because there is no termination path.

## Write-only fields (written, never read by app logic)

- `AccessGrantRequest.submittedAt`, `approvedAt`, `reviewerUserId`. They are written (`accessRequestService.ts:83,133-134`), returned through `include: { reviewer: true }` (`accessRequestRepository.ts:44`), and declared in the client type (`src/hooks/useGrantRequests.ts:26`), but `access-requests-page-client.tsx` never renders the reviewer.
- `AccessGrantRequest.expiresAt` is written **twice**: at submission it is `now + durationDays` (`:68-71,84`), and at approval it is recomputed from approval time (`:122-125,135`). The grant's real expiry runs from approval, not from submission.
- `AccessGrant.startsAt` (`:146`), `ReviewCycle.openedAt` (`reviewCycleService.ts:56`) and `ReviewItem.decidedAt` (`:122`) are never read.
- `Worker.managerUserId` (`workerService.ts:64`): there is no manager-scoped query, and the `MANAGER` role cannot be reached.
- `AccessBundle.permissionKeys` and `description` are seeded (`prisma/seed.ts:82-84,91-93`) and never read. The "entitlement" a grant represents is never pushed anywhere: provisioning is a row insert.

## Goal / Check exercise

**Goal:** prove to yourself which invariants are database-backed and which are not.

1. **Check:** Open `prisma/schema.prisma:224-243` and name the single column that stops one request from producing two grants. (Answer: `sourceRequestId @unique`, line 230.)
2. **Check:** `grep -rn "REJECTED" src app`. How many matches outside the schema enum? (Answer: zero in `src/` and `app/`; the only other ones are in `tests/services/accessRequestService.test.ts:24,60`.)
3. **Check:** Using only `schema.prisma`, explain why two `OPEN` review cycles can both hold an item for the same grant. (Answer: the unique key at `:275` is per cycle.)
4. **Check:** Find the line that makes a freshly approved request's `APPROVED` status invisible to other transactions. (Answer: `markGrantRequestProvisioned()` at `accessRequestService.ts:150-154`, in the same `runInTransaction` that starts at `:109`.)
5. **Stretch:** Write the Prisma `where` clause that would make `expireGrant()` safe against finding F6. (Expected shape: `updateMany({ where: { id, status: "ACTIVE" } })`, then check `count === 1`.)
