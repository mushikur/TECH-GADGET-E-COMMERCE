import { normalizePublicPhone, type CheckoutDeliveryArea } from "@tech-commerce/shared";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, LoaderCircle, LockKeyhole, Minus, Package, PackageCheck, Plus, Tag, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";

import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Radio, Textarea } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { useLocale } from "@/contexts/locale-context";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { formatMoney } from "@/lib/money";
import { accountService, type SavedAddress } from "@/services/account-service";
import { cartService, type CheckoutAddress, type PaymentMethodCode, type QuickOrderItem } from "@/services/cart-service";
import { getErrorMessage } from "@/utils/get-error-message";

interface CheckoutFields { name: string; phone: string; address: string }

function formatSavedAddress(saved: SavedAddress) {
  const parts: string[] = [];
  for (const raw of [saved.line1, saved.line2, saved.area, saved.district, saved.division, saved.postalCode]) {
    const value = raw?.trim();
    if (value && !parts.some((existing) => existing.toLowerCase() === value.toLowerCase())) {
      parts.push(value);
    }
  }
  return parts.join(", ").slice(0, 200);
}

function inferDeliveryArea(saved: SavedAddress): CheckoutDeliveryArea | undefined {
  if (saved.district?.trim()) {
    return /^dhaka$/i.test(saved.district.trim()) ? "inside-dhaka" : "outside-dhaka";
  }
  if (/dhaka|ঢাকা/i.test(saved.line1)) return "inside-dhaka";
  return undefined;
}

export function CheckoutPage() {
  const { search } = useLocation();
  return <CheckoutForm key={search} />;
}

const objectId = /^[a-f0-9]{24}$/i;

function CheckoutForm() {
  const { locale } = useLocale();
  const bn = locale === "bn";
  const t = (en: string, bangla: string) => bn ? bangla : en;
  const numberLocale = bn ? "bn-BD" : "en-BD";
  const money = (amount: number) => formatMoney(amount, numberLocale);
  const { cart, loading, refresh, updateItem, removeItem, applyCoupon, removeCoupon } = useCart();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const productId = params.get("product");
  const variantId = params.get("variant");
  const [quantity, setQuantity] = useState(() => Number(params.get("quantity") ?? 1));
  const [cartUpdating, setCartUpdating] = useState(false);
  const quickOrder: QuickOrderItem | undefined = productId && objectId.test(productId) && (!variantId || objectId.test(variantId)) && Number.isInteger(quantity) && quantity >= 1 && quantity <= 99
    ? { productId, ...(variantId ? { variantId } : {}), quantity }
    : undefined;
  const purchase = useQuery({ queryKey: ["purchase-options", productId], queryFn: () => cartService.purchaseOptions(productId!), enabled: Boolean(quickOrder), retry: false });
  const variant = purchase.data?.options.find((option) => option.id === variantId);
  const productAvailable = purchase.data && (purchase.data.hasVariants ? (variant?.availableStock ?? 0) >= quantity : !variantId && (purchase.data.availableStock ?? 0) >= quantity);
  const canCheckout = quickOrder ? productAvailable : cart?.items.length && cart.valid;
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodCode>("cash-on-delivery");
  const [submitting, setSubmitting] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [quickCouponCode, setQuickCouponCode] = useState<string>("");
  const [quickCouponDiscount, setQuickCouponDiscount] = useState<number>(0);
  const [deliveryArea, setDeliveryArea] = useState<CheckoutDeliveryArea>();
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [idempotencyKey] = useState(() => crypto.randomUUID().replaceAll("-", "_"));
  const { register, control, handleSubmit, setValue, formState: { errors, dirtyFields } } = useForm<CheckoutFields>({ defaultValues: { name: user?.displayName ?? "", phone: user?.phone ?? "", address: "" } });
  const options = useQuery({ queryKey: ["checkout-options"], queryFn: cartService.options });
  const savedAddresses = useQuery({
    queryKey: ["account-addresses"],
    queryFn: accountService.addresses,
    enabled: user?.role === "customer",
    staleTime: 60_000,
    retry: false,
  });
  const preferredAddress = savedAddresses.data?.find((item) => item.id === selectedAddressId)
    ?? savedAddresses.data?.find((item) => item.isDefault)
    ?? savedAddresses.data?.[0];
  const inferredDeliveryArea = preferredAddress && options.data?.deliveryAreas.length
    ? options.data.deliveryAreas.find((item) => item.area === inferDeliveryArea(preferredAddress) && item.fee !== null)?.area
    : undefined;
  const activeDeliveryArea = deliveryArea ?? inferredDeliveryArea;

  useEffect(() => {
    const nextName = preferredAddress?.recipientName || user?.displayName || "";
    const nextPhone = preferredAddress?.phone || user?.phone || "";
    const nextAddress = preferredAddress ? formatSavedAddress(preferredAddress) : "";
    if (!dirtyFields.name && nextName) setValue("name", nextName);
    if (!dirtyFields.phone && nextPhone) setValue("phone", nextPhone);
    if (!dirtyFields.address && nextAddress) setValue("address", nextAddress);
  }, [dirtyFields.address, dirtyFields.name, dirtyFields.phone, preferredAddress, setValue, user?.displayName, user?.phone]);

  function applySavedAddress(saved: SavedAddress) {
    setSelectedAddressId(saved.id);
    setValue("name", saved.recipientName, { shouldDirty: true, shouldValidate: true });
    setValue("phone", saved.phone, { shouldDirty: true, shouldValidate: true });
    setValue("address", formatSavedAddress(saved), { shouldDirty: true, shouldValidate: true });
    const inferred = inferDeliveryArea(saved);
    const areaOption = options.data?.deliveryAreas.find((item) => item.area === inferred && item.fee !== null);
    if (areaOption) setDeliveryArea(areaOption.area);
  }
  const [name, phone, addressLine] = useWatch({ control, name: ["name", "phone", "address"] });
  const effectivePaymentMethod = options.data?.paymentMethods.some((method) => method.code === paymentMethod) ? paymentMethod : (options.data?.paymentMethods[0]?.code ?? "cash-on-delivery");
  const destination = activeDeliveryArea ? { deliveryArea: activeDeliveryArea } : undefined;
  const areaLabel = (area: CheckoutDeliveryArea) => area === "inside-dhaka" ? t("Inside Dhaka", "ঢাকার ভিতরে") : t("Outside Dhaka", "ঢাকার বাইরে");
  const cartPricingInputs = quickOrder ? undefined : [cart?.items.map(({ id, quantity, unitPrice }) => [id, quantity, unitPrice]), cart?.coupon?.code];
  const quote = useQuery({
    queryKey: ["checkout-quote", destination, effectivePaymentMethod, quickOrder, quickCouponCode, cartPricingInputs],
    queryFn: () => cartService.quote(destination!, effectivePaymentMethod, quickOrder, quickOrder && quickCouponCode ? quickCouponCode : undefined),
    enabled: Boolean(options.isSuccess && options.data.paymentMethods.length && (user || options.data.guestCheckoutEnabled) && canCheckout && destination),
    staleTime: 0,
    retry: false,
  });
  const finalQuote = destination && quote.isSuccess && !quote.isFetching ? quote.data : undefined;
  const ready = Boolean(finalQuote && canCheckout && !cartUpdating && name.trim().length >= 2 && /^\+8801\d{9}$/.test(normalizePublicPhone(phone)) && addressLine.trim().length >= 5);
  const quickSubtotal = (variant?.price ?? purchase.data?.price ?? 0) * quantity;
  const deliveryCharge = finalQuote ? (finalQuote.deliveryCharge === 0 ? t("Free", "ফ্রি") : money(finalQuote.deliveryCharge)) : undefined;

  const submit = handleSubmit(async (form) => {
    if (!ready || !destination || submitting) { toast(t("Complete your delivery details and wait for the final total.", "ডেলিভারির তথ্য পূরণ করে মোট খরচের জন্য অপেক্ষা করুন।"), "error"); return; }
    setSubmitting(true);
    try {
      const checkoutAddress: CheckoutAddress = { ...destination, name: form.name, phone: normalizePublicPhone(form.phone), ...(user?.email ? { email: user.email } : {}), address: form.address };
      const result = await cartService.placeOrder({
        address: checkoutAddress,
        paymentMethod: effectivePaymentMethod,
        idempotencyKey,
        ...(quickOrder ? { quickOrder } : {}),
        ...(quickOrder && quickCouponCode ? { couponCode: quickCouponCode } : {}),
      });
      sessionStorage.setItem(`order-confirmation:${result.order.orderNumber}`, result.confirmationToken);
      await refresh();
      navigate(effectivePaymentMethod === "cash-on-delivery" ? `/order-confirmation/${result.order.orderNumber}` : `/payment/${result.order.orderNumber}`, { replace: true, state: result.order });
    } catch (error) { toast(getErrorMessage(error), "error"); } finally { setSubmitting(false); }
  });

  if (productId !== null && (!quickOrder || purchase.isError || (purchase.isSuccess && !productAvailable))) return <section className="page-container py-12"><EmptyState title={t("This selection is unavailable", "এই পণ্যটি এখন পাওয়া যাচ্ছে না")} description={t("Return to the shop to pick an in-stock product and option.", "দোকানে ফিরে স্টকে থাকা পণ্য বাছুন।")} action={<Button asChild><Link to="/shop">{t("Back to shop", "দোকানে ফিরুন")}</Link></Button>} /></section>;
  if (!quickOrder && !loading && !cart?.items.length) return <section className="page-container py-12"><EmptyState title={t("Your cart is empty", "আপনার কার্ট খালি")} description={t("Add a product before starting checkout.", "চেকআউটের আগে কার্টে পণ্য যোগ করুন।")} action={<Button asChild><Link to="/shop">{t("Browse products", "পণ্য দেখুন")}</Link></Button>} /></section>;
  if ((quickOrder ? purchase.isPending : loading) || authLoading || options.isPending) return <section className="page-container py-16"><LoadingState label={t("Preparing checkout…", "চেকআউট প্রস্তুত হচ্ছে…")} /></section>;
  if (options.isError) return <section className="page-container py-16"><ErrorState message={getErrorMessage(options.error)} onRetry={() => void options.refetch()} /></section>;
  if (!user && !options.data.guestCheckoutEnabled) return <section className="page-container py-12"><EmptyState title="Sign in to continue" description="This store requires an account to place an order." action={<Button asChild><Link to="/login" state={{ from: `/checkout${params.size ? `?${params}` : ""}` }}>Sign in securely</Link></Button>} /></section>;
  if (!options.data.paymentMethods.length) return <section className="page-container py-16"><ErrorState message="Checkout is temporarily unavailable because no payment method is active." /></section>;

  const selectedPayment = options.data.paymentMethods.find((method) => method.code === effectivePaymentMethod);
  const orderLines = quickOrder && purchase.data
    ? [{ id: quickOrder.productId, productName: purchase.data.productName, attributes: variant?.attributes ?? [], quantity, unitPrice: variant?.price ?? purchase.data.price ?? 0, lineTotal: quickSubtotal, availableStock: variant?.availableStock ?? purchase.data.availableStock ?? 0, image: variant?.images?.[0] ?? purchase.data.image }]
    : cart?.items ?? [];

  async function changeCartItem(id: string, nextQuantity: number) {
    setCartUpdating(true);
    try {
      await (nextQuantity ? updateItem(id, nextQuantity) : removeItem(id));
    } catch (error) {
      toast(getErrorMessage(error), "error");
    } finally {
      setCartUpdating(false);
    }
  }

  const appliedCouponCode = quickOrder ? quickCouponCode : (cart?.coupon?.code ?? "");

  async function handleApplyCoupon() {
    const code = couponInput.trim().toUpperCase();
    if (!code || couponBusy) return;
    setCouponBusy(true);
    try {
      if (quickOrder) {
        const previewArea = activeDeliveryArea ?? options.data?.deliveryAreas.find(({ fee }) => fee !== null)?.area ?? "inside-dhaka";
        const preview = await cartService.quote({ deliveryArea: previewArea }, effectivePaymentMethod, quickOrder, code);
        setQuickCouponCode(preview.coupon?.code ?? code);
        setQuickCouponDiscount(preview.discount);
        setCouponInput("");
        toast(t("Coupon applied.", "কুপন প্রয়োগ করা হয়েছে।"), "success");
      } else {
        await applyCoupon(code);
        setCouponInput("");
        toast(t("Coupon applied.", "কুপন প্রয়োগ করা হয়েছে।"), "success");
      }
    } catch (error) {
      toast(getErrorMessage(error), "error");
    } finally {
      setCouponBusy(false);
    }
  }

  async function handleRemoveCoupon() {
    if (couponBusy) return;
    setCouponBusy(true);
    try {
      if (quickOrder) {
        setQuickCouponCode("");
        setQuickCouponDiscount(0);
        toast(t("Coupon removed.", "কুপন সরানো হয়েছে।"), "info");
      } else {
        await removeCoupon();
        toast(t("Coupon removed.", "কুপন সরানো হয়েছে।"), "info");
      }
    } catch (error) {
      toast(getErrorMessage(error), "error");
    } finally {
      setCouponBusy(false);
    }
  }

  const deliveryStatus = finalQuote ? deliveryCharge
    : destination && quote.isFetching ? t("Calculating…", "হিসাব হচ্ছে…")
    : quote.isError ? t("Unavailable", "পাওয়া যায়নি") : t("Choose inside or outside Dhaka", "ঢাকার ভিতরে বা বাইরে বেছে নিন");
  const placeLabel = submitting ? t("Placing order…", "অর্ডার দেওয়া হচ্ছে…") : t("Confirm order", "অর্ডার কনফার্ম করুন");

  return <form onSubmit={submit} className="page-container py-5 pb-6 sm:pt-8 lg:pb-12">
    <Link to={quickOrder ? "/shop" : "/cart"} className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-muted hover:text-foreground"><ArrowLeft aria-hidden="true" className="size-4" />{quickOrder ? t("Back to shop", "দোকানে ফিরুন") : t("Back to cart", "কার্টে ফিরুন")}</Link>
    <h1 className="type-heading mt-3">{quickOrder ? t("Quick checkout", "দ্রুত অর্ডার") : t("Checkout", "চেকআউট")}</h1>
    <div className="mt-4 grid items-start gap-4 lg:grid-cols-2 lg:gap-6">
      <Card className="grid gap-5 overflow-visible p-4 sm:p-6">
        <div><h2 className="text-xl font-bold">{t("Delivery details", "ডেলিভারির তথ্য")}</h2><p className="mt-1 text-sm text-muted">{t("Enter your name, mobile number and complete address to place your order.", "অর্ডার করতে আপনার নাম, মোবাইল নম্বর ও সম্পূর্ণ ঠিকানা লিখুন।")}</p></div>
        {savedAddresses.data && savedAddresses.data.length > 1 ? <div className="grid gap-2">
          <p className="text-xs font-semibold uppercase tracking-[.12em] text-muted">{t("Saved addresses", "সংরক্ষিত ঠিকানা")}</p>
          <div className="flex flex-wrap gap-2">
            {savedAddresses.data.map((saved) => {
              const active = preferredAddress?.id === saved.id;
              return <button key={saved.id} type="button" onClick={() => applySavedAddress(saved)} className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${active ? "border-primary bg-accent/25 text-primary" : "border-line bg-background text-foreground hover:border-primary/50"}`}>
                {saved.label}{saved.isDefault ? ` · ${t("Default", "ডিফল্ট")}` : ""}
              </button>;
            })}
          </div>
        </div> : null}
        <Input label={t("Your name", "আপনার নাম")} placeholder={t("Enter your full name", "আপনার সম্পূর্ণ নাম লিখুন")} autoComplete="name" error={errors.name?.message} {...register("name", { required: t("Name is required.", "আপনার নাম লিখুন।"), validate: (value) => value.trim().length >= 2 || t("Enter at least 2 characters.", "অন্তত ২ অক্ষরের নাম লিখুন।") })} />
        <Input label={t("Your mobile number", "আপনার মোবাইল নম্বর")} type="tel" placeholder={bn ? "০১৭১২৩৪৫৬৭৮" : "01712345678"} autoComplete="tel" error={errors.phone?.message} {...register("phone", { validate: (value) => /^\+8801\d{9}$/.test(normalizePublicPhone(value)) || t("Enter a valid Bangladesh mobile number.", "সঠিক বাংলাদেশি মোবাইল নম্বর দিন।") })} />
        <Textarea label={t("Your full address", "আপনার সম্পূর্ণ ঠিকানা")} autoComplete="address-line1" rows={3} error={errors.address?.message} placeholder={t("House or village, road, thana and district", "বাসা বা গ্রাম, রাস্তা, থানা ও জেলার নাম লিখুন")} maxLength={200} {...register("address", { validate: (value) => value.trim().length >= 5 || t("Enter a complete address.", "সম্পূর্ণ ঠিকানা লিখুন।") })} />
        <fieldset className="grid min-w-0 gap-3 rounded-card border border-line bg-background p-3 sm:p-4">
          <legend className="px-1 text-sm font-semibold">{t("Delivery area", "ডেলিভারি এলাকা")}</legend>
          <div className="grid gap-2">
            {options.data.deliveryAreas.map(({ area, fee }) => <label key={area} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2 has-checked:border-primary has-checked:bg-accent/25">
              <input type="radio" name="deliveryArea" value={area} checked={activeDeliveryArea === area} onChange={() => setDeliveryArea(area)} disabled={fee === null || submitting} className="size-4 shrink-0 accent-primary" />
              <span className="min-w-0 flex-1 text-sm font-semibold">{areaLabel(area)}</span>
              <span className="text-right text-sm">{fee === null ? t("Unavailable", "পাওয়া যাচ্ছে না") : fee === 0 ? t("Free", "ফ্রি") : money(fee)}</span>
            </label>)}
          </div>
          <p className="flex flex-wrap justify-between gap-x-3 text-sm text-muted" aria-live="polite"><span>{t("Delivery charge", "ডেলিভারি খরচ")}</span><strong className="text-foreground">{deliveryStatus}</strong></p>
        </fieldset>
        <div className="border-t border-line pt-4">
          <Radio label={t("Payment method", "পেমেন্ট পদ্ধতি")} value={effectivePaymentMethod} onValueChange={(value) => setPaymentMethod(value as PaymentMethodCode)} options={options.data.paymentMethods.map((method) => ({ value: method.code, label: `${bn && method.code === "cash-on-delivery" ? "ক্যাশ অন ডেলিভারি" : method.label}${method.demo ? t(" · Demo", " · ডেমো") : ""}` }))} />
          {selectedPayment?.demo ? <p className="mt-3 rounded-card bg-warning/10 p-3 text-sm text-warning">{t("Demo payment. No real money will be charged.", "ডেমো পেমেন্ট। কোনো টাকা কাটা হবে না।")}</p> : null}
          {selectedPayment?.instructions ? <p className="mt-3 rounded-card bg-accent/20 p-3 text-sm text-muted">{selectedPayment.instructions}</p> : null}
        </div>
        <Button type="submit" size="lg" className="hidden w-full text-base lg:flex" disabled={!ready || submitting}>{submitting ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <LockKeyhole aria-hidden="true" className="size-4" />}{placeLabel}</Button>
      </Card>
      <aside className="theme-panel min-w-0 p-4 sm:p-6 lg:sticky lg:top-36">
        <h2 className="flex items-center gap-2 border-b border-line pb-4 text-xl font-bold"><PackageCheck aria-hidden="true" className="size-5 shrink-0 text-primary" />{t("Your order", "আপনার অর্ডার")}</h2>
        <ul className="divide-y divide-line">
          {orderLines.map((item) => <li key={item.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 py-4 sm:gap-3">
            {item.image ? <img src={item.image.url} alt="" className="size-11 rounded-lg border border-line object-cover sm:size-14" /> : <span className="grid size-11 place-items-center rounded-lg bg-accent/25 sm:size-14"><Package aria-hidden="true" className="size-5 text-primary" /></span>}
            <div className="min-w-0"><p className="wrap-anywhere text-sm font-semibold">{item.productName}</p>{item.attributes.length ? <p className="wrap-anywhere text-xs text-muted">{item.attributes.map(({ value }) => value).join(" · ")}</p> : null}<p className="text-xs text-muted">{money(item.unitPrice)}</p></div>
            <strong className="text-sm">{money(item.lineTotal)}</strong>
            <div className="col-start-2 col-span-2 flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 rounded-lg border border-line" role="group" aria-label={`${t("Quantity", "পরিমাণ")} · ${item.productName}`}>
                <button type="button" aria-label={t("Decrease quantity", "পরিমাণ কমান")} className="grid size-10 place-items-center rounded-l-lg bg-background text-primary disabled:opacity-40" disabled={item.quantity <= 1 || submitting || cartUpdating} onClick={() => quickOrder ? setQuantity(quantity - 1) : void changeCartItem(item.id, item.quantity - 1)}><Minus aria-hidden="true" className="size-4" /></button>
                <span aria-live="polite" className="min-w-4 text-center text-sm">{item.quantity.toLocaleString(numberLocale)}</span>
                <button type="button" aria-label={t("Increase quantity", "পরিমাণ বাড়ান")} className="grid size-10 place-items-center rounded-r-lg bg-background text-primary disabled:opacity-40" disabled={item.quantity >= Math.min(item.availableStock, 99) || submitting || cartUpdating} onClick={() => quickOrder ? setQuantity(quantity + 1) : void changeCartItem(item.id, item.quantity + 1)}><Plus aria-hidden="true" className="size-4" /></button>
              </div>
              {!quickOrder ? <button type="button" aria-label={`${t("Remove", "সরান")} · ${item.productName}`} className="grid size-10 place-items-center rounded-lg text-error hover:bg-error/10" disabled={submitting || cartUpdating} onClick={() => void changeCartItem(item.id, 0)}><Trash2 aria-hidden="true" className="size-4" /></button> : null}
            </div>
          </li>)}
        </ul>
        <div className="border-t border-line py-4">
          {appliedCouponCode ? (
            <div className="flex items-center justify-between gap-2 rounded-card bg-success/10 px-3 py-2.5 text-sm text-success">
              <span className="flex min-w-0 items-center gap-2 font-semibold"><Tag className="size-4 shrink-0" aria-hidden="true" /><span className="truncate">{appliedCouponCode}</span></span>
              <Button type="button" variant="ghost" size="sm" disabled={couponBusy || submitting} onClick={() => void handleRemoveCoupon()}>{t("Remove", "সরান")}</Button>
            </div>
          ) : (
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  label={t("Coupon code", "কুপন কোড")}
                  placeholder={t("Enter coupon code", "কুপন কোড লিখুন")}
                  value={couponInput}
                  disabled={couponBusy || submitting}
                  className="uppercase"
                  onChange={(event) => setCouponInput(event.target.value.toUpperCase())}
                  onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void handleApplyCoupon(); } }}
                />
              </div>
              <Button type="button" variant="outline" className="h-11 shrink-0" disabled={!couponInput.trim() || couponBusy || submitting} onClick={() => void handleApplyCoupon()}>
                {couponBusy ? t("Applying…", "যাচাই হচ্ছে…") : t("Apply", "প্রয়োগ করুন")}
              </Button>
            </div>
          )}
        </div>
        <dl className="space-y-3 border-t border-line pt-4 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-muted">{t("Subtotal", "পণ্যের মোট দাম")}</dt><dd>{money(finalQuote?.subtotal ?? (quickOrder ? quickSubtotal : cart?.subtotal) ?? 0)}</dd></div>
          {(finalQuote?.discount ?? (quickOrder ? quickCouponDiscount : cart?.discount) ?? 0) > 0 ? <div className="flex justify-between gap-3 text-success"><dt>{t("Discount", "ছাড়")}</dt><dd>−{money(finalQuote?.discount ?? (quickOrder ? quickCouponDiscount : cart?.discount) ?? 0)}</dd></div> : null}
          <div className="flex justify-between gap-3"><dt className="text-muted">{t("Delivery charge", "ডেলিভারি খরচ")}</dt><dd className="text-right">{deliveryStatus}</dd></div>
          {finalQuote && finalQuote.paymentCharge > 0 ? <div className="flex justify-between gap-3"><dt className="text-muted">{t("Payment charge", "পেমেন্ট চার্জ")}</dt><dd>{money(finalQuote.paymentCharge)}</dd></div> : null}
          <div className="flex items-baseline justify-between gap-3 border-t border-line pt-4"><dt className="font-semibold">{t("Grand total", "সর্বমোট")}</dt><dd className="text-xl font-bold text-primary" aria-live="polite">{finalQuote ? money(finalQuote.grandTotal) : "—"}</dd></div>
        </dl>
        {finalQuote ? <p className="mt-4 wrap-anywhere rounded-card bg-accent/20 p-3 text-xs leading-5 text-muted"><span className="block font-semibold text-foreground">{activeDeliveryArea ? areaLabel(activeDeliveryArea) : finalQuote.delivery.locationLabel}</span>{t("Estimated delivery", "সম্ভাব্য ডেলিভারি সময়")} · {finalQuote.delivery.etaMinDays.toLocaleString(numberLocale)}–{finalQuote.delivery.etaMaxDays.toLocaleString(numberLocale)} {t("days", "দিন")}</p> : null}
        {destination && quote.isError ? <p className="mt-4 rounded-card bg-error/10 p-3 text-sm text-error" role="alert">{getErrorMessage(quote.error)}</p> : null}
      </aside>
    </div>
    <div className="sticky bottom-0 z-30 -mx-4 mt-4 border-t border-line bg-surface/95 px-4 pt-3 pb-[calc(.75rem+env(safe-area-inset-bottom))] backdrop-blur lg:hidden"><Button type="submit" size="lg" className="mx-auto w-full max-w-xl" disabled={!ready || submitting}>{submitting ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <LockKeyhole aria-hidden="true" className="size-4" />}{placeLabel}{!submitting && finalQuote && ` · ${money(finalQuote.grandTotal)}`}</Button></div>
  </form>;
}
