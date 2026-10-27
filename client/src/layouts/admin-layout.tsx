import { useQuery } from "@tanstack/react-query";
import { rolePermissions, type AdminPermission, type AdminRole } from "@tech-commerce/shared";
import {
  BarChart3, Bell, Boxes, ChevronRight, Cog, CreditCard, FolderTree, Home, Image, LayoutDashboard,
  Menu, MessageSquareText, PackageSearch, Palette, Search, ShoppingBag, Tags, TicketPercent, Truck, UsersRound, X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";

import { Dropdown } from "@/components/ui/dropdown";
import { IconButton } from "@/components/ui/icon-button";
import { Drawer } from "@/components/ui/overlays";
import { useAuth } from "@/hooks/use-auth";
import { adminPlatformService } from "@/services/admin-platform-service";

// eslint-disable-next-line react-refresh/only-export-components
export const adminNavigation: ReadonlyArray<{ to: string; label: string; icon: typeof LayoutDashboard; end?: boolean; permission?: AdminPermission }> = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/products", label: "Products", icon: PackageSearch, permission: "products:read" },
  { to: "/admin/categories", label: "Categories", icon: FolderTree, permission: "products:read" },
  { to: "/admin/brands", label: "Brands", icon: Tags, permission: "products:read" },
  { to: "/admin/orders", label: "Orders", icon: ShoppingBag, permission: "orders:read" },
  { to: "/admin/customers", label: "Customers", icon: UsersRound, permission: "users:read" },
  { to: "/admin/payments", label: "Payments", icon: CreditCard, permission: "orders:read" },
  { to: "/admin/courier", label: "Courier", icon: Truck, permission: "orders:manage" },
  { to: "/admin/coupons", label: "Coupons", icon: TicketPercent, permission: "products:read" },
  { to: "/admin/reviews", label: "Reviews", icon: MessageSquareText, permission: "support:manage" },
  { to: "/admin/media", label: "Media", icon: Image, permission: "products:read" },
  { to: "/admin/homepage", label: "Homepage", icon: Home, permission: "products:read" },
  { to: "/admin/theme", label: "Theme", icon: Palette, permission: "settings:manage" },
  { to: "/admin/analytics", label: "Analytics", icon: BarChart3, permission: "orders:read" },
  { to: "/admin/settings", label: "Settings", icon: Cog, permission: "settings:manage" },
];

const navClass = ({ isActive }: { isActive: boolean }) => `admin-nav-link group flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors ${isActive ? "admin-nav-link--active shadow-soft" : "admin-nav-link--idle"}`;

function AdminNav({ close }: { close?: () => void }) {
  const { user } = useAuth();
  const permissions: readonly AdminPermission[] = user && user.role !== "customer" ? rolePermissions[user.role as AdminRole] : [];
  return <nav className="grid gap-1" aria-label="Admin navigation">
    {adminNavigation.filter((item) => !item.permission || permissions.includes(item.permission)).map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} {...(end ? { end: true } : {})} className={navClass} {...(close ? { onClick: close } : {})}><Icon className="size-[1.1rem] shrink-0" aria-hidden="true" /><span>{label}</span></NavLink>)}
  </nav>;
}

function SidebarContent({ close }: { close?: () => void }) {
  return <div className="admin-sidebar flex h-full min-h-0 flex-col px-3 py-4">
    <Link to="/admin" className="admin-sidebar-brand mb-5 flex items-center gap-3 rounded-xl px-2 py-1" onClick={close}><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary font-black text-primary-foreground shadow-soft">TG</span><span className="min-w-0"><span className="block truncate text-sm font-black tracking-tight">Tech Gadget</span><span className="admin-sidebar-kicker block truncate text-[.65rem] font-bold uppercase tracking-[.18em]">Commerce OS</span></span></Link>
    <div className="admin-sidebar-scroll min-h-0 flex-1 overflow-y-auto pr-1"><AdminNav {...(close ? { close } : {})} /></div>
    <Link to="/" className="admin-sidebar-storefront mt-4 flex min-h-11 items-center gap-3 rounded-xl border px-3.5 text-sm font-semibold"><Boxes className="size-[1.1rem]" />View storefront</Link>
  </div>;
}

function GlobalSearch() {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const results = useQuery({ queryKey: ["admin-search", query], queryFn: () => adminPlatformService.search(query), enabled: query.trim().length >= 2, staleTime: 20_000 });
  const groups = results.data ? [
    ...results.data.products.map((item) => ({ label: item.name, meta: item.sku, to: `/admin/products/${item._id}/edit` })),
    ...results.data.orders.map((item) => ({ label: item.orderNumber, meta: "Order", to: "/admin/orders" })),
    ...results.data.customers.map((item) => ({ label: item.displayName, meta: item.email ?? "Customer", to: "/admin/customers" })),
    ...results.data.categories.map((item) => ({ label: item.name, meta: "Category", to: "/admin/categories" })),
    ...results.data.brands.map((item) => ({ label: item.name, meta: "Brand", to: "/admin/brands" })),
  ] : [];
  return <div className="relative min-w-0 flex-1 sm:max-w-xl">
    <label className="relative block"><span className="sr-only">Search admin records</span><Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" /><input value={query} onFocus={() => setFocused(true)} onBlur={() => window.setTimeout(() => setFocused(false), 120)} onChange={(event) => setQuery(event.target.value)} placeholder="Search products, orders, customers…" className="theme-control h-11 w-full pl-10 pr-9 text-sm" />{query ? <button className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" aria-label="Clear search" onClick={() => setQuery("")}><X className="size-4" /></button> : null}</label>
    {focused && query.length >= 2 ? <div className="absolute left-0 right-0 top-[calc(100%+.5rem)] z-50 max-h-80 overflow-y-auto rounded-card border border-line bg-surface p-2 shadow-overlay">{results.isLoading ? <p className="p-3 text-sm text-muted">Searching…</p> : groups.length ? groups.map((item) => <Link key={`${item.to}-${item.label}`} to={item.to} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-accent/25"><span className="truncate font-semibold">{item.label}</span><span className="shrink-0 text-xs text-muted">{item.meta}</span></Link>) : <p className="p-3 text-sm text-muted">No matching records.</p>}</div> : null}
  </div>;
}

function AdminHeader({ openMenu }: { openMenu: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const notifications = useQuery({ queryKey: ["admin-notifications"], queryFn: adminPlatformService.notifications, staleTime: 30_000 });
  const unread = notifications.data?.filter((item) => item.status !== "read").length ?? 0;
  return <header className="sticky top-0 z-40 flex h-16 items-center gap-2 border-b border-line bg-surface/92 px-3 backdrop-blur-xl sm:gap-4 sm:px-5 lg:px-7">
    <IconButton label="Open admin navigation" tone="ghost" className="lg:hidden" onClick={openMenu}><Menu className="size-5" /></IconButton>
    <GlobalSearch />
    <Dropdown label="Admin notifications" trigger={<IconButton label={unread ? `${unread} unread notifications` : "Notifications"} tone="ghost" className="relative"><Bell className="size-5" />{unread ? <span className="absolute right-1 top-1 size-2 rounded-full bg-primary ring-2 ring-surface" /> : null}</IconButton>} items={(notifications.data?.length ? notifications.data : [{ id: "empty", body: "No new notifications", status: "read", createdAt: "" }]).slice(0, 8).map((item) => ({ label: item.subject ?? item.body.slice(0, 48), disabled: item.id === "empty", onSelect: () => { if (item.id !== "empty") void adminPlatformService.readNotification(item.id).then(() => notifications.refetch()); } }))} />
    <Dropdown label="Admin profile" trigger={<button className="flex min-w-0 items-center gap-2 rounded-xl p-1.5 text-left hover:bg-accent/25"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary text-sm font-black text-secondary-foreground">{user?.displayName.slice(0, 1).toUpperCase()}</span><span className="hidden min-w-0 sm:block"><span className="block max-w-28 truncate text-sm font-bold">{user?.displayName}</span><span className="block text-[.65rem] uppercase tracking-wide text-muted">{user?.role.replaceAll("-", " ")}</span></span></button>} items={[{ label: "Admin settings", onSelect: () => navigate("/admin/settings") }, { label: "View storefront", onSelect: () => navigate("/") }, { label: "Sign out", onSelect: () => void logout().then(() => navigate("/admin/login")) }]} />
  </header>;
}

function AdminBreadcrumb() {
  const location = useLocation();
  const current = useMemo(() => [...adminNavigation].sort((a, b) => b.to.length - a.to.length).find((item) => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)), [location.pathname]);
  const detail = location.pathname.includes("/new") ? "New" : location.pathname.includes("/edit") ? "Edit" : undefined;
  return <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted"><Link to="/admin" className="hover:text-primary">Admin</Link>{current?.to !== "/admin" ? <><ChevronRight className="size-3.5" /><Link to={current?.to ?? "/admin"} className="hover:text-primary">{current?.label ?? "Page"}</Link></> : null}{detail ? <><ChevronRight className="size-3.5" /><span className="text-foreground">{detail}</span></> : null}</nav>;
}

export function AdminLayout() {
  const [drawerPath, setDrawerPath] = useState<string | null>(null);
  const location = useLocation();
  const drawerOpen = drawerPath === location.pathname;
  return <div className="min-h-dvh bg-background text-foreground">
    <aside className="fixed inset-y-0 left-0 z-50 hidden w-64 lg:block"><SidebarContent /></aside>
    <Drawer open={drawerOpen} onOpenChange={(open) => setDrawerPath(open ? location.pathname : null)} title="Admin navigation" description="Commerce operations and settings"><SidebarContent close={() => setDrawerPath(null)} /></Drawer>
    <div className="min-w-0 lg:pl-64"><AdminHeader openMenu={() => setDrawerPath(location.pathname)} /><main className="min-w-0 px-4 py-5 sm:px-6 sm:py-7 lg:px-8"><AdminBreadcrumb /><div className="admin-content mt-4 min-w-0"><Outlet /></div></main></div>
  </div>;
}
