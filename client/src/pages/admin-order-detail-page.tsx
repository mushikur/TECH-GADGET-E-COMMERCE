import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, CircleDot, Copy, CreditCard, FileText, MapPin, PackageCheck, Printer, RefreshCw, RotateCcw, Truck, UserRound, XCircle } from "lucide-react";
import { useRef, useState } from "react";
import { Link, useParams } from "react-router";

import { StatusBadge } from "@/components/account/account-ui";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, Textarea } from "@/components/ui/form-controls";
import { Modal } from "@/components/ui/overlays";
import { formatMoney } from "@/lib/money";
import { adminCourierService, type CourierProviderCode } from "@/services/admin-courier-service";
import { adminPlatformService } from "@/services/admin-platform-service";
import { getErrorMessage } from "@/utils/get-error-message";

const transitions: Record<string, string[]> = {
  pending: ["confirmed"], confirmed: ["processing"], processing: ["ready-to-ship"], "ready-to-ship": ["shipment-created", "shipped"],
  "shipment-created": ["picked-up", "in-transit"], "picked-up": ["in-transit", "returned"], "in-transit": ["delivered", "returned"], shipped: ["delivered", "returned"], delivered: ["returned", "refunded"], returned: ["refunded"],
};
const cancellable = ["pending", "confirmed", "processing", "ready-to-ship"];

export function AdminOrderDetailPage() {
  const { orderNumber = "" } = useParams();
  const [message, setMessage] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [copiedDetails, setCopiedDetails] = useState(false);
  const [provider, setProvider] = useState<CourierProviderCode>("steadfast");
  const shipmentKey = useRef(`admin-shipment-${orderNumber}-${crypto.randomUUID()}`);
  const query = useQuery({ queryKey: ["admin-order", orderNumber], queryFn: () => adminPlatformService.order(orderNumber), enabled: Boolean(orderNumber) });
  const couriers = useQuery({ queryKey: ["admin", "couriers"], queryFn: adminCourierService.configurations });
  const refresh = async (text: string) => { setMessage(text); await query.refetch(); };
  const statusMutation = useMutation({ mutationFn: (status: string) => adminPlatformService.updateOrder(orderNumber, status), onSuccess: (_, status) => void refresh(`Order moved to ${status.replaceAll("-", " ")}.`), onError: (error) => setMessage(getErrorMessage(error)) });
  const cancelMutation = useMutation({ mutationFn: () => adminPlatformService.cancelOrder(orderNumber, cancelReason), onSuccess: () => { setCancelOpen(false); setCancelReason(""); void refresh("Order cancelled and stock restored."); }, onError: (error) => setMessage(getErrorMessage(error)) });
  const shipmentMutation = useMutation({
    mutationFn: async (action: "create" | "refresh" | "cancel") => {
      const shipment = query.data?.shipment;
      if (action === "create") return adminCourierService.createShipment(orderNumber, provider, shipmentKey.current);
      if (!shipment) throw new Error("This order does not have a shipment.");
      return action === "refresh" ? adminCourierService.refreshShipment(shipment.id) : adminCourierService.cancelShipment(shipment.id);
    },
    onSuccess: (_, action) => { if (action === "create") shipmentKey.current = `admin-shipment-${orderNumber}-${crypto.randomUUID()}`; void refresh(action === "create" ? "Shipment created." : action === "refresh" ? "Shipment tracking refreshed." : "Shipment cancelled."); },
    onError: (error) => setMessage(getErrorMessage(error)),
  });

  if (query.isPending) return <LoadingState label="Loading order workspace…" />;
  if (query.isError) return <ErrorState message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  const order = query.data;
  const activeCouriers = couriers.data?.filter((item) => item.enabled) ?? [];
  const nextStatuses = transitions[order.status] ?? [];
  const copyCustomerDetails = async () => {
    const fullAddress = `${[order.address.line1, order.address.line2, order.address.area, order.address.district, order.address.division].filter(Boolean).join(", ")}${order.address.postalCode ? ` ${order.address.postalCode}` : ""}`;
    const details = [
      `Name: ${order.address.recipientName || order.customer.name}`,
      ...(order.address.phone || order.customer.phone ? [`Phone: ${order.address.phone || order.customer.phone}`] : []),
      ...(fullAddress ? [`Address: ${fullAddress}`] : []),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(details);
      setCopiedDetails(true);
      setMessage("Customer details copied.");
      window.setTimeout(() => setCopiedDetails(false), 1800);
    } catch {
      setMessage("Could not copy to clipboard.");
    }
  };
  return <div className="min-w-0">
    <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between"><div><Button asChild variant="ghost" size="sm" className="-ml-3"><Link to="/admin/orders"><ArrowLeft className="size-4" />All orders</Link></Button><div className="mt-3 flex flex-wrap items-center gap-3"><h1 className="type-heading">{order.orderNumber}</h1><StatusBadge value={order.status} /></div><p className="mt-2 text-sm text-muted">Placed {new Date(order.placedAt).toLocaleString("en-BD", { dateStyle: "long", timeStyle: "short" })} · {order.items.length} product line{order.items.length === 1 ? "" : "s"}</p></div><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => void copyCustomerDetails()}>{copiedDetails ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}{copiedDetails ? "Copied" : "Copy details"}</Button><Button asChild variant="outline"><Link to={`/admin/orders/${order.orderNumber}/invoice?layout=thermal`}><FileText className="size-4" />Thermal</Link></Button><Button asChild><Link to={`/admin/orders/${order.orderNumber}/invoice`}><Printer className="size-4" />Invoice / PDF</Link></Button></div></div>
    {message ? <p className={`mb-5 rounded-card border p-3 text-sm ${message.toLowerCase().includes("cannot") || message.toLowerCase().includes("error") ? "border-error/25 bg-error/10 text-error" : "border-line bg-surface"}`} role="status">{message}</p> : null}

    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]"><div className="grid min-w-0 gap-5">
      <Card className="overflow-hidden"><div className="flex items-center justify-between gap-3 border-b border-line p-5"><div className="flex items-center gap-2"><PackageCheck className="size-5 text-primary" /><h2 className="font-semibold">Products</h2></div><strong>{formatMoney(order.totals.grandTotal)}</strong></div><div className="divide-y divide-line">{order.items.map((item) => <div key={item.id} className="grid gap-4 p-5 sm:grid-cols-[4.5rem_minmax(0,1fr)_auto] sm:items-center">{item.image ? <img src={item.image.url} alt={item.image.alt ?? item.name} className="aspect-square w-[4.5rem] rounded-xl bg-background object-contain" /> : <div className="grid aspect-square w-[4.5rem] place-items-center rounded-xl bg-background text-xs text-muted">No image</div>}<div className="min-w-0"><p className="break-words font-semibold">{item.name}</p><p className="mt-1 break-all font-mono text-xs text-muted">{item.sku}</p>{item.attributes.length ? <p className="mt-1 text-xs text-muted">{item.attributes.map((attribute) => `${attribute.name}: ${attribute.value}`).join(" · ")}</p> : null}{item.warranty?.durationMonths || item.warranty?.terms ? <p className="mt-2 text-xs text-muted">Warranty: {item.warranty.durationMonths ? `${item.warranty.durationMonths} months` : item.warranty.terms}</p> : null}</div><div className="text-sm sm:text-right"><p>{formatMoney(item.unitPrice)} × {item.quantity}</p><strong className="mt-1 block">{formatMoney(item.lineTotal)}</strong></div></div>)}</div></Card>

      <Card className="p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><div className="flex items-center gap-2"><Truck className="size-5 text-primary" /><h2 className="font-semibold">Shipment</h2></div><p className="mt-2 text-sm text-muted">Create once, refresh provider tracking, or cancel before the order cancellation.</p></div>{order.shipment ? <StatusBadge value={order.shipment.status} /> : <StatusBadge value="unassigned" />}</div>{order.shipment ? <><div className="mt-5 grid gap-3 rounded-card border border-line bg-background p-4 sm:grid-cols-2"><div><p className="text-xs uppercase tracking-wide text-muted">Courier</p><p className="mt-1 font-semibold">{order.shipment.courier} {order.shipment.demo ? <span className="text-warning">· DEMO</span> : null}</p></div><div><p className="text-xs uppercase tracking-wide text-muted">Tracking</p><p className="mt-1 break-all font-mono text-sm">{order.shipment.trackingNumber ?? "Reference pending"}</p></div></div><div className="mt-4 flex flex-wrap gap-2"><Button variant="outline" disabled={shipmentMutation.isPending} onClick={() => shipmentMutation.mutate("refresh")}><RefreshCw className="size-4" />Refresh tracking</Button><Button variant="outline" disabled={shipmentMutation.isPending || ["delivered", "returned", "cancelled"].includes(order.shipment.status)} onClick={() => shipmentMutation.mutate("cancel")}><XCircle className="size-4" />Cancel shipment</Button></div><ol className="mt-5 grid gap-3">{order.shipment.history.map((event, index) => <li key={`${event.at}-${index}`} className="flex gap-3 text-sm"><span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" /><div><p className="font-semibold capitalize">{event.status.replaceAll("-", " ")}</p><p className="mt-1 text-xs text-muted">{new Date(event.at).toLocaleString("en-BD")}{event.note ? ` · ${event.note}` : ""}</p></div></li>)}</ol></> : <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"><Select label="Courier provider" value={provider} onChange={(event) => setProvider(event.target.value as CourierProviderCode)} disabled={!activeCouriers.length}>{activeCouriers.length ? activeCouriers.map((item) => <option key={item.code} value={item.code}>{item.name} · {item.environment.toUpperCase()}</option>) : <option>No enabled courier</option>}</Select><Button disabled={!activeCouriers.length || shipmentMutation.isPending || !["confirmed", "processing", "ready-to-ship"].includes(order.status)} onClick={() => shipmentMutation.mutate("create")}><Truck className="size-4" />Create shipment</Button></div>}</Card>

      <Card className="p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2"><RotateCcw className="size-5 text-primary" /><h2 className="font-semibold">Returns</h2></div><Button asChild variant="ghost" size="sm"><Link to="/admin/returns">Manage all</Link></Button></div>{order.returns.length ? <div className="mt-4 grid gap-3">{order.returns.map((entry) => <div key={entry.id} className="rounded-card border border-line bg-background p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-mono text-xs font-bold text-primary">{entry.returnNumber}</p><p className="mt-1 font-semibold">{entry.item.productName}</p><p className="mt-1 text-xs text-muted">{entry.reason.replaceAll("-", " ")} · Qty {entry.item.quantity}</p></div><StatusBadge value={entry.status} /></div></div>)}</div> : <p className="mt-4 text-sm text-muted">No return requests for this order.</p>}</Card>

      <Card className="p-5 sm:p-6"><div className="flex items-center gap-2"><CircleDot className="size-5 text-primary" /><h2 className="font-semibold">Order timeline</h2></div><ol className="mt-5 grid gap-4">{order.timeline.map((event, index) => <li key={`${event.type}-${event.at}-${index}`} className="flex gap-3"><span className="mt-1 size-2.5 shrink-0 rounded-full bg-primary" /><div><p className="text-sm font-semibold capitalize">{event.status.replaceAll("-", " ")} <span className="ml-1 text-xs font-normal uppercase tracking-wide text-muted">{event.type}</span></p><p className="mt-1 text-xs text-muted">{new Date(event.at).toLocaleString("en-BD")}{event.note ? ` · ${event.note}` : ""}</p></div></li>)}</ol></Card>
    </div>

    <aside className="grid h-fit gap-4">
      <Card className="p-5"><UserRound className="size-5 text-primary" /><h2 className="mt-3 font-semibold">Customer</h2><p className="mt-3 text-sm font-semibold">{order.customer.name}</p><p className="mt-1 break-all text-sm text-muted">{order.customer.phone}{order.customer.email ? <><br />{order.customer.email}</> : null}</p>{order.customer.id ? <Button asChild variant="ghost" size="sm" className="mt-3 -ml-3"><Link to="/admin/customers">View customer records</Link></Button> : <p className="mt-3 text-xs font-semibold text-warning">Guest checkout</p>}</Card>
      <Card className="p-5"><MapPin className="size-5 text-primary" /><h2 className="mt-3 font-semibold">Delivery</h2><p className="mt-3 text-sm leading-6 text-muted">{[order.address.line1, order.address.line2, order.address.area, order.address.district, order.address.division].filter(Boolean).join(", ")}{order.address.postalCode ? ` ${order.address.postalCode}` : ""}</p><p className="mt-3 text-xs text-muted">{order.delivery.ruleName} · {order.delivery.freeDeliveryApplied ? "Free delivery" : formatMoney(order.delivery.fee)}</p></Card>
      <Card className="p-5"><CreditCard className="size-5 text-primary" /><h2 className="mt-3 font-semibold">Payment</h2><div className="mt-3 flex items-center justify-between gap-2"><span className="text-sm text-muted">{order.paymentMethod.title}</span><StatusBadge value={order.paymentStatus} /></div>{order.payments[0] ? <div className="mt-3 rounded-xl bg-background p-3 text-xs text-muted"><p>Verification: <b className="text-foreground">{order.payments[0].verification.replaceAll("-", " ")}</b></p><p className="mt-1">Mode: <b className={order.payments[0].mode === "demo" ? "text-warning" : "text-foreground"}>{order.payments[0].mode}</b></p>{order.payments[0].providerReference ? <p className="mt-1 break-all">Reference: {order.payments[0].providerReference}</p> : null}</div> : null}</Card>
      <Card className="p-5"><h2 className="font-semibold">Order status</h2>{nextStatuses.length ? <Select className="mt-4" label="Move to next status" value={order.status} disabled={statusMutation.isPending} onChange={(event) => { if (event.target.value !== order.status) statusMutation.mutate(event.target.value); }}><option value={order.status}>{order.status.replaceAll("-", " ")} (current)</option>{nextStatuses.map((status) => <option key={status} value={status}>{status.replaceAll("-", " ")}</option>)}</Select> : <p className="mt-3 text-sm text-muted">This order is in a terminal state.</p>}{cancellable.includes(order.status) ? <Button variant="outline" className="mt-4 w-full text-error" onClick={() => setCancelOpen(true)}><XCircle className="size-4" />Cancel order</Button> : null}</Card>
      <Card className="p-5"><h2 className="font-semibold">Totals</h2><dl className="mt-4 space-y-2 text-sm"><div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatMoney(order.totals.subtotal)}</dd></div>{order.totals.discount ? <div className="flex justify-between text-success"><dt>Discount</dt><dd>−{formatMoney(order.totals.discount)}</dd></div> : null}<div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{formatMoney(order.totals.delivery)}</dd></div><div className="flex justify-between border-t border-line pt-3 text-lg font-bold"><dt>Total</dt><dd>{formatMoney(order.totals.grandTotal)}</dd></div></dl></Card>
    </aside></div>

    <Modal open={cancelOpen} onOpenChange={setCancelOpen} title={`Cancel ${order.orderNumber}?`} description="This restores sold stock exactly once. Active shipments and unresolved online payments are blocked."><Textarea label="Cancellation reason" value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} placeholder="Explain why this order is being cancelled" maxLength={500} /><div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => setCancelOpen(false)}>Keep order</Button><Button disabled={cancelReason.trim().length < 3 || cancelMutation.isPending} onClick={() => cancelMutation.mutate()}><XCircle className="size-4" />{cancelMutation.isPending ? "Cancelling…" : "Confirm cancellation"}</Button></div></Modal>
  </div>;
}
