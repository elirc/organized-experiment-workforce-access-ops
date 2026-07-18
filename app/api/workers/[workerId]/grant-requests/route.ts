/**
 * What this file does:
 * Accepts access-request submissions for a specific worker.
 * What calls it:
 * Future worker access-request UI and tests for request-boundary behavior.
 * What it calls:
 * Session/permission guards, createGrantRequestSchema, and src/services/accessRequestService.ts.
 * One thing a junior engineer would likely get wrong:
 * Trusting the worker id from the URL without reloading the worker in a tenant-scoped service.
 */
import { permissions } from "@/src/lib/permissions/permissions";
import { requirePermission } from "@/src/lib/guards/require-permission";
import { requireSession } from "@/src/lib/guards/require-session";
import { handleRouteError, jsonCreated, parseJson } from "@/src/lib/http/route";
import { createGrantRequestSchema } from "@/src/lib/validation/grantRequestSchemas";
import { accessRequestService } from "@/src/services/accessRequestService";

export async function POST(
  request: Request,
  context: { params: Promise<{ workerId: string }> },
) {
  try {
    const session = requireSession(request);
    requirePermission(session, permissions.grantRequestsSubmit);

    const { workerId } = await context.params;
    const input = createGrantRequestSchema.parse(await parseJson(request));
    const grantRequest = await accessRequestService.createGrantRequest(session, workerId, input);
    return jsonCreated({ grantRequest });
  } catch (error) {
    return handleRouteError(error);
  }
}
