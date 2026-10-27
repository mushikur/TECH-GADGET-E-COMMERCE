import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CircleDot, PackageOpen, RefreshCcw } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";

import { AccountPageHeading, StatusBadge } from "@/components/account/account-ui";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/form-controls";
import { Modal } from "@/components/ui/overlays";
import { formatMoney } from "@/lib/money";
import { accountService } from "@/services/account-service";
import { getErrorMessage } from "@/utils/get-error-message";

function ReturnForm({ orderNumber, itemId, onDone }: { orderNumber: string; itemId: string; onDone: () => void }) {
  const client = useQueryClient();
  const [error, setError] = useState("");
  const order = useQuery({ queryKey: ["account-order", orderNumber], queryFn: () => accountService.order(orderNumber) });
  const mutation = useMutation({ mutationFn: accountService.createReturn, onSuccess: async () => { await Promise.all([client.invalidateQueries({ queryKey: ["account-returns"] }), client.invalidateQueries({ queryKey: ["account-dashboard"] })]); onDone(); }, onError: (caught) => setError(getErrorMessage(caught)) });
  if (order.isPending) return <LoadingState label="Checking return eligibility…" />;
  if (order.isError) return <ErrorState message={getErrorMessage(order.error)} onRetry={() => void order.refetch()} />;
  const item = order.data.items.find((candidate) => candidate.id === itemId);
  if (!item?.returnEligible) return <p className="text-sm text-error">This item is not eligible for a return request.</p>;
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); mutation.mutate({ orderNumber, orderItemId: itemId, quantity: Number(data.get("quantity")), reason: String(data.get("reason")), details: String(data.get("details")) }); }
  return <form className="grid gap-4" onSubmit={submit}><div className="rounded-card bg-background p-3"><p className="font-semibold">{item.name}</p><p className="mt-1 text-xs text-muted">{item.sku} · Purchased quantity {item.quantity}</p></div><Input label="Return quantity" name="quantity" type="number" min={1} max={item.quantity} defaultValue={1} required /><Select label="Reason" name="reason"><option value="defective">Defective</option><option value="damaged">Damaged on arrival</option><option value="wrong-item">Wrong item</option><option value="not-as-described">Not as described</option><option value="changed-mind">Changed my mind</option><option value="other">Other</option></Select><Textarea label="What happened?" name="details" minLength={10} maxLength={1000} required placeholder="Describe the issue clearly so support can review it." />{error ? <p role="alert" className="text-sm text-error">{error}</p> : null}<Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Submitting…" : "Submit return request"}</Button></form>;
}

export function AccountReturnsPage() {
  const [params, setParams] = useSearchParams();
  const requestKey = `${params.get("order") ?? ""}:${params.get("item") ?? ""}`;
  const [dismissedRequest, setDismissedRequest] = useState("");
  const open = Boolean(params.get("order") && params.get("item") && dismissedRequest !== requestKey);
  const query = useQuery({ queryKey: ["account-returns"], queryFn: () => accountService.returns() });
  const close = () => { setDismissedRequest(requestKey); setParams({}, { replace: true }); };
  return <div><AccountPageHeading eyebrow="After-sales care" title="Returns" description="Start a request from an eligible delivered item. Support decisions and every status change stay visible here." action={<Button asChild variant="outline"><Link to="/account/orders"><PackageOpen className="size-4" />Choose delivered order</Link></Button>} />
    {query.isPending ? <LoadingState label="Loading return requests…" /> : query.isError ? <ErrorState message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} /> : query.data.items.length ? <div className="grid gap-4">{query.data.items.map((record) => <Card key={record.id} className="p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-mono text-xs font-bold text-primary">{record.returnNumber}</p><h3 className="mt-2 font-semibold">{record.item.productName}</h3><p className="mt-1 text-xs text-muted">Order {record.orderNumber} · Qty {record.item.quantity} · {formatMoney(record.item.lineTotal)}</p></div><StatusBadge value={record.status} /></div><p className="mt-4 text-sm text-muted"><span className="font-semibold capitalize text-foreground">{record.reason.replaceAll("-", " ")}:</span> {record.details}</p><ol className="mt-5 border-t border-line pt-5">{record.history.map((event, index) => <li key={`${event.status}-${event.at}`} className="relative flex gap-3 pb-4 last:pb-0"><span className={`relative z-10 grid size-6 shrink-0 place-items-center rounded-full ${index === record.history.length - 1 ? "bg-primary text-primary-foreground" : "border border-line bg-surface text-muted"}`}>{index === record.history.length - 1 ? <CircleDot className="size-3.5" /> : <Check className="size-3" />}</span>{index < record.history.length - 1 ? <span className="absolute left-[11px] top-6 h-[calc(100%-1rem)] w-px bg-line" /> : null}<div><p className="text-sm font-semibold capitalize">{event.status.replaceAll("-", " ")}</p><p className="mt-0.5 text-xs text-muted">{new Date(event.at).toLocaleString("en-BD", { dateStyle: "medium", timeStyle: "short" })}</p>{event.note ? <p className="mt-1 text-sm text-muted">{event.note}</p> : null}</div></li>)}</ol></Card>)}</div> : <EmptyState title="No return requests" description="Open a delivered order and choose Return beside an eligible item." action={<Button asChild><Link to="/account/orders"><RefreshCcw className="size-4" />View orders</Link></Button>} />}
    <Modal open={open} onOpenChange={(next) => { if (!next) close(); }} title="Request a return" description="The order and item are verified server-side against your account.">{params.get("order") && params.get("item") ? <ReturnForm orderNumber={params.get("order")!} itemId={params.get("item")!} onDone={close} /> : null}</Modal>
  </div>;
}
