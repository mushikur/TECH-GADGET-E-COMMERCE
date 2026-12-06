import { useState } from "react";

import { formatMoney } from "@/lib/money";
import type { AdminOrderDetail } from "@/services/admin-platform-service";

export type InvoiceLayout = "a4" | "thermal";

const label = (value: string) => value.replaceAll("-", " ");
const addressLine = (order: AdminOrderDetail) => [order.address.line1, order.address.line2, order.address.area, order.address.district, order.address.division, order.address.postalCode].filter(Boolean).join(", ");

function InvoiceBrandLogo({ order }: { order: AdminOrderDetail }) {
  const [failed, setFailed] = useState(false);
  const initials = order.brand.name.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join("").toUpperCase();
  return order.brand.logo && !failed
    ? <img src={order.brand.logo.url} alt="" onError={() => setFailed(true)} />
    : <span className="invoice-brand-mark" aria-hidden="true">{initials}</span>;
}

export function OrderInvoice({ order, layout = "a4" }: { order: AdminOrderDetail; layout?: InvoiceLayout }) {
  return <article className={`invoice-sheet invoice-sheet--${layout}`} data-testid="order-invoice">
    <header className="invoice-header">
      <div className="invoice-brand"><InvoiceBrandLogo key={order.brand.logo?.url} order={order} /><strong>{order.brand.name}</strong></div>
      <div className="invoice-heading"><p>Tax invoice</p><h1>Invoice</h1><span>{order.invoiceNumber}</span></div>
    </header>

    <section className="invoice-meta" aria-label="Invoice information">
      <div><span>Bill to</span><strong>{order.customer.name}</strong><p>{order.customer.phone}{order.customer.email ? <><br />{order.customer.email}</> : null}<br />{addressLine(order)}</p></div>
      <dl><div><dt>Order</dt><dd>{order.orderNumber}</dd></div><div><dt>Invoice date</dt><dd>{new Date(order.placedAt).toLocaleDateString("en-BD", { dateStyle: "medium" })}</dd></div><div><dt>Payment</dt><dd>{label(order.paymentStatus)}</dd></div><div><dt>Order status</dt><dd>{label(order.status)}</dd></div></dl>
    </section>

    <div className="invoice-table-wrap"><table className="invoice-table"><thead><tr><th>Product</th><th>SKU / Variant</th><th className="invoice-number">Qty</th><th className="invoice-number">Unit price</th><th className="invoice-number">Amount</th></tr></thead><tbody>{order.items.map((item) => <tr key={item.id}><td><strong>{item.name}</strong>{item.warranty?.durationMonths || item.warranty?.terms ? <small>Warranty: {item.warranty.durationMonths ? `${item.warranty.durationMonths} month${item.warranty.durationMonths === 1 ? "" : "s"}` : "See terms"}{item.warranty.terms ? ` · ${item.warranty.terms}` : ""}</small> : null}</td><td><span className="invoice-sku">{item.sku}</span>{item.attributes.length ? <small>{item.attributes.map((attribute) => `${attribute.name}: ${attribute.value}`).join(" · ")}</small> : null}</td><td className="invoice-number">{item.quantity}</td><td className="invoice-number">{formatMoney(item.unitPrice)}</td><td className="invoice-number">{formatMoney(item.lineTotal)}</td></tr>)}</tbody></table></div>

    <section className="invoice-summary"><div className="invoice-notes"><span>Delivery</span><p>{order.delivery.ruleName} · {order.delivery.locationLabel}<br />Estimated {order.delivery.etaMinDays}–{order.delivery.etaMaxDays} days</p><span>Payment method</span><p>{order.paymentMethod.title}{order.paymentMethod.mode === "demo" ? " · DEMO" : ""}</p></div><dl><div><dt>Subtotal</dt><dd>{formatMoney(order.totals.subtotal)}</dd></div>{order.totals.discount > 0 ? <div><dt>Discount</dt><dd>−{formatMoney(order.totals.discount)}</dd></div> : null}<div><dt>Delivery</dt><dd>{order.delivery.freeDeliveryApplied ? "Free" : formatMoney(order.totals.delivery)}</dd></div>{order.totals.paymentCharge > 0 ? <div><dt>Payment charge</dt><dd>{formatMoney(order.totals.paymentCharge)}</dd></div> : null}{order.totals.tax > 0 ? <div><dt>Tax</dt><dd>{formatMoney(order.totals.tax)}</dd></div> : null}<div className="invoice-total"><dt>Total</dt><dd>{formatMoney(order.totals.grandTotal)}</dd></div></dl></section>

    <footer className="invoice-footer"><p>Thank you for choosing {order.brand.name}.</p><p>Generated from immutable order snapshots · {order.invoiceNumber}</p></footer>
  </article>;
}
