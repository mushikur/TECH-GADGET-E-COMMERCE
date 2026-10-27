import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Heart, LayoutDashboard, LockKeyhole, MapPin, MessageSquareText, PackageSearch, RefreshCcw, Truck, UserRound } from "lucide-react";
import { NavLink, Outlet, useLocation } from "react-router";

import { useAuth } from "@/hooks/use-auth";
import { motionPresets, motionTransition } from "@/motion/presets";

const navigation = [
  { to: "/account", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/account/profile", label: "Profile", icon: UserRound },
  { to: "/account/orders", label: "Orders", icon: PackageSearch },
  { to: "/account/tracking", label: "Track order", icon: Truck },
  { to: "/account/wishlist", label: "Wishlist", icon: Heart },
  { to: "/account/addresses", label: "Addresses", icon: MapPin },
  { to: "/account/reviews", label: "Reviews", icon: MessageSquareText },
  { to: "/account/returns", label: "Returns", icon: RefreshCcw },
  { to: "/account/security", label: "Security", icon: LockKeyhole },
];

const linkClass = ({ isActive }: { isActive: boolean }) => `flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${isActive ? "bg-primary text-primary-foreground shadow-soft" : "text-muted hover:bg-accent/35 hover:text-foreground"}`;

export function AccountLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const reducedMotion = useReducedMotion();
  return <section className="page-container py-6 sm:py-10 lg:py-14">
    <div className="relative overflow-hidden rounded-[calc(var(--tc-radius)*1.6)] border border-line bg-[radial-gradient(circle_at_top_right,color-mix(in_srgb,var(--tc-color-primary)_18%,transparent),transparent_42%)] p-5 sm:p-7">
      <div className="relative z-10 flex items-center gap-4"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-lg font-black text-primary-foreground shadow-soft">{user?.displayName?.slice(0, 1).toUpperCase()}</span><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Member space</p><h1 className="mt-1 truncate text-2xl font-bold sm:text-3xl">Welcome back, {user?.displayName?.split(" ")[0]}</h1><p className="mt-1 text-sm text-muted">Orders, reviews, returns and security—together.</p></div></div>
    </div>
    <nav className="-mx-5 mt-4 flex gap-1 overflow-x-auto px-5 pb-2 lg:hidden" aria-label="Account navigation">{navigation.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} {...(end ? { end: true } : {})} className={linkClass}><Icon className="size-4" />{label}</NavLink>)}</nav>
    <div className="mt-5 grid min-w-0 gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start">
      <aside className="sticky top-24 hidden rounded-card border border-line bg-surface p-2 shadow-soft lg:block"><nav className="grid gap-1" aria-label="Account navigation">{navigation.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} {...(end ? { end: true } : {})} className={linkClass}><Icon className="size-4" />{label}</NavLink>)}</nav></aside>
      <main className="min-w-0"><AnimatePresence mode="wait"><motion.div key={location.pathname} initial={reducedMotion ? false : "hidden"} animate="visible" {...(reducedMotion ? {} : { exit: "exit" })} variants={motionPresets.fadeUp} transition={motionTransition}><Outlet /></motion.div></AnimatePresence></main>
    </div>
  </section>;
}
