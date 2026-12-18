import { ShoppingBag } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { CartLine } from "./cart-line";
import { CheckoutAction } from "./checkout-action";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/overlays";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useCart } from "@/hooks/use-cart";
import { formatMoney } from "@/lib/money";
import { getErrorMessage } from "@/utils/get-error-message";

export function CartDrawer() {
  const { cart, loading, open, setOpen, updateItem, removeItem } = useCart();
  const toast = useToast();
  const [busy, setBusy] = useState<string>();
  const perform = async (id: string, action: () => Promise<unknown>) => { setBusy(id); try { await action(); } catch (error) { toast(getErrorMessage(error), "error"); } finally { setBusy(undefined); } };

  return <Drawer open={open} onOpenChange={setOpen} title={`Your cart${cart?.itemCount ? ` · ${cart.itemCount}` : ""}`} description="Prices and availability are rechecked by the store.">
    {(close) => <div className="flex h-full flex-col">
      <div className="flex-1">
        {loading ? <div className="space-y-4">{Array.from({ length: 3 }, (_, index) => <Skeleton className="h-28 w-full" key={index} />)}</div> : null}
        {!loading && !cart?.items.length ? <div className="grid min-h-72 place-items-center text-center"><div><span className="mx-auto grid size-14 place-items-center rounded-full bg-accent/30 text-primary"><ShoppingBag className="size-6" /></span><h3 className="mt-4 text-lg font-semibold">Your cart is ready for something good.</h3><p className="mt-2 text-sm text-muted">Curated gadgets will appear here.</p><Button asChild className="mt-5"><Link to="/shop" onClick={close}>Explore gadgets</Link></Button></div></div> : null}
        {cart?.items.map((item) => <CartLine key={item.id} compact item={item} busy={busy === item.id} onQuantity={(quantity) => void perform(item.id, () => updateItem(item.id, quantity))} onRemove={() => void perform(item.id, () => removeItem(item.id))} />)}
      </div>
      {cart?.items.length ? <div className="sticky bottom-0 -mx-1 mt-5 border-t border-line bg-surface pt-5"><div className="flex items-center justify-between"><span className="text-sm text-muted">Subtotal</span><strong className="text-xl">{formatMoney(cart.subtotal)}</strong></div>{cart.discount ? <div className="mt-2 flex items-center justify-between text-sm text-success"><span>Discount</span><strong>−{formatMoney(cart.discount)}</strong></div> : null}<p className="mt-3 text-xs leading-5 text-muted">Delivery and any payment charge are calculated from your checkout details.</p><div className="mt-5 grid grid-cols-1 gap-2 min-[340px]:grid-cols-2"><Button asChild variant="outline"><Link to="/cart" onClick={close}>View cart</Link></Button><CheckoutAction valid={cart.valid} label="Checkout" size="default" onNavigate={close} /></div></div> : null}
    </div>}
  </Drawer>;
}
