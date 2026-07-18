import { describe, expect, it, vi } from "vitest";

import { createAccessRequestService } from "@/src/services/accessRequestService";

describe("accessRequestService.approveGrantRequest", () => {
  it("rejects approving a request that is already rejected", async () => {
    // This test matters because state transitions are where enterprise CRUD apps quietly go wrong.
    // It catches the production bug where stale approval actions resurrect already-rejected requests.
    const service = createAccessRequestService({
      runner: {
        runInTransaction: async (work) =>
          work({} as never),
      },
      accessRequestRepository: {
        listGrantRequests: vi.fn(),
        getBundleById: vi.fn(),
        createGrantRequest: vi.fn(),
        findGrantRequestById: vi.fn().mockResolvedValue({
          id: "req-1",
          workerId: "worker-1",
          requestedBundleId: "bundle-1",
          durationDays: null,
          requestType: "PERMANENT",
          status: "REJECTED",
        }),
        updateGrantRequestApproval: vi.fn(),
        createAccessGrant: vi.fn(),
        markGrantRequestProvisioned: vi.fn(),
        listExpiringActiveGrants: vi.fn(),
        expireGrant: vi.fn(),
        listActiveGrantsForOrganization: vi.fn(),
        revokeGrant: vi.fn(),
        listBundles: vi.fn(),
      },
      workerRepository: {
        listByOrganization: vi.fn(),
        findById: vi.fn(),
        create: vi.fn(),
      },
      auditLogRepository: {
        create: vi.fn(),
      },
    });

    await expect(
      service.approveGrantRequest(
        {
          userId: "user-security-acme",
          organizationId: "org-acme",
          organizationSlug: "acme-global",
          email: "security@acme.example",
          name: "Sana Security",
          role: "SECURITY_REVIEWER",
        },
        "req-1",
        "Attempted stale approval",
      ),
    ).rejects.toMatchObject({
      status: 409,
      message: "Only SUBMITTED requests can be approved. Current status: REJECTED",
    });
  });
});
