import { ShieldCheck, Tag, Truck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";

import { CartLine } from "@/components/cart/cart-line";
import { CheckoutAction } from "@/components/cart/checkout-action";
import { EmptyState } from "@/components/states/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form-controls";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useCart } from "@/hooks/use-cart";
import { formatMoney } from "@/lib/money";
import { getErrorMessage } from "@/utils/get-error-message";

export function CartPage() {
  const { cart, loading, updateItem, removeItem, applyCoupon, removeCoupon } = useCart();
  const toast = useToast();
  const [busy, setBusy] = useState<string>();
  const [couponCode, setCouponCode] = useState("");
  const perform = async (key: string, action: () => Promise<unknown>, success?: string) => { setBusy(key); try { await action(); if (success) toast(success, "success"); } catch (error) { toast(getErrorMessage(error), "error"); } finally { setBusy(undefined); } };
  const submitCoupon = (event: FormEvent) => { event.preventDefault(); if (couponCode.trim()) void perform("coupon", () => applyCoupon(couponCode.trim()), "Coupon applied."); };

  return <section className="page-container py-8 sm:py-12 lg:py-16">
    <div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-primary">Your selection</p><h1 className="type-heading mt-2 text-3xl sm:text-4xl">Cart</h1><p className="mt-3 text-muted">Availability and every price are validated by the store before your order is created.</p></div>
    {loading ? <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]"><Skeleton className="h-96" /><Skeleton className="h-80" /></div> : !cart?.items.length ? <div className="mt-8"><EmptyState title="Your cart is empty" description="Discover premium gadgets chosen for the way you work and live." action={<Button asChild><Link to="/shop">Explore gadgets</Link></Button>} /></div> : <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <Card className="px-4 sm:px-6">{cart.items.map((item) => <CartLine key={item.id} item={item} busy={busy === item.id} onQuantity={(quantity) => void perform(item.id, () => updateItem(item.id, quantity))} onRemove={() => void perform(item.id, () => removeItem(item.id), "Item removed.")} />)}</Card>
      <aside className="theme-panel p-5 lg:sticky lg:top-24 sm:p-6" aria-label="Cart summary">
        <h2 className="text-lg font-semibold">Order summary</h2>
        <dl className="mt-5 space-y-3 text-sm"><div className="flex justify-between gap-4"><dt className="text-muted">Subtotal</dt><dd className="font-semibold">{formatMoney(cart.subtotal)}</dd></div>{cart.discount ? <div className="flex justify-between gap-4 text-success"><dt>Coupon discount</dt><dd className="font-semibold">−{formatMoney(cart.discount)}</dd></div> : null}<div className="flex justify-between gap-4 border-t border-line pt-3"><dt className="font-semibold">Before delivery</dt><dd className="text-lg font-bold">{formatMoney(cart.totalBeforeDelivery)}</dd></div></dl>
        {cart.coupon ? <div className="mt-5 flex items-center justify-between rounded-card bg-success/10 p-3 text-sm text-success"><span className="flex items-center gap-2 font-semibold"><Tag className="size-4" />{cart.coupon.code}</span><Button variant="ghost" size="sm" disabled={busy === "coupon"} onClick={() => void perform("coupon", removeCoupon)}>Remove</Button></div> : <form className="mt-5 flex items-end gap-2" onSubmit={submitCoupon}><Input label="Coupon code" value={couponCode} onChange={(event) => setCouponCode(event.target.value.toUpperCase())} className="uppercase" /><Button type="submit" variant="outline" disabled={busy === "coupon"}>Apply</Button></form>}
        {!cart.valid ? <p className="mt-4 rounded-card bg-error/10 p-3 text-sm text-error" role="alert">Resolve the highlighted cart issue before checkout.</p> : null}
        <CheckoutAction valid={cart.valid} className="mt-6 w-full" />
        <div className="mt-5 grid gap-3 border-t border-line pt-5 text-xs text-muted"><p className="flex gap-2"><ShieldCheck className="size-4 shrink-0 text-primary" />Secure, server-validated checkout</p><p className="flex gap-2"><Truck className="size-4 shrink-0 text-primary" />Delivery calculated from your location</p></div>
      </aside>
    </div>}
  </section>;
}
