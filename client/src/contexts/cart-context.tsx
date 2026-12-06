import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type PropsWithChildren } from "react";

import { CartContext, type CartContextValue } from "./cart-context-value";
import { useAuth } from "@/hooks/use-auth";
import { cartService, type CartState } from "@/services/cart-service";

export function CartProvider({ children }: PropsWithChildren) {
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const cartKey = ["cart", user?.role === "customer" ? user.id : "guest"] as const;
  const query = useQuery({ queryKey: cartKey, queryFn: cartService.get, enabled: !authLoading, staleTime: 0 });
  const mutation = useMutation({
    scope: { id: "store-cart" },
    mutationFn: ({ operation }: { operation: () => Promise<CartState>; key: typeof cartKey }) => operation(),
    onSuccess: (cart, { key }) => queryClient.setQueryData(key, cart),
  });

  const run = (operation: () => Promise<CartState>) => mutation.mutateAsync({ operation, key: cartKey });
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
