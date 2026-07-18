/**
 * What this file does:
 * Records a reviewer certification or revocation for one review item.
 * What calls it:
 * src/hooks/useReviewCycles.ts.
 * What it calls:
 * Session/permission guards, reviewDecisionSchema, and src/services/reviewCycleService.ts.
 * One thing a junior engineer would likely get wrong:
 * Accepting repeated decisions on the same item and erasing the original reviewer action.
 */
import { permissions } from "@/src/lib/permissions/permissions";
import { requirePermission } from "@/src/lib/guards/require-permission";
import { requireSession } from "@/src/lib/guards/require-session";
import { handleRouteError, jsonOk, parseJson } from "@/src/lib/http/route";
import { reviewDecisionSchema } from "@/src/lib/validation/reviewSchemas";
import { reviewCycleService } from "@/src/services/reviewCycleService";

export async function POST(
  request: Request,
  context: { params: Promise<{ cycleId: string; itemId: string }> },
) {
  try {
    const session = requireSession(request);
    requirePermission(session, permissions.reviewItemsDecide);

    const { cycleId, itemId } = await context.params;
    const input = reviewDecisionSchema.parse(await parseJson(request));
    const reviewItem = await reviewCycleService.decideItem(session, cycleId, itemId, input);
    return jsonOk({ reviewItem });
  } catch (error) {
    return handleRouteError(error);
  }
}
