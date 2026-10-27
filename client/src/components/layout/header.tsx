import { Heart, Languages, Menu, Moon, Search, ShoppingBag, Sun, UserRound } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Drawer } from "@/components/ui/overlays";
import { Tooltip } from "@/components/ui/tooltip";
import { useLocale } from "@/contexts/locale-context";
import { useWebsiteCustomization } from "@/contexts/website-customization-context";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/theme/theme-context";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { useCart } from "@/hooks/use-cart";

export function Header() {
  const { messages, toggleLocale } = useLocale();
  const { brand } = useWebsiteCustomization();
  const { mode, toggleMode } = useTheme();
  const reducedMotion = useReducedMotion();
  const { user } = useAuth();
  const { cart, setOpen: setCartOpen } = useCart();
  const accountPath = user?.role === "customer" ? "/account" : user ? "/admin" : "/login";

  return <><motion.header initial={reducedMotion ? false : { opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="sticky top-0 z-40 border-b border-line bg-surface/88 backdrop-blur-xl">
    <div className="page-container flex h-18 items-center gap-3 lg:gap-6">
      <Link to="/" aria-label={`${brand.name} home`} className="mr-auto flex min-w-0 items-center gap-2.5 rounded-lg text-foreground lg:mr-2">
        {brand.logo ? <img src={brand.logo.url} alt={brand.logo.alt || `${brand.name} logo`} width={brand.logo.width ?? 144} height={brand.logo.height ?? 48} className="h-9 w-auto max-w-36 object-contain" /> : <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-[calc(var(--tc-radius)*.75)] bg-secondary text-sm font-black text-secondary-foreground">{brand.name.charAt(0).toUpperCase()}</span>}
        <span className="leading-none"><span className="block max-w-32 truncate text-sm font-black tracking-[.14em] sm:max-w-none sm:text-base">{brand.name}</span><span className="mt-1 hidden text-[8px] font-bold uppercase tracking-[.28em] text-muted sm:block">tech curated</span></span>
      </Link>

      <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Primary navigation">
        <Button asChild variant="ghost" size="sm"><Link to="/shop">{messages.nav.shop}</Link></Button>
        <Button asChild variant="ghost" size="sm"><Link to="/shop">{messages.nav.categories}</Link></Button>
        <Button asChild variant="ghost" size="sm"><Link to="/shop?minDiscountPercent=20">{messages.nav.deals}</Link></Button>
      </nav>

      <div className="hidden items-center gap-0.5 md:flex">
        <Tooltip content={messages.nav.explore}><Button asChild variant="ghost" size="sm"><Link to="/shop" aria-label={messages.nav.explore}><Search className="size-4" /></Link></Button></Tooltip>
        <Tooltip content={messages.nav.wishlist}><Button asChild variant="ghost" size="sm"><Link to={user?.role === "customer" ? "/account/wishlist" : "/login"} aria-label={messages.nav.wishlist}><Heart className="size-4" /></Link></Button></Tooltip>
        <Button asChild variant="ghost" size="sm"><Link to={accountPath}><UserRound className="size-4" /><span className="hidden xl:inline">{user ? user.displayName : messages.nav.account}</span></Link></Button>
        <Tooltip content={messages.nav.cart}><Button variant="outline" size="sm" onClick={() => setCartOpen(true)} aria-label={`${messages.nav.cart}${cart?.itemCount ? `, ${cart.itemCount} items` : ""}`}><span className="relative"><ShoppingBag className="size-4" />{cart?.itemCount ? <span className="absolute -right-2.5 -top-2.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[9px] leading-4 text-primary-foreground">{Math.min(cart.itemCount, 99)}</span> : null}</span><span className="hidden xl:inline">{messages.nav.cart}</span></Button></Tooltip>
        <Tooltip content={messages.common.theme}><IconButton label={messages.common.theme} tone="ghost" className="size-9" onClick={toggleMode}>{mode === "light" ? <Moon className="size-4" /> : <Sun className="size-4" />}</IconButton></Tooltip>
        <Button variant="ghost" size="sm" onClick={toggleLocale} aria-label={messages.common.language}><Languages className="size-4" aria-hidden="true" /><span className="hidden xl:inline">{messages.common.language}</span></Button>
      </div>

      <div className="flex items-center gap-1 md:hidden">
        <Button variant="ghost" size="sm" onClick={() => setCartOpen(true)} aria-label={`${messages.nav.cart}${cart?.itemCount ? `, ${cart.itemCount} items` : ""}`}><span className="relative"><ShoppingBag className="size-5" />{cart?.itemCount ? <span className="absolute -right-2.5 -top-2 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[9px] leading-4 text-primary-foreground">{Math.min(cart.itemCount, 99)}</span> : null}</span></Button>
        <Drawer title={messages.nav.menu} trigger={<IconButton label={messages.nav.menu} tone="ghost"><Menu className="size-5" /></IconButton>}>
          {(close) => <nav className="grid gap-2" aria-label="Mobile navigation">
            <Button asChild variant="ghost" className="justify-start"><Link to="/shop" onClick={close}><ShoppingBag className="size-4" />{messages.nav.shop}</Link></Button>
            <Button asChild variant="ghost" className="justify-start"><Link to="/shop" onClick={close}><Search className="size-4" />{messages.nav.categories}</Link></Button>
            <Button asChild variant="ghost" className="justify-start"><Link to="/shop?minDiscountPercent=20" onClick={close}>{messages.nav.deals}</Link></Button>
            <Button asChild variant="ghost" className="justify-start"><Link to={accountPath} onClick={close}><UserRound className="size-4" />{user ? user.displayName : messages.nav.account}</Link></Button>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-4"><Button variant="outline" onClick={toggleMode}>{mode === "light" ? <Moon className="size-4" /> : <Sun className="size-4" />}{messages.common.theme}</Button><Button variant="outline" onClick={toggleLocale}><Languages className="size-4" />{messages.common.language}</Button></div>
          </nav>}
        </Drawer>
      </div>
    </div>
  </motion.header><CartDrawer /></>;
}
