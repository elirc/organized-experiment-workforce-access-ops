import { describe, expect, it } from "vitest";

import { HttpError } from "@/src/lib/http/errors";
import { requirePermission } from "@/src/lib/guards/require-permission";
import { permissions } from "@/src/lib/permissions/permissions";

describe("requirePermission", () => {
  it("rejects an HR manager attempting to approve a grant request", () => {
    // This test matters because route-level button states are not a real security boundary.
    // It catches the production bug where a low-privilege actor can still call the API directly.
    const hrSession = {
      userId: "user-hr-acme",
      organizationId: "org-acme",
      organizationSlug: "acme-global",
      email: "hr@acme.example",
      name: "Harper HR",
      role: "HR_MANAGER" as const,
    };

    expect(() => requirePermission(hrSession, permissions.grantRequestsApprove)).toThrow(HttpError);
    expect(() => requirePermission(hrSession, permissions.grantRequestsApprove)).toThrow(
      "Missing permission: grant-requests:approve",
    );
  });
});
