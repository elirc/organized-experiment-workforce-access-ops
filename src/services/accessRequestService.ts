/**
 * What this file does:
 * Owns access-request submission, approval, provisioning, and temporary-grant expiry rules.
 * What calls it:
 * app/api/workers/[workerId]/grant-requests/route.ts, app/api/grant-requests/route.ts, app/api/grant-requests/[requestId]/approve/route.ts, and the grant expiry job.
 * What it calls:
 * src/repositories/accessRequestRepository.ts, src/repositories/workerRepository.ts, and src/repositories/auditLogRepository.ts.
 * One thing a junior engineer would likely get wrong:
 * Treating "approved" and "provisioned" as the same thing without modeling the transition that actually creates the grant row.
 */
import type { AccessGrantRequest, GrantRequestStatus } from "@prisma/client";

import type { SessionContext } from "@/src/lib/auth/session";
import { prisma } from "@/src/lib/db/prisma";
import { prismaTransactionRunner, type TransactionRunner } from "@/src/lib/db/transaction";
import { HttpError } from "@/src/lib/http/errors";
import type { CreateGrantRequestInput } from "@/src/lib/validation/grantRequestSchemas";
import { accessRequestRepository } from "@/src/repositories/accessRequestRepository";
import { auditLogRepository } from "@/src/repositories/auditLogRepository";
import { workerRepository } from "@/src/repositories/workerRepository";

export function assertRequestApprovable(request: Pick<AccessGrantRequest, "status">) {
  if (request.status !== "SUBMITTED") {
    throw new HttpError(409, `Only SUBMITTED requests can be approved. Current status: ${request.status}`);
  }
}

export interface AccessRequestServiceDeps {
  runner: TransactionRunner;
  accessRequestRepository: typeof accessRequestRepository;
  workerRepository: typeof workerRepository;
  auditLogRepository: typeof auditLogRepository;
}

export function createAccessRequestService(deps: AccessRequestServiceDeps) {
  return {
    async listGrantRequests(session: SessionContext) {
      if (!session.organizationId) {
        throw new HttpError(400, "Organization context required.");
      }

      return deps.accessRequestRepository.listGrantRequests(prisma, session.organizationId);
    },

    async createGrantRequest(session: SessionContext, workerId: string, input: CreateGrantRequestInput) {
      if (!session.organizationId) {
        throw new HttpError(400, "Organization context required.");
      }

      const worker = await deps.workerRepository.findById(prisma, session.organizationId, workerId);
      if (!worker) {
        throw new HttpError(404, "Worker not found.");
      }

      if (worker.workerStatus !== "ACTIVE") {
        throw new HttpError(409, "Access can only be requested for ACTIVE workers.");
      }

      const bundle = await deps.accessRequestRepository.getBundleById(
        prisma,
        session.organizationId,
        input.requestedBundleId,
      );
      if (!bundle) {
        throw new HttpError(404, "Access bundle not found.");
      }

      const expiresAt =
        input.requestType === "TEMPORARY" && input.durationDays
          ? new Date(Date.now() + input.durationDays * 86400000)
          : undefined;

      return deps.runner.runInTransaction(async (db) => {
        const request = await deps.accessRequestRepository.createGrantRequest(db, {
          organizationId: session.organizationId!,
          workerId,
          requestedBundleId: input.requestedBundleId,
          requestedByUserId: session.userId,
          justification: input.justification,
          requestType: input.requestType,
          durationDays: input.durationDays,
          status: "SUBMITTED",
          submittedAt: new Date(),
          expiresAt,
        });

        await deps.auditLogRepository.create(db, {
          organizationId: session.organizationId,
          actorUserId: session.userId,
          entityType: "AccessGrantRequest",
          entityId: request.id,
          action: "grant-request.submitted",
          metadata: {
            workerId,
            bundleId: input.requestedBundleId,
            requestType: input.requestType,
          },
        });

        return request;
      });
    },

    async approveGrantRequest(session: SessionContext, requestId: string, note?: string) {
      if (!session.organizationId) {
        throw new HttpError(400, "Organization context required.");
      }

      return deps.runner.runInTransaction(async (db) => {
        const request = await deps.accessRequestRepository.findGrantRequestById(
          db,
          session.organizationId!,
          requestId,
        );

        if (!request) {
          throw new HttpError(404, "Grant request not found.");
        }

        assertRequestApprovable(request);

        const expiresAt =
          request.requestType === "TEMPORARY" && request.durationDays
            ? new Date(Date.now() + request.durationDays * 86400000)
            : undefined;

        await deps.accessRequestRepository.updateGrantRequestApproval(
          db,
          session.organizationId!,
          request.id,
          {
            status: "APPROVED",
            reviewerUserId: session.userId,
            approvedAt: new Date(),
            expiresAt,
          },
        );

        // We create the grant in the same transaction as the approval update so provisioning is atomic.
        const grant = await deps.accessRequestRepository.createAccessGrant(db, {
          organizationId: session.organizationId!,
          workerId: request.workerId,
          bundleId: request.requestedBundleId,
          grantedByUserId: session.userId,
          sourceRequestId: request.id,
          startsAt: new Date(),
          expiresAt,
        });

        await deps.accessRequestRepository.markGrantRequestProvisioned(
          db,
          session.organizationId!,
          request.id,
        );

        await deps.auditLogRepository.create(db, {
          organizationId: session.organizationId,
          actorUserId: session.userId,
          entityType: "AccessGrant",
          entityId: grant.id,
          action: "grant.provisioned",
          metadata: {
            requestId: request.id,
            workerId: request.workerId,
            note,
          },
        });

        return {
          requestId: request.id,
          grantId: grant.id,
          status: "PROVISIONED" as GrantRequestStatus,
        };
      });
    },

    async expireTemporaryGrants(actorUserId: string, asOf: Date = new Date()) {
      const expiringGrants = await deps.accessRequestRepository.listExpiringActiveGrants(prisma, asOf);

      const results: Array<{ grantId: string; organizationId: string }> = [];
      for (const grant of expiringGrants) {
        await deps.runner.runInTransaction(async (db) => {
          await deps.accessRequestRepository.expireGrant(db, grant.organizationId, grant.id);
          await deps.auditLogRepository.create(db, {
            organizationId: grant.organizationId,
            actorUserId,
            entityType: "AccessGrant",
            entityId: grant.id,
            action: "grant.expired",
            metadata: {
              workerId: grant.workerId,
              bundleId: grant.bundleId,
            },
          });
        });

        results.push({
          grantId: grant.id,
          organizationId: grant.organizationId,
        });
      }

      return {
        expiredCount: results.length,
        grants: results,
      };
    },
  };
}

export const accessRequestService = createAccessRequestService({
  runner: prismaTransactionRunner,
  accessRequestRepository,
  workerRepository,
  auditLogRepository,
});

// ⚠️ SENIOR NOTE: If approval and grant creation are split across separate commits or workers,
// you can strand requests in APPROVED without the actual entitlement ever being granted.
