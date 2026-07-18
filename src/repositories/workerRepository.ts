/**
 * What this file does:
 * Owns tenant-scoped queries for worker records.
 * What calls it:
 * src/services/workerService.ts and src/services/accessRequestService.ts.
 * What it calls:
 * Prisma worker queries through the db client passed in by the service layer.
 * One thing a junior engineer would likely get wrong:
 * Fetching a worker by id without the tenant filter, which turns an innocuous lookup into a cross-tenant data leak.
 */
import type { EmploymentType, OnboardingStatus, WorkerStatus } from "@prisma/client";

import type { DbClient } from "@/src/lib/db/transaction";

export interface CreateWorkerRecordInput {
  organizationId: string;
  legalName: string;
  email: string;
  countryCode: string;
  employmentType: EmploymentType;
  hireDate: Date;
  managerUserId?: string;
  createdByUserId: string;
  workerStatus: WorkerStatus;
  onboardingStatus: OnboardingStatus;
}

export const workerRepository = {
  async listByOrganization(
    db: DbClient,
    organizationId: string,
    filters?: { status?: string; countryCode?: string },
  ) {
    return db.worker.findMany({
      where: {
        // Tenant filter stays in the repository so every caller gets the same isolation rule.
        organizationId,
        ...(filters?.status ? { workerStatus: filters.status as WorkerStatus } : {}),
        ...(filters?.countryCode ? { countryCode: filters.countryCode } : {}),
      },
      include: {
        contracts: {
          where: { status: "ACTIVE" },
          take: 1,
        },
        complianceTasks: true,
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async findById(db: DbClient, organizationId: string, workerId: string) {
    return db.worker.findFirst({
      where: {
        // Tenant scoping here prevents "guessable id" lookups across organizations.
        organizationId,
        id: workerId,
      },
      include: {
        contracts: true,
        complianceTasks: true,
      },
    });
  },

  async create(db: DbClient, input: CreateWorkerRecordInput) {
    return db.worker.create({
      data: input,
    });
  },
};

// ⚠️ SENIOR NOTE: If someone later adds a shared "getWorkerById" helper without organizationId,
// they can silently bypass isolation everywhere that helper is reused.
