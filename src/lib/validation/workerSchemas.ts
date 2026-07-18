/**
 * What this file does:
 * Defines the validated input shapes for worker creation and worker list filtering.
 * What calls it:
 * app/api/workers/route.ts and tests that verify the request boundary.
 * What it calls:
 * zod for parsing and refinements.
 * One thing a junior engineer would likely get wrong:
 * Validating only field presence and forgetting cross-field rules like salary positivity and ISO date parsing.
 */
import { z } from "zod";

export const listWorkersQuerySchema = z.object({
  status: z.enum(["DRAFT", "ACTIVE", "LEAVE_OF_ABSENCE", "TERMINATED"]).optional(),
  countryCode: z.string().trim().min(2).max(2).optional(),
});

export const createWorkerSchema = z.object({
  legalName: z.string().trim().min(3).max(120),
  email: z.string().trim().email(),
  countryCode: z.string().trim().length(2),
  employmentType: z.enum(["EMPLOYEE", "CONTRACTOR"]),
  hireDate: z.string().datetime(),
  annualSalaryUsd: z.number().int().positive(),
  currency: z.string().trim().min(3).max(3),
  managerUserId: z.string().trim().min(3).optional(),
});

export type CreateWorkerInput = z.infer<typeof createWorkerSchema>;
