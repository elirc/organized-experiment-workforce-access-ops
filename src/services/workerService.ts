/**
 * What this file does:
 * Orchestrates worker onboarding writes across workers, contracts, compliance tasks, and audit logs.
 * What calls it:
 * app/api/workers/route.ts.
 * What it calls:
 * src/repositories/workerRepository.ts, src/repositories/employmentRepository.ts, and src/repositories/auditLogRepository.ts.
 * One thing a junior engineer would likely get wrong:
 * Putting the "create worker + contract + compliance defaults" flow straight in the route handler and losing transaction safety.
 */
import type { SessionContext } from "@/src/lib/auth/session";
import { prisma } from "@/src/lib/db/prisma";
import { prismaTransactionRunner, type TransactionRunner } from "@/src/lib/db/transaction";
import { HttpError } from "@/src/lib/http/errors";
import type { CreateWorkerInput } from "@/src/lib/validation/workerSchemas";
import { auditLogRepository } from "@/src/repositories/auditLogRepository";
import { employmentRepository } from "@/src/repositories/employmentRepository";
import { workerRepository } from "@/src/repositories/workerRepository";

function buildComplianceDueDates(hireDate: Date) {
  return [
    { taskType: "ID_VERIFICATION" as const, dueDate: new Date(hireDate.getTime() + 2 * 86400000) },
    { taskType: "RIGHT_TO_WORK" as const, dueDate: new Date(hireDate.getTime() + 4 * 86400000) },
    { taskType: "PAYROLL_SETUP" as const, dueDate: new Date(hireDate.getTime() + 7 * 86400000) },
    { taskType: "SECURITY_TRAINING" as const, dueDate: new Date(hireDate.getTime() + 14 * 86400000) },
  ];
}

export interface WorkerServiceDeps {
  runner: TransactionRunner;
  workerRepository: typeof workerRepository;
  employmentRepository: typeof employmentRepository;
  auditLogRepository: typeof auditLogRepository;
}

export function createWorkerService(deps: WorkerServiceDeps) {
  return {
    async listWorkers(session: SessionContext, filters?: { status?: string; countryCode?: string }) {
      if (!session.organizationId) {
        throw new HttpError(400, "Organization context required.");
      }

      return deps.workerRepository.listByOrganization(prisma, session.organizationId, filters);
    },

    async createWorker(session: SessionContext, input: CreateWorkerInput) {
      if (!session.organizationId) {
        throw new HttpError(400, "Organization context required.");
      }

      const hireDate = new Date(input.hireDate);
      if (Number.isNaN(hireDate.getTime())) {
        throw new HttpError(422, "Invalid hireDate.");
      }

      return deps.runner.runInTransaction(async (db) => {
        const worker = await deps.workerRepository.create(db, {
          organizationId: session.organizationId!,
          legalName: input.legalName,
          email: input.email,
          countryCode: input.countryCode,
          employmentType: input.employmentType,
          hireDate,
          managerUserId: input.managerUserId,
          createdByUserId: session.userId,
          workerStatus: "ACTIVE",
          onboardingStatus: "IN_PROGRESS",
        });

        await deps.employmentRepository.createContract(db, {
          organizationId: session.organizationId!,
          workerId: worker.id,
          countryCode: input.countryCode,
          annualSalaryUsd: input.annualSalaryUsd,
          currency: input.currency,
          startDate: hireDate,
          status: "ACTIVE",
        });

        await deps.employmentRepository.createComplianceTasks(
          db,
          buildComplianceDueDates(hireDate).map((task) => ({
            organizationId: session.organizationId!,
            workerId: worker.id,
            ...task,
          })),
        );

        await deps.auditLogRepository.create(db, {
          organizationId: session.organizationId,
          actorUserId: session.userId,
          entityType: "Worker",
          entityId: worker.id,
          action: "worker.created",
          metadata: {
            employmentType: input.employmentType,
            countryCode: input.countryCode,
          },
        });

        return deps.workerRepository.findById(db, session.organizationId!, worker.id);
      });
    },
  };
}

export const workerService = createWorkerService({
  runner: prismaTransactionRunner,
  workerRepository,
  employmentRepository,
  auditLogRepository,
});

// ⚠️ SENIOR NOTE: Worker onboarding is a multi-record invariant. If any write escapes this transaction,
// the org can see "active" workers that are missing payroll or compliance setup.
