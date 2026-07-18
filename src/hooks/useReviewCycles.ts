/**
 * What this file does:
 * Exposes review-cycle query and decision mutations for certification workflows.
 * What calls it:
 * src/components/review-cycles-page-client.tsx.
 * What it calls:
 * src/lib/http/api-client.ts and the /api/review-cycles routes.
 * One thing a junior engineer would likely get wrong:
 * Invalidating only the cycle list and forgetting that grant approvals also change which cycles are meaningful.
 */
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/src/lib/http/api-client";

export interface ReviewCycleRecord {
  id: string;
  name: string;
  status: string;
  items: Array<{
    id: string;
    decision: string;
    note?: string | null;
    accessGrant: {
      id: string;
      worker: { legalName: string };
      bundle: { name: string };
    };
  }>;
}

export function useReviewCycles() {
  return useQuery({
    queryKey: ["review-cycles"],
    queryFn: () => apiFetch<{ reviewCycles: ReviewCycleRecord[] }>("/api/review-cycles"),
  });
}

export function useCreateReviewCycle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { name: string }) =>
      apiFetch<{ reviewCycle: ReviewCycleRecord }>("/api/review-cycles", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["review-cycles"] });
    },
  });
}

export function useDecideReviewItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      cycleId: string;
      itemId: string;
      decision: "CERTIFIED" | "REVOKED";
      note?: string;
    }) =>
      apiFetch<{ reviewItem: { id: string; decision: string } }>(
        `/api/review-cycles/${input.cycleId}/items/${input.itemId}/decision`,
        {
          method: "POST",
          body: JSON.stringify({
            decision: input.decision,
            note: input.note,
          }),
        },
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["review-cycles"] });
    },
  });
}

// ⚠️ SENIOR NOTE: Decision mutations are not generic toggles. Keeping CERTIFIED vs REVOKED explicit in the hook signature helps reviewers spot accidental misuse.
