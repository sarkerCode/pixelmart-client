"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { Toaster } from "sonner";
import { useState, type ReactNode } from "react";

import { ThemeProvider } from "@/components/theme-provider";
import { CartProvider } from "@/lib/cart";

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      position="top-right"
      richColors
      closeButton
    />
  );
}

export function Providers({ children }: { children: ReactNode }) {
  // One QueryClient per browser session (lazy useState init, per TanStack
  // App Router guidance) — never shared across server requests.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            retry: 1,
          },
        },
      }),
  );

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <CartProvider>
          {children}
          <ThemedToaster />
        </CartProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
