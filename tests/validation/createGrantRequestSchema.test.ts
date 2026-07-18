import { describe, expect, it } from "vitest";

import { createGrantRequestSchema } from "@/src/lib/validation/grantRequestSchemas";

describe("createGrantRequestSchema", () => {
  it("rejects a temporary request that omits durationDays", () => {
    // This test matters because temporary-grant expiry depends on durationDays being explicit at the boundary.
    // It catches the production bug where "temporary" grants accidentally become indefinite.
    const result = createGrantRequestSchema.safeParse({
      requestedBundleId: "bundle-payroll-admin",
      requestType: "TEMPORARY",
      justification: "Payroll lead needs elevated access during month-end close.",
    });

    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors.durationDays).toContain(
      "Temporary grants must include durationDays.",
    );
  });
});
