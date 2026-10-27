import type { PropsWithChildren } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";

import { ToastProvider } from "@/components/ui/toast";
import { LocaleProvider } from "@/contexts/locale-context";
import { AuthProvider } from "@/contexts/auth-context";
import { queryClient } from "@/lib/query-client";
import { CartProvider } from "@/contexts/cart-context";
import { WebsiteCustomizationProvider } from "@/contexts/website-customization-context";

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>
      <WebsiteCustomizationProvider>
        <LocaleProvider>
          <AuthProvider>
            <CartProvider>
              <TooltipPrimitive.Provider delayDuration={250}>
                <ToastProvider>{children}</ToastProvider>
              </TooltipPrimitive.Provider>
            </CartProvider>
          </AuthProvider>
        </LocaleProvider>
      </WebsiteCustomizationProvider>
    </QueryClientProvider>
  );
}

