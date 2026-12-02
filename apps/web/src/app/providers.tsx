"use client";

import { ToastProvider } from "@isp-map/ui/components/toast";
import { TooltipProvider } from "@isp-map/ui/components/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { type ReactNode, useState } from "react";
import { useMediaQuery, WIDE } from "./_lib/use-media-query";
import { useThemeSync } from "./_lib/use-theme";

export function Providers({ children }: { children: ReactNode }) {
  useThemeSync();
  const wide = useMediaQuery(WIDE);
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
      <NuqsAdapter>
        {/* A tooltip waits half a second, then its neighbors open at once. */}
        <TooltipProvider delay={500}>
          {/* Toasts rise between the legend and the map's controls on a
              wide screen, and on a narrow one drop from the top, clear of
              the sheets and their buttons at its foot. */}
          <ToastProvider position={wide ? "bottom-center" : "top-center"}>
            {children}
          </ToastProvider>
        </TooltipProvider>
      </NuqsAdapter>
    </QueryClientProvider>
  );
}
