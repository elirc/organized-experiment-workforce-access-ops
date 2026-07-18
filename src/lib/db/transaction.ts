/**
 * What this file does:
 * Defines the transaction boundary abstraction so services can be tested without a real database.
 * What calls it:
 * Service modules such as src/services/workerService.ts and src/services/accessRequestService.ts.
 * What it calls:
 * prisma.$transaction from src/lib/db/prisma.ts in the default runner.
 * One thing a junior engineer would likely get wrong:
 * Hard-coding Prisma transaction calls inside business logic, which makes state-transition tests much harder to write.
 */
import type { Prisma, PrismaClient } from "@prisma/client";

import { prisma } from "@/src/lib/db/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

export interface TransactionRunner {
  runInTransaction<T>(work: (db: DbClient) => Promise<T>): Promise<T>;
}

export const prismaTransactionRunner: TransactionRunner = {
  async runInTransaction<T>(work: (db: DbClient) => Promise<T>) {
    return prisma.$transaction(async (tx) => work(tx));
  },
};
