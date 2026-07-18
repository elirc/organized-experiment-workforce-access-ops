/**
 * What this file does:
 * Wraps browser fetch calls so the demo app always sends a consistent session context and JSON contract.
 * What calls it:
 * React Query hooks in src/hooks/*.ts.
 * What it calls:
 * fetch plus demo header constants from src/lib/auth/demo-users.ts.
 * One thing a junior engineer would likely get wrong:
 * Repeating fetch boilerplate in every hook until auth headers and error handling drift apart.
 */
"use client";

import { DEFAULT_DEMO_HEADERS } from "@/src/lib/auth/demo-users";

async function parseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const payload = await response.json().catch(() => ({ error: "Request failed." }));
    throw new Error(payload.error ?? "Request failed.");
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export async function apiFetch<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "x-demo-user-id": DEFAULT_DEMO_HEADERS.userId,
      "x-demo-tenant-slug": DEFAULT_DEMO_HEADERS.organizationSlug,
      ...init?.headers,
    },
  });

  return parseResponse<T>(response);
}

// ⚠️ SENIOR NOTE: Shipping demo auth through one fetch wrapper makes it easy to replace later;
// scattering header logic across hooks would turn the auth migration into a risky search-and-replace.
