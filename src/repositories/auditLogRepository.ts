/**
 * What this file does:
 * Stores audit events for sensitive actions across the product.
 * What calls it:
 * All service modules after successful state changes.
 * What it calls:
 * Prisma auditLog.create().
 * One thing a junior engineer would likely get wrong:
 * Logging only on failures and forgetting that auditors mostly care about successful privileged actions.
 */
import type { DbClient } from "@/src/lib/db/transaction";

export const auditLogRepository = {
  async create(
    db: DbClient,
    input: {
      organizationId?: string | null;
      actorUserId: string;
      entityType: string;
      entityId: string;
      action: string;
      metadata?: Record<string, unknown>;
    },
  ) {
    return db.auditLog.create({
      data: input,
    });
  },
};

// ⚠️ SENIOR NOTE: Audit rows are only valuable if writes happen in the same transaction as the state change;
// otherwise you can end up proving that an action "happened" when the business write actually rolled back.
