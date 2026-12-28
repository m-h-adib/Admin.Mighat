"use client";

import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider, QueryCache, MutationCache } from "@tanstack/react-query";
import { ApiError } from "@/lib/api/errors";

function createClient() {
  let leaving = false;
  const onError = (error: Error) => {
    if (error instanceof ApiError && error.status === 401 && !leaving) {
      leaving = true;
      client.clear();
      window.location.replace("/fa/login?expired=1");
    }
  };
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: 30000,
        refetchOnWindowFocus: false,
        retry: (attempt, error) =>
          attempt < 1 && error instanceof ApiError && [408, 503, 504].includes(error.status),
      },
      mutations: { retry: false, gcTime: 0, networkMode: "always" },
    },
  });
  return client;
}

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(createClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
