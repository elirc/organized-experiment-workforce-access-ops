import { describe, expect, it, vi } from "vitest";

import { workerRepository } from "@/src/repositories/workerRepository";

describe("workerRepository.findById", () => {
  it("scopes worker lookup by organizationId", async () => {
    // This test matters because tenant scoping bugs are often one missing filter in an otherwise-correct query.
    // It catches the production bug where a guessed worker id exposes another customer organization's data.
    const findFirst = vi.fn().mockResolvedValue(null);

    await workerRepository.findById(
      {
        worker: { findFirst },
      } as never,
      "org-acme",
      "worker-123",
    );

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: "org-acme",
          id: "worker-123",
        }),
      }),
    );
  });
});
