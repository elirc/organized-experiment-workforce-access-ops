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
  Schema: [prisma/schema.prisma](/c:/Users/Owner/Desktop/ww1/prisma/schema.prisma)
  Primary service: [src/services/workerService.ts](/c:/Users/Owner/Desktop/ww1/src/services/workerService.ts) and [src/services/accessRequestService.ts](/c:/Users/Owner/Desktop/ww1/src/services/accessRequestService.ts) both use `organizationId` as the tenant boundary.
- `AppUser`
  Schema: [prisma/schema.prisma](/c:/Users/Owner/Desktop/ww1/prisma/schema.prisma)
  Primary service: [src/lib/auth/session.ts](/c:/Users/Owner/Desktop/ww1/src/lib/auth/session.ts) resolves the acting user into a typed session.
- `Worker`
  Schema: [prisma/schema.prisma](/c:/Users/Owner/Desktop/ww1/prisma/schema.prisma)
  Primary service: [src/services/workerService.ts](/c:/Users/Owner/Desktop/ww1/src/services/workerService.ts) owns worker creation and initial onboarding setup.
- `EmploymentContract`
  Schema: [prisma/schema.prisma](/c:/Users/Owner/Desktop/ww1/prisma/schema.prisma)
  Primary service: [src/services/workerService.ts](/c:/Users/Owner/Desktop/ww1/src/services/workerService.ts) creates the active contract in the same onboarding transaction.
- `ComplianceTask`
  Schema: [prisma/schema.prisma](/c:/Users/Owner/Desktop/ww1/prisma/schema.prisma)
  Primary service: [src/services/workerService.ts](/c:/Users/Owner/Desktop/ww1/src/services/workerService.ts) generates initial compliance tasks from the hire date.
- `AccessBundle`
  Schema: [prisma/schema.prisma](/c:/Users/Owner/Desktop/ww1/prisma/schema.prisma)
  Primary service: [src/services/accessRequestService.ts](/c:/Users/Owner/Desktop/ww1/src/services/accessRequestService.ts) validates that requested bundles belong to the same tenant before submission.
- `AccessGrantRequest`
  Schema: [prisma/schema.prisma](/c:/Users/Owner/Desktop/ww1/prisma/schema.prisma)
  Primary service: [src/services/accessRequestService.ts](/c:/Users/Owner/Desktop/ww1/src/services/accessRequestService.ts) owns submission and approval transitions.
- `AccessGrant`
  Schema: [prisma/schema.prisma](/c:/Users/Owner/Desktop/ww1/prisma/schema.prisma)
  Primary service: [src/services/accessRequestService.ts](/c:/Users/Owner/Desktop/ww1/src/services/accessRequestService.ts) provisions grants, and [src/services/reviewCycleService.ts](/c:/Users/Owner/Desktop/ww1/src/services/reviewCycleService.ts) can revoke them during certification.
- `ReviewCycle`
  Schema: [prisma/schema.prisma](/c:/Users/Owner/Desktop/ww1/prisma/schema.prisma)
  Primary service: [src/services/reviewCycleService.ts](/c:/Users/Owner/Desktop/ww1/src/services/reviewCycleService.ts) opens cycles from the current active-grant snapshot.
- `ReviewItem`
  Schema: [prisma/schema.prisma](/c:/Users/Owner/Desktop/ww1/prisma/schema.prisma)
  Primary service: [src/services/reviewCycleService.ts](/c:/Users/Owner/Desktop/ww1/src/services/reviewCycleService.ts) records certification or revocation decisions.
- `AuditLog`
  Schema: [prisma/schema.prisma](/c:/Users/Owner/Desktop/ww1/prisma/schema.prisma)
  Primary service: [src/repositories/auditLogRepository.ts](/c:/Users/Owner/Desktop/ww1/src/repositories/auditLogRepository.ts) is called from all three main services.
