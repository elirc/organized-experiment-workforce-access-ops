/**
 * What this file does:
 * Renders certification review cycles and allows item-level certification or revocation.
 * What calls it:
 * app/dashboard/reviews/page.tsx.
 * What it calls:
 * src/hooks/useReviewCycles.ts.
 * One thing a junior engineer would likely get wrong:
 * Treating a revocation as just a UI label change instead of a state change that also updates the underlying grant.
 */
"use client";

import { useState } from "react";

import {
  useCreateReviewCycle,
  useDecideReviewItem,
  useReviewCycles,
} from "@/src/hooks/useReviewCycles";

export function ReviewCyclesPageClient() {
  const { data, isLoading, error } = useReviewCycles();
  const createCycle = useCreateReviewCycle();
  const decideItem = useDecideReviewItem();
  const [cycleName, setCycleName] = useState("Q2 Sensitive Access Review");

  async function handleCreateCycle() {
    await createCycle.mutateAsync({ name: cycleName });
  }

  async function handleDecision(cycleId: string, itemId: string, decision: "CERTIFIED" | "REVOKED") {
    const note =
      decision === "REVOKED"
        ? window.prompt("Why is this access being revoked?", "No longer required for role.") ?? ""
        : undefined;

    await decideItem.mutateAsync({
      cycleId,
      itemId,
      decision,
      note,
    });
  }

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-ink/10 bg-white p-6 shadow-panel">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl">Certification Cycles</h2>
            <p className="mt-2 text-sm text-ink/70">
              Opening a cycle snapshots every active grant into review items for formal certification.
            </p>
          </div>
          <div className="flex gap-3">
            <input
              className="rounded-full border border-ink/10 px-4 py-3"
              value={cycleName}
              onChange={(event) => setCycleName(event.target.value)}
            />
            <button
              className="rounded-full bg-moss px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
              disabled={createCycle.isPending}
              onClick={handleCreateCycle}
              type="button"
            >
              {createCycle.isPending ? "Opening..." : "Open Review"}
            </button>
          </div>
        </div>
      </section>

      <section className="space-y-5">
        {isLoading ? <p>Loading review cycles...</p> : null}
        {error ? <p className="text-red-700">{error.message}</p> : null}
        {createCycle.error ? <p className="text-red-700">{createCycle.error.message}</p> : null}
        {decideItem.error ? <p className="text-red-700">{decideItem.error.message}</p> : null}

        {data?.reviewCycles.map((cycle) => (
          <article key={cycle.id} className="rounded-3xl border border-ink/10 bg-white p-6 shadow-panel">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl">{cycle.name}</h3>
                <p className="text-sm text-ink/70">
                  {cycle.status} • {cycle.items.length} review items
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-4">
              {cycle.items.map((item) => (
                <div key={item.id} className="rounded-2xl border border-ink/10 bg-cloud/40 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">
                        {item.accessGrant.worker.legalName} • {item.accessGrant.bundle.name}
                      </p>
                      <p className="text-sm text-ink/65">{item.decision}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        className="rounded-full border border-moss px-4 py-2 text-sm font-semibold text-moss disabled:opacity-50"
                        disabled={item.decision !== "PENDING" || decideItem.isPending}
                        onClick={() => handleDecision(cycle.id, item.id, "CERTIFIED")}
                        type="button"
                      >
                        Certify
                      </button>
                      <button
                        className="rounded-full bg-ember px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                        disabled={item.decision !== "PENDING" || decideItem.isPending}
                        onClick={() => handleDecision(cycle.id, item.id, "REVOKED")}
                        type="button"
                      >
                        Revoke
                      </button>
                    </div>
                  </div>
                  {item.note ? <p className="mt-2 text-sm text-ink/75">{item.note}</p> : null}
                </div>
              ))}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}

// ⚠️ SENIOR NOTE: Using a prompt for revocation notes is intentionally simple for the learning app, but the backend validation still enforces that a note exists before revocation is accepted.
