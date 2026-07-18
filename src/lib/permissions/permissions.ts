/**
 * What this file does:
 * Centralizes the permission vocabulary and maps roles to the capabilities they imply.
 * What calls it:
 * src/lib/guards/require-permission.ts and tests such as tests/auth/permissionGuard.test.ts.
 * What it calls:
 * Nothing; the permission map is static application policy.
 * One thing a junior engineer would likely get wrong:
 * Hiding permission rules inside individual components or services, which makes audits and reviews almost impossible.
 */
import type { UserRole } from "@prisma/client";

import type { SessionContext } from "@/src/lib/auth/session";

export const permissions = {
  workersRead: "workers:read",
  workersWrite: "workers:write",
  contractsWrite: "contracts:write",
  complianceWrite: "compliance:write",
  bundlesRead: "bundles:read",
  bundlesWrite: "bundles:write",
  grantRequestsRead: "grant-requests:read",
  grantRequestsSubmit: "grant-requests:submit",
  grantRequestsApprove: "grant-requests:approve",
  reviewCyclesManage: "review-cycles:manage",
  reviewItemsDecide: "review-items:decide",
  auditRead: "audit:read",
  internalJobsRun: "internal-jobs:run",
} as const;

export type Permission = (typeof permissions)[keyof typeof permissions];

const allPermissions = Object.values(permissions);

export const rolePermissions: Record<UserRole, Permission[]> = {
  PLATFORM_ADMIN: allPermissions,
  ORG_OWNER: allPermissions.filter((permissionKey) => permissionKey !== permissions.internalJobsRun),
  HR_MANAGER: [
    permissions.workersRead,
    permissions.workersWrite,
    permissions.contractsWrite,
    permissions.complianceWrite,
    permissions.bundlesRead,
    permissions.grantRequestsRead,
  ],
  IT_ADMIN: [
    permissions.workersRead,
    permissions.bundlesRead,
    permissions.bundlesWrite,
    permissions.grantRequestsRead,
    permissions.grantRequestsSubmit,
  ],
  SECURITY_REVIEWER: [
    permissions.workersRead,
    permissions.bundlesRead,
    permissions.grantRequestsRead,
    permissions.grantRequestsApprove,
    permissions.reviewCyclesManage,
    permissions.reviewItemsDecide,
    permissions.auditRead,
  ],
  MANAGER: [
    permissions.workersRead,
    permissions.bundlesRead,
    permissions.grantRequestsRead,
    permissions.grantRequestsSubmit,
  ],
  AUDITOR: [
    permissions.workersRead,
    permissions.grantRequestsRead,
    permissions.auditRead,
    permissions.reviewCyclesManage,
  ],
  WORKER: [permissions.workersRead],
};

export function hasPermission(session: SessionContext, permission: Permission): boolean {
  return rolePermissions[session.role].includes(permission);
}

export function isPlatformActor(session: SessionContext): boolean {
  return session.role === "PLATFORM_ADMIN";
}

// ⚠️ SENIOR NOTE: Roles and permissions drift over time. Keeping the vocabulary in one file
// lets reviews answer "who can do this?" without searching the whole repo for magic strings.
