import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type PropsWithChildren } from "react";

import { CartContext, type CartContextValue } from "./cart-context-value";
import { useAuth } from "@/hooks/use-auth";
import { cartService, type CartState } from "@/services/cart-service";

const cartKey = ["cart"] as const;

export function CartProvider({ children }: PropsWithChildren) {
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const query = useQuery({ queryKey: cartKey, queryFn: cartService.get, enabled: !authLoading, staleTime: 15_000 });
  const mutation = useMutation({ mutationFn: async (operation: () => Promise<CartState>) => operation(), onSuccess: (cart) => queryClient.setQueryData(cartKey, cart) });

  useEffect(() => {
    if (!authLoading) void query.refetch();
    // The user id changes only after sign-in/out; refetch merges a guest cart into the customer cart.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user?.id]);

  const run = (operation: () => Promise<CartState>) => mutation.mutateAsync(operation);
  const value: CartContextValue = {
    cart: query.data,
    loading: query.isPending,
    open,
    setOpen,
    addItem: (productId, quantity = 1, variantId) => run(() => cartService.add(productId, quantity, variantId)),
    updateItem: (itemId, quantity) => run(() => cartService.update(itemId, quantity)),
    removeItem: (itemId) => run(() => cartService.remove(itemId)),
    applyCoupon: (code) => run(() => cartService.applyCoupon(code)),
    removeCoupon: () => run(() => cartService.removeCoupon()),
    refresh: async () => { await query.refetch(); },
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
