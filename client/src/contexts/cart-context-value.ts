import { createContext } from "react";

import type { CartState } from "@/services/cart-service";

export interface CartContextValue {
  cart: CartState | undefined;
  loading: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
  addItem: (productId: string, quantity?: number, variantId?: string) => Promise<CartState>;
  updateItem: (itemId: string, quantity: number) => Promise<CartState>;
  removeItem: (itemId: string) => Promise<CartState>;
  applyCoupon: (code: string) => Promise<CartState>;
  removeCoupon: () => Promise<CartState>;
  refresh: () => Promise<void>;
}

export const CartContext = createContext<CartContextValue | null>(null);
