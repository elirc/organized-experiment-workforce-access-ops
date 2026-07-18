/**
 * What this file does:
 * Creates the shared Prisma client used by repositories and services.
 * What calls it:
 * Repository modules like src/repositories/workerRepository.ts and src/repositories/accessRequestRepository.ts.
 * What it calls:
 * The PrismaClient constructor from @prisma/client.
 * One thing a junior engineer would likely get wrong:
 * Instantiating a new Prisma client inside every request handler, which leaks connections under load.
 */
import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var __workforceAccessPrisma__: PrismaClient | undefined;
}

export const prisma =
  global.__workforceAccessPrisma__ ??
  new PrismaClient({
    log: ["warn", "error"],
  });

if (process.env.NODE_ENV !== "production") {
  global.__workforceAccessPrisma__ = prisma;
}

// ⚠️ SENIOR NOTE: In serverless environments you may still need a pooled connection strategy;
// reusing the client in-process solves local hot-reload churn, not every production topology.
