import { useQuery } from "@tanstack/react-query";
import { Banknote, Ban, Box, Check, ChevronDown, CircleDollarSign, Copy, CreditCard, Eye, FileImage, ImageUp, Link2, PackageCheck, Percent, Plus, ReceiptText, RefreshCw, RotateCcw, Save, Settings2, ShieldCheck, ShoppingCart, TicketPercent, Trash2, TrendingUp, Truck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";

import { AdminPageHeader, AdminTable, AdminToolbar, Notice, StatCard } from "@/components/admin/admin-resource-pages";
import { AdminSettingsHub } from "@/components/admin/admin-settings-hub";
import { HomepageControlPanel } from "@/components/admin/homepage-control-panel";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/form-controls";
import { ConfirmationDialog, Modal } from "@/components/ui/overlays";
import { Pagination } from "@/components/ui/pagination";
import { PriceDisplay } from "@/components/ui/price-display";
import { useToast } from "@/components/ui/toast";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  adminPlatformService, type AdminCoupon, type AdminCustomer, type AdminMedia, type AdminOrder, type AdminReview, type AnalyticsMetrics, type AnalyticsProduct, type MediaPurpose,
} from "@/services/admin-platform-service";
import { getErrorMessage } from "@/utils/get-error-message";

export type AdminPlatformKind = "orders" | "customers" | "payments" | "coupons" | "reviews" | "media" | "homepage" | "theme" | "analytics" | "settings";
const descriptions: Record<AdminPlatformKind, [string, string, string]> = {
  orders: ["Order operations", "Orders", "Find orders, update their status, and arrange delivery."],
  customers: ["Customer care", "Customers", "Search customer accounts, review contact state, and disable access safely."],
  payments: ["Money operations", "Payments", "Monitor server-verified payment state and provider mode without exposing credentials."],
  coupons: ["Promotions", "Coupons", "Create, edit, enable, and safely retire reusable promotion codes."],
  reviews: ["Trust & moderation", "Reviews", "Approve verified feedback, reject abuse, and remove inappropriate content."],
  media: ["Asset library", "Media", "Register and manage hosted assets; referenced files are protected from deletion."],
  homepage: ["Storefront CMS", "Homepage", "Show, hide, reorder, or add any section on your storefront homepage."],
  theme: ["Brand system", "Theme", "Control the storefront palette, shape, typography, and preferred appearance."],
  analytics: ["Financial intelligence", "Sales & profit", "Server-calculated revenue, cost, profit, and product performance from immutable order snapshots."],
  settings: ["Platform control", "Settings", "Change your store name, logo, contact details, delivery charges, and payment options."],
};

function PageState({ query, children }: { query: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown }; children: React.ReactNode }) {
  if (query.isLoading) return <LoadingState label="Loading admin records…" />;
  if (query.isError) return <ErrorState message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  return children;
}

function ListTools({ query, setQuery, status, setStatus, statuses }: { query: string; setQuery: (value: string) => void; status: string; setStatus: (value: string) => void; statuses: string[] }) {
  return <AdminToolbar><Input label="Search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search records" /><Select label="Status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{statuses.map((item) => <option key={item} value={item}>{item.replaceAll("-", " ")}</option>)}</Select></AdminToolbar>;
}

function formatOrderDetails(order: AdminOrder) {
  const addr = order.shippingAddressSnapshot;
  const name = addr?.recipientName?.trim() || "Guest checkout";
  const phone = addr?.phone?.trim();
  const fullAddress = `${[addr?.line1, addr?.line2, addr?.area, addr?.district, addr?.division].filter(Boolean).join(", ")}${addr?.postalCode ? ` ${addr.postalCode}` : ""}`;
  return [
    `Name: ${name}`,
    ...(phone ? [`Phone: ${phone}`] : []),
    ...(fullAddress ? [`Address: ${fullAddress}`] : []),
  ].join("\n");
}

const orderTransitions: Record<string, string[]> = {
  pending: ["confirmed"],
  confirmed: ["processing"],
  processing: ["ready-to-ship"],
  "ready-to-ship": ["shipment-created", "shipped"],
  "shipment-created": ["picked-up", "in-transit"],
  "picked-up": ["in-transit", "returned"],
  "in-transit": ["delivered", "returned"],
  shipped: ["delivered", "returned"],
  delivered: ["returned", "refunded"],
  returned: ["refunded"],
};

function OrderStatusSelect({ order, busy, onUpdate }: { order: AdminOrder; busy: boolean; onUpdate: (orderNumber: string, nextStatus: string) => void }) {
  const nextStatuses = orderTransitions[order.status] ?? [];
  if (!nextStatuses.length) {
    return <Badge tone={order.status === "cancelled" ? "error" : "neutral"}>{order.status.replaceAll("-", " ")}</Badge>;
  }
  return (
    <div className="relative inline-block">
      <select
        aria-label={`Order status for ${order.orderNumber}`}
        value={order.status}
        disabled={busy}
        onChange={(event) => {
          const next = event.target.value;
          if (next && next !== order.status) onUpdate(order.orderNumber, next);
        }}
        className="theme-control h-9 cursor-pointer appearance-none pl-3 pr-8 text-xs font-semibold capitalize text-foreground disabled:opacity-50"
      >
        <option value={order.status}>{order.status.replaceAll("-", " ")}</option>
        {nextStatuses.map((next) => (
          <option key={next} value={next}>{next.replaceAll("-", " ")}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
    </div>
  );
}

function OrdersPage() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [shipmentStatus, setShipmentStatus] = useState("");
  const [sort, setSort] = useState("newest");
  const [copiedOrderId, setCopiedOrderId] = useState<string>();
  const [updatingOrder, setUpdatingOrder] = useState<string>();
  const debouncedQuery = useDebouncedValue(q, 300);
  const result = useQuery({ queryKey: ["admin-platform", "orders", page, debouncedQuery, status, paymentStatus, shipmentStatus, sort], queryFn: () => adminPlatformService.orders({ page, q: debouncedQuery || undefined, status: status || undefined, paymentStatus: paymentStatus || undefined, shipmentStatus: shipmentStatus || undefined, sort }) });
  const resetPage = (action: () => void) => { action(); setPage(1); };
  const updateOrderStatus = async (orderNumber: string, nextStatus: string) => {
    setUpdatingOrder(orderNumber);
    try {
      await adminPlatformService.updateOrder(orderNumber, nextStatus);
      await result.refetch();
      toast(`Order ${orderNumber} moved to ${nextStatus.replaceAll("-", " ")}.`, "success");
    } catch (error) {
      toast(getErrorMessage(error), "error");
    } finally {
      setUpdatingOrder(undefined);
    }
  };
  const copyDetails = async (order: AdminOrder) => {
    try {
      await navigator.clipboard.writeText(formatOrderDetails(order));
      setCopiedOrderId(order.id);
      window.setTimeout(() => setCopiedOrderId((current) => (current === order.id ? undefined : current)), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };
  const orderCards = result.data?.items.map((order: AdminOrder) => (
    <Card key={order.id} className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to={`/admin/orders/${order.orderNumber}`} className="break-all font-bold text-foreground hover:text-primary">{order.orderNumber}</Link>
          <p className="mt-1 text-xs text-muted">{new Date(order.placedAt).toLocaleDateString("en-BD", { dateStyle: "medium" })} · {order.itemCount} item{order.itemCount === 1 ? "" : "s"}</p>
        </div>
        <PriceDisplay amount={order.grandTotal / 100} />
      </div>
      <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div><span className="block text-xs uppercase tracking-wide text-muted">Customer</span><span className="font-semibold">{order.shippingAddressSnapshot?.recipientName ?? "Guest checkout"}</span>{order.shippingAddressSnapshot?.phone ? <span className="block text-xs text-muted">{order.shippingAddressSnapshot.phone}</span> : null}</div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end"><OrderStatusSelect order={order} busy={updatingOrder === order.orderNumber} onUpdate={(num, next) => void updateOrderStatus(num, next)} /><Badge tone={order.shipmentStatus === "delivered" ? "success" : order.shipmentStatus === "failed" || order.shipmentStatus === "cancelled" ? "error" : "neutral"}>{order.shipmentStatus.replaceAll("-", " ")}</Badge></div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button asChild size="sm" variant="outline"><Link to={`/admin/orders/${order.orderNumber}`}><Eye className="size-4" />Open order</Link></Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => void copyDetails(order)}>
          {copiedOrderId === order.id ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
          {copiedOrderId === order.id ? "Copied" : "Copy details"}
        </Button>
      </div>
    </Card>
  ));

  return <>
    <AdminToolbar><Input label="Search orders" value={q} onChange={(event) => resetPage(() => setQ(event.target.value))} placeholder="Order, customer, phone, product, SKU" /><Select label="Order status" value={status} onChange={(event) => resetPage(() => setStatus(event.target.value))}><option value="">All order states</option>{["pending", "confirmed", "processing", "ready-to-ship", "shipment-created", "picked-up", "in-transit", "delivered", "cancelled", "returned", "refunded"].map((item) => <option key={item} value={item}>{item.replaceAll("-", " ")}</option>)}</Select><Select label="Payment" value={paymentStatus} onChange={(event) => resetPage(() => setPaymentStatus(event.target.value))}><option value="">All payments</option>{["unpaid", "pending", "paid", "failed", "cancelled", "refunded"].map((item) => <option key={item}>{item}</option>)}</Select><Select label="Shipment" value={shipmentStatus} onChange={(event) => resetPage(() => setShipmentStatus(event.target.value))}><option value="">All shipments</option>{["unassigned", "pending", "shipment-created", "picked-up", "in-transit", "out-for-delivery", "delivered", "failed", "returned", "cancelled"].map((item) => <option key={item}>{item}</option>)}</Select><Select label="Sort" value={sort} onChange={(event) => resetPage(() => setSort(event.target.value))}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="total-high">Total: high to low</option><option value="total-low">Total: low to high</option></Select></AdminToolbar>
    <PageState query={result}>
      {result.data?.items.length ? <>
        <div className="grid gap-3 xl:hidden">{orderCards}</div>
        <div className="hidden xl:block"><AdminTable headers={["Order", "Customer", "Status", "Shipment", "Total", "Action"]}>{result.data.items.map((order: AdminOrder) => <tr key={order.id}><td className="px-4 py-4"><Link to={`/admin/orders/${order.orderNumber}`} className="font-bold text-foreground hover:text-primary">{order.orderNumber}</Link><span className="mt-1 block text-xs text-muted">{new Date(order.placedAt).toLocaleDateString("en-BD", { dateStyle: "medium" })} · {order.itemCount} item{order.itemCount === 1 ? "" : "s"}</span></td><td className="px-4 py-4 text-muted"><span className="font-semibold text-foreground">{order.shippingAddressSnapshot?.recipientName ?? "Guest checkout"}</span>{order.shippingAddressSnapshot?.phone ? <span className="mt-1 block text-xs">{order.shippingAddressSnapshot.phone}</span> : null}</td><td className="whitespace-nowrap px-4 py-4"><OrderStatusSelect order={order} busy={updatingOrder === order.orderNumber} onUpdate={(num, next) => void updateOrderStatus(num, next)} /></td><td className="whitespace-nowrap px-4 py-4"><Badge tone={order.shipmentStatus === "delivered" ? "success" : order.shipmentStatus === "failed" || order.shipmentStatus === "cancelled" ? "error" : "neutral"}>{order.shipmentStatus.replaceAll("-", " ")}</Badge></td><td className="whitespace-nowrap px-4 py-4"><PriceDisplay amount={order.grandTotal / 100} /></td><td className="whitespace-nowrap px-4 py-4"><div className="flex items-center gap-1.5"><Button asChild size="sm" variant="outline"><Link to={`/admin/orders/${order.orderNumber}`}><Eye className="size-4" />Open</Link></Button><Button type="button" size="sm" variant="ghost" onClick={() => void copyDetails(order)}>{copiedOrderId === order.id ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}{copiedOrderId === order.id ? "Copied" : "Copy details"}</Button></div></td></tr>)}</AdminTable></div>
        <div className="mt-5"><Pagination page={result.data.pagination.page} pageCount={result.data.pagination.totalPages} onPageChange={setPage} /></div>
      </> : <EmptyState title="No orders found" description="Try clearing one or more search or status filters." />}
    </PageState>
  </>;
}

function CustomersPage() {
  const [page, setPage] = useState(1); const [q, setQ] = useState(""); const [status, setStatus] = useState(""); const [message, setMessage] = useState("");
  const result = useQuery({ queryKey: ["admin-platform", "customers", page, q, status], queryFn: () => adminPlatformService.customers({ page, q: q || undefined, status: status || undefined }) });
  const toggle = async (customer: AdminCustomer) => { try { const next = customer.status === "active" ? "disabled" : "active"; await adminPlatformService.updateCustomer(customer.id, { status: next }); setMessage(`${customer.displayName} is now ${next}.`); await result.refetch(); } catch (error) { setMessage(getErrorMessage(error)); } };
  return <><ListTools query={q} setQuery={(value) => { setQ(value); setPage(1); }} status={status} setStatus={setStatus} statuses={["active", "disabled"]} />{message ? <Notice>{message}</Notice> : null}<PageState query={result}>{result.data?.items.length ? <><AdminTable headers={["Customer", "Contact", "Joined", "Status", "Action"]}>{result.data.items.map((customer) => <tr key={customer.id}><td className="px-4 py-4 font-bold">{customer.displayName}</td><td className="px-4 py-4 text-muted">{customer.email ?? customer.phone ?? "—"}</td><td className="px-4 py-4 text-muted">{new Date(customer.createdAt).toLocaleDateString()}</td><td className="px-4 py-4"><Badge tone={customer.status === "active" ? "success" : "error"}>{customer.status}</Badge></td><td className="px-4 py-4"><ConfirmationDialog trigger={<Button size="sm" variant="outline">{customer.status === "active" ? "Disable" : "Enable"}</Button>} title={`${customer.status === "active" ? "Disable" : "Enable"} ${customer.displayName}?`} description={customer.status === "active" ? "The customer will be signed out and blocked from protected account routes. Historical orders remain unchanged." : "The customer will regain account access."} confirmLabel={customer.status === "active" ? "Disable account" : "Enable account"} onConfirm={() => void toggle(customer)} /></td></tr>)}</AdminTable><div className="mt-5"><Pagination page={result.data.pagination.page} pageCount={result.data.pagination.totalPages} onPageChange={setPage} /></div></> : <EmptyState title="No customers found" description="Try a different search or status filter." />}</PageState></>;
}

function PaymentsPage() {
  const [page, setPage] = useState(1); const [status, setStatus] = useState("");
  const result = useQuery({ queryKey: ["admin-platform", "payments", page, status], queryFn: () => adminPlatformService.payments({ page, status: status || undefined }) });
  return <><AdminToolbar><Select label="Payment status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All statuses</option>{["pending", "authorized", "paid", "failed", "refunded", "cancelled"].map((item) => <option key={item}>{item}</option>)}</Select><Button asChild variant="outline"><Link to="/admin/settings/checkout"><Settings2 className="size-4" />Configure methods</Link></Button></AdminToolbar><PageState query={result}>{result.data?.items.length ? <><AdminTable headers={["Order", "Method", "Provider", "Verification", "Status", "Amount"]}>{result.data.items.map((payment) => <tr key={payment.id}><td className="px-4 py-4 font-bold">{payment.order?.orderNumber ?? "—"}</td><td className="px-4 py-4">{payment.method.replaceAll("-", " ")}</td><td className="px-4 py-4 text-muted">{payment.provider ?? "COD"}<span className="block text-xs">{payment.mode}</span></td><td className="px-4 py-4"><Badge tone={payment.verification === "live-verified" ? "success" : payment.verification === "demo-simulated" ? "warning" : "neutral"}>{payment.verification}</Badge></td><td className="px-4 py-4"><Badge>{payment.status}</Badge></td><td className="px-4 py-4"><PriceDisplay amount={payment.amount / 100} /></td></tr>)}</AdminTable><div className="mt-5"><Pagination page={result.data.pagination.page} pageCount={result.data.pagination.totalPages} onPageChange={setPage} /></div></> : <EmptyState title="No payments found" description="Payment attempts will appear after checkout." />}</PageState></>;
}

function CouponForm({ item, close, saved }: { item?: AdminCoupon; close: () => void; saved: () => Promise<unknown> }) {
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); setBusy(true); setError(""); const data = new FormData(event.currentTarget); const type = String(data.get("discountType")) as "percent" | "fixed"; const rawValue = Number(data.get("value")); const usageLimit = Number(data.get("usageLimit")); const input = { code: String(data.get("code")), description: String(data.get("description") ?? ""), discountType: type, value: type === "fixed" ? Math.round(rawValue * 100) : rawValue, minimumSubtotal: Math.round(Number(data.get("minimumSubtotal")) * 100), ...(usageLimit ? { usageLimit } : {}), active: data.get("active") === "true" }; try { if (item) await adminPlatformService.updateCoupon(item.id, input); else await adminPlatformService.createCoupon(input); await saved(); close(); } catch (reason) { setError(getErrorMessage(reason)); } finally { setBusy(false); } };
  return <form className="grid gap-4" onSubmit={submit}>{error ? <Notice tone="error">{error}</Notice> : null}<div className="grid gap-4 sm:grid-cols-2"><Input label="Code" name="code" defaultValue={item?.code} required /><Select label="Discount type" name="discountType" defaultValue={item?.discountType ?? "percent"}><option value="percent">Percent</option><option value="fixed">Fixed BDT</option></Select></div><Input label="Value" name="value" type="number" min="1" defaultValue={item ? item.discountType === "fixed" ? item.value / 100 : item.value : 10} required /><Input label="Minimum subtotal (BDT)" name="minimumSubtotal" type="number" min="0" defaultValue={(item?.minimumSubtotal ?? 0) / 100} /><Input label="Usage limit (optional)" name="usageLimit" type="number" min="1" defaultValue={item?.usageLimit} /><Textarea label="Description" name="description" defaultValue={item?.description} /><Select label="Status" name="active" defaultValue={String(item?.active ?? true)}><option value="true">Active</option><option value="false">Inactive</option></Select><Button type="submit" disabled={busy}><Save className="size-4" />{busy ? "Saving…" : "Save coupon"}</Button></form>;
}

function CouponsPage() {
  const [page, setPage] = useState(1); const [q, setQ] = useState(""); const [status, setStatus] = useState(""); const [open, setOpen] = useState(false); const [edit, setEdit] = useState<AdminCoupon>(); const [message, setMessage] = useState("");
  const result = useQuery({ queryKey: ["admin-platform", "coupons", page, q, status], queryFn: () => adminPlatformService.coupons({ page, q: q || undefined, status: status || undefined }) });
  const remove = async (item: AdminCoupon) => { try { const response = await adminPlatformService.deleteCoupon(item.id); setMessage(response.archived ? "Used coupon was safely deactivated." : "Unused coupon deleted."); await result.refetch(); } catch (error) { setMessage(getErrorMessage(error)); } };
  return <><ListTools query={q} setQuery={setQ} status={status} setStatus={setStatus} statuses={["active", "inactive"]} /><Button className="mb-4" onClick={() => { setEdit(undefined); setOpen(true); }}><Plus className="size-4" />New coupon</Button>{message ? <Notice>{message}</Notice> : null}<Modal open={open} onOpenChange={setOpen} title={edit ? `Edit ${edit.code}` : "Create coupon"} description="All fixed money values are stored and calculated server-side."><CouponForm {...(edit ? { item: edit } : {})} close={() => setOpen(false)} saved={() => result.refetch()} /></Modal><PageState query={result}>{result.data?.items.length ? <><AdminTable headers={["Code", "Discount", "Minimum", "Usage", "Status", "Actions"]}>{result.data.items.map((item) => <tr key={item.id}><td className="px-4 py-4 font-black">{item.code}<span className="mt-1 block text-xs font-normal text-muted">{item.description}</span></td><td className="px-4 py-4">{item.discountType === "percent" ? `${item.value}%` : <PriceDisplay amount={item.value / 100} />}</td><td className="px-4 py-4"><PriceDisplay amount={item.minimumSubtotal / 100} /></td><td className="px-4 py-4">{item.usageCount}{item.usageLimit ? ` / ${item.usageLimit}` : ""}</td><td className="px-4 py-4"><Badge tone={item.active ? "success" : "neutral"}>{item.active ? "active" : "inactive"}</Badge></td><td className="px-4 py-4"><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => { setEdit(item); setOpen(true); }}>Edit</Button><ConfirmationDialog trigger={<Button size="sm" variant="ghost"><Trash2 className="size-4" />Remove</Button>} title={`Remove ${item.code}?`} description="Unused coupons are deleted. Used coupons are deactivated so historical order discounts remain explainable." confirmLabel="Remove safely" onConfirm={() => void remove(item)} /></div></td></tr>)}</AdminTable><div className="mt-5"><Pagination page={result.data.pagination.page} pageCount={result.data.pagination.totalPages} onPageChange={setPage} /></div></> : <EmptyState title="No coupons found" description="Create a promotion code for the storefront." />}</PageState></>;
}

function ReviewsPage() {
  const [status, setStatus] = useState(""); const [message, setMessage] = useState(""); const result = useQuery({ queryKey: ["admin-platform", "reviews", status], queryFn: () => adminPlatformService.reviews({ status: status || undefined }) });
  const update = async (item: AdminReview, next?: AdminReview["status"]) => { try { if (next) await adminPlatformService.updateReview(item.id, next); else await adminPlatformService.deleteReview(item.id); setMessage(next ? `Review marked ${next}.` : "Review deleted."); await result.refetch(); } catch (error) { setMessage(getErrorMessage(error)); } };
  return <><AdminToolbar><Select label="Moderation status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option>pending</option><option>approved</option><option>rejected</option></Select></AdminToolbar>{message ? <Notice>{message}</Notice> : null}<PageState query={result}>{result.data?.items.length ? <AdminTable headers={["Product", "Customer", "Review", "Status", "Actions"]}>{result.data.items.map((item) => <tr key={item.id}><td className="px-4 py-4 font-bold">{item.product?.name ?? "Product"}<span className="block text-xs font-normal text-muted">{item.rating}/5 · {item.verifiedPurchase ? "Verified purchase" : "Unverified"}</span></td><td className="px-4 py-4 text-muted">{item.customer?.displayName ?? "Customer"}</td><td className="max-w-sm px-4 py-4"><p className="line-clamp-2">{item.body}</p></td><td className="px-4 py-4"><Badge tone={item.status === "approved" ? "success" : item.status === "rejected" ? "error" : "warning"}>{item.status}</Badge></td><td className="px-4 py-4"><div className="flex flex-wrap gap-1"><Button size="sm" variant="ghost" onClick={() => void update(item, "approved")}>Approve</Button><Button size="sm" variant="ghost" onClick={() => void update(item, "rejected")}>Reject</Button><ConfirmationDialog trigger={<Button size="sm" variant="ghost">Delete</Button>} title="Delete this review?" description="This removes the review content from the customer and product record." confirmLabel="Delete review" onConfirm={() => void update(item)} /></div></td></tr>)}</AdminTable> : <EmptyState title="No reviews found" description="Customer product reviews will appear here." />}</PageState></>;
}

function HomepagePage() {
  return <HomepageControlPanel />;
}

function MediaForm({ close, saved }: { close: () => void; saved: () => Promise<unknown> }) {
  const [error, setError] = useState(""); const submit = async (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const data = new FormData(event.currentTarget); const publicUrl = String(data.get("publicUrl")); const alt = String(data.get("alt")); try { await adminPlatformService.createMedia({ kind: String(data.get("kind")) as AdminMedia["kind"], purpose: String(data.get("purpose")) as MediaPurpose, storageProvider: String(data.get("storageProvider")), storageKey: String(data.get("storageKey")), ...(publicUrl ? { publicUrl } : {}), mimeType: String(data.get("mimeType")), sizeBytes: Number(data.get("sizeBytes")), ...(alt ? { alt } : {}), status: "ready" }); await saved(); close(); } catch (reason) { setError(getErrorMessage(reason)); } };
  return <form className="grid gap-4" onSubmit={submit}>{error ? <Notice tone="error">{error}</Notice> : null}<div className="grid gap-4 sm:grid-cols-2"><Select label="Asset type" name="kind"><option>image</option><option>video</option><option>document</option></Select><Select label="Purpose" name="purpose" defaultValue="general">{mediaPurposeOptions.map((purpose) => <option key={purpose} value={purpose}>{purpose.replaceAll("-", " ")}</option>)}</Select><Input label="Storage provider" name="storageProvider" defaultValue="external" required /></div><Input label="Storage key" name="storageKey" placeholder="catalog/device-front.webp" required /><Input label="Public URL" name="publicUrl" type="url" required /><div className="grid gap-4 sm:grid-cols-2"><Input label="MIME type" name="mimeType" defaultValue="image/webp" required /><Input label="Size (bytes)" name="sizeBytes" type="number" min="0" defaultValue="0" required /></div><Input label="Accessible alt text" name="alt" /><Button type="submit"><FileImage className="size-4" />Register media</Button></form>;
}

const mediaPurposeOptions: MediaPurpose[] = ["product", "product-gallery", "brand-logo", "category", "hero", "banner", "promotion", "homepage", "favicon", "general"];
const mediaVariants = (item: AdminMedia) => item.variants ?? [];
const mediaPurpose = (item: AdminMedia) => item.purpose ?? "general";

function UploadMediaForm({ replace, close, saved }: { replace?: AdminMedia; close: () => void; saved: () => Promise<unknown> }) {
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); setError(""); const data = new FormData(event.currentTarget); const file = data.get("file"); if (!(file instanceof File) || !file.size) { setError("Choose an image file."); return; } setBusy(true); try { const purpose = String(data.get("purpose")) as MediaPurpose; const alt = String(data.get("alt") ?? "").trim(); if (replace) await adminPlatformService.replaceMedia(replace.id, file, purpose, alt || undefined); else await adminPlatformService.uploadMedia(file, purpose, alt || undefined); await saved(); close(); } catch (reason) { setError(getErrorMessage(reason)); } finally { setBusy(false); } };
  return <form className="grid gap-4" onSubmit={submit}>{error ? <Notice tone="error">{error}</Notice> : null}<label className="grid min-h-36 cursor-pointer place-items-center rounded-card border border-dashed border-primary/45 bg-accent/10 p-5 text-center transition hover:bg-accent/20"><span><ImageUp className="mx-auto size-8 text-primary" /><strong className="mt-2 block">Choose an image</strong><span className="mt-1 block text-xs text-muted">JPEG, PNG, WebP or AVIF · up to 12 MB</span></span><input className="sr-only" type="file" name="file" accept="image/jpeg,image/png,image/webp,image/avif" required /></label><div className="grid gap-4 sm:grid-cols-2"><Select label="Purpose" name="purpose" defaultValue={replace ? mediaPurpose(replace) : "product-gallery"}>{mediaPurposeOptions.map((purpose) => <option key={purpose} value={purpose}>{purpose.replaceAll("-", " ")}</option>)}</Select><Input label="Accessible alt text" name="alt" defaultValue={replace?.alt} maxLength={180} /></div><p className="text-xs leading-5 text-muted">The server verifies the real image content and dimensions, then creates responsive WebP and AVIF variants. Existing references keep the same asset ID when replacing.</p><Button type="submit" disabled={busy}>{replace ? <RefreshCw className="size-4" /> : <ImageUp className="size-4" />}{busy ? "Processing…" : replace ? "Replace image" : "Upload and optimize"}</Button></form>;
}

function AssignMediaForm({ item, close, saved }: { item: AdminMedia; close: () => void; saved: (message: string) => void }) {
  const [targetType, setTargetType] = useState<"product-gallery" | "brand-logo" | "category-image" | "homepage-media" | "favicon">("product-gallery"); const [error, setError] = useState("");
  const needsId = targetType !== "favicon";
  const submit = async (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const data = new FormData(event.currentTarget); try { await adminPlatformService.assignMedia(item.id, { targetType, ...(needsId ? { targetId: String(data.get("targetId")) } : {}) }); saved(`Assigned ${item.alt ?? "media"} as ${targetType.replaceAll("-", " ")}.`); close(); } catch (reason) { setError(getErrorMessage(reason)); } };
  return <form className="grid gap-4" onSubmit={submit}>{error ? <Notice tone="error">{error}</Notice> : null}<Select label="Assign as" value={targetType} onChange={(event) => setTargetType(event.target.value as typeof targetType)}><option value="product-gallery">Product gallery image</option><option value="brand-logo">Brand logo</option><option value="category-image">Category image</option><option value="homepage-media">Homepage section media</option><option value="favicon">Favicon</option></Select>{needsId ? <Input label="Target record ID" name="targetId" pattern="[0-9a-fA-F]{24}" hint="Product, Brand, Category, or Homepage section ObjectId" required /> : <Notice>This updates the global website identity immediately.</Notice>}<Button type="submit"><Link2 className="size-4" />Assign media</Button></form>;
}

function MediaPage() {
  const [q, setQ] = useState(""); const [purpose, setPurpose] = useState(""); const [status, setStatus] = useState(""); const [uploadOpen, setUploadOpen] = useState(false); const [registerOpen, setRegisterOpen] = useState(false); const [preview, setPreview] = useState<AdminMedia>(); const [replace, setReplace] = useState<AdminMedia>(); const [assign, setAssign] = useState<AdminMedia>(); const [message, setMessage] = useState("");
  const result = useQuery({ queryKey: ["admin-platform", "media", q, purpose, status], queryFn: () => adminPlatformService.media({ q: q || undefined, purpose: purpose || undefined, status: status || undefined, limit: 60 }) });
  const remove = async (item: AdminMedia) => { try { await adminPlatformService.deleteMedia(item.id); setMessage("Unused media and its current optimized objects were deleted."); await result.refetch(); } catch (error) { setMessage(getErrorMessage(error)); } };
  const copyUrl = async (item: AdminMedia) => { if (!item.publicUrl) return; try { await navigator.clipboard.writeText(item.publicUrl); setMessage("Media URL copied."); } catch { setMessage(item.publicUrl); } };
  return <><AdminToolbar><Input label="Search media" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Name, alt text, key, or MIME" /><Select label="Purpose" value={purpose} onChange={(event) => setPurpose(event.target.value)}><option value="">All purposes</option>{mediaPurposeOptions.map((item) => <option key={item} value={item}>{item.replaceAll("-", " ")}</option>)}</Select><Select label="Status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="ready">Ready</option><option value="processing">Processing</option><option value="failed">Failed</option><option value="archived">Archived</option></Select><div className="flex flex-wrap gap-2"><Button onClick={() => setUploadOpen(true)}><ImageUp className="size-4" />Upload</Button><Button variant="outline" onClick={() => setRegisterOpen(true)}><Plus className="size-4" />Register URL</Button></div></AdminToolbar>{message ? <Notice>{message}</Notice> : null}
    <Modal open={uploadOpen} onOpenChange={setUploadOpen} title="Upload media" description="Securely inspect, optimize, and send an image to the configured object-storage provider."><UploadMediaForm close={() => setUploadOpen(false)} saved={() => result.refetch()} /></Modal>
    <Modal open={registerOpen} onOpenChange={setRegisterOpen} title="Register hosted media" description="Use this for an asset already hosted by another trusted provider."><MediaForm close={() => setRegisterOpen(false)} saved={() => result.refetch()} /></Modal>
    <Modal open={Boolean(preview)} onOpenChange={(open) => { if (!open) setPreview(undefined); }} title={preview?.alt ?? preview?.originalName ?? "Media preview"} {...(preview ? { description: `${preview.width ?? "?"}×${preview.height ?? "?"} · ${mediaVariants(preview).length} optimized variants · version ${preview.version ?? 1}` } : {})}>{preview?.publicUrl ? <div className="grid gap-4"><img src={preview.publicUrl} alt={preview.alt ?? ""} className="max-h-[65vh] w-full rounded-card bg-background object-contain" /><div className="grid gap-2 text-xs text-muted sm:grid-cols-2"><span>Provider: {preview.storageProvider}</span><span>Purpose: {mediaPurpose(preview).replaceAll("-", " ")}</span><span>Primary: {(preview.sizeBytes / 1024).toFixed(1)} KB</span><span>Formats: {[...new Set(mediaVariants(preview).map((item) => item.format))].join(", ") || preview.mimeType}</span></div></div> : <EmptyState title="Preview unavailable" description="This asset has no public preview URL." />}</Modal>
    <Modal open={Boolean(replace)} onOpenChange={(open) => { if (!open) setReplace(undefined); }} title="Replace media" description="The asset ID remains stable, so product and CMS references continue working.">{replace ? <UploadMediaForm replace={replace} close={() => setReplace(undefined)} saved={() => result.refetch()} /> : null}</Modal>
    <Modal open={Boolean(assign)} onOpenChange={(open) => { if (!open) setAssign(undefined); }} title="Assign media" description="Connect this ready asset without copying URLs into records.">{assign ? <AssignMediaForm item={assign} close={() => setAssign(undefined)} saved={(value) => { setMessage(value); void result.refetch(); }} /> : null}</Modal>
    <PageState query={result}>{result.data?.items.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{result.data.items.map((item) => <Card key={item.id} className="overflow-hidden"><button type="button" className="relative block aspect-[4/3] w-full overflow-hidden bg-background" onClick={() => setPreview(item)} aria-label={`Preview ${item.alt ?? item.originalName ?? "media"}`}>{item.kind === "image" && item.publicUrl ? <img src={item.publicUrl} srcSet={mediaVariants(item).filter((variant) => variant.format === "webp").map((variant) => `${variant.publicUrl} ${variant.width}w`).join(", ") || undefined} sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw" alt={item.alt ?? ""} className="size-full object-cover transition duration-300 hover:scale-[1.03]" loading="lazy" decoding="async" /> : <span className="grid size-full place-items-center"><FileImage className="size-10 text-muted" /></span>}<span className="absolute left-3 top-3"><Badge tone={item.status === "ready" ? "success" : item.status === "failed" ? "error" : "warning"}>{item.status}</Badge></span></button><div className="p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="truncate font-black">{item.alt ?? item.originalName ?? item.storageKey}</h2><p className="mt-1 truncate text-xs text-muted">{mediaPurpose(item).replaceAll("-", " ")} · {item.storageProvider}</p></div><span className="shrink-0 text-xs font-bold text-muted">v{item.version ?? 1}</span></div><p className="mt-3 text-xs text-muted">{item.width && item.height ? `${item.width}×${item.height} · ` : ""}{(item.sizeBytes / 1024).toFixed(1)} KB · {mediaVariants(item).length} variants</p><div className="mt-4 grid grid-cols-2 gap-2"><Button size="sm" variant="outline" disabled={!item.publicUrl} onClick={() => void copyUrl(item)}><Copy className="size-4" />Copy URL</Button><Button size="sm" variant="outline" disabled={item.status !== "ready" || item.kind !== "image"} onClick={() => setAssign(item)}><Link2 className="size-4" />Assign</Button><Button size="sm" variant="ghost" disabled={item.kind !== "image"} onClick={() => setReplace(item)}><RefreshCw className="size-4" />Replace</Button><ConfirmationDialog trigger={<Button size="sm" variant="ghost"><Trash2 className="size-4" />Delete</Button>} title="Delete media asset?" description="Deletion is blocked if products, variants, categories, brands, CMS, reviews, returns, users, or site settings reference it." confirmLabel="Delete if unused" onConfirm={() => void remove(item)} /></div></div></Card>)}</div> : <EmptyState title="No media found" description="Upload the first optimized catalog or homepage image." />}</PageState></>;
}

function ThemePage() {
  return <AdminSettingsHub initialTab="theme" />;
}

const comparisonText = (change: number | null) => change == null ? "No prior baseline" : `${change > 0 ? "+" : ""}${change}% vs previous period`;
const compactMoney = (value: number) => `BDT ${new Intl.NumberFormat("en-BD", { notation: "compact", maximumFractionDigits: 1 }).format(value / 100)}`;
const shortDate = (value: string) => new Intl.DateTimeFormat("en-BD", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));

function AnalyticsLineChart({ data, metric, label }: { data: Array<{ date: string; sales: number; profit: number; orders: number }>; metric: "sales" | "profit"; label: string }) {
  const values = data.map((point) => point[metric]);
  const low = Math.min(0, ...values); const high = Math.max(0, ...values); const span = Math.max(1, high - low);
  const points = data.map((point, index) => `${24 + (index * 572) / Math.max(1, data.length - 1)},${184 - ((point[metric] - low) / span) * 148}`).join(" ");
  return <Card className="p-4 sm:p-5"><div className="flex items-end justify-between gap-3"><div><p className="text-xs font-black uppercase tracking-[.14em] text-muted">{label}</p><p className="mt-1 text-xs text-muted">Daily · BDT</p></div><strong>{compactMoney(values.reduce((sum, value) => sum + value, 0))}</strong></div><svg viewBox="0 0 620 220" className="mt-4 h-auto w-full overflow-visible" role="img" aria-label={`${label} from ${data[0]?.date ?? ""} to ${data.at(-1)?.date ?? ""}`}><defs><linearGradient id={`analytics-${metric}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--tc-primary)" stopOpacity=".24" /><stop offset="1" stopColor="var(--tc-primary)" stopOpacity="0" /></linearGradient></defs>{[36, 85, 134, 184].map((y) => <line key={y} x1="24" x2="596" y1={y} y2={y} stroke="var(--tc-border)" strokeWidth="1" />)}<polyline points={`24,184 ${points} 596,184`} fill={`url(#analytics-${metric})`} stroke="none" /><polyline points={points} fill="none" stroke="var(--tc-primary)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />{data.map((point, index) => <circle key={point.date} cx={24 + (index * 572) / Math.max(1, data.length - 1)} cy={184 - ((point[metric] - low) / span) * 148} r="4" fill="var(--tc-surface)" stroke="var(--tc-primary)" strokeWidth="3"><title>{point.date}: BDT {Math.round(point[metric] / 100).toLocaleString("en-BD")}</title></circle>)}<text x="24" y="211" fill="var(--tc-muted-text)" fontSize="12">{shortDate(data[0]?.date ?? "")}</text><text x="596" y="211" fill="var(--tc-muted-text)" fontSize="12" textAnchor="end">{shortDate(data.at(-1)?.date ?? "")}</text></svg></Card>;
}

function OrdersChart({ data }: { data: Array<{ date: string; orders: number }> }) {
  const highest = Math.max(1, ...data.map((point) => point.orders));
  return <Card className="p-4 sm:p-5"><div className="flex items-end justify-between gap-3"><div><p className="text-xs font-black uppercase tracking-[.14em] text-muted">Orders</p><p className="mt-1 text-xs text-muted">Recognized orders per calendar day</p></div><strong>{data.reduce((sum, point) => sum + point.orders, 0)}</strong></div><div className="mt-6 flex h-44 items-end gap-2" role="img" aria-label="Daily order count">{data.map((point) => <div key={point.date} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2"><span className="text-[.65rem] font-bold">{point.orders}</span><span className="w-full rounded-t-lg bg-primary/80" style={{ height: `${Math.max(point.orders ? 10 : 2, (point.orders / highest) * 116)}px` }} title={`${point.date}: ${point.orders} orders`} /><span className="hidden text-[.6rem] text-muted sm:block">{shortDate(point.date)}</span></div>)}</div></Card>;
}

function ProductPerformance({ products }: { products: AnalyticsProduct[] }) {
  const highest = Math.max(1, ...products.map((product) => product.revenue));
  return <Card className="p-4 sm:p-5"><div className="flex items-end justify-between gap-3"><div><p className="text-xs font-black uppercase tracking-[.14em] text-muted">Product performance</p><p className="mt-1 text-xs text-muted">Net merchandise revenue after allocated discounts</p></div><PackageCheck className="size-5 text-primary" /></div>{products.length ? <div className="mt-5 grid gap-4">{products.map((product) => <div key={product.id}><div className="flex items-start justify-between gap-3 text-sm"><div className="min-w-0"><p className="truncate font-bold">{product.name}</p><p className="truncate text-xs text-muted">{product.skus.join(", ")} · {product.quantity} sold</p></div><div className="shrink-0 text-right"><strong>{compactMoney(product.revenue)}</strong><span className="block text-xs text-success">{compactMoney(product.profit)} profit</span></div></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-accent/20"><span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(3, (product.revenue / highest) * 100)}%` }} /></div></div>)}</div> : <p className="mt-6 text-sm text-muted">No recognized product sales in this period.</p>}</Card>;
}

function TopProductList({ title, products, metric }: { title: string; products: AnalyticsProduct[]; metric: "quantity" | "revenue" | "profit" }) {
  return <Card className="p-4 sm:p-5"><h3 className="font-black">{title}</h3><div className="mt-4 grid gap-3">{products.length ? products.map((product, index) => <div key={product.id} className="flex items-center gap-3 border-b border-line pb-3 last:border-0 last:pb-0"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent/25 text-xs font-black text-primary">{index + 1}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{product.name}</p><p className="truncate text-xs text-muted">{product.skus.join(", ")}</p></div><strong className="shrink-0 text-sm">{metric === "quantity" ? `${product.quantity} sold` : compactMoney(product[metric])}</strong></div>) : <p className="text-sm text-muted">No products to rank.</p>}</div></Card>;
}

function AnalyticsPage() {
  const [days, setDays] = useState<3 | 7 | 30>(7);
  const result = useQuery({ queryKey: ["admin-platform", "analytics", days], queryFn: () => adminPlatformService.analytics(days) });
  const moneyMetric = (metrics: AnalyticsMetrics, key: keyof AnalyticsMetrics) => <PriceDisplay amount={Number(metrics[key]) / 100} />;
  return <><div className="mb-5 flex flex-col gap-3 rounded-card border border-line bg-surface p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-bold">Calendar period</p><p className="mt-1 text-xs text-muted">Today plus the previous {days - 1} days in the configured timezone.</p></div><div className="grid grid-cols-3 gap-2" aria-label="Analytics date range">{([3, 7, 30] as const).map((value) => <Button key={value} size="sm" variant={days === value ? "primary" : "outline"} aria-pressed={days === value} onClick={() => setDays(value)}>{value} days</Button>)}</div></div><PageState query={result}>{result.data ? <>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted"><span>{result.data.period.startDate} to {result.data.period.endDate}</span><span>Timezone: <b className="text-foreground">{result.data.period.timezone}</b> · Compared with {result.data.period.previousStartDate} to {result.data.period.previousEndDate}</span></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
      <StatCard label="Total sales" value={moneyMetric(result.data.metrics, "totalSales")} detail={comparisonText(result.data.comparison.changePercent.totalSales)} icon={<TrendingUp className="size-5" />} />
      <StatCard label="Paid revenue" value={moneyMetric(result.data.metrics, "paidRevenue")} detail={comparisonText(result.data.comparison.changePercent.paidRevenue)} icon={<Banknote className="size-5" />} />
      <StatCard label="Orders" value={result.data.metrics.orders} detail={comparisonText(result.data.comparison.changePercent.orders)} icon={<ShoppingCart className="size-5" />} />
      <StatCard label="Products sold" value={result.data.metrics.productsSold} detail={comparisonText(result.data.comparison.changePercent.productsSold)} icon={<Box className="size-5" />} />
      <StatCard label="Average order" value={moneyMetric(result.data.metrics, "averageOrderValue")} detail={comparisonText(result.data.comparison.changePercent.averageOrderValue)} icon={<ReceiptText className="size-5" />} />
      <StatCard label="Delivery revenue" value={moneyMetric(result.data.metrics, "deliveryRevenue")} detail={comparisonText(result.data.comparison.changePercent.deliveryRevenue)} icon={<Truck className="size-5" />} />
      <StatCard label="Discounts" value={moneyMetric(result.data.metrics, "discounts")} detail={comparisonText(result.data.comparison.changePercent.discounts)} icon={<TicketPercent className="size-5" />} />
      <StatCard label="Cancelled orders" value={result.data.metrics.cancelledOrders} detail={comparisonText(result.data.comparison.changePercent.cancelledOrders)} icon={<Ban className="size-5" />} />
      <StatCard label="Refunded amount" value={moneyMetric(result.data.metrics, "refundedAmount")} detail={comparisonText(result.data.comparison.changePercent.refundedAmount)} icon={<RotateCcw className="size-5" />} />
    </div>
    <div className="mt-7"><h2 className="type-subheading">Profit</h2><p className="mt-1 text-sm text-muted">Uses the cost price preserved on each historical order line.</p><div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Gross sales" value={moneyMetric(result.data.metrics, "grossSales")} detail={comparisonText(result.data.comparison.changePercent.grossSales)} icon={<CircleDollarSign className="size-5" />} /><StatCard label="Product cost" value={moneyMetric(result.data.metrics, "productCost")} detail={comparisonText(result.data.comparison.changePercent.productCost)} icon={<CreditCard className="size-5" />} /><StatCard label="Gross profit" value={moneyMetric(result.data.metrics, "grossProfit")} detail={comparisonText(result.data.comparison.changePercent.grossProfit)} icon={<TrendingUp className="size-5" />} /><StatCard label="Profit margin" value={`${result.data.metrics.profitMargin.toFixed(2)}%`} detail={comparisonText(result.data.comparison.changePercent.profitMargin)} icon={<Percent className="size-5" />} /></div></div>
    <div className="mt-7 grid gap-5 xl:grid-cols-2"><AnalyticsLineChart data={result.data.daily} metric="sales" label="Daily sales" /><AnalyticsLineChart data={result.data.daily} metric="profit" label="Daily profit" /><OrdersChart data={result.data.daily} /><ProductPerformance products={result.data.productPerformance} /></div>
    <div className="mt-7"><h2 className="type-subheading">Top products</h2><div className="mt-4 grid gap-5 xl:grid-cols-3"><TopProductList title="Best selling" products={result.data.topProducts.bestSelling} metric="quantity" /><TopProductList title="Highest revenue" products={result.data.topProducts.highestRevenue} metric="revenue" /><TopProductList title="Highest profit" products={result.data.topProducts.highestProfit} metric="profit" /></div></div>
    <Card className="mt-7 p-5 sm:p-6"><div className="flex items-center gap-3"><ShieldCheck className="size-5 text-primary" /><div><h2 className="font-black">Financial treatment rules</h2><p className="text-xs text-muted">Applied by the server before any dashboard values are returned.</p></div></div><div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{result.data.accountingRules.map((rule) => <div key={rule.key} className="rounded-xl border border-line bg-background p-4"><h3 className="text-sm font-bold">{rule.label}</h3><p className="mt-1 text-xs leading-5 text-muted">{rule.description}</p></div>)}</div></Card>
  </> : null}</PageState></>;
}

function SettingsPage() {
  return <AdminSettingsHub />;
}

export function AdminPlatformPage({ kind }: { kind: AdminPlatformKind }) {
  const [eyebrow, title, description] = descriptions[kind];
  return <><AdminPageHeader eyebrow={eyebrow} title={title} description={description} />{kind === "orders" ? <OrdersPage /> : kind === "customers" ? <CustomersPage /> : kind === "payments" ? <PaymentsPage /> : kind === "coupons" ? <CouponsPage /> : kind === "reviews" ? <ReviewsPage /> : kind === "media" ? <MediaPage /> : kind === "homepage" ? <HomepagePage /> : kind === "theme" ? <ThemePage /> : kind === "analytics" ? <AnalyticsPage /> : <SettingsPage />}</>;
}
