import { Heart, Languages, Menu, Moon, Search, ShoppingBag, Sun, UserRound } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Drawer } from "@/components/ui/overlays";
import { Tooltip } from "@/components/ui/tooltip";
import { useLocale } from "@/contexts/locale-context";
import { useWebsiteCustomization } from "@/contexts/website-customization-context";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/theme/theme-context";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { StoreContactLinks } from "@/components/layout/store-contact-links";
import { StoreBrandMark } from "@/components/layout/store-brand-mark";
import { useCart } from "@/hooks/use-cart";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

function StoreSearch() {
  const { locale } = useLocale();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const onShop = pathname === "/shop" || pathname === "/shop/";
  const query = onShop ? new URLSearchParams(search).get("q") ?? "" : "";
  const [draft, setDraft] = useState({ query, text: query });
  const settled = useDebouncedValue(draft);
  if (draft.query !== query) setDraft({ query, text: query });

  useEffect(() => {
    if (!onShop || settled !== draft || settled.query !== query) return;
    const text = settled.text.trim();
    if (text === query || text.length === 1) return;
    const params = new URLSearchParams(search);
    if (text) params.set("q", text);
    else params.delete("q");
    params.delete("page");
    void navigate({ pathname: "/shop", search: params.toString() }, { replace: true, preventScrollReset: true });
  }, [draft, navigate, onShop, query, search, settled]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.text.trim();
    if (text.length === 1 || (!text && !onShop)) return;
    const params = new URLSearchParams(onShop ? search : "");
    if (text) params.set("q", text);
    else params.delete("q");
    params.delete("page");
    void navigate({ pathname: "/shop", search: params.toString() }, { replace: onShop, preventScrollReset: onShop });
  }

  return <form onSubmit={submit} role="search" className="col-span-2 col-start-1 row-start-2 flex min-w-0 w-full items-center rounded-lg border border-line bg-background focus-within:ring-2 focus-within:ring-primary lg:col-span-1 lg:col-start-2 lg:row-start-1">
    <input type="search" name="q" minLength={2} maxLength={80} value={draft.text} onChange={(event) => setDraft({ query, text: event.target.value })} aria-label={locale === "bn" ? "পণ্য খুঁজুন" : "Search products"} placeholder={locale === "bn" ? "পণ্য, ব্র্যান্ড বা পণ্যের কোড" : "Search products, brands or SKU"} className="min-w-0 flex-1 rounded-l-lg bg-transparent px-3 py-2 text-sm focus:outline-none" />
    <button type="submit" aria-label={locale === "bn" ? "খুঁজুন" : "Search"} className="grid min-h-10 min-w-11 shrink-0 place-items-center rounded-r-lg text-primary hover:bg-accent/30"><Search aria-hidden="true" className="size-4" /></button>
  </form>;
}

export function Header() {
  const { locale, messages, toggleLocale } = useLocale();
  const { brand } = useWebsiteCustomization();
  const { mode, toggleMode } = useTheme();
  const reducedMotion = useReducedMotion();
  const { user } = useAuth();
  const { cart, setOpen: setCartOpen } = useCart();
  const accountPath = user?.role === "customer" ? "/account" : user ? "/admin" : "/login";
  const accountLabel = user?.role === "customer" ? user.displayName : user ? `${brand.name} Admin` : messages.nav.account;

  return <><motion.header initial={reducedMotion ? false : { opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="sticky top-0 z-40 border-b border-line bg-surface/88 backdrop-blur-xl">
    <div className="page-container grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-x-7">
      <Link to="/" aria-label={`${brand.name} home`} className="col-start-1 row-start-1 flex min-w-0 items-center gap-2.5 rounded-lg text-foreground">
        <StoreBrandMark logo={brand.logo} />
        <span className="min-w-0 leading-none"><span className="block max-w-40 truncate text-lg font-bold tracking-tight sm:max-w-56 sm:text-2xl">{brand.name}</span><span className="mt-1.5 hidden truncate text-[9px] font-medium uppercase tracking-[.16em] text-muted sm:block">everyday essentials</span></span>
      </Link>

      <StoreSearch />

      <div className="col-start-3 row-start-1 hidden shrink-0 items-center gap-0.5 lg:flex">
        <Tooltip content={messages.nav.wishlist}><Button asChild variant="ghost" size="sm"><Link to={user?.role === "customer" ? "/account/wishlist" : "/login"} aria-label={messages.nav.wishlist}><Heart className="size-4" /></Link></Button></Tooltip>
        <Button asChild variant="ghost" size="sm"><Link to={accountPath} aria-label={accountLabel}><UserRound className="size-4" /><span className="hidden max-w-36 truncate xl:inline">{accountLabel}</span></Link></Button>
        <Tooltip content={messages.nav.cart}><Button variant="outline" size="sm" onClick={() => setCartOpen(true)} aria-label={`${messages.nav.cart}${cart?.itemCount ? `, ${cart.itemCount} items` : ""}`}><span className="relative"><ShoppingBag className="size-4" />{cart?.itemCount ? <span className="absolute -right-2.5 -top-2.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[9px] leading-4 text-primary-foreground">{Math.min(cart.itemCount, 99)}</span> : null}</span><span className="hidden xl:inline">{messages.nav.cart}</span></Button></Tooltip>
        <Tooltip content={messages.common.theme}><IconButton label={messages.common.theme} tone="ghost" className="size-9" onClick={toggleMode}>{mode === "light" ? <Moon className="size-4" /> : <Sun className="size-4" />}</IconButton></Tooltip>
        <Button variant="ghost" size="sm" onClick={toggleLocale} aria-label={messages.common.language}><Languages className="size-4" aria-hidden="true" /><span className="hidden xl:inline">{messages.common.language}</span></Button>
      </div>

      <div className="col-start-2 row-start-1 flex shrink-0 items-center gap-1 lg:hidden">
        <IconButton label={messages.common.language} tone="ghost" className="size-9" onClick={toggleLocale}><Languages aria-hidden="true" className="size-4" /></IconButton>
        <Button variant="ghost" size="sm" onClick={() => setCartOpen(true)} aria-label={`${messages.nav.cart}${cart?.itemCount ? `, ${cart.itemCount} items` : ""}`}><span className="relative"><ShoppingBag className="size-5" />{cart?.itemCount ? <span className="absolute -right-2.5 -top-2 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[9px] leading-4 text-primary-foreground">{Math.min(cart.itemCount, 99)}</span> : null}</span></Button>
        <Drawer title={messages.nav.menu} trigger={<IconButton label={messages.nav.menu} tone="ghost"><Menu className="size-5" /></IconButton>}>
          {(close) => <nav className="grid gap-2" aria-label="Mobile navigation">
            <Button asChild variant="ghost" className="justify-start"><Link to="/shop" onClick={close}><ShoppingBag className="size-4" />{messages.nav.shop}</Link></Button>
            <Button asChild variant="ghost" className="justify-start"><Link to="/#categories" onClick={close}><Search className="size-4" />{messages.nav.categories}</Link></Button>
            <Button asChild variant="ghost" className="justify-start"><Link to="/shop?minDiscountPercent=20" onClick={close}>{messages.nav.deals}</Link></Button>
            <Button asChild variant="ghost" className="justify-start"><Link to={accountPath} onClick={close}><UserRound className="size-4" /><span className="truncate">{accountLabel}</span></Link></Button>
            <Button asChild variant="ghost" className="justify-start"><Link to={user?.role === "customer" ? "/account/wishlist" : "/login"} onClick={close}><Heart className="size-4" />{messages.nav.wishlist}</Link></Button>
            <StoreContactLinks onNavigate={close} />
            <div className="mt-4 border-t border-line pt-4"><Button variant="outline" onClick={toggleMode}>{mode === "light" ? <Moon className="size-4" /> : <Sun className="size-4" />}{messages.common.theme}</Button></div>
          </nav>}
        </Drawer>
      </div>
    </div>
    <div className="border-t border-line bg-secondary text-secondary-foreground"><nav aria-label={locale === "bn" ? "দোকানের নেভিগেশন" : "Store navigation"} className="page-container flex flex-wrap items-center gap-x-5 text-xs font-semibold sm:gap-x-8 sm:text-sm">
      <Link className="rounded-sm py-2 hover:underline focus-visible:outline-current" to="/shop">{messages.nav.shop}</Link>
      <Link className="rounded-sm py-2 hover:underline focus-visible:outline-current" to="/#categories">{messages.nav.categories}</Link>
      <Link className="rounded-sm py-2 hover:underline focus-visible:outline-current" to="/shop?minDiscountPercent=20">{messages.nav.deals}</Link>
    </nav></div>
  </motion.header><CartDrawer /></>;
}
