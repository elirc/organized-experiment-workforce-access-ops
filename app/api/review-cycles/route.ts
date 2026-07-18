/**
 * What this file does:
 * Lists review cycles and opens a new certification cycle from active grants.
 * What calls it:
 * src/hooks/useReviewCycles.ts.
 * What it calls:
 * Session/permission guards, review schemas, and src/services/reviewCycleService.ts.
 * One thing a junior engineer would likely get wrong:
 * Letting the client define the review item set instead of deriving it on the server from active grants.
 */
import { permissions } from "@/src/lib/permissions/permissions";
import { requirePermission } from "@/src/lib/guards/require-permission";
import { requireSession } from "@/src/lib/guards/require-session";
import { handleRouteError, jsonCreated, jsonOk, parseJson } from "@/src/lib/http/route";
import { createReviewCycleSchema } from "@/src/lib/validation/reviewSchemas";
import { reviewCycleService } from "@/src/services/reviewCycleService";

export async function GET(request: Request) {
  try {
    const session = requireSession(request);
    requirePermission(session, permissions.reviewCyclesManage);

    const reviewCycles = await reviewCycleService.listReviewCycles(session);
    return jsonOk({ reviewCycles });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = requireSession(request);
    requirePermission(session, permissions.reviewCyclesManage);

    const input = createReviewCycleSchema.parse(await parseJson(request));
    const reviewCycle = await reviewCycleService.createReviewCycle(session, input);
    return jsonCreated({ reviewCycle });
  } catch (error) {
    return handleRouteError(error);
  }
}
