import { useState, type ElementType, type FormEvent, type ReactNode } from "react";
import { ArrowRight, BatteryCharging, Box, Cable, CheckCircle2, Cpu, Headphones, Laptop, Mail, MessageCircleMore, PackageCheck, ShieldCheck, Smartphone, Sparkles, Star, Truck, Watch, Zap } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router";

import { ErrorState } from "@/components/states/error-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProductCard } from "@/components/ui/product-card";
import { PriceDisplay } from "@/components/ui/price-display";
import { Skeleton } from "@/components/ui/skeleton";
import { motionPresets, motionTransition } from "@/motion/presets";
import type { StorefrontProduct } from "@/services/storefront-service";
import type { HomeInfoItem } from "@/i18n/home-content";

export interface StorefrontCopy {
  viewAll: string;
  quickAddFeedback: string;
  wishlistAdded: string;
  wishlistRemoved: string;
  retry: string;
  loading: string;
}

export interface StorefrontNavItem {
  id?: string;
  name: string;
}

export function RevealSection({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  const reducedMotion = useReducedMotion();
  return <motion.section id={id} className={className} initial={reducedMotion ? false : "hidden"} whileInView="visible" viewport={{ once: true, margin: "-80px" }} variants={motionPresets.fadeUp} transition={motionTransition}>{children}</motion.section>;
}

export function SectionHeading({ eyebrow, title, body, action }: { eyebrow: string; title: string; body?: string; action?: ReactNode }) {
  return <div className="mb-7 flex flex-col gap-4 sm:mb-9 sm:flex-row sm:items-end sm:justify-between">
    <div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[.24em] text-primary">{eyebrow}</p><h2 className="type-heading mt-2 text-foreground sm:text-4xl">{title}</h2>{body ? <p className="mt-3 max-w-xl leading-7 text-muted">{body}</p> : null}</div>{action}
  </div>;
}

export function ProductRail({ id, eyebrow, title, body, products, loading, error, errorMessage, onRetry, wishlisted, added, onWishlist, onQuickAdd, copy, viewAllHref }: {
  id?: string; eyebrow: string; title: string; body?: string; products: StorefrontProduct[]; loading?: boolean; error?: boolean; errorMessage?: string; onRetry?: () => void;
  wishlisted: Set<string>; added: Set<string>; onWishlist: (product: StorefrontProduct) => void; onQuickAdd: (product: StorefrontProduct) => void; copy: StorefrontCopy; viewAllHref?: string;
}) {
  return <RevealSection {...(id ? { id } : {})} className="page-container py-12 sm:py-16 lg:py-20">
    <SectionHeading eyebrow={eyebrow} title={title} {...(body ? { body } : {})} {...(viewAllHref ? { action: <Button asChild variant="ghost" size="sm" className="w-fit"><Link to={viewAllHref}>{copy.viewAll}<ArrowRight className="size-4" /></Link></Button> } : {})} />
    {loading ? <ProductRailSkeleton label={copy.loading} /> : null}
    {error && onRetry ? <ErrorState message={errorMessage ?? "The collection could not be loaded right now."} onRetry={onRetry} retryLabel={copy.retry} /> : null}
    {!loading && !error && products.length === 0 ? <Card className="grid min-h-44 place-items-center p-8 text-center text-muted">Fresh products are being curated for this collection.</Card> : null}
    {!loading && !error && products.length > 0 ? <div className="scrollbar-hidden grid snap-x snap-mandatory grid-flow-col gap-4 overflow-x-auto pb-3 [grid-auto-columns:minmax(17rem,82vw)] sm:[grid-auto-columns:minmax(18rem,46vw)] lg:grid-flow-row lg:grid-cols-4 lg:overflow-visible lg:pb-0">
      {products.slice(0, 4).map((product) => {
        const image = product.images[0];
        return <div key={product.id} className="snap-start"><ProductCard
          title={product.name} brand={product.brand.name} category={product.category.name}
          price={(product.salePrice ?? product.basePrice) / 100} {...(product.salePrice === undefined ? {} : { originalPrice: product.basePrice / 100 })}
          rating={product.rating} reviewCount={product.reviewCount} {...(image?.url ? { imageUrl: image.url } : {})} {...(image?.alt ? { imageAlt: image.alt } : {})} {...(image?.width ? { imageWidth: image.width } : {})} {...(image?.height ? { imageHeight: image.height } : {})}
          {...(product.newArrival ? { badge: "New" } : product.bestseller ? { badge: "Popular" } : product.featured ? { badge: "Featured" } : {})}
          stock={product.availableStock} wishlisted={wishlisted.has(product.id)} added={added.has(product.id)}
          hasVariants={product.hasVariants}
          onWishlist={() => onWishlist(product)} onQuickAdd={() => onQuickAdd(product)}
        /></div>;
      })}
    </div> : null}
  </RevealSection>;
}

function ProductRailSkeleton({ label }: { label: string }) {
  return <div role="status" aria-label={label} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <Card key={index}><Skeleton className="aspect-square rounded-none" /><div className="space-y-3 p-5"><Skeleton className="h-3 w-24" /><Skeleton className="h-5 w-4/5" /><Skeleton className="h-5 w-1/2" /><Skeleton className="h-11 w-full" /></div></Card>)}</div>;
}

const categoryIcons: ElementType[] = [Smartphone, Headphones, Laptop, Watch, BatteryCharging, Cable];

export function CategoryGrid({ eyebrow, title, categories }: { eyebrow: string; title: string; categories: StorefrontNavItem[] }) {
  const items = [...new Map(categories.map((item) => [item.id ?? item.name, item])).values()].slice(0, 6);
  return <RevealSection id="categories" className="page-container py-12 sm:py-16 lg:py-20"><SectionHeading eyebrow={eyebrow} title={title} action={<Button asChild variant="ghost" size="sm"><Link to="/shop">Explore all<ArrowRight className="size-4" /></Link></Button>} />
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{items.map((item, index) => { const Icon = categoryIcons[index % categoryIcons.length] ?? Cpu; const href = item.id ? `/shop?category=${encodeURIComponent(item.id)}` : `/shop?q=${encodeURIComponent(item.name)}`; return <Link key={item.id ?? item.name} to={href} className="category-tile group theme-panel flex min-h-36 flex-col justify-between overflow-hidden p-4 transition duration-(--tc-duration-normal) hover:-translate-y-1 hover:border-primary/40 hover:shadow-lift sm:min-h-44 sm:p-5"><span className="grid size-11 place-items-center rounded-card bg-accent/30 text-primary"><Icon className="size-5" aria-hidden="true" /></span><span className="mt-6 flex items-end justify-between gap-2 font-semibold text-foreground">{item.name}<ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" /></span></Link>; })}</div>
  </RevealSection>;
}

export function BrandStrip({ eyebrow, title, brands }: { eyebrow: string; title: string; brands: StorefrontNavItem[] }) {
  return <RevealSection className="border-y border-line bg-surface py-12 sm:py-16"><div className="page-container"><SectionHeading eyebrow={eyebrow} title={title} />
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">{brands.map((brand) => <Link key={brand.id ?? brand.name} to={brand.id ? `/shop?brand=${encodeURIComponent(brand.id)}` : `/shop?q=${encodeURIComponent(brand.name)}`} className="group grid min-h-24 place-items-center bg-surface-raised p-4 text-center text-sm font-black uppercase tracking-[.18em] text-foreground transition-colors hover:text-primary"><span>{brand.name}</span><span className="sr-only">Shop {brand.name}</span></Link>)}</div>
  </div></RevealSection>;
}

export function DealSpotlight({ product, eyebrow, title, body, action }: { product?: StorefrontProduct; eyebrow: string; title: string; body: string; action: string }) {
  const image = product?.images[0];
  return <RevealSection id="deals" className="page-container py-12 sm:py-16 lg:py-20"><div className="storefront-dark-panel relative overflow-hidden rounded-[calc(var(--tc-radius)*1.7)] p-6 text-secondary-foreground shadow-overlay sm:p-10 lg:grid lg:grid-cols-[.85fr_1.15fr] lg:items-center lg:p-14">
    <div className="relative z-10"><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.24em] text-primary"><Zap className="size-4 fill-current" />{eyebrow}</p><h2 className="mt-3 max-w-xl text-3xl font-semibold tracking-[-.05em] sm:text-5xl">{title}</h2><p className="mt-5 max-w-lg leading-7 text-secondary-foreground/70">{body}</p>{product ? <div className="mt-6"><p className="text-xs font-bold uppercase tracking-[.16em] text-secondary-foreground/55">Spotlight · {product.name}</p><PriceDisplay amount={(product.salePrice ?? product.basePrice) / 100} {...(product.salePrice === undefined ? {} : { originalAmount: product.basePrice / 100 })} className="mt-2 [&_span:first-child]:text-2xl [&_span:first-child]:text-secondary-foreground [&_del]:text-secondary-foreground/55" /></div> : null}<Button asChild className="mt-7"><Link to="/shop?minDiscountPercent=1">{action}<ArrowRight className="size-4" /></Link></Button></div>
    <div className="relative mt-8 aspect-[5/3] overflow-hidden rounded-[calc(var(--tc-radius)*1.25)] border border-secondary-foreground/15 bg-secondary-foreground/5 lg:mt-0">{image?.url ? <img src={image.url} alt={image.alt} loading="lazy" decoding="async" sizes="(min-width: 1024px) 48vw, 90vw" className="size-full object-cover opacity-90 transition duration-(--tc-duration-slow) hover:scale-[1.025]" {...(image.width ? { width: image.width } : {})} {...(image.height ? { height: image.height } : {})} /> : <div className="grid size-full place-items-center"><Headphones className="size-24 text-primary" strokeWidth={1} /></div>}<div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-secondary/45 to-transparent" /></div>
  </div></RevealSection>;
}

const infoIcons: Record<string, ElementType> = { shield: ShieldCheck, truck: Truck, message: MessageCircleMore, package: PackageCheck, check: CheckCircle2, box: Box, star: Star };

export function WhyChooseUs({ eyebrow, title, items }: { eyebrow: string; title: string; items: HomeInfoItem[] }) {
  return <RevealSection id="why" className="border-y border-line bg-surface py-12 sm:py-16 lg:py-20"><div className="page-container"><SectionHeading eyebrow={eyebrow} title={title} /><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{items.map((item) => { const Icon = infoIcons[item.icon] ?? ShieldCheck; return <Card key={item.key} className="p-5 sm:p-6"><span className="grid size-11 place-items-center rounded-card bg-accent/30 text-primary"><Icon className="size-5" /></span><h3 className="mt-6 font-semibold text-foreground">{item.title}</h3>{item.description ? <p className="mt-2 text-sm leading-6 text-muted">{item.description}</p> : null}</Card>; })}</div></div></RevealSection>;
}

export function Testimonials({ eyebrow, title, items }: { eyebrow: string; title: string; items: HomeInfoItem[] }) {
  return <RevealSection className="page-container py-12 sm:py-16 lg:py-20"><SectionHeading eyebrow={eyebrow} title={title} /><div className="grid gap-4 lg:grid-cols-3">{items.map((item) => <Card key={item.key} className="flex min-h-64 flex-col p-6 sm:p-7"><div className="flex gap-1 text-warning" aria-label="5 out of 5 stars">{Array.from({ length: 5 }, (_, index) => <Star key={index} className="size-4 fill-current" aria-hidden="true" />)}</div><blockquote className="mt-6 flex-1 text-lg leading-8 tracking-tight text-foreground">“{item.description}”</blockquote><div className="mt-6"><p className="font-semibold">{item.title}</p>{item.meta ? <p className="mt-1 text-xs text-muted">{item.meta}</p> : null}</div></Card>)}</div></RevealSection>;
}

export function TrustStrip({ items }: { items: HomeInfoItem[] }) {
  return <RevealSection className="border-y border-line bg-surface"><div className="page-container grid grid-cols-2 divide-x divide-y divide-line sm:grid-cols-4 sm:divide-y-0">{items.map((item) => { const Icon = infoIcons[item.icon] ?? CheckCircle2; return <div key={item.key} className="flex min-h-24 items-center justify-center gap-3 px-3 text-center text-xs font-bold uppercase tracking-[.12em] text-foreground sm:min-h-28"><Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />{item.title}</div>; })}</div></RevealSection>;
}

export function Newsletter({ eyebrow, title, body, placeholder, action, onSubscribe }: { eyebrow: string; title: string; body: string; placeholder: string; action: string; onSubscribe: (email: string) => void }) {
  const [email, setEmail] = useState("");
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); if (!email.trim()) return; onSubscribe(email.trim()); setEmail(""); };
  return <RevealSection id="newsletter" className="page-container py-12 sm:py-16 lg:py-20"><div className="newsletter-panel relative overflow-hidden rounded-[calc(var(--tc-radius)*1.7)] border border-line p-6 sm:p-10 lg:grid lg:grid-cols-[1fr_.8fr] lg:items-end lg:gap-14 lg:p-14"><div><p className="text-xs font-bold uppercase tracking-[.24em] text-primary">{eyebrow}</p><h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-[-.05em] text-foreground sm:text-5xl">{title}</h2><p className="mt-4 max-w-xl leading-7 text-muted">{body}</p></div><form onSubmit={submit} className="relative mt-8 flex flex-col gap-2 sm:flex-row lg:mt-0"><label htmlFor="newsletter-email" className="sr-only">Email address</label><span className="relative flex-1"><Mail className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" /><input id="newsletter-email" required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder={placeholder} className="theme-control min-h-12 w-full pl-11 pr-4" /></span><Button type="submit" size="lg">{action}</Button></form></div></RevealSection>;
}

export function EditorialNote({ title }: { title: string }) {
  return <div className="flex items-center justify-center gap-2 py-4 text-center text-xs font-semibold uppercase tracking-[.18em] text-muted"><Sparkles className="size-4 text-primary" />{title}</div>;
}
