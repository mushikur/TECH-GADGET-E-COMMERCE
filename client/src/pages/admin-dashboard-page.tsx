import { useQuery } from "@tanstack/react-query";
import { rolePermissions, type AdminPermission } from "@tech-commerce/shared";
import { ArrowRight, CircleDollarSign, Home, MessageSquareText, PackagePlus, PackageSearch, ShoppingBag, Truck, UsersRound } from "lucide-react";
import { Link } from "react-router";

import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { formatMoney } from "@/lib/money";
import { adminPlatformService } from "@/services/admin-platform-service";
import { getErrorMessage } from "@/utils/get-error-message";

const quickActions = [
  { label: "Add a product", detail: "Add photos, a price and stock", to: "/admin/products/new", icon: PackagePlus, permission: "products:manage" },
  { label: "Manage orders", detail: "Open an order to update its status", to: "/admin/orders", icon: ShoppingBag, permission: "orders:read" },
  { label: "Set delivery charges", detail: "Set rates inside and outside Dhaka", to: "/admin/settings/delivery", icon: Truck, permission: "settings:manage" },
  { label: "Edit homepage", detail: "Change banners and featured sections", to: "/admin/homepage", icon: Home, permission: "products:manage" },
  { label: "Edit contact and social links", detail: "Change the details shown in the footer", to: "/admin/settings#store-contact", icon: MessageSquareText, permission: "settings:manage" },
] as const satisfies ReadonlyArray<{ label: string; detail: string; to: string; icon: typeof Home; permission: AdminPermission }>;

export function AdminDashboardPage() {
  const { user } = useAuth();
  const permissions = user && user.role !== "customer" ? rolePermissions[user.role] : [];
  const dashboard = useQuery({ queryKey: ["admin-dashboard"], queryFn: adminPlatformService.dashboard });

  if (dashboard.isLoading) return <LoadingState label="Loading dashboard…" />;
  if (dashboard.isError || !dashboard.data) return <ErrorState message={getErrorMessage(dashboard.error)} onRetry={() => void dashboard.refetch()} />;

  const data = dashboard.data;
  const metrics = [
    { label: "Products", value: data.products, detail: `${data.activeProducts} visible in store`, icon: PackageSearch, to: "/admin/products", permission: "products:read" },
    { label: "Orders", value: data.orders, detail: `${data.pendingOrders} to fulfil`, icon: ShoppingBag, to: "/admin/orders", permission: "orders:read" },
    { label: "Customers", value: data.customers, detail: "Registered accounts", icon: UsersRound, to: "/admin/customers", permission: "users:read" },
    { label: "Paid sales", value: formatMoney(data.revenue30d), detail: "Last 30 days", icon: CircleDollarSign, to: "/admin/analytics", permission: "orders:read" },
    { label: "Reviews", value: data.pendingReviews, detail: "Waiting for review", icon: MessageSquareText, to: "/admin/reviews", permission: "support:manage" },
  ] as const;

  return <div className="grid gap-6">
    <header className="rounded-card border border-line bg-surface px-5 py-6 shadow-soft sm:px-7">
      <h1 className="type-heading">Dashboard</h1>
      <p className="mt-2 text-sm text-muted">Choose a card to open that section of your store.</p>
    </header>

    <section aria-label="Store overview" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
      {metrics.filter(({ permission }) => permissions.includes(permission)).map(({ label, value, detail, icon: Icon, to }) => <Link key={label} to={to} className="group min-w-0 rounded-card border border-line bg-surface p-4 shadow-soft transition-colors hover:border-primary/60 hover:bg-accent/15">
        <div className="flex items-center justify-between gap-2"><span className="flex items-center gap-2 font-semibold"><Icon aria-hidden="true" className="size-4 shrink-0 text-primary" />{label}</span><ArrowRight aria-hidden="true" className="size-4 shrink-0 text-primary" /></div>
        <p className="mt-2 wrap-anywhere text-2xl font-bold leading-tight">{value}</p>
        <p className="mt-1 text-sm text-muted">{detail}</p>
      </Link>)}
    </section>

    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      {permissions.includes("orders:read") ? <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">Recent orders</h2><Button asChild size="sm" variant="outline"><Link to="/admin/orders">View all orders</Link></Button></div>
        {data.recentOrders.length ? <ul className="mt-3 divide-y divide-line">{data.recentOrders.map((order) => <li key={order.orderNumber}>
          <Link to={`/admin/orders/${encodeURIComponent(order.orderNumber)}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-2 py-3 hover:bg-accent/25">
            <span className="min-w-0"><strong className="block wrap-anywhere text-sm">{order.orderNumber}</strong><span className="block wrap-anywhere text-xs text-muted">{order.shippingAddressSnapshot?.recipientName ?? "Guest checkout"}</span><span className="mt-1 inline-block"><Badge>{order.status.replaceAll("-", " ")}</Badge></span></span>
            <span className="flex items-center gap-2 text-sm font-semibold">{formatMoney(order.grandTotal)}<ArrowRight aria-hidden="true" className="size-4 shrink-0 text-primary" /></span>
          </Link>
        </li>)}</ul> : <p className="mt-4 rounded-lg bg-background p-4 text-sm text-muted">New orders will appear here after customers check out.</p>}
      </Card> : null}

      <Card className="p-4 sm:p-5">
        <h2 className="text-lg font-bold">Quick actions</h2>
        <ul className="mt-3 space-y-2">{quickActions.filter(({ permission }) => permissions.includes(permission)).map(({ label, detail, to, icon: Icon }) => <li key={to}>
          <Link to={to} className="flex items-center gap-3 rounded-lg border border-line p-3 hover:border-primary/60 hover:bg-accent/15">
            <Icon aria-hidden="true" className="size-5 shrink-0 text-primary" /><span className="min-w-0 flex-1"><strong className="block text-sm">{label}</strong><span className="block text-xs text-muted">{detail}</span></span><ArrowRight aria-hidden="true" className="size-4 shrink-0 text-primary" />
          </Link>
        </li>)}</ul>
      </Card>
    </div>
  </div>;
}
