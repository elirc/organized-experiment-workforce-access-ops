/**
 * What this file does:
 * Exposes query and mutation hooks for access-request review.
 * What calls it:
 * src/components/access-requests-page-client.tsx.
 * What it calls:
 * src/lib/http/api-client.ts and the /api/grant-requests routes.
 * One thing a junior engineer would likely get wrong:
 * Performing an optimistic approval update without considering that the backend may reject the transition.
 */
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/src/lib/http/api-client";

export interface GrantRequestRecord {
  id: string;
  justification: string;
  requestType: string;
  status: string;
  durationDays?: number | null;
  worker: { legalName: string; countryCode: string };
  requestedBundle: { name: string; sensitivity: string };
  requestedBy: { name: string };
  reviewer?: { name: string } | null;
}

export function useGrantRequests() {
  return useQuery({
    queryKey: ["grant-requests"],
    queryFn: () => apiFetch<{ grantRequests: GrantRequestRecord[] }>("/api/grant-requests"),
  });
}

export function useApproveGrantRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { requestId: string; note?: string }) =>
      apiFetch<{ result: { requestId: string; grantId: string; status: string } }>(
        `/api/grant-requests/${input.requestId}/approve`,
        {
          method: "POST",
          body: JSON.stringify({ note: input.note }),
        },
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["grant-requests"] });
      await queryClient.invalidateQueries({ queryKey: ["review-cycles"] });
    },
  });
}

// ⚠️ SENIOR NOTE: Cache invalidation needs to follow domain effects, not just endpoint names;
// approving a request also changes the future review-cycle input set.
