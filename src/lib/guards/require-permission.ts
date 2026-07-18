/**
 * What this file does:
 * Provides explicit permission and tenant-scope guards for routes and services.
 * What calls it:
 * API routes before they invoke service functions.
 * What it calls:
 * src/lib/permissions/permissions.ts and src/lib/http/errors.ts.
 * One thing a junior engineer would likely get wrong:
 * Checking only the role but forgetting to verify that the actor belongs to the tenant being queried.
 */
import type { SessionContext } from "@/src/lib/auth/session";
import { HttpError } from "@/src/lib/http/errors";
import type { Permission } from "@/src/lib/permissions/permissions";
import { hasPermission, isPlatformActor } from "@/src/lib/permissions/permissions";

export function requirePermission(session: SessionContext, permission: Permission) {
  if (!hasPermission(session, permission)) {
    throw new HttpError(403, `Missing permission: ${permission}`);
  }
}

export function requireTenantContext(session: SessionContext): string {
  if (!session.organizationId) {
    throw new HttpError(400, "This operation requires an organization context.");
  }

  return session.organizationId;
}

export function assertTenantAccess(session: SessionContext, tenantId: string) {
  if (isPlatformActor(session)) {
    return;
  }

  if (session.organizationId !== tenantId) {
    throw new HttpError(403, "Cross-tenant access denied.");
  }
}

// ⚠️ SENIOR NOTE: Tenant checks belong close to the request boundary and inside data access;
// relying on only one layer creates brittle, review-resistant isolation.
