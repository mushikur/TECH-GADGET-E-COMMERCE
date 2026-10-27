import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, LoaderCircle, LockKeyhole, PackageCheck, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Link, useNavigate } from "react-router";

import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Radio, Textarea } from "@/components/ui/form-controls";
import { LocationSearch } from "@/components/checkout/location-search";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { formatMoney } from "@/lib/money";
import { cartService, type CheckoutAddress, type PaymentMethodCode } from "@/services/cart-service";
import type { DeliveryLocationRecord } from "@/services/delivery-service";
import { getErrorMessage } from "@/utils/get-error-message";

interface CheckoutFields extends Omit<CheckoutAddress, "locationId"> { customerNote: string }

export function CheckoutPage() {
  const { cart, loading, refresh } = useCart();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodCode>("cash-on-delivery");
  const [submitting, setSubmitting] = useState(false);
  const [location, setLocation] = useState<DeliveryLocationRecord>();
  const [idempotencyKey] = useState(() => crypto.randomUUID().replaceAll("-", "_"));
  const { register, control, handleSubmit, formState: { errors } } = useForm<CheckoutFields>({ defaultValues: { name: user?.displayName ?? "", phone: user?.phone ?? "", email: user?.email ?? "", address: "", addressLine2: "", postalCode: "", customerNote: "" } });
  const options = useQuery({ queryKey: ["checkout-options"], queryFn: cartService.options });
  const values = useWatch({ control });
  const effectivePaymentMethod = options.data?.paymentMethods.some((method) => method.code === paymentMethod) ? paymentMethod : (options.data?.paymentMethods[0]?.code ?? "cash-on-delivery");
  const address = useMemo<CheckoutAddress>(() => ({ name: values.name ?? "", phone: values.phone ?? "", ...(values.email ? { email: values.email } : {}), locationId: location?.id ?? "", address: values.address ?? "", ...(values.addressLine2 ? { addressLine2: values.addressLine2 } : {}), ...(values.postalCode ? { postalCode: values.postalCode } : {}) }), [values, location]);
  const completeLocation = Boolean(address.name?.trim() && address.phone?.trim() && address.locationId && address.address?.trim());
  const quoteInput = useDebouncedValue(JSON.stringify({ address, paymentMethod: effectivePaymentMethod }), 450);
  const quote = useQuery({ queryKey: ["checkout-quote", quoteInput], queryFn: () => { const parsed = JSON.parse(quoteInput) as { address: CheckoutAddress; paymentMethod: PaymentMethodCode }; return cartService.quote(parsed.address, parsed.paymentMethod); }, enabled: Boolean(options.isSuccess && options.data.paymentMethods.length && (user || options.data.guestCheckoutEnabled) && cart?.items.length && cart.valid && completeLocation), retry: false });

  const submit = handleSubmit(async (form) => {
    if (!cart?.valid || !quote.data) { toast("Complete your delivery details and wait for the final total.", "error"); return; }
    setSubmitting(true);
    try {
      if (!location) { toast("Choose a delivery location.", "error"); return; }
      const checkoutAddress: CheckoutAddress = { name: form.name, phone: form.phone, ...(form.email ? { email: form.email } : {}), locationId: location.id, address: form.address, ...(form.addressLine2 ? { addressLine2: form.addressLine2 } : {}), ...(form.postalCode ? { postalCode: form.postalCode } : {}) };
      const result = await cartService.placeOrder({ address: checkoutAddress, paymentMethod: effectivePaymentMethod, idempotencyKey, ...(form.customerNote?.trim() ? { customerNote: form.customerNote.trim() } : {}) });
      sessionStorage.setItem(`order-confirmation:${result.order.orderNumber}`, result.confirmationToken);
      await refresh();
      navigate(effectivePaymentMethod === "cash-on-delivery" ? `/order-confirmation/${result.order.orderNumber}` : `/payment/${result.order.orderNumber}`, { replace: true, state: result.order });
    } catch (error) { toast(getErrorMessage(error), "error"); } finally { setSubmitting(false); }
  });

  if (!loading && !cart?.items.length) return <section className="page-container py-12"><EmptyState title="Your cart is empty" description="Add a gadget before starting checkout." action={<Button asChild><Link to="/shop">Shop gadgets</Link></Button>} /></section>;
  if (loading || authLoading || options.isPending) return <section className="page-container py-16"><LoadingState label="Preparing secure checkout…" /></section>;
  if (options.isError) return <section className="page-container py-16"><ErrorState message={getErrorMessage(options.error)} onRetry={() => void options.refetch()} /></section>;
  if (!user && !options.data.guestCheckoutEnabled) return <section className="page-container py-12"><EmptyState title="Sign in to continue" description="Guest checkout is currently disabled by the store. Your cart will stay ready while you sign in." action={<Button asChild><Link to="/login">Sign in securely</Link></Button>} /></section>;
  if (!options.data.paymentMethods.length) return <section className="page-container py-16"><ErrorState message="Checkout is temporarily unavailable because no payment method is active." /></section>;

  return <form onSubmit={submit} className="page-container py-8 pb-28 sm:py-12 lg:pb-16">
    <Link to="/cart" className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-foreground"><ArrowLeft className="size-4" />Back to cart</Link>
    <div className="mt-5 max-w-2xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-primary">One page · no surprises</p><h1 className="type-heading mt-2 text-3xl sm:text-4xl">Checkout</h1><p className="mt-3 text-muted">Tell us where to deliver. Courier routing stays behind the scenes.</p></div>
    <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_23rem]">
      <div className="grid gap-5">
        <Card className="p-5 sm:p-7"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-card bg-accent/30 text-primary">01</span><div><h2 className="font-semibold">Contact</h2><p className="text-sm text-muted">Used only for order and delivery updates.</p></div></div><div className="mt-6 grid gap-4 sm:grid-cols-2"><Input label="Full name" autoComplete="name" error={errors.name?.message} {...register("name", { required: "Name is required.", minLength: { value: 2, message: "Enter at least 2 characters." } })} /><Input label="Phone" placeholder="01712345678" autoComplete="tel" error={errors.phone?.message} {...register("phone", { required: "Phone is required.", pattern: { value: /^(?:\+?880|0)1\d{9}$/, message: "Enter a valid Bangladesh phone number." } })} /><Input label="Email (optional)" type="email" autoComplete="email" error={errors.email?.message} {...register("email", { pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email." } })} /></div></Card>
        <Card className="p-5 sm:p-7"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-card bg-accent/30 text-primary">02</span><div><h2 className="font-semibold">Delivery location</h2><p className="text-sm text-muted">Search your area; delivery routing stays behind the scenes.</p></div></div><div className="mt-6 grid gap-4 sm:grid-cols-2"><LocationSearch value={location} onChange={setLocation} /><Input label="Street address" autoComplete="address-line1" className="sm:col-span-2" error={errors.address?.message} {...register("address", { required: "Address is required.", minLength: { value: 5, message: "Add a little more address detail." } })} /><Input label="Apartment, floor, landmark (optional)" autoComplete="address-line2" {...register("addressLine2")} /><Input label="Postal code (optional)" autoComplete="postal-code" {...register("postalCode")} /></div></Card>
        <Card className="p-5 sm:p-7"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-card bg-accent/30 text-primary">03</span><div><h2 className="font-semibold">Payment</h2><p className="text-sm text-muted">Only payment methods enabled by the store are shown.</p></div></div><div className="mt-6"><Radio label="Payment method" value={effectivePaymentMethod} onValueChange={(value) => setPaymentMethod(value as PaymentMethodCode)} options={(options.data?.paymentMethods ?? []).map((method) => ({ value: method.code, label: `${method.label}${method.demo ? " · Demo" : ""}` }))} />{options.data?.paymentMethods.find((method) => method.code === effectivePaymentMethod)?.demo ? <p className="mt-3 rounded-card border border-warning/25 bg-warning/10 p-3 text-sm text-warning"><strong>Demo mode:</strong> no real money will be charged and any success is recorded as simulated.</p> : null}{options.data?.paymentMethods.find((method) => method.code === effectivePaymentMethod)?.instructions ? <p className="mt-3 rounded-card bg-accent/20 p-3 text-sm text-muted">{options.data.paymentMethods.find((method) => method.code === effectivePaymentMethod)?.instructions}</p> : null}</div><Textarea label="Order note (optional)" className="mt-5" {...register("customerNote")} /></Card>
      </div>
      <aside className="theme-panel p-5 lg:sticky lg:top-24 sm:p-6"><div className="flex items-center gap-2"><PackageCheck className="size-5 text-primary" /><h2 className="text-lg font-semibold">Final total</h2></div><dl className="mt-5 space-y-3 text-sm"><div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatMoney(quote.data?.subtotal ?? cart?.subtotal ?? 0)}</dd></div><div className="flex justify-between text-success"><dt>Discount</dt><dd>−{formatMoney(quote.data?.discount ?? cart?.discount ?? 0)}</dd></div><div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{quote.isFetching ? "Calculating…" : quote.data ? (quote.data.delivery.freeDeliveryApplied ? "Free" : formatMoney(quote.data.deliveryCharge)) : "Add location"}</dd></div><div className="flex justify-between"><dt className="text-muted">Payment charge</dt><dd>{quote.data ? formatMoney(quote.data.paymentCharge) : "—"}</dd></div><div className="flex items-end justify-between border-t border-line pt-4"><dt className="font-semibold">Grand total</dt><dd className="text-2xl font-bold">{quote.data ? formatMoney(quote.data.grandTotal) : "—"}</dd></div></dl>{quote.data ? <p className="mt-4 rounded-card bg-accent/20 p-3 text-xs leading-5 text-muted"><span className="block font-semibold text-foreground">{quote.data.delivery.locationLabel}</span>Estimated delivery: {quote.data.delivery.etaMinDays}–{quote.data.delivery.etaMaxDays} days{quote.data.delivery.weightFee > 0 ? " · weight pricing applied" : ""}</p> : null}{quote.isError ? <p className="mt-4 rounded-card bg-error/10 p-3 text-sm text-error" role="alert">{getErrorMessage(quote.error)}</p> : null}<Button type="submit" size="lg" className="mt-6 hidden w-full lg:flex" disabled={!quote.data || submitting}>{submitting ? <LoaderCircle className="size-4 animate-spin" /> : <LockKeyhole className="size-4" />}{submitting ? "Placing order…" : "Place order"}</Button><div className="mt-5 grid gap-3 border-t border-line pt-5 text-xs text-muted"><p className="flex gap-2"><ShieldCheck className="size-4 shrink-0 text-primary" />Totals are recalculated on the server.</p><p className="flex gap-2"><LockKeyhole className="size-4 shrink-0 text-primary" />Duplicate submissions are safely blocked.</p></div></aside>
    </div>
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 p-3 backdrop-blur lg:hidden"><Button type="submit" size="lg" className="mx-auto w-full max-w-xl" disabled={!quote.data || submitting}>{submitting ? <LoaderCircle className="size-4 animate-spin" /> : <LockKeyhole className="size-4" />}{submitting ? "Placing order…" : quote.data ? `Place order · ${formatMoney(quote.data.grandTotal)}` : "Complete delivery details"}</Button></div>
  </form>;
}
