import type { ElementType, ReactNode } from "react";
import { ArrowRight, Box, CheckCircle2, Headphones, MessageCircleMore, PackageCheck, ShieldCheck, Star, Truck, Zap } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router";

import { ErrorState } from "@/components/states/error-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProductCard } from "@/components/ui/product-card";
import { useLocale } from "@/contexts/locale-context";
import { PriceDisplay } from "@/components/ui/price-display";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { motionPresets, motionTransition } from "@/motion/presets";
import type { StorefrontProduct } from "@/services/storefront-service";
import type { HomeInfoItem } from "@/i18n/home-content";

export interface StorefrontCopy {
  viewAll: string;
  retry: string;
  loading: string;
}

export interface StorefrontNavItem {
  id?: string;
  name: string;
  slug?: string;
}

export function RevealSection({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  const reducedMotion = useReducedMotion();
  return <motion.section id={id} className={className} initial={reducedMotion ? false : "hidden"} whileInView="visible" viewport={{ once: true, margin: "-80px" }} variants={motionPresets.fadeUp} transition={motionTransition}>{children}</motion.section>;
}

export function SectionHeading({ eyebrow, title, body, action }: { eyebrow: string; title: string; body?: string; action?: ReactNode }) {
  return <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-7">
    <div className="min-w-0">
      {eyebrow ? <p className="text-[11px] font-bold uppercase tracking-[.2em] text-primary">{eyebrow}</p> : null}
      <h2 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{title}</h2>
      {body ? <p className="mt-1.5 max-w-xl text-sm leading-6 text-muted">{body}</p> : null}
    </div>
    {action}
  </div>;
}

const collectionGrid = "grid grid-cols-1 gap-3 min-[375px]:grid-cols-2 min-[375px]:gap-2.5 sm:gap-4 lg:grid-cols-4";

export function ProductRail({ id, eyebrow, title, body, products, loading, error, errorMessage, onRetry, wishlisted, added, onWishlist, onQuickAdd, onOrderNow, orderLabel, copy, viewAllHref, catalogGrid = false }: {
  id?: string; eyebrow: string; title: string; body?: string; products: StorefrontProduct[]; loading?: boolean; error?: boolean; errorMessage?: string; onRetry?: () => void;
  wishlisted: Set<string>; added: Set<string>; onWishlist: (product: StorefrontProduct) => void; onQuickAdd: (product: StorefrontProduct) => void; copy: StorefrontCopy; viewAllHref?: string;
  onOrderNow?: (product: StorefrontProduct) => void;
  orderLabel?: string;
  catalogGrid?: boolean;
}) {
  const { locale } = useLocale();
  return <RevealSection {...(id ? { id } : {})} className={cn("page-container scroll-mt-36", catalogGrid ? "py-5 sm:py-8" : "py-8 sm:py-12")}>
    <SectionHeading eyebrow={eyebrow} title={title} {...(body ? { body } : {})} {...(viewAllHref ? { action: <Button asChild variant="ghost" size="sm" className="w-fit"><Link to={viewAllHref}>{copy.viewAll}<ArrowRight className="size-4" /></Link></Button> } : {})} />
    {loading ? <ProductRailSkeleton label={copy.loading} catalogGrid={catalogGrid} /> : null}
    {error && onRetry ? <ErrorState message={errorMessage ?? "The collection could not be loaded right now."} onRetry={onRetry} retryLabel={copy.retry} /> : null}
    {!loading && !error && products.length === 0 ? <Card className="grid min-h-44 place-items-center p-8 text-center text-muted">Fresh products are being curated for this collection.</Card> : null}
    {!loading && !error && products.length > 0 ? <div className={collectionGrid}>
      {products.slice(0, catalogGrid ? 8 : 4).map((product) => {
        const image = product.images[0];
        return <div key={product.id} className="min-w-0"><ProductCard
          minimal
          title={product.name} locale={locale} detailsHref={`/products/${product.slug}`} brand={product.brand.name} category={product.category.name}
          price={(product.salePrice ?? product.basePrice) / 100} {...(product.salePrice === undefined ? {} : { originalPrice: product.basePrice / 100 })}
          rating={product.rating} reviewCount={product.reviewCount} {...(image?.url ? { imageUrl: image.url } : {})} {...(image?.alt ? { imageAlt: image.alt } : {})} {...(image?.width ? { imageWidth: image.width } : {})} {...(image?.height ? { imageHeight: image.height } : {})}
          {...(product.newArrival ? { badge: "New" } : product.bestseller ? { badge: "Popular" } : product.featured ? { badge: "Featured" } : {})}
          stock={product.availableStock} wishlisted={wishlisted.has(product.id)} added={added.has(product.id)}
          hasVariants={product.hasVariants}
          onWishlist={() => onWishlist(product)} onQuickAdd={() => onQuickAdd(product)}
          orderHref={onOrderNow && !product.hasVariants ? `/checkout?product=${product.id}` : undefined}
          onOrderNow={onOrderNow && product.hasVariants ? () => onOrderNow(product) : undefined}
          orderLabel={orderLabel}
        /></div>;
      })}
    </div> : null}
  </RevealSection>;
}

function ProductRailSkeleton({ label, catalogGrid }: { label: string; catalogGrid: boolean }) {
  return <div role="status" aria-label={label} className={collectionGrid}>{Array.from({ length: catalogGrid ? 8 : 4 }, (_, index) => <Card key={index}><Skeleton className="aspect-square rounded-none" /><div className="space-y-3 p-3 sm:p-4"><Skeleton className="h-3 w-2/3" /><Skeleton className="h-5 w-4/5" /><Skeleton className="h-5 w-1/2" /><Skeleton className="h-11 w-full" /></div></Card>)}</div>;
}

const departmentImages: Record<string, string> = {
  "home-kitchen": "home.webp",
  "fashion": "winter.webp",
  "beauty-care": "organizer.webp",
  "sports-outdoors": "fitness.webp",
  "bags-travel": "travel.webp",
  "car-accessories": "auto.webp",
};

export function CategoryGrid({ eyebrow, title, categories }: { eyebrow: string; title: string; categories: StorefrontNavItem[] }) {
  if (!categories.length) return null;
  const items = [...categories].sort((a, b) => Number(Boolean(departmentImages[b.slug ?? ""])) - Number(Boolean(departmentImages[a.slug ?? ""])));
  const href = (item: StorefrontNavItem) => item.id ? `/shop?category=${encodeURIComponent(item.id)}` : `/shop?q=${encodeURIComponent(item.name)}`;
  return <RevealSection id="categories" className="page-container scroll-mt-24 py-8 sm:py-10">
    <SectionHeading eyebrow={eyebrow} title={title} action={<Button asChild variant="ghost" size="sm"><Link to="/shop">Shop all<ArrowRight className="size-4" /></Link></Button>} />
    <div className="grid grid-cols-2 gap-2.5 min-[380px]:gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {items.slice(0, 6).map((item) => {
        const image = departmentImages[item.slug ?? ""];
        return <Link key={item.id ?? item.name} to={href(item)} data-department={item.slug} className="department-tile group relative aspect-[4/3] overflow-hidden rounded-card border border-line bg-accent/25 transition hover:border-primary">
          {image ? <img src={`/images/demo-catalog/${image}`} alt="" width="1100" height="1100" loading="lazy" className="size-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-105" /> : <div className="grid size-full place-items-center"><Box className="size-8 text-primary" aria-hidden="true" /></div>}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
          <span className="absolute inset-x-2.5 bottom-2 truncate text-xs font-bold text-white drop-shadow-sm min-[380px]:inset-x-3 min-[380px]:bottom-2.5 min-[380px]:text-sm">{item.name}</span>
        </Link>;
      })}
    </div>
    {items.length > 6 ? <div className="mt-4 flex flex-wrap gap-2">{items.slice(6).map((item) => <Link key={item.id ?? item.name} to={href(item)} className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary hover:text-primary">{item.name}</Link>)}</div> : null}
  </RevealSection>;
}

export function BrandStrip({ eyebrow, title, brands }: { eyebrow: string; title: string; brands: StorefrontNavItem[] }) {
  return <RevealSection className="border-y border-line bg-surface py-12 sm:py-16"><div className="page-container"><SectionHeading eyebrow={eyebrow} title={title} />
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">{brands.map((brand) => <Link key={brand.id ?? brand.name} to={brand.id ? `/shop?brand=${encodeURIComponent(brand.id)}` : `/shop?q=${encodeURIComponent(brand.name)}`} className="group grid min-h-24 place-items-center bg-surface-raised p-4 text-center text-sm font-black uppercase tracking-[.18em] text-foreground transition-colors hover:text-primary"><span>{brand.name}</span><span className="sr-only">Shop {brand.name}</span></Link>)}</div>
  </div></RevealSection>;
}

export function DealSpotlight({ product, eyebrow, title, body, action }: { product?: StorefrontProduct; eyebrow: string; title: string; body?: string; action: string }) {
  const image = product?.images[0];
  return <RevealSection id="deals" className="page-container py-6 sm:py-12"><div className="storefront-dark-panel relative overflow-hidden rounded-[calc(var(--tc-radius)*1.4)] p-4 text-secondary-foreground shadow-overlay min-[380px]:p-6 sm:rounded-[calc(var(--tc-radius)*1.6)] sm:p-8 lg:grid lg:grid-cols-[.9fr_1.1fr] lg:items-center lg:gap-8 lg:p-10">
    <div className="relative z-10">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/20 px-3 py-1 text-[11px] font-bold uppercase tracking-[.18em] text-primary"><Zap className="size-3.5 fill-current" />{eyebrow}</span>
      <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-4xl">{title}</h2>
      {body ? <p className="mt-2.5 max-w-md text-sm leading-6 text-secondary-foreground/75">{body}</p> : null}
      {product ? <div className="mt-5 flex flex-wrap items-baseline gap-3"><span className="text-sm font-semibold text-secondary-foreground/85">{product.name}</span><PriceDisplay amount={(product.salePrice ?? product.basePrice) / 100} {...(product.salePrice === undefined ? {} : { originalAmount: product.basePrice / 100 })} className="[&_span:first-child]:text-xl [&_span:first-child]:text-secondary-foreground [&_del]:text-secondary-foreground/55" /></div> : null}
      <Button asChild className="mt-6"><Link to="/shop?minDiscountPercent=1">{action}<ArrowRight className="size-4" /></Link></Button>
    </div>
    <div className="relative mt-6 aspect-[16/9] overflow-hidden rounded-[calc(var(--tc-radius)*1.2)] border border-secondary-foreground/15 bg-secondary-foreground/5 lg:mt-0">{image?.url ? <img src={image.url} alt={image.alt} loading="lazy" decoding="async" sizes="(min-width: 1024px) 48vw, 90vw" className="size-full object-cover opacity-95 transition duration-(--tc-duration-slow) hover:scale-[1.03]" {...(image.width ? { width: image.width } : {})} {...(image.height ? { height: image.height } : {})} /> : <div className="grid size-full place-items-center"><Headphones className="size-20 text-primary" strokeWidth={1.2} /></div>}<div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-secondary/35 to-transparent" /></div>
  </div></RevealSection>;
}

const infoIcons: Record<string, ElementType> = { shield: ShieldCheck, truck: Truck, message: MessageCircleMore, package: PackageCheck, check: CheckCircle2, box: Box, star: Star };

export function WhyChooseUs({ eyebrow, title, items }: { eyebrow: string; title: string; items: HomeInfoItem[] }) {
  return <RevealSection id="why" className="border-y border-line bg-surface py-8 sm:py-10"><div className="page-container">
    {title ? <SectionHeading eyebrow={eyebrow} title={title} /> : null}
    <div className="grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2 min-[380px]:gap-3 lg:grid-cols-4">{items.map((item) => { const Icon = infoIcons[item.icon] ?? ShieldCheck; return <div key={item.key} className="flex items-center gap-2.5 rounded-card border border-line bg-background/60 p-3 min-[380px]:gap-3 min-[380px]:p-4"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent/30 text-primary min-[380px]:size-10"><Icon className="size-4 min-[380px]:size-5" /></span><span className="min-w-0 text-xs font-bold text-foreground min-[380px]:text-sm">{item.title}</span></div>; })}</div>
  </div></RevealSection>;
}

export function Testimonials({ eyebrow, title, items }: { eyebrow: string; title: string; items: HomeInfoItem[] }) {
  return <RevealSection className="page-container py-12 sm:py-16 lg:py-20"><SectionHeading eyebrow={eyebrow} title={title} /><div className="grid gap-4 lg:grid-cols-3">{items.map((item) => <Card key={item.key} className="flex min-h-64 flex-col p-6 sm:p-7"><div className="flex gap-1 text-warning" aria-label="5 out of 5 stars">{Array.from({ length: 5 }, (_, index) => <Star key={index} className="size-4 fill-current" aria-hidden="true" />)}</div><blockquote className="mt-6 flex-1 text-lg leading-8 tracking-tight text-foreground">“{item.description}”</blockquote><div className="mt-6"><p className="font-semibold">{item.title}</p>{item.meta ? <p className="mt-1 text-xs text-muted">{item.meta}</p> : null}</div></Card>)}</div></RevealSection>;
}
