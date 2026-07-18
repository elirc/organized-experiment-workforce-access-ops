/**
 * What this file does:
 * Renders the access-request review queue and approval action.
 * What calls it:
 * app/dashboard/access-requests/page.tsx.
 * What it calls:
 * src/hooks/useGrantRequests.ts.
 * One thing a junior engineer would likely get wrong:
 * Disabling the approval button only in the UI instead of still enforcing transition rules in the backend service.
 */
"use client";

import { useApproveGrantRequest, useGrantRequests } from "@/src/hooks/useGrantRequests";

export function AccessRequestsPageClient() {
  const { data, isLoading, error } = useGrantRequests();
  const approveRequest = useApproveGrantRequest();

  async function handleApprove(requestId: string) {
    await approveRequest.mutateAsync({
      requestId,
      note: "Approved from the review queue.",
    });
  }

  return (
    <section className="rounded-3xl border border-ink/10 bg-white p-6 shadow-panel">
      <h2 className="font-display text-2xl">Access Review Queue</h2>
      <p className="mt-2 text-sm text-ink/70">
        Submitted requests are approved here, then provisioned into real access grants inside one transaction.
      </p>

      <div className="mt-6 space-y-4">
        {isLoading ? <p>Loading access requests...</p> : null}
        {error ? <p className="text-red-700">{error.message}</p> : null}
        {approveRequest.error ? <p className="text-red-700">{approveRequest.error.message}</p> : null}

        {data?.grantRequests.map((request) => (
          <article key={request.id} className="rounded-2xl border border-ink/10 bg-cloud/40 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">
                  {request.worker.legalName} → {request.requestedBundle.name}
                </h3>
                <p className="text-sm text-ink/70">
                  Requested by {request.requestedBy.name} • {request.requestType}
                  {request.durationDays ? ` • ${request.durationDays} days` : ""}
                </p>
              </div>
              <span className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white">
                {request.status}
              </span>
            </div>
            <p className="mt-3 text-sm text-ink/80">{request.justification}</p>
            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-sm text-ink/60">Sensitivity: {request.requestedBundle.sensitivity}</p>
              <button
                className="rounded-full bg-ember px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                disabled={request.status !== "SUBMITTED" || approveRequest.isPending}
                onClick={() => handleApprove(request.id)}
                type="button"
              >
                Approve
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

// ⚠️ SENIOR NOTE: Button state is a convenience, not a security boundary; the service still has to reject stale or already-decided requests.
