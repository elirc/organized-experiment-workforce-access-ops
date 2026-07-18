/**
 * What this file does:
 * Approves and provisions a submitted access request.
 * What calls it:
 * src/hooks/useGrantRequests.ts.
 * What it calls:
 * Session/permission guards, approveGrantRequestSchema, and src/services/accessRequestService.ts.
 * One thing a junior engineer would likely get wrong:
 * Updating the request row but forgetting to provision the actual entitlement in the same transaction.
 */
import { permissions } from "@/src/lib/permissions/permissions";
import { requirePermission } from "@/src/lib/guards/require-permission";
import { requireSession } from "@/src/lib/guards/require-session";
import { handleRouteError, jsonOk, parseJson } from "@/src/lib/http/route";
import { approveGrantRequestSchema } from "@/src/lib/validation/grantRequestSchemas";
import { accessRequestService } from "@/src/services/accessRequestService";

export async function POST(
  request: Request,
  context: { params: Promise<{ requestId: string }> },
) {
  try {
    const session = requireSession(request);
    requirePermission(session, permissions.grantRequestsApprove);

    const { requestId } = await context.params;
    const input = approveGrantRequestSchema.parse(await parseJson(request));
    const result = await accessRequestService.approveGrantRequest(session, requestId, input.note);
    return jsonOk({ result });
  } catch (error) {
    return handleRouteError(error);
  }
}
