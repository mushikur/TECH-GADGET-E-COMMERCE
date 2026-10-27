import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck, RefreshCcw } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";

import { StatusBadge } from "@/components/account/account-ui";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, Textarea } from "@/components/ui/form-controls";
import { Pagination } from "@/components/ui/pagination";
import { formatMoney } from "@/lib/money";
import { accountService } from "@/services/account-service";
import { getErrorMessage } from "@/utils/get-error-message";

const statuses = ["requested", "under-review", "approved", "rejected", "received", "refunded", "cancelled"];
export function AdminReturnsPage() {
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");
  const query = useQuery({ queryKey: ["admin-returns", page, status], queryFn: () => accountService.adminReturns(page, status || undefined) });
  const update = useMutation({ mutationFn: ({ returnNumber, next, note }: { returnNumber: string; next: string; note?: string }) => accountService.updateAdminReturn(returnNumber, next, note), onSuccess: async () => { setMessage("Return status updated."); await client.invalidateQueries({ queryKey: ["admin-returns"] }); }, onError: (error) => setMessage(getErrorMessage(error)) });
  function submit(event: FormEvent<HTMLFormElement>, returnNumber: string) { event.preventDefault(); const data = new FormData(event.currentTarget); const note = String(data.get("note") ?? "").trim(); update.mutate({ returnNumber, next: String(data.get("status")), ...(note ? { note } : {}) }); }
  return <main className="page-container py-8 sm:py-12"><Link to="/admin" className="text-sm font-semibold text-muted hover:text-foreground">← Admin</Link><div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-primary">After-sales operations</p><h1 className="type-heading mt-2">Return requests</h1><p className="mt-2 max-w-2xl text-sm text-muted">Review verified customer requests and maintain a customer-visible status history.</p></div><div className="w-full sm:w-48"><Select label="Status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All returns</option>{statuses.map((value) => <option key={value} value={value}>{value.replaceAll("-", " ")}</option>)}</Select></div></div>{message ? <p role="status" className="mt-5 rounded-card border border-line bg-surface p-3 text-sm">{message}</p> : null}
    <div className="mt-7">{query.isPending ? <LoadingState label="Loading returns…" /> : query.isError ? <ErrorState message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} /> : query.data.items.length ? <><div className="grid gap-4">{query.data.items.map((record) => <Card key={record.id} className="p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-mono text-xs font-bold text-primary">{record.returnNumber}</p><h2 className="mt-2 font-semibold">{record.item.productName}</h2><p className="mt-1 text-xs text-muted">Order {record.orderNumber} · {record.customer?.displayName ?? "Customer"} · {formatMoney(record.item.lineTotal)}</p></div><StatusBadge value={record.status} /></div><p className="mt-4 text-sm leading-6 text-muted"><span className="font-semibold capitalize text-foreground">{record.reason.replaceAll("-", " ")}:</span> {record.details}</p><form className="mt-5 grid gap-3 border-t border-line pt-5 sm:grid-cols-[14rem_minmax(0,1fr)_auto] sm:items-end" onSubmit={(event) => submit(event, record.returnNumber)}><Select label="Next status" name="status" defaultValue={record.status}>{statuses.map((value) => <option key={value} value={value}>{value.replaceAll("-", " ")}</option>)}</Select><Textarea label="Customer-visible note" name="note" className="min-h-11" placeholder="Optional review note" /><Button type="submit" disabled={update.isPending}><ClipboardCheck className="size-4" />Update</Button></form></Card>)}</div><div className="mt-6"><Pagination page={query.data.pagination.page} pageCount={Math.max(1, query.data.pagination.totalPages)} onPageChange={setPage} /></div></> : <EmptyState title="No return requests" description="New customer return requests will appear here." action={<Button variant="outline" onClick={() => void query.refetch()}><RefreshCcw className="size-4" />Refresh</Button>} />}</div>
  </main>;
}
