/**
 * What this file does:
 * Owns tenant-scoped persistence for certification review cycles and review items.
 * What calls it:
 * src/services/reviewCycleService.ts.
 * What it calls:
 * Prisma reviewCycle and reviewItem queries.
 * One thing a junior engineer would likely get wrong:
 * Building review items from grants in React instead of server-side, which makes the review snapshot non-deterministic.
 */
import type { DbClient } from "@/src/lib/db/transaction";

export const reviewCycleRepository = {
  async listByOrganization(db: DbClient, organizationId: string) {
    return db.reviewCycle.findMany({
      where: {
        organizationId,
      },
      include: {
        items: {
          include: {
            accessGrant: {
              include: {
                worker: true,
                bundle: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async createCycle(
    db: DbClient,
    input: {
      organizationId: string;
      name: string;
      status: "OPEN";
      createdByUserId: string;
      openedAt: Date;
    },
  ) {
    return db.reviewCycle.create({
      data: input,
    });
  },

  async createItems(
    db: DbClient,
    items: Array<{
      organizationId: string;
      reviewCycleId: string;
      accessGrantId: string;
    }>,
  ) {
    return db.reviewItem.createMany({
      data: items,
    });
  },

  async findReviewItem(db: DbClient, organizationId: string, cycleId: string, itemId: string) {
    return db.reviewItem.findFirst({
      where: {
        organizationId,
        reviewCycleId: cycleId,
        id: itemId,
      },
      include: {
        reviewCycle: true,
        accessGrant: {
          include: {
            worker: true,
            bundle: true,
          },
        },
      },
    });
  },

  async decideItem(
    db: DbClient,
    organizationId: string,
    itemId: string,
    input: {
      decision: "CERTIFIED" | "REVOKED";
      note?: string;
      decidedByUserId: string;
      decidedAt: Date;
    },
  ) {
    return db.reviewItem.update({
      where: {
        // The tenant check already happened in findReviewItem(); update() can only use the unique id.
        id: itemId,
      },
      data: input,
    });
  },
};

// ⚠️ SENIOR NOTE: Reviews are point-in-time controls. If you generate items lazily after the cycle opens,
// the reviewer is no longer certifying a stable snapshot of access.
