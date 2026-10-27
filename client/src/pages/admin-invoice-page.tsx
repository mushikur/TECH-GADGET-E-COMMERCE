import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer, ReceiptText } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router";

import { OrderInvoice, type InvoiceLayout } from "@/components/admin/order-invoice";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { adminPlatformService } from "@/services/admin-platform-service";
import { getErrorMessage } from "@/utils/get-error-message";

export function AdminInvoicePage() {
  const { orderNumber = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const layout: InvoiceLayout = params.get("layout") === "thermal" ? "thermal" : "a4";
  const query = useQuery({ queryKey: ["admin-order", orderNumber], queryFn: () => adminPlatformService.order(orderNumber), enabled: Boolean(orderNumber) });
  if (query.isPending) return <div className="min-h-dvh p-8"><LoadingState label="Preparing invoice…" /></div>;
  if (query.isError) return <div className="min-h-dvh p-8"><ErrorState message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} /></div>;
  return <main className="invoice-page min-h-dvh bg-[#ece9e3] px-3 py-4 sm:px-6 sm:py-8">
    <div className="invoice-actions mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-3 rounded-xl bg-surface p-3 shadow-soft">
      <Button asChild variant="ghost" size="sm"><Link to={`/admin/orders/${orderNumber}`}><ArrowLeft className="size-4" />Order details</Link></Button>
      <div className="flex flex-wrap gap-2"><Button variant={layout === "a4" ? "secondary" : "outline"} size="sm" onClick={() => setParams({ layout: "a4" })}>A4</Button><Button variant={layout === "thermal" ? "secondary" : "outline"} size="sm" onClick={() => setParams({ layout: "thermal" })}><ReceiptText className="size-4" />Thermal</Button><Button size="sm" onClick={() => window.print()}><Printer className="size-4" />Print / Save PDF</Button></div>
    </div>
    <OrderInvoice order={query.data} layout={layout} />
  </main>;
}
