import { useQuery } from "@tanstack/react-query";
import { Heart, Languages, Menu, Moon, Package, Search, ShoppingBag, Sun, UserRound, X } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState, type FormEvent } from "react";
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
import { formatMoney } from "@/lib/money";
import { getDiscoveryProducts } from "@/services/discovery-service";

function StoreSearch() {
  const { locale } = useLocale();
  const bn = locale === "bn";
  const numberLocale = bn ? "bn-BD" : "en-BD";
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const onShop = pathname === "/shop" || pathname === "/shop/";
  const urlQuery = onShop ? new URLSearchParams(search).get("q") ?? "" : "";
  const [text, setText] = useState(urlQuery);
  const [open, setOpen] = useState(false);
  const lastUrlQueryRef = useRef(urlQuery);
  const containerRef = useRef<HTMLDivElement>(null);
  const debouncedText = useDebouncedValue(text.trim(), 250);

  useEffect(() => {
    if (lastUrlQueryRef.current !== urlQuery) {
      lastUrlQueryRef.current = urlQuery;
      setText(urlQuery);
    }
  }, [urlQuery]);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  useEffect(() => {
    if (!onShop || text.trim() !== debouncedText || debouncedText === urlQuery) return;
    const params = new URLSearchParams(search);
    if (debouncedText) params.set("q", debouncedText);
    else params.delete("q");
    params.delete("page");
    lastUrlQueryRef.current = debouncedText;
    const nextSearch = params.toString();
    void navigate({ pathname: "/shop", search: nextSearch ? `?${nextSearch}` : "" }, { replace: true, preventScrollReset: true });
  }, [debouncedText, navigate, onShop, search, text, urlQuery]);

  const suggestions = useQuery({
    queryKey: ["header-search", debouncedText],
    queryFn: () => getDiscoveryProducts({ q: debouncedText, limit: 6, sort: "relevance" }),
    enabled: Boolean(open && !onShop && debouncedText.length >= 1),
    staleTime: 30_000,
  });

  function navigateToShop(queryText: string) {
    const trimmed = queryText.trim();
    const params = new URLSearchParams(onShop ? search : "");
    if (trimmed) params.set("q", trimmed);
    else params.delete("q");
    params.delete("page");
    lastUrlQueryRef.current = trimmed;
    setOpen(false);
    const nextSearch = params.toString();
    void navigate({ pathname: "/shop", search: nextSearch ? `?${nextSearch}` : "" }, { replace: onShop, preventScrollReset: onShop });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    navigateToShop(text);
  }

  const showDropdown = open && !onShop && text.trim().length >= 1;

  return <div ref={containerRef} className="relative col-span-2 col-start-1 row-start-2 min-w-0 w-full lg:col-span-1 lg:col-start-2 lg:row-start-1">
    <form onSubmit={submit} role="search" className="flex min-w-0 w-full items-center rounded-lg border border-line bg-background focus-within:ring-2 focus-within:ring-primary">
      <input
        type="search"
        name="q"
        maxLength={80}
        value={text}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}
        onChange={(event) => { setText(event.target.value); setOpen(true); }}
        aria-label={bn ? "পণ্য খুঁজুন" : "Search products"}
        placeholder={bn ? "পণ্য, ব্র্যান্ড বা পণ্যের কোড" : "Search products, brands or SKU"}
        className="min-w-0 flex-1 rounded-l-lg bg-transparent px-3 py-2 text-sm focus:outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {text ? <button type="button" onClick={() => { setText(""); if (onShop) navigateToShop(""); }} aria-label={bn ? "খোঁজা মুছুন" : "Clear search"} className="grid size-8 shrink-0 place-items-center text-muted hover:text-foreground"><X aria-hidden="true" className="size-4" /></button> : null}
      <button type="submit" aria-label={bn ? "খুঁজুন" : "Search"} className="grid min-h-10 min-w-11 shrink-0 place-items-center rounded-r-lg text-primary hover:bg-accent/30"><Search aria-hidden="true" className="size-4" /></button>
    </form>
    {showDropdown ? <div role="listbox" aria-label={bn ? "খোঁজার ফলাফল" : "Search suggestions"} className="absolute left-0 right-0 top-[calc(100%+0.375rem)] z-50 max-h-96 overflow-y-auto rounded-card border border-line bg-surface p-2 shadow-overlay">
      {suggestions.isFetching && !suggestions.data ? <p className="p-3 text-sm text-muted">{bn ? "খোঁজা হচ্ছে…" : "Searching…"}</p> : suggestions.isError ? <p className="p-3 text-sm text-error">{bn ? "খোঁজ করতে সমস্যা হয়েছে।" : "Could not load search results."}</p> : suggestions.data?.products.length ? <div className="grid gap-1">
        {suggestions.data.products.map((product) => {
          const image = product.images[0];
          const price = product.salePrice ?? product.basePrice;
          return <Link key={product.id} to={`/products/${product.slug}`} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition hover:bg-accent/25">
            {image ? <img src={image.url} alt="" className="size-10 shrink-0 rounded-md border border-line object-cover" /> : <span className="grid size-10 shrink-0 place-items-center rounded-md bg-accent/25"><Package aria-hidden="true" className="size-4 text-primary" /></span>}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-foreground">{product.name}</span>
              <span className="block truncate text-xs text-muted">{product.brand.name}</span>
            </span>
            <span className="shrink-0 text-sm font-semibold text-primary">{formatMoney(price, numberLocale)}</span>
          </Link>;
        })}
        <button type="button" onClick={() => navigateToShop(text)} className="mt-1 w-full rounded-lg border-t border-line px-3 py-2 text-center text-xs font-semibold text-primary hover:bg-accent/20">
          {bn ? `"${text.trim()}" এর সব ফলাফল দেখুন (${suggestions.data.pagination.total.toLocaleString(numberLocale)})` : `View all ${suggestions.data.pagination.total.toLocaleString(numberLocale)} results for "${text.trim()}"`}
        </button>
      </div> : <p className="p-3 text-sm text-muted">{bn ? "কোনো পণ্য পাওয়া যায়নি।" : "No products matched your search."}</p>}
    </div> : null}
  </div>;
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
  const imageOnlyLogo = brand.logoDisplay === "image-only" && Boolean(brand.logo);
  const brandText = <span className="min-w-0 leading-none"><span className="block max-w-32 truncate text-base font-bold tracking-tight min-[360px]:max-w-40 min-[360px]:text-lg sm:max-w-56 sm:text-2xl">{brand.name}</span><span className="mt-1.5 hidden truncate text-[9px] font-medium uppercase tracking-[.16em] text-muted sm:block">everyday essentials</span></span>;

  return <><motion.header initial={reducedMotion ? false : { opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="sticky top-0 z-40 border-b border-line bg-surface/88 backdrop-blur-xl">
    <div className="page-container grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 py-2.5 min-[360px]:gap-x-3 sm:py-3 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-x-7">
      <Link to="/" aria-label={`${brand.name} home`} className="col-start-1 row-start-1 flex min-w-0 items-center gap-2.5 rounded-lg text-foreground">
        <StoreBrandMark logo={brand.logo} imageOnly={imageOnlyLogo} fallback={imageOnlyLogo ? brandText : null} />
        {imageOnlyLogo ? null : brandText}
      </Link>

      <StoreSearch />

      <div className="col-start-3 row-start-1 hidden shrink-0 items-center gap-0.5 lg:flex">
        <Tooltip content={messages.nav.wishlist}><Button asChild variant="ghost" size="sm"><Link to={user?.role === "customer" ? "/account/wishlist" : "/login"} aria-label={messages.nav.wishlist}><Heart className="size-4" /></Link></Button></Tooltip>
        <Button asChild variant="ghost" size="sm"><Link to={accountPath} aria-label={accountLabel}><UserRound className="size-4" /><span className="hidden max-w-36 truncate xl:inline">{accountLabel}</span></Link></Button>
        <Tooltip content={messages.nav.cart}><Button variant="outline" size="sm" onClick={() => setCartOpen(true)} aria-label={`${messages.nav.cart}${cart?.itemCount ? `, ${cart.itemCount} items` : ""}`}><span className="relative"><ShoppingBag className="size-4" />{cart?.itemCount ? <span className="absolute -right-2.5 -top-2.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[9px] leading-4 text-primary-foreground">{Math.min(cart.itemCount, 99)}</span> : null}</span><span className="hidden xl:inline">{messages.nav.cart}</span></Button></Tooltip>
        <Tooltip content={messages.common.theme}><IconButton label={messages.common.theme} tone="ghost" className="size-9" onClick={toggleMode}>{mode === "light" ? <Moon className="size-4" /> : <Sun className="size-4" />}</IconButton></Tooltip>
        {brand.showLanguageToggle !== false ? <Button variant="ghost" size="sm" onClick={toggleLocale} aria-label={messages.common.language}><Languages className="size-4" aria-hidden="true" /><span className="hidden xl:inline">{messages.common.language}</span></Button> : null}
      </div>

      <div className="col-start-2 row-start-1 flex shrink-0 items-center gap-0.5 lg:hidden">
        {brand.showLanguageToggle !== false ? <IconButton label={messages.common.language} tone="ghost" className="size-9 min-[360px]:size-11" onClick={toggleLocale}><Languages aria-hidden="true" className="size-4" /></IconButton> : null}
        <Button variant="ghost" size="sm" className="min-h-9 px-2 min-[360px]:min-h-11 min-[360px]:px-2.5" onClick={() => setCartOpen(true)} aria-label={`${messages.nav.cart}${cart?.itemCount ? `, ${cart.itemCount} items` : ""}`}><span className="relative"><ShoppingBag className="size-5" />{cart?.itemCount ? <span className="absolute -right-2.5 -top-2 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[9px] leading-4 text-primary-foreground">{Math.min(cart.itemCount, 99)}</span> : null}</span></Button>
        <Drawer title={messages.nav.menu} trigger={<IconButton label={messages.nav.menu} tone="ghost" className="size-9 min-[360px]:size-11"><Menu className="size-5" /></IconButton>}>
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
      <Link className="inline-flex min-h-11 items-center rounded-sm hover:underline focus-visible:outline-current lg:min-h-9" to="/shop">{messages.nav.shop}</Link>
      <Link className="inline-flex min-h-11 items-center rounded-sm hover:underline focus-visible:outline-current lg:min-h-9" to="/#categories">{messages.nav.categories}</Link>
      <Link className="inline-flex min-h-11 items-center rounded-sm hover:underline focus-visible:outline-current lg:min-h-9" to="/shop?minDiscountPercent=20">{messages.nav.deals}</Link>
    </nav></div>
  </motion.header><CartDrawer /></>;
}
