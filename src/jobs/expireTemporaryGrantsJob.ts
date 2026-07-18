/**
 * What this file does:
 * Runs the background-style workflow that expires temporary grants once their end date passes.
 * What calls it:
 * app/api/internal/jobs/expire-grants/route.ts.
 * What it calls:
 * src/services/accessRequestService.ts.
 * One thing a junior engineer would likely get wrong:
 * Reimplementing the expiry rules here instead of delegating back to the same service that owns grant state transitions.
 */
import { accessRequestService } from "@/src/services/accessRequestService";

export async function expireTemporaryGrantsJob(actorUserId: string) {
  return accessRequestService.expireTemporaryGrants(actorUserId, new Date());
}

// ⚠️ SENIOR NOTE: Background jobs should call the same domain service as interactive routes;
// duplicated business logic between jobs and APIs is a common source of policy drift.
