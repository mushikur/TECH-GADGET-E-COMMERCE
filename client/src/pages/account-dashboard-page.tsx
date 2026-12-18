import { useQuery } from "@tanstack/react-query";
import { Heart, MapPin, MessageSquareText, PackageCheck, PackageSearch, RefreshCcw } from "lucide-react";
import { Link } from "react-router";

import { AccountPageHeading, OrderSummaryCard } from "@/components/account/account-ui";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { accountService } from "@/services/account-service";
import { getErrorMessage } from "@/utils/get-error-message";

export function AccountDashboardPage() {
  const query = useQuery({ queryKey: ["account-dashboard"], queryFn: accountService.dashboard });
  if (query.isPending) return <LoadingState label="Loading your account…" />;
  if (query.isError) return <ErrorState message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  const { summary, recentOrders, defaultAddress } = query.data;
  const stats = [
    { label: "All orders", value: summary.orders, icon: PackageSearch, href: "/account/orders" },
    { label: "In progress", value: summary.activeOrders, icon: PackageCheck, href: "/account/tracking" },
    { label: "Wishlist", value: summary.wishlistItems, icon: Heart, href: "/account/wishlist" },
    { label: "Reviews", value: summary.reviews, icon: MessageSquareText, href: "/account/reviews" },
    { label: "Active returns", value: summary.activeReturns, icon: RefreshCcw, href: "/account/returns" },
  ];
  return <div><AccountPageHeading eyebrow="Overview" title="Your tech, under control." description="A quick look at purchases, deliveries and everything saved for later." />
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">{stats.map(({ label, value, icon: Icon, href }) => <Link key={label} to={href} className="group rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><Card className="h-full p-4 transition-transform group-hover:-translate-y-0.5"><span className="grid size-9 place-items-center rounded-xl bg-accent/40 text-primary"><Icon className="size-4" /></span><strong className="mt-4 block text-2xl">{value}</strong><span className="mt-1 block text-xs text-muted">{label}</span></Card></Link>)}</div>
    <div className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]"><div><div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">Recent orders</h3><Button asChild variant="ghost" size="sm"><Link to="/account/orders">View all</Link></Button></div><div className="grid gap-3">{recentOrders.length ? recentOrders.map((order) => <OrderSummaryCard key={order.orderNumber} order={order} />) : <EmptyState title="No orders yet" description="Your first gadget order will appear here." action={<Button asChild><Link to="/shop">Explore gadgets</Link></Button>} />}</div></div>
      <Card className="h-fit p-5"><MapPin className="size-5 text-primary" /><h3 className="mt-3 font-semibold">Default delivery</h3>{defaultAddress ? <div className="mt-3 text-sm leading-6 text-muted"><p className="font-semibold text-foreground">{defaultAddress.label}</p><p>{defaultAddress.recipientName}</p><p>{defaultAddress.line1}</p>{defaultAddress.locationLabel ? <p>{defaultAddress.locationLabel}</p> : null}<p>{defaultAddress.phone}</p></div> : <p className="mt-3 text-sm leading-6 text-muted">Save an address for a faster checkout next time.</p>}<Button asChild variant="outline" className="mt-5 w-full"><Link to="/account/addresses">Manage addresses</Link></Button></Card>
    </div>
  </div>;
}
