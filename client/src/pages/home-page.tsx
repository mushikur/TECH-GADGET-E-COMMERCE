import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowRight, BadgeCheck, ShieldCheck } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router";

import { BrandStrip, CategoryGrid, DealSpotlight, Newsletter, ProductRail, RevealSection, SectionHeading, Testimonials, TrustStrip, WhyChooseUs, type StorefrontCopy, type StorefrontNavItem } from "@/components/storefront/home-sections";
import { VariantPicker } from "@/components/cart/variant-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { useLocale } from "@/contexts/locale-context";
import { useWebsiteCustomization } from "@/contexts/website-customization-context";
import { useCart } from "@/hooks/use-cart";
import { useStorefrontProducts } from "@/hooks/use-storefront-products";
import { homeContent, type HomeInfoItem } from "@/i18n/home-content";
import { motionPresets, motionTransition } from "@/motion/presets";
import type { StorefrontProduct } from "@/services/storefront-service";
import type { WebsiteSection } from "@/services/website-customization-service";
import { getErrorMessage } from "@/utils/get-error-message";

function prefer(products: StorefrontProduct[], predicate: (product: StorefrontProduct) => boolean) {
  const matches = products.filter(predicate);
  return matches.length ? matches : products;
}

function uniqueNavigationItems(items: StorefrontNavItem[]) {
  return [...new Map(items.map((item) => [item.id ?? item.name.toLocaleLowerCase(), item])).values()];
}

function itemsFor(section: WebsiteSection | undefined, locale: "en" | "bn", fallback: readonly HomeInfoItem[]): HomeInfoItem[] {
  if (!section?.items.length) return fallback.map((item) => ({ ...item }));
  return section.items.map((item) => ({
    key: item.key, icon: item.icon ?? "check", title: item[locale].title,
    ...(item[locale].description ? { description: item[locale].description } : {}),
    ...(item[locale].eyebrow ? { meta: item[locale].eyebrow } : {}),
  }));
}

function SafeAction({ href, children }: { href: string; children: ReactNode }) {
  if (href.startsWith("/")) return <Button asChild size="lg"><Link to={href}>{children}</Link></Button>;
  return <Button asChild size="lg"><a href={href} target="_blank" rel="noreferrer">{children}</a></Button>;
}

export function HomePage() {
  const { locale } = useLocale();
  const { homepage } = useWebsiteCustomization();
  const text = homeContent[locale];
  const productQuery = useStorefrontProducts();
  const toast = useToast();
  const reducedMotion = useReducedMotion();
  const { addItem, setOpen: setCartOpen } = useCart();
  const [wishlisted, setWishlisted] = useState(() => new Set<string>());
  const [added, setAdded] = useState(() => new Set<string>());
  const [variantProduct, setVariantProduct] = useState<{ id: string; name: string }>();
  const products = useMemo(() => productQuery.data?.products ?? [], [productQuery.data?.products]);
  const sections = useMemo(() => new Map(homepage.sections.map((section) => [section.key, section])), [homepage.sections]);

  const collections = useMemo(() => ({
    featured: prefer(products, (product) => product.featured), arrivals: prefer(products, (product) => product.newArrival),
    best: prefer(products, (product) => product.bestseller),
    trending: [...products].sort((a, b) => (b.rating * Math.max(1, b.reviewCount)) - (a.rating * Math.max(1, a.reviewCount))),
    flash: prefer(products, (product) => product.salePrice !== undefined),
    accessories: prefer(products, (product) => /access|audio|charg|power|keyboard/i.test(`${product.category.name} ${product.name}`)),
  }), [products]);

  const toggleWishlist = (product: StorefrontProduct) => {
    const removing = wishlisted.has(product.id);
    setWishlisted((current) => { const next = new Set(current); next.delete(product.id); if (!removing) next.add(product.id); return next; });
    toast(removing ? text.common.wishlistRemoved : text.common.wishlistAdded, "success");
  };
  const quickAdd = async (product: StorefrontProduct) => {
    if (product.hasVariants) { setVariantProduct({ id: product.id, name: product.name }); return; }
    try {
      await addItem(product.id); setAdded((current) => new Set(current).add(product.id)); toast(text.common.quickAddFeedback, "success"); setCartOpen(true);
      window.setTimeout(() => setAdded((current) => { const next = new Set(current); next.delete(product.id); return next; }), 1800);
    } catch (error) { toast(getErrorMessage(error), "error"); }
  };

  const railProps = {
    loading: productQuery.isPending,
    error: productQuery.isError,
    ...(productQuery.isError ? { errorMessage: getErrorMessage(productQuery.error) } : {}),
    onRetry: () => void productQuery.refetch(),
    wishlisted,
    added,
    onWishlist: toggleWishlist,
    onQuickAdd: quickAdd,
    copy: text.common as StorefrontCopy,
  };
  const categories = uniqueNavigationItems([...products.map((product) => ({ id: product.category.id, name: product.category.name })), ...text.defaults.map((name) => ({ name }))]).slice(0, 6);
  const brands = uniqueNavigationItems([...products.map((product) => ({ id: product.brand.id, name: product.brand.name })), ...["Apple", "Samsung", "Sony", "Anker", "Logitech"].map((name) => ({ name }))]).slice(0, 6);
  const content = (key: string, fallback: readonly string[]) => {
    const managed = sections.get(key)?.content?.[locale];
    return { eyebrow: managed?.eyebrow ?? fallback[0] ?? "", title: managed?.title ?? fallback[1] ?? "", description: managed?.description ?? fallback[2] ?? "", ctaLabel: managed?.ctaLabel };
  };
  const collectionFor = (key: string, fallback: StorefrontProduct[]) => {
    const selected = sections.get(key)?.selection;
    if (!selected?.source) return fallback;
    if (selected.source === "manual") return products.filter((product) => selected.products.includes(product.id));
    if (selected.source === "category") return products.filter((product) => product.category.id === selected.category);
    if (selected.source === "brand") return products.filter((product) => product.brand.id === selected.brand);
    const sources: Record<string, StorefrontProduct[]> = { featured: collections.featured, "new-arrival": collections.arrivals, bestseller: collections.best, trending: collections.trending, flash: collections.flash, accessories: collections.accessories };
    return sources[selected.source] ?? fallback;
  };
  const visible = (key: string) => sections.get(key)?.enabled !== false;
  const order = (key: string, fallback: number) => sections.get(key)?.sortOrder ?? fallback;
  const entries: Array<{ key: string; order: number; node: ReactNode }> = [];
  const add = (key: string, fallbackOrder: number, node: ReactNode) => { if (visible(key)) entries.push({ key, order: order(key, fallbackOrder), node }); };

  const hero = sections.get("hero"); const heroCopy = hero?.content?.[locale]; const heroImage = hero?.media;
  add("hero", 0, <section className="page-container pb-12 pt-5 sm:pb-16 sm:pt-8 lg:pb-24 lg:pt-10"><div className="hero-stage relative min-h-[42rem] overflow-hidden rounded-[calc(var(--tc-radius)*1.8)] border border-line bg-surface shadow-soft sm:min-h-[45rem] lg:min-h-[41rem]">
    <img src={heroImage?.url ?? "/images/storefront/hero-tech-collection.jpg"} alt={heroImage?.alt || "Premium technology collection"} width={heroImage?.width ?? 1680} height={heroImage?.height ?? 945} fetchPriority="high" decoding="async" className="absolute inset-0 size-full object-cover object-[63%_center] sm:object-center" />
    <div className="hero-image-overlay absolute inset-0" aria-hidden="true" /><div className="hero-orbit hero-orbit-one" aria-hidden="true" /><div className="hero-orbit hero-orbit-two" aria-hidden="true" />
    <motion.div initial={reducedMotion ? false : "hidden"} animate="visible" variants={motionPresets.fadeUp} transition={motionTransition} className="relative z-10 flex min-h-[42rem] max-w-3xl flex-col justify-end p-6 sm:min-h-[45rem] sm:p-10 lg:min-h-[41rem] lg:justify-center lg:p-14">
      <Badge tone="primary" className="w-fit border border-primary/15 bg-surface/80 px-3 py-1.5 backdrop-blur"><BadgeCheck className="mr-1.5 size-3.5" />{heroCopy?.eyebrow ?? text.heroEyebrow}</Badge>
      <h1 className="type-hero mt-6 max-w-3xl text-foreground">{heroCopy?.title ?? text.heroTitle}{heroCopy ? null : <><br /><span className="text-primary">{text.heroAccent}</span></>}</h1>
      <p className="mt-5 max-w-xl text-base leading-7 text-muted sm:text-lg sm:leading-8">{heroCopy?.description ?? text.heroBody}</p>
      <div className="mt-7 flex flex-col gap-3 sm:flex-row"><SafeAction href={hero?.ctaHref ?? "/shop"}>{heroCopy?.ctaLabel ?? text.shop}<ArrowRight className="size-4" /></SafeAction><Button asChild variant="outline" size="lg"><a href="#deals">{text.deals}<ArrowDown className="size-4" /></a></Button></div>
      <p className="mt-6 flex max-w-xl items-center gap-2 text-xs font-semibold uppercase tracking-[.12em] text-muted"><ShieldCheck className="size-4 shrink-0 text-primary" />{text.heroNote}</p>
      <div className="mt-7 grid max-w-xl grid-cols-3 gap-px overflow-hidden rounded-card border border-line bg-line/80 shadow-soft">{text.heroSignals.map(([value, label]) => <div key={label} className="bg-surface/82 px-3 py-3 backdrop-blur sm:px-4"><strong className="block text-xs text-foreground sm:text-sm">{value}</strong><span className="mt-1 block text-[10px] uppercase tracking-[.12em] text-muted">{label}</span></div>)}</div>
    </motion.div>
  </div></section>);

  const featured = content("featured", text.featured); add("featured", 10, <ProductRail id="featured" eyebrow={featured.eyebrow} title={featured.title} body={featured.description} products={collectionFor("featured", collections.featured)} viewAllHref={sections.get("featured")?.ctaHref ?? "/shop"} {...railProps} />);
  const arrivals = content("new-arrivals", text.arrivals); add("new-arrivals", 20, <div className="section-wash"><ProductRail id="new-arrivals" eyebrow={arrivals.eyebrow} title={arrivals.title} body={arrivals.description} products={collectionFor("new-arrivals", collections.arrivals)} viewAllHref={sections.get("new-arrivals")?.ctaHref ?? "/shop?sort=newest"} {...railProps} /></div>);
  const best = content("best-sellers", text.best); add("best-sellers", 30, <ProductRail id="best-sellers" eyebrow={best.eyebrow} title={best.title} body={best.description} products={collectionFor("best-sellers", collections.best)} viewAllHref={sections.get("best-sellers")?.ctaHref ?? "/shop?sort=best_selling"} {...railProps} />);
  const trending = content("trending", text.trending); add("trending", 40, <div className="section-wash"><ProductRail id="trending" eyebrow={trending.eyebrow} title={trending.title} body={trending.description} products={collectionFor("trending", collections.trending)} viewAllHref={sections.get("trending")?.ctaHref ?? "/shop?sort=rating_desc"} {...railProps} /></div>);
  const flash = content("flash-deals", text.flash); add("flash-deals", 50, <ProductRail id="flash-deals" eyebrow={flash.eyebrow} title={flash.title} body={flash.description} products={collectionFor("flash-deals", collections.flash)} viewAllHref={sections.get("flash-deals")?.ctaHref ?? "/shop?minDiscountPercent=1"} {...railProps} />);
  const categoriesCopy = content("categories", text.categories); add("categories", 60, <CategoryGrid eyebrow={categoriesCopy.eyebrow} title={categoriesCopy.title} categories={categories} />);
  const brandsCopy = content("brands", text.brands); add("brands", 70, <BrandStrip eyebrow={brandsCopy.eyebrow} title={brandsCopy.title} brands={brands} />);
  const deal = content("promotion", text.deal); add("promotion", 80, <DealSpotlight {...(collections.flash[0] ? { product: collections.flash[0] } : {})} eyebrow={deal.eyebrow} title={deal.title} body={deal.description} action={deal.ctaLabel ?? text.deal[3]} />);
  const accessories = content("accessories", text.accessories); add("accessories", 90, <div className="section-wash"><ProductRail id="accessories" eyebrow={accessories.eyebrow} title={accessories.title} body={accessories.description} products={collectionFor("accessories", collections.accessories)} viewAllHref={sections.get("accessories")?.ctaHref ?? "/shop?q=accessories"} {...railProps} /></div>);
  const why = content("why", text.why); add("why", 100, <WhyChooseUs eyebrow={why.eyebrow} title={why.title} items={itemsFor(sections.get("why"), locale, text.benefits)} />);
  const testimonials = content("testimonials", text.testimonials); add("testimonials", 110, <Testimonials eyebrow={testimonials.eyebrow} title={testimonials.title} items={itemsFor(sections.get("testimonials"), locale, text.testimonialsItems)} />);
  add("trust", 120, <TrustStrip items={itemsFor(sections.get("trust"), locale, text.trustItems)} />);
  const newsletter = content("newsletter", text.newsletter); add("newsletter", 130, <Newsletter eyebrow={newsletter.eyebrow} title={newsletter.title} body={newsletter.description} placeholder={text.newsletter[3]} action={newsletter.ctaLabel ?? text.newsletter[4]} onSubscribe={() => toast(text.subscribed, "success")} />);

  for (const managed of homepage.sections.filter((section) => !entries.some((entry) => entry.key === section.key) && section.enabled)) {
    const localized = managed.content[locale];
    if (managed.type === "product-section") entries.push({ key: managed.key, order: managed.sortOrder, node: <ProductRail id={managed.key} eyebrow={localized.eyebrow ?? ""} title={localized.title} {...(localized.description ? { body: localized.description } : {})} products={collectionFor(managed.key, products)} viewAllHref={managed.ctaHref ?? "/shop"} {...railProps} /> });
    else entries.push({ key: managed.key, order: managed.sortOrder, node: <RevealSection id={managed.key} className="page-container py-12 sm:py-16"><Card className="relative overflow-hidden p-6 sm:p-10">{managed.media ? <img src={managed.media.url} alt={managed.media.alt} loading="lazy" className="absolute inset-0 size-full object-cover opacity-15" /> : null}<div className="relative max-w-2xl"><SectionHeading eyebrow={localized.eyebrow ?? ""} title={localized.title} {...(localized.description ? { body: localized.description } : {})} />{managed.ctaHref && localized.ctaLabel ? <SafeAction href={managed.ctaHref}>{localized.ctaLabel}<ArrowRight className="size-4" /></SafeAction> : null}</div></Card></RevealSection> });
  }

  return <div className="overflow-hidden"><VariantPicker product={variantProduct} onClose={() => setVariantProduct(undefined)} />{entries.sort((a, b) => a.order - b.order).map((entry) => <div key={entry.key}>{entry.node}</div>)}</div>;
}
