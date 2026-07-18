/**
 * What this file does:
 * Exposes an internal trigger for the temporary-grant expiry workflow.
 * What calls it:
 * An internal scheduler or manual platform-ops invocation.
 * What it calls:
 * Session/permission guards and src/jobs/expireTemporaryGrantsJob.ts.
 * One thing a junior engineer would likely get wrong:
 * Leaving this route publicly callable without a stronger permission gate than normal tenant traffic.
 */
import { permissions } from "@/src/lib/permissions/permissions";
import { requirePermission } from "@/src/lib/guards/require-permission";
import { requireSession } from "@/src/lib/guards/require-session";
import { handleRouteError, jsonOk } from "@/src/lib/http/route";
import { expireTemporaryGrantsJob } from "@/src/jobs/expireTemporaryGrantsJob";

export async function POST(request: Request) {
  try {
    const session = requireSession(request);
    requirePermission(session, permissions.internalJobsRun);

    const result = await expireTemporaryGrantsJob(session.userId);
    return jsonOk({ result });
  } catch (error) {
    return handleRouteError(error);
  }
}
