/**
 * What this file does:
 * Lists access grant requests visible to the current tenant actor.
 * What calls it:
 * src/hooks/useGrantRequests.ts.
 * What it calls:
 * Session/permission guards and src/services/accessRequestService.ts.
 * One thing a junior engineer would likely get wrong:
 * Returning raw Prisma records from the client layer without first deciding which actors are allowed to see them.
 */
import { permissions } from "@/src/lib/permissions/permissions";
import { requirePermission } from "@/src/lib/guards/require-permission";
import { requireSession } from "@/src/lib/guards/require-session";
import { handleRouteError, jsonOk } from "@/src/lib/http/route";
import { accessRequestService } from "@/src/services/accessRequestService";

export async function GET(request: Request) {
  try {
    const session = requireSession(request);
    requirePermission(session, permissions.grantRequestsRead);

    const grantRequests = await accessRequestService.listGrantRequests(session);
    return jsonOk({ grantRequests });
  } catch (error) {
    return handleRouteError(error);
  }
}
