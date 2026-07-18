/**
 * What this file does:
 * Mounts the React Query client for all interactive dashboard pages.
 * What calls it:
 * app/layout.tsx.
 * What it calls:
 * QueryClientProvider from @tanstack/react-query.
 * One thing a junior engineer would likely get wrong:
 * Recreating the QueryClient on every render, which blows away cache state and causes refetch churn.
 */
"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

// ⚠️ SENIOR NOTE: Query client lifetime is part of cache correctness; accidental re-creation makes UI state feel randomly unstable.
