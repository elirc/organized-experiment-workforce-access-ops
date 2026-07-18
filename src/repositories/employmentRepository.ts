/**
 * What this file does:
 * Persists employment contracts and compliance tasks that belong to a worker.
 * What calls it:
 * src/services/workerService.ts.
 * What it calls:
 * Prisma create and createMany operations.
 * One thing a junior engineer would likely get wrong:
 * Creating the worker in one request and the contract/tasks in another, leaving partially onboarded records after failures.
 */
import type { ContractStatus } from "@prisma/client";

import type { DbClient } from "@/src/lib/db/transaction";

export const employmentRepository = {
  async createContract(
    db: DbClient,
    input: {
      organizationId: string;
      workerId: string;
      countryCode: string;
      annualSalaryUsd: number;
      currency: string;
      startDate: Date;
      status: ContractStatus;
    },
  ) {
    return db.employmentContract.create({
      data: input,
    });
  },

  async createComplianceTasks(
    db: DbClient,
    tasks: Array<{
      organizationId: string;
      workerId: string;
      taskType: "ID_VERIFICATION" | "RIGHT_TO_WORK" | "PAYROLL_SETUP" | "SECURITY_TRAINING";
      dueDate: Date;
    }>,
  ) {
    return db.complianceTask.createMany({
      data: tasks,
    });
  },
};

// ⚠️ SENIOR NOTE: Compliance task templates look simple until country-specific rules diverge;
// once that happens, this repository will need inputs from a policy engine rather than fixed defaults.
