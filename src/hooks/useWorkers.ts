/**
 * What this file does:
 * Exposes worker list and worker creation hooks for the dashboard UI.
 * What calls it:
 * src/components/workers-page-client.tsx.
 * What it calls:
 * src/lib/http/api-client.ts and React Query mutation/query primitives.
 * One thing a junior engineer would likely get wrong:
 * Hiding request URLs inside components so nobody can trace which API route backs which UI action.
 */
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/src/lib/http/api-client";

export interface WorkerRecord {
  id: string;
  legalName: string;
  email: string;
  countryCode: string;
  workerStatus: string;
  onboardingStatus: string;
  contracts: Array<{ annualSalaryUsd: number; currency: string }>;
  complianceTasks: Array<{ id: string; taskType: string; status: string }>;
}

export function useWorkers() {
  return useQuery({
    queryKey: ["workers"],
    queryFn: () => apiFetch<{ workers: WorkerRecord[] }>("/api/workers"),
  });
}

export function useCreateWorker() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      legalName: string;
      email: string;
      countryCode: string;
      employmentType: "EMPLOYEE" | "CONTRACTOR";
      hireDate: string;
      annualSalaryUsd: number;
      currency: string;
      managerUserId?: string;
    }) =>
      apiFetch<{ worker: WorkerRecord }>("/api/workers", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["workers"] });
    },
  });
}

// ⚠️ SENIOR NOTE: Keep query keys stable and boring; once keys become ad hoc strings sprinkled across the UI, cache invalidation turns fragile fast.
