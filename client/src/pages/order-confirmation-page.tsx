import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, Check, CreditCard, PackageCheck, ReceiptText, Truck } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Link, useLocation, useParams } from "react-router";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { formatMoney } from "@/lib/money";
import { motionPresets, motionTransition } from "@/motion/presets";
import { cartService, type OrderConfirmation } from "@/services/cart-service";
import { getErrorMessage } from "@/utils/get-error-message";

export function OrderConfirmationPage() {
  const { orderNumber = "" } = useParams();
  const location = useLocation();
  const reducedMotion = useReducedMotion();
  const initial = location.state as OrderConfirmation | null;
  const token = sessionStorage.getItem(`order-confirmation:${orderNumber}`) ?? undefined;
  const query = useQuery({ queryKey: ["order-confirmation", orderNumber], queryFn: () => cartService.confirmation(orderNumber, token), initialData: initial ?? undefined, enabled: Boolean(orderNumber) });
  if (query.isPending) return <div className="page-container py-16"><LoadingState /></div>;
  if (query.isError || !query.data) return <div className="page-container py-16"><ErrorState message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} /></div>;
  const order = query.data;
  const paymentPending = order.payment.method !== "cash-on-delivery" && order.payment.status !== "paid";
  const demoPaid = order.payment.verification === "demo-simulated";
  return <section className="page-container py-10 sm:py-16">
    <motion.div initial={reducedMotion ? false : "hidden"} animate="visible" variants={motionPresets.scale} transition={motionTransition} className="mx-auto max-w-3xl text-center"><span className={`mx-auto grid size-20 place-items-center rounded-full text-white shadow-lift ${paymentPending ? "bg-warning" : "bg-success"}`}>{paymentPending ? <CreditCard className="size-9" /> : <Check className="size-9" strokeWidth={3} />}</span><p className={`mt-6 text-xs font-bold uppercase tracking-[.22em] ${paymentPending ? "text-warning" : "text-success"}`}>{paymentPending ? "Payment pending" : demoPaid ? "Demo payment completed" : "Order confirmed"}</p><h1 className="type-heading mt-2 text-3xl sm:text-5xl">Thank you, {order.customer.name}.</h1><p className="mx-auto mt-4 max-w-xl text-muted">{paymentPending ? "Your order is saved but will not advance until payment is completed." : demoPaid ? "This demo order is confirmed for testing. No live financial transaction occurred." : "Your order is secured. We’ll use your phone for the next delivery update."}</p><div className="mt-6 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 font-mono text-sm font-bold">{order.orderNumber}</div></motion.div>
    <div className="mx-auto mt-10 grid max-w-4xl gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]"><Card className="p-5 sm:p-7"><div className="flex items-center gap-2"><ReceiptText className="size-5 text-primary" /><h2 className="font-semibold">Order summary</h2></div><div className="mt-5 divide-y divide-line">{order.items.map((item) => <div key={`${item.sku}-${item.quantity}`} className="flex justify-between gap-4 py-4"><div><p className="font-semibold">{item.name}</p><p className="mt-1 text-xs text-muted">{item.attributes.map((attribute) => attribute.value).join(" · ") || item.sku} · Qty {item.quantity}</p></div><strong>{formatMoney(item.lineTotal)}</strong></div>)}</div><dl className="mt-5 space-y-2 border-t border-line pt-5 text-sm"><div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatMoney(order.totals.subtotal)}</dd></div><div className="flex justify-between text-success"><dt>Discount</dt><dd>−{formatMoney(order.totals.discount)}</dd></div><div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{formatMoney(order.totals.deliveryCharge)}</dd></div><div className="flex justify-between"><dt className="text-muted">Payment charge</dt><dd>{formatMoney(order.totals.paymentCharge)}</dd></div><div className="flex justify-between border-t border-line pt-3 text-lg font-bold"><dt>Total</dt><dd>{formatMoney(order.totals.grandTotal)}</dd></div></dl>{demoPaid ? <p className="mt-5 flex gap-2 rounded-card border border-warning/25 bg-warning/10 p-3 text-sm text-warning"><AlertTriangle className="size-4 shrink-0" />Demo simulated payment — not live-provider verified.</p> : null}</Card><div className="grid gap-5">{paymentPending ? <Card className="p-5"><CreditCard className="size-5 text-warning" /><h2 className="mt-3 font-semibold">Payment required</h2><p className="mt-2 text-sm text-muted">Finish the {order.payment.demo ? "demo " : ""}payment to confirm this order.</p><Button asChild className="mt-4 w-full"><Link to={`/payment/${order.orderNumber}`}>Continue payment<ArrowRight className="size-4" /></Link></Button></Card> : null}<Card className="p-5"><PackageCheck className="size-5 text-primary" /><h2 className="mt-3 font-semibold">Delivery to</h2><p className="mt-2 text-sm leading-6 text-muted">{order.address.line1}{order.address.line2 ? `, ${order.address.line2}` : ""}<br />{order.address.area}, {order.address.district}<br />{order.address.division}</p><p className="mt-3 text-xs text-muted">Estimated {order.delivery.etaMinDays}–{order.delivery.etaMaxDays} days</p></Card><Card className="p-5"><Truck className="size-5 text-primary" /><h2 className="mt-3 font-semibold">Track progress</h2><p className="mt-2 text-sm text-muted">Current status: <span className="font-semibold capitalize text-foreground">{order.tracking.status.replaceAll("-", " ")}</span></p><Button asChild className="mt-4 w-full" variant="outline"><Link to={`/track-order?orderNumber=${order.orderNumber}`}>Track order<ArrowRight className="size-4" /></Link></Button></Card></div></div>
    <div className="mt-8 text-center"><Button asChild variant="ghost"><Link to="/shop">Continue shopping</Link></Button></div>
  </section>;
}
