# Build Journal

## Stage 1
Built: The project shape, domain framing, and stack contract in [app/dashboard/page.tsx](../../app/dashboard/page.tsx), [package.json](../../package.json), and [prisma/schema.prisma](../../prisma/schema.prisma).
Decision: Use Next.js, TypeScript, PostgreSQL, Prisma, Tailwind, Zod, React Query, and REST.
Why: This stack makes request boundaries, relational modeling, and backend flow tracing easy to study in one repo.

## Stage 2
Built: Auth, RBAC, tenant guards, and route error handling in [src/lib/auth/session.ts](../../src/lib/auth/session.ts), [src/lib/permissions/permissions.ts](../../src/lib/permissions/permissions.ts), [src/lib/guards/require-permission.ts](../../src/lib/guards/require-permission.ts), and [src/lib/http/route.ts](../../src/lib/http/route.ts).
Decision: Keep auth demo-friendly but explicit in code instead of hiding it behind a third-party provider setup.
Why: The learning goal is to trace session flow and authorization logic, not spend the whole project on auth vendor plumbing.

## Stage 3
Built: Service and repository layers for workers, access requests, review cycles, and audit logging in [src/services/workerService.ts](../../src/services/workerService.ts), [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts), [src/services/reviewCycleService.ts](../../src/services/reviewCycleService.ts), and the repository files under [src/repositories/](../../src/repositories).
Decision: Put tenant filters in repositories and state transitions in services.
Why: It keeps data isolation reviewable and business workflows reusable across routes and jobs.

## Stage 4
Built: Thin REST routes and interactive pages in [app/api/](../../app/api), [src/hooks/](../../src/hooks), and [src/components/](../../src/components).
Decision: Use React Query hooks per domain area instead of pushing fetch calls into page files.
Why: It makes UI-to-API traces easy to follow and gives the app a realistic client-state shape without burying domain logic in components.

## Stage 5
Built: Async workflow and tests in [src/jobs/expireTemporaryGrantsJob.ts](../../src/jobs/expireTemporaryGrantsJob.ts), [app/api/internal/jobs/expire-grants/route.ts](../../app/api/internal/jobs/expire-grants/route.ts), and the four tests under [tests/](../../tests).
Decision: Reuse the same service layer from the background job instead of building job-only logic.
Why: That avoids policy drift between scheduled and interactive paths.

## Major Decisions

### Decision: Multi-tenancy now vs later
Why this matters: Tenant boundaries are the difference between a SaaS architecture and a single-company app with future migration debt.
Options:
- Single-tenant now, retrofit later. Pro: fastest initial build. Con: future rewrite of most queries and permissions.
- UI-level tenant selection only. Pro: simpler pages. Con: backend isolation stays weak and non-reviewable.
- Platform-only tenancy with soft org scoping. Pro: flexible admin story. Con: org data ownership gets muddy fast.
- First-class tenant boundaries in schema, session, guards, and repositories. Pro: realistic and reviewable. Con: repeated `organizationId` plumbing.
Choice: First-class tenant boundaries in schema, session, guards, and repositories.
Why this option won: It best matches both the EOR and identity-governance product shapes and creates the right learning surface for data isolation.
What different levels notice:
- Junior: The repeated tenant id feels verbose.
- Mid-level: The repetition is an intentional review surface.
- Senior: One missing tenant filter is a security incident.

### Decision: Prisma vs Drizzle
Why this matters: The domain has many related records and transaction-heavy workflows.
Options:
- Prisma. Pro: strong relational ergonomics and readable nested includes. Con: less SQL-first.
- Drizzle. Pro: explicit SQL shape and lightweight feel. Con: more ceremony for a learning repo with many relationships.
- Raw SQL repository layer. Pro: maximum control. Con: high verbosity and less approachable for this exercise.
Choice: Prisma.
Why this option won: The project benefits more from readable relation traversal and transaction ergonomics than from SQL-first minimalism.
What different levels notice:
- Junior: Prisma feels easier to read.
- Mid-level: The include patterns line up cleanly with the service layer.
- Senior: ORM ergonomics are helpful, but query shape and tenant scoping still need review discipline.

### Decision: REST vs tRPC
Why this matters: The learning goal includes understanding request boundaries, handlers, and explicit HTTP errors.
Options:
- REST routes. Pro: visible network contract and direct request lifecycle tracing. Con: a little more boilerplate.
- tRPC. Pro: excellent end-to-end typing. Con: hides some of the route-boundary concepts this project is meant to teach.
- GraphQL. Pro: flexible query shapes. Con: adds a second learning surface not required by the product.
Choice: REST routes.
Why this option won: The product is CRUD-heavy, and explicit route handlers make auth, validation, and error serialization easier to study.
What different levels notice:
- Junior: More files, but each one has a clear job.
- Mid-level: The request boundary becomes easy to audit.
- Senior: Transport explicitness pays off during debugging, monitoring, and security reviews.

### Decision: Demo auth vs full auth provider
Why this matters: Auth is mandatory, but external auth setup can consume the whole project.
Options:
- Full NextAuth or Auth.js integration. Pro: realistic external auth. Con: lots of setup relative to the learning goal.
- Clerk/Auth0 integration. Pro: polished login flow. Con: pushes important logic outside the repo.
- Demo session headers with a typed session resolver. Pro: keeps session flow inspectable in code. Con: not production authentication.
Choice: Demo session headers with a typed session resolver.
Why this option won: It preserves the core architectural lessons while keeping the repo self-contained.
What different levels notice:
- Junior: The auth path is easier to follow.
- Mid-level: The replacement seam is well-contained in one module.
- Senior: The demo shortcut is acceptable only because it is clearly isolated and documented.

## PR Slices

### Slice 1
Purpose: Establish schema, stack, auth primitives, and permission vocabulary.
Novel logic files:
- [prisma/schema.prisma](../../prisma/schema.prisma)
- [src/lib/auth/session.ts](../../src/lib/auth/session.ts)
- [src/lib/permissions/permissions.ts](../../src/lib/permissions/permissions.ts)
- [src/lib/http/route.ts](../../src/lib/http/route.ts)
Reviewer focus:
- Check that tenant-owned models in [prisma/schema.prisma](../../prisma/schema.prisma) all carry `organizationId`.
- Check that [src/lib/auth/session.ts](../../src/lib/auth/session.ts) binds user and tenant together in `resolveDemoSession()`.
- Check that [src/lib/permissions/permissions.ts](../../src/lib/permissions/permissions.ts) keeps platform-only powers out of org roles.
Stronger-reviewer flag: A junior reviewer might approve the demo auth as “good enough” without confirming that the replacement seam is isolated to one file.

### Slice 2
Purpose: Build worker onboarding services and tenant-scoped repositories.
Novel logic files:
- [src/services/workerService.ts](../../src/services/workerService.ts)
- [src/repositories/workerRepository.ts](../../src/repositories/workerRepository.ts)
- [src/repositories/employmentRepository.ts](../../src/repositories/employmentRepository.ts)
- [app/api/workers/route.ts](../../app/api/workers/route.ts)
Reviewer focus:
- Verify the transaction in [src/services/workerService.ts](../../src/services/workerService.ts) covers worker, contract, tasks, and audit log.
- Verify tenant filters in [src/repositories/workerRepository.ts](../../src/repositories/workerRepository.ts) for both list and lookup paths.
- Verify [app/api/workers/route.ts](../../app/api/workers/route.ts) keeps the route thin.
Stronger-reviewer flag: A junior reviewer might not question whether onboarding defaults should live in the service instead of the route.

### Slice 3
Purpose: Implement access-request submission, approval, provisioning, and expiry.
Novel logic files:
- [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts)
- [src/repositories/accessRequestRepository.ts](../../src/repositories/accessRequestRepository.ts)
- [app/api/grant-requests/[requestId]/approve/route.ts](../../app/api/grant-requests/[requestId]/approve/route.ts)
- [src/jobs/expireTemporaryGrantsJob.ts](../../src/jobs/expireTemporaryGrantsJob.ts)
Reviewer focus:
- Verify [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts) rejects non-`SUBMITTED` approvals near `assertRequestApprovable()`.
- Verify the provisioning transaction in [src/services/accessRequestService.ts](../../src/services/accessRequestService.ts) creates the grant and updates the request together.
- Verify tenant scoping in [src/repositories/accessRequestRepository.ts](../../src/repositories/accessRequestRepository.ts) on request and bundle reads.
Stronger-reviewer flag: A junior reviewer might approve approval/provisioning as two separate writes without questioning failure behavior between them.

### Slice 4
Purpose: Add certification review workflows.
Novel logic files:
- [src/services/reviewCycleService.ts](../../src/services/reviewCycleService.ts)
- [src/repositories/reviewCycleRepository.ts](../../src/repositories/reviewCycleRepository.ts)
- [app/api/review-cycles/route.ts](../../app/api/review-cycles/route.ts)
- [app/api/review-cycles/[cycleId]/items/[itemId]/decision/route.ts](../../app/api/review-cycles/[cycleId]/items/[itemId]/decision/route.ts)
Reviewer focus:
- Verify [src/services/reviewCycleService.ts](../../src/services/reviewCycleService.ts) snapshots active grants at cycle creation time.
- Verify revocation in [src/services/reviewCycleService.ts](../../src/services/reviewCycleService.ts) updates both the review item and the grant.
- Verify [src/repositories/reviewCycleRepository.ts](../../src/repositories/reviewCycleRepository.ts) scopes item lookup by tenant and cycle.
Stronger-reviewer flag: A junior reviewer might treat review items as passive records and miss that revocation changes live access.

### Slice 5
Purpose: Add dashboard clients, React Query hooks, tests, and learning docs.
Novel logic files:
- [src/hooks/useWorkers.ts](../../src/hooks/useWorkers.ts)
- [src/hooks/useGrantRequests.ts](../../src/hooks/useGrantRequests.ts)
- [src/hooks/useReviewCycles.ts](../../src/hooks/useReviewCycles.ts)
- [tests/services/accessRequestService.test.ts](../../tests/services/accessRequestService.test.ts)
- [docs/learning/flow-traces.md](../../docs/learning/flow-traces.md)
Reviewer focus:
- Verify the hooks invalidate the right query keys after mutations.
- Verify [tests/services/accessRequestService.test.ts](../../tests/services/accessRequestService.test.ts) protects the load-bearing transition.
- Verify the docs reference real files and actual functions rather than hypothetical architecture.
Stronger-reviewer flag: A junior reviewer might treat docs and tests as secondary, even though they are the main learning surface in this repo.

## Retrospective: claims vs code

The journal above records intent. This table checks each concrete claim against the code as it stands in the single commit in this repo's history.

| Journal claim | Verdict | Evidence |
| --- | --- | --- |
| Stage 1: Next.js, TypeScript, PostgreSQL, Prisma, Tailwind, Zod, React Query, REST | **True** | `package.json` dependencies; `prisma/schema.prisma:5-8` |
| Stage 2: "Auth, RBAC, tenant guards" | **Partly.** RBAC is used on every route; the tenant guards are written but never called | `src/lib/guards/require-permission.ts:22-38` (no callers) |
| Stage 2: auth "explicit in code" | **True, and explicitly insecure.** Missing headers default to the owner | `src/lib/auth/session.ts:26-27` |
| Stage 3: "tenant filters in repositories" | **True for reads.** Writes use `id` only, and the `organizationId` parameter is unused | `src/repositories/accessRequestRepository.ts:99-113,148-157,174-183` |
| Stage 3: "state transitions in services" | **True**, but without concurrency guards | README findings F4-F6 |
| Stage 4: React Query hook per domain area | **True**, 3 hooks files | `src/hooks/useWorkers.ts`, `useGrantRequests.ts`, `useReviewCycles.ts` |
| Stage 4: "interactive pages" for the workflow | **Partly.** No page submits a grant request | `app/api/workers/[workerId]/grant-requests/route.ts:5` says "Future worker access-request UI" |
| Stage 5: "the four tests" | **True**: 4 files, 4 `it` blocks | `tests/**` |
| Stage 5: job reuses the service | **True** | `src/jobs/expireTemporaryGrantsJob.ts:13-15` |
| Slice 1: "tenant-owned models all carry `organizationId`" | **True**; nullable only on `AppUser` and `AuditLog` | `prisma/schema.prisma:115,281` |
| Slice 1: `resolveDemoSession()` "binds user and tenant together" | **Partly.** Not for `PLATFORM_ADMIN`, and not when the slug header is absent | `session.ts:32` |
| Slice 1: "keeps platform-only powers out of org roles" | **True** for the one platform-only power (`internal-jobs:run`) | `src/lib/permissions/permissions.ts:37` |
| Slice 2: transaction "covers worker, contract, tasks, and audit log" | **True** | `src/services/workerService.ts:56-102` |
| Slice 3: rejects non-`SUBMITTED` approvals | **True for sequential calls.** Concurrent calls race | `accessRequestService.ts:120`; README F4 |
| Slice 3: grant creation and request update are atomic | **True** | `accessRequestService.ts:109-174` |
| Slice 4: "snapshots active grants at cycle creation time" | **Mostly.** The snapshot read happens before the transaction opens | `reviewCycleService.ts:41-50` |
| Slice 4: revocation "updates both the review item and the grant" | **True**, but nothing prevents a later overwrite | `reviewCycleService.ts:114-133`; README F5, F6 |
| Slice 5: "docs reference real files and actual functions" | **True for file paths** (after the absolute local-machine links were made repo-relative); several behavioural claims were corrected | this revision |

**What the journal never mentions:** separation of duties, concurrency, unreachable states (`REJECTED`, `CLOSED`, `TERMINATED`), the missing submit UI, the absent `prisma/migrations/`, and that two of the eight roles have no user. These are the main gaps a reader needs to know about; see the README findings.
