/**
 * What this file does:
 * Owns certification review creation and item decision rules for active access grants.
 * What calls it:
 * app/api/review-cycles/route.ts and app/api/review-cycles/[cycleId]/items/[itemId]/decision/route.ts.
 * What it calls:
 * src/repositories/reviewCycleRepository.ts, src/repositories/accessRequestRepository.ts, and src/repositories/auditLogRepository.ts.
 * One thing a junior engineer would likely get wrong:
 * Closing or revoking access from the route layer without checking the current review-item state.
 */
import type { SessionContext } from "@/src/lib/auth/session";
import { prisma } from "@/src/lib/db/prisma";
import { prismaTransactionRunner, type TransactionRunner } from "@/src/lib/db/transaction";
import { HttpError } from "@/src/lib/http/errors";
import { accessRequestRepository } from "@/src/repositories/accessRequestRepository";
import { auditLogRepository } from "@/src/repositories/auditLogRepository";
import { reviewCycleRepository } from "@/src/repositories/reviewCycleRepository";

export interface ReviewCycleServiceDeps {
  runner: TransactionRunner;
  reviewCycleRepository: typeof reviewCycleRepository;
  accessRequestRepository: typeof accessRequestRepository;
  auditLogRepository: typeof auditLogRepository;
}

export function createReviewCycleService(deps: ReviewCycleServiceDeps) {
  return {
    async listReviewCycles(session: SessionContext) {
      if (!session.organizationId) {
        throw new HttpError(400, "Organization context required.");
      }

      return deps.reviewCycleRepository.listByOrganization(prisma, session.organizationId);
    },

    async createReviewCycle(session: SessionContext, input: { name: string }) {
      if (!session.organizationId) {
        throw new HttpError(400, "Organization context required.");
      }

      const activeGrants = await deps.accessRequestRepository.listActiveGrantsForOrganization(
        prisma,
        session.organizationId,
      );

      if (activeGrants.length === 0) {
        throw new HttpError(409, "Cannot open a review cycle with no active grants.");
      }

      return deps.runner.runInTransaction(async (db) => {
        const cycle = await deps.reviewCycleRepository.createCycle(db, {
          organizationId: session.organizationId!,
          name: input.name,
          status: "OPEN",
          createdByUserId: session.userId,
          openedAt: new Date(),
        });

        await deps.reviewCycleRepository.createItems(
          db,
          activeGrants.map((grant) => ({
            organizationId: session.organizationId!,
            reviewCycleId: cycle.id,
            accessGrantId: grant.id,
          })),
        );

        await deps.auditLogRepository.create(db, {
          organizationId: session.organizationId,
          actorUserId: session.userId,
          entityType: "ReviewCycle",
          entityId: cycle.id,
          action: "review-cycle.opened",
          metadata: {
            itemCount: activeGrants.length,
          },
        });

        const cycles = await deps.reviewCycleRepository.listByOrganization(db, session.organizationId!);
        return cycles.find((existingCycle) => existingCycle.id === cycle.id) ?? null;
      });
    },

    async decideItem(
      session: SessionContext,
      cycleId: string,
      itemId: string,
      input: { decision: "CERTIFIED" | "REVOKED"; note?: string },
    ) {
      if (!session.organizationId) {
        throw new HttpError(400, "Organization context required.");
      }

      return deps.runner.runInTransaction(async (db) => {
        const item = await deps.reviewCycleRepository.findReviewItem(
          db,
          session.organizationId!,
          cycleId,
          itemId,
        );

        if (!item) {
          throw new HttpError(404, "Review item not found.");
        }

        if (item.reviewCycle.status !== "OPEN") {
          throw new HttpError(409, "Only OPEN review cycles accept decisions.");
        }

        if (item.decision !== "PENDING") {
          throw new HttpError(409, `Review item already decided as ${item.decision}.`);
        }

        const updatedItem = await deps.reviewCycleRepository.decideItem(
          db,
          session.organizationId!,
          item.id,
          {
            decision: input.decision,
            note: input.note,
            decidedByUserId: session.userId,
            decidedAt: new Date(),
          },
        );

        if (input.decision === "REVOKED") {
          // Revocation is a real entitlement change, so it must happen in the same transaction as the review decision.
          await deps.accessRequestRepository.revokeGrant(
            db,
            session.organizationId!,
            item.accessGrant.id,
          );
        }

        await deps.auditLogRepository.create(db, {
          organizationId: session.organizationId,
          actorUserId: session.userId,
          entityType: "ReviewItem",
          entityId: item.id,
          action: `review-item.${input.decision.toLowerCase()}`,
          metadata: {
            cycleId,
            accessGrantId: item.accessGrant.id,
          },
        });

        return updatedItem;
      });
    },
  };
}

export const reviewCycleService = createReviewCycleService({
  runner: prismaTransactionRunner,
  reviewCycleRepository,
  accessRequestRepository,
  auditLogRepository,
});

// ⚠️ SENIOR NOTE: Certification flows often grow "bulk decide" endpoints later; if they bypass this single-item logic,
// they can skip the same transition checks and silently create inconsistent review histories.
