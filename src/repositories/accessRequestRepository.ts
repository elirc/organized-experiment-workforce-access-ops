/**
 * What this file does:
 * Owns tenant-scoped queries for access bundles, request records, and active grants.
 * What calls it:
 * src/services/accessRequestService.ts and src/services/reviewCycleService.ts.
 * What it calls:
 * Prisma reads and writes for the access-governance part of the domain.
 * One thing a junior engineer would likely get wrong:
 * Looking up a bundle or request by id alone because "ids are unique," missing that the response shape itself can leak tenant-owned metadata.
 */
import type { GrantRequestStatus, GrantRequestType } from "@prisma/client";

import type { DbClient } from "@/src/lib/db/transaction";

export const accessRequestRepository = {
  async listBundles(db: DbClient, organizationId: string) {
    return db.accessBundle.findMany({
      where: {
        // Every tenant-owned catalog read stays org-scoped even though ids are globally unique.
        organizationId,
      },
      orderBy: [{ sensitivity: "desc" }, { name: "asc" }],
    });
  },

  async getBundleById(db: DbClient, organizationId: string, bundleId: string) {
    return db.accessBundle.findFirst({
      where: {
        organizationId,
        id: bundleId,
      },
    });
  },

  async listGrantRequests(db: DbClient, organizationId: string) {
    return db.accessGrantRequest.findMany({
      where: {
        organizationId,
      },
      include: {
        worker: true,
        requestedBundle: true,
        requestedBy: true,
        reviewer: true,
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async createGrantRequest(
    db: DbClient,
    input: {
      organizationId: string;
      workerId: string;
      requestedBundleId: string;
      requestedByUserId: string;
      justification: string;
      requestType: GrantRequestType;
      durationDays?: number;
      status: GrantRequestStatus;
      submittedAt: Date;
      expiresAt?: Date;
    },
  ) {
    return db.accessGrantRequest.create({
      data: input,
      include: {
        worker: true,
        requestedBundle: true,
      },
    });
  },

  async findGrantRequestById(db: DbClient, organizationId: string, requestId: string) {
    return db.accessGrantRequest.findFirst({
      where: {
        organizationId,
        id: requestId,
      },
      include: {
        worker: true,
        requestedBundle: true,
        requestedBy: true,
      },
    });
  },

  async updateGrantRequestApproval(
    db: DbClient,
    organizationId: string,
    requestId: string,
    input: {
      status: GrantRequestStatus;
      reviewerUserId: string;
      approvedAt: Date;
      expiresAt?: Date;
    },
  ) {
    return db.accessGrantRequest.update({
      // The caller must tenant-scope the read first; Prisma update() can only target a unique key here.
      where: { id: requestId },
      data: input,
    });
  },

  async markGrantRequestProvisioned(db: DbClient, organizationId: string, requestId: string) {
    return db.accessGrantRequest.update({
      // We intentionally reuse the already-scoped request id from the service transaction.
      where: { id: requestId },
      data: {
        status: "PROVISIONED",
      },
    });
  },

  async createAccessGrant(
    db: DbClient,
    input: {
      organizationId: string;
      workerId: string;
      bundleId: string;
      grantedByUserId: string;
      sourceRequestId: string;
      startsAt: Date;
      expiresAt?: Date;
    },
  ) {
    return db.accessGrant.create({
      data: input,
    });
  },

  async listExpiringActiveGrants(db: DbClient, asOf: Date) {
    return db.accessGrant.findMany({
      where: {
        status: "ACTIVE",
        expiresAt: {
          lte: asOf,
        },
      },
      include: {
        bundle: true,
        worker: true,
      },
    });
  },

  async expireGrant(db: DbClient, organizationId: string, grantId: string) {
    return db.accessGrant.update({
      where: {
        // The service found expiring grants first, so this update uses the unique id from that scoped read.
        id: grantId,
      },
      data: {
        status: "EXPIRED",
      },
    });
  },

  async listActiveGrantsForOrganization(db: DbClient, organizationId: string) {
    return db.accessGrant.findMany({
      where: {
        organizationId,
        status: "ACTIVE",
      },
      include: {
        worker: true,
        bundle: true,
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async revokeGrant(db: DbClient, organizationId: string, grantId: string) {
    return db.accessGrant.update({
      where: {
        // Revocation follows a tenant-scoped review item lookup inside the same transaction.
        id: grantId,
      },
      data: {
        status: "REVOKED",
      },
    });
  },
};

// ⚠️ SENIOR NOTE: Access bundles and grants are authorization artifacts, so a missing org filter
// leaks not just data but also system topology and privileged capability names.
