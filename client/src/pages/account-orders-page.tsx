import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";

import { AccountPageHeading, OrderSummaryCard } from "@/components/account/account-ui";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form-controls";
import { Pagination } from "@/components/ui/pagination";
import { accountService } from "@/services/account-service";
import { getErrorMessage } from "@/utils/get-error-message";

export function AccountOrdersPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const query = useQuery({ queryKey: ["account-orders", page, status], queryFn: () => accountService.orders(page, status || undefined) });
  return <div><AccountPageHeading eyebrow="Purchase history" title="Orders" description="Every order uses its original product, price, delivery and payment snapshots—even if the catalog changes later." action={<div className="w-full sm:w-48"><Select label="Order status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All orders</option><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="processing">Processing</option><option value="in-transit">In transit</option><option value="delivered">Delivered</option><option value="cancelled">Cancelled</option><option value="returned">Returned</option></Select></div>} />
    {query.isPending ? <LoadingState label="Loading orders…" /> : query.isError ? <ErrorState message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} /> : query.data.items.length ? <><div className="grid gap-3">{query.data.items.map((order) => <OrderSummaryCard key={order.orderNumber} order={order} />)}</div><div className="mt-6"><Pagination page={query.data.pagination.page} pageCount={Math.max(1, query.data.pagination.totalPages)} onPageChange={setPage} /></div></> : <EmptyState title="No matching orders" description="Try a different status or explore the latest gadgets." action={<Button asChild><Link to="/shop">Shop now</Link></Button>} />}
  </div>;
}
