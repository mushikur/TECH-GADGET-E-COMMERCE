import { useQuery } from "@tanstack/react-query";
import { Activity, CircleDollarSign, Clock3, PackageCheck, PackageSearch, UsersRound } from "lucide-react";
import { Link } from "react-router";

import { AdminPageHeader, AdminTable, StatCard } from "@/components/admin/admin-resource-pages";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PriceDisplay } from "@/components/ui/price-display";
import { adminPlatformService } from "@/services/admin-platform-service";
import { getErrorMessage } from "@/utils/get-error-message";

export function AdminDashboardPage() {
  const dashboard = useQuery({ queryKey: ["admin-dashboard"], queryFn: adminPlatformService.dashboard });
  if (dashboard.isLoading) return <LoadingState label="Loading commerce dashboard…" />;
  if (dashboard.isError || !dashboard.data) return <ErrorState message={getErrorMessage(dashboard.error)} onRetry={() => void dashboard.refetch()} />;
  const data = dashboard.data;
  return <>
    <AdminPageHeader eyebrow="Live operations" title="Commerce dashboard" description="A clean view of catalog health, customer activity, fulfilment pressure, and recent revenue." action={<Button asChild><Link to="/admin/products/new">Add product</Link></Button>} />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><StatCard label="Products" value={data.products} detail={`${data.activeProducts} live`} icon={<PackageSearch className="size-5" />} /><StatCard label="Orders" value={data.orders} detail={`${data.pendingOrders} need attention`} icon={<PackageCheck className="size-5" />} /><StatCard label="Customers" value={data.customers} detail="Registered accounts" icon={<UsersRound className="size-5" />} /><StatCard label="30-day revenue" value={<PriceDisplay amount={data.revenue30d / 100} className="text-2xl sm:text-3xl" />} detail="Verified paid orders" icon={<CircleDollarSign className="size-5" />} /><StatCard label="Review queue" value={data.pendingReviews} detail="Pending moderation" icon={<Activity className="size-5" />} /><StatCard label="Open fulfilment" value={data.pendingOrders} detail="Pending through ready-to-ship" icon={<Clock3 className="size-5" />} /></div>
    <div className="mt-7 flex items-center justify-between gap-3"><h2 className="text-lg font-black tracking-tight">Recent orders</h2><Button asChild variant="ghost" size="sm"><Link to="/admin/orders">View all orders</Link></Button></div>
    <div className="mt-3"><AdminTable headers={["Order", "Customer", "Status", "Payment", "Total"]}>{data.recentOrders.map((order) => <tr key={order.orderNumber}><td className="px-4 py-4 font-bold">{order.orderNumber}</td><td className="px-4 py-4 text-muted">{order.shippingAddressSnapshot?.recipientName ?? "Guest"}</td><td className="px-4 py-4"><Badge>{order.status}</Badge></td><td className="px-4 py-4"><Badge tone={order.paymentStatus === "paid" ? "success" : "warning"}>{order.paymentStatus}</Badge></td><td className="px-4 py-4"><PriceDisplay amount={order.grandTotal / 100} /></td></tr>)}</AdminTable></div>
  </>;
}
