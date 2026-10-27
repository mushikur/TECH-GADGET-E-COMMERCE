import type { ReactNode } from "react";
import { Link } from "react-router";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatMoney } from "@/lib/money";
import type { AccountOrderSummary } from "@/services/account-service";

const positive = ["paid", "delivered", "approved", "received", "refunded", "active"];
const negative = ["failed", "cancelled", "rejected"];
export function StatusBadge({ value }: { value: string }) {
  const tone = positive.includes(value) ? "success" : negative.includes(value) ? "error" : value.includes("pending") || value === "requested" || value === "under-review" ? "warning" : "neutral";
  return <Badge tone={tone}>{value.replaceAll("-", " ")}</Badge>;
}

export function AccountPageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-primary">{eyebrow}</p><h2 className="mt-1 text-2xl font-bold sm:text-3xl">{title}</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{description}</p></div>{action}</div>;
}

export function OrderSummaryCard({ order }: { order: AccountOrderSummary }) {
  return <Card className="p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-mono text-xs font-bold tracking-wide text-primary">{order.orderNumber}</p><p className="mt-2 font-semibold">{order.productNames.join(", ")}{order.itemCount > order.productNames.length ? ` +${order.itemCount - order.productNames.length}` : ""}</p><p className="mt-1 text-xs text-muted">{new Date(order.placedAt).toLocaleDateString("en-BD", { dateStyle: "medium" })} · {order.itemCount} item{order.itemCount === 1 ? "" : "s"}</p></div><div className="text-right"><strong className="block text-lg">{formatMoney(order.grandTotal)}</strong><StatusBadge value={order.status} /></div></div><div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-xs text-muted"><span>Payment: <b className="font-semibold capitalize text-foreground">{order.paymentStatus}</b> · Shipment: <b className="font-semibold capitalize text-foreground">{order.shipmentStatus.replaceAll("-", " ")}</b></span><Button asChild variant="ghost" size="sm"><Link to={`/account/orders/${order.orderNumber}`}>View details</Link></Button></div></Card>;
}
