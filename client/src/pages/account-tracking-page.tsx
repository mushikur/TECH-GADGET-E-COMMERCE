import { useQuery } from "@tanstack/react-query";
import { Check, CircleDot, PackageCheck, ShieldAlert } from "lucide-react";
import { Link } from "react-router";

import { AccountPageHeading, StatusBadge } from "@/components/account/account-ui";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { accountService } from "@/services/account-service";
import { getErrorMessage } from "@/utils/get-error-message";

export function AccountTrackingPage() {
  const query = useQuery({ queryKey: ["account-tracking"], queryFn: accountService.tracking });
  return <div><AccountPageHeading eyebrow="Live progress" title="Track orders" description="Secure tracking for every active order on this account—no phone number re-entry needed." />
    {query.isPending ? <LoadingState label="Loading tracking…" /> : query.isError ? <ErrorState message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} /> : query.data.length ? <div className="grid gap-4">{query.data.map((record) => <Card key={record.orderNumber} className="overflow-hidden"><div className="flex flex-wrap items-start justify-between gap-4 border-b border-line p-5"><div><p className="font-mono text-xs font-bold text-primary">{record.orderNumber}</p><div className="mt-2 flex flex-wrap items-center gap-2"><h3 className="text-xl font-semibold capitalize">{record.shipment.status.replaceAll("-", " ")}</h3><StatusBadge value={record.orderStatus} /></div><p className="mt-2 text-sm text-muted">{record.shipment.courier ?? "Courier assignment pending"}{record.shipment.trackingNumber ? ` · ${record.shipment.trackingNumber}` : ""}</p></div><span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${record.shipment.demo ? "bg-warning/10 text-warning" : "bg-success/10 text-success"}`}>{record.shipment.demo ? <ShieldAlert className="size-4" /> : <PackageCheck className="size-4" />}{record.shipment.demo ? "DEMO COURIER" : "TRACKING"}</span></div><div className="grid gap-5 p-5 md:grid-cols-[minmax(0,1fr)_auto]"><ol>{record.shipment.timeline.map((event, index) => <li key={`${event.status}-${event.at}`} className="relative flex gap-4 pb-5 last:pb-0"><span className={`relative z-10 mt-0.5 grid size-7 shrink-0 place-items-center rounded-full ${index === record.shipment.timeline.length - 1 ? "bg-primary text-primary-foreground" : "border border-line bg-surface text-muted"}`}>{index === record.shipment.timeline.length - 1 ? <CircleDot className="size-4" /> : <Check className="size-3.5" />}</span>{index < record.shipment.timeline.length - 1 ? <span className="absolute left-[13px] top-7 h-[calc(100%-1.25rem)] w-px bg-line" /> : null}<div><p className="font-semibold capitalize">{event.status.replaceAll("-", " ")}</p><p className="mt-1 text-xs text-muted">{new Date(event.at).toLocaleString("en-BD", { dateStyle: "medium", timeStyle: "short" })}</p>{event.note ? <p className="mt-1 text-sm text-muted">{event.note}</p> : null}</div></li>)}</ol><Button asChild variant="outline"><Link to={`/account/orders/${record.orderNumber}`}>Order details</Link></Button></div></Card>)}</div> : <EmptyState title="No active deliveries" description="When an order starts moving, its courier timeline will appear here." action={<Button asChild><Link to="/account/orders">View order history</Link></Button>} />}
  </div>;
}
