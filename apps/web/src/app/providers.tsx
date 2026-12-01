"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { type ReactNode, useState } from "react";
import { useThemeSync } from "./_lib/use-theme";

export function Providers({ children }: { children: ReactNode }) {
  useThemeSync();
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // A release never changes, so what the API said about it stays true.
          queries: { staleTime: Number.POSITIVE_INFINITY, retry: 1 },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <NuqsAdapter>{children}</NuqsAdapter>
    </QueryClientProvider>
  );
}
