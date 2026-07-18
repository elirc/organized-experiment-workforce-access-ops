/**
 * What this file does:
 * Defines the validated inputs for certification review creation and decisions.
 * What calls it:
 * app/api/review-cycles/route.ts and app/api/review-cycles/[cycleId]/items/[itemId]/decision/route.ts.
 * What it calls:
 * zod parsing and small decision-level constraints.
 * One thing a junior engineer would likely get wrong:
 * Letting revocation notes be optional, which makes a future audit trail much less useful.
 */
import { z } from "zod";

export const createReviewCycleSchema = z.object({
  name: z.string().trim().min(5).max(120),
});

export const reviewDecisionSchema = z
  .object({
    decision: z.enum(["CERTIFIED", "REVOKED"]),
    note: z.string().trim().max(250).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.decision === "REVOKED" && !value.note) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["note"],
        message: "Revocations require a note.",
      });
    }
  });
