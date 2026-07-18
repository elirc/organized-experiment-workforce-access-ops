/**
 * What this file does:
 * Defines the input boundary for access-request creation and approval actions.
 * What calls it:
 * app/api/workers/[workerId]/grant-requests/route.ts and app/api/grant-requests/[requestId]/approve/route.ts.
 * What it calls:
 * zod for schema parsing and a refinement that keeps temporary grants explicit.
 * One thing a junior engineer would likely get wrong:
 * Accepting durationDays on every request type, which creates ambiguous expiration behavior in downstream services.
 */
import { z } from "zod";

export const createGrantRequestSchema = z
  .object({
    requestedBundleId: z.string().trim().min(3),
    requestType: z.enum(["PERMANENT", "TEMPORARY"]),
    justification: z.string().trim().min(20).max(500),
    durationDays: z.number().int().positive().max(90).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.requestType === "TEMPORARY" && !value.durationDays) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["durationDays"],
        message: "Temporary grants must include durationDays.",
      });
    }

    if (value.requestType === "PERMANENT" && value.durationDays) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["durationDays"],
        message: "Permanent grants cannot include durationDays.",
      });
    }
  });

export const approveGrantRequestSchema = z.object({
  note: z.string().trim().max(250).optional(),
});

export type CreateGrantRequestInput = z.infer<typeof createGrantRequestSchema>;
