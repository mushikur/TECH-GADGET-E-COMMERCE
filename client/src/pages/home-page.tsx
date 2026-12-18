import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Link, useLocation } from "react-router";
import { useQuery } from "@tanstack/react-query";

import { BrandStrip, CategoryGrid, DealSpotlight, ProductRail, RevealSection, SectionHeading, Testimonials, WhyChooseUs } from "@/components/storefront/home-sections";
import { VariantPicker, type VariantSelection } from "@/components/cart/variant-picker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { useLocale } from "@/contexts/locale-context";
import { useWebsiteCustomization } from "@/contexts/website-customization-context";
import { useCart } from "@/hooks/use-cart";
import { useStorefrontProducts } from "@/hooks/use-storefront-products";
import { useStorefrontWishlist } from "@/hooks/use-storefront-wishlist";
import { homeContent, type HomeInfoItem } from "@/i18n/home-content";
import { motionPresets, motionTransition } from "@/motion/presets";
import { getDiscoveryFacets } from "@/services/discovery-service";
import type { StorefrontProduct } from "@/services/storefront-service";
import type { WebsiteSection } from "@/services/website-customization-service";
import { getErrorMessage } from "@/utils/get-error-message";

function prefer(products: StorefrontProduct[], predicate: (product: StorefrontProduct) => boolean) {
  const matches = products.filter(predicate);
  return matches.length ? matches : products;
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
  const facets = useQuery({ queryKey: ["catalog", "facets"], queryFn: getDiscoveryFacets, staleTime: 5 * 60_000 });
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === "#categories" && facets.isSuccess) document.getElementById("categories")?.scrollIntoView();
  }, [hash, facets.isSuccess]);
  const toast = useToast();
  const reducedMotion = useReducedMotion();
  const { addItem, setOpen: setCartOpen } = useCart();
  const { wishlisted, toggleWishlist } = useStorefrontWishlist();
  const [added, setAdded] = useState(() => new Set<string>());
  const [variantProduct, setVariantProduct] = useState<VariantSelection>();
  const products = useMemo(() => productQuery.data?.products ?? [], [productQuery.data?.products]);
  const sections = useMemo(() => new Map(homepage.sections.map((section) => [section.key, section])), [homepage.sections]);

  const collections = useMemo(() => ({
    featured: prefer(products, (product) => product.featured), arrivals: prefer(products, (product) => product.newArrival),
    best: prefer(products, (product) => product.bestseller),
    trending: [...products].sort((a, b) => (b.rating * Math.max(1, b.reviewCount)) - (a.rating * Math.max(1, a.reviewCount))),
    flash: prefer(products, (product) => product.salePrice !== undefined),
    accessories: prefer(products, (product) => /access|audio|charg|power|keyboard/i.test(`${product.category.name} ${product.name}`)),
  }), [products]);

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
    onWishlist: (product: StorefrontProduct) => toggleWishlist(product.id),
    onQuickAdd: quickAdd,
    onOrderNow: (product: StorefrontProduct) => setVariantProduct({ id: product.id, name: product.name, orderNow: true }),
    orderLabel: locale === "bn" ? "এখনই অর্ডার করুন" : "Order now",
    copy: text.common,
  };
  const categories = facets.data?.categories ?? [];
  const brands = (facets.data?.brands ?? []).filter((brand) => brand.productCount > 0).slice(0, 6);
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

  const hero = sections.get("hero");
  const heroCopy = hero?.content?.[locale];
  const heroImage = hero?.media;
  const heroEyebrow = heroCopy ? heroCopy.eyebrow : text.heroEyebrow;
  const heroDescription = heroCopy ? heroCopy.description : text.heroBody;
  const heroPrimaryLabel = heroCopy ? heroCopy.ctaLabel : text.shop;
  const heroSecondaryItem = hero?.items.find((entry) => entry.key === "secondary-cta");
  const heroSecondaryHidden = Boolean(hero?.items.some((entry) => entry.key === "hide-secondary-cta"));
  const heroSecondaryLabel = heroSecondaryHidden ? "" : (heroSecondaryItem?.[locale]?.title ?? text.categories[1]);
  const heroSecondaryHref = heroSecondaryItem?.[locale]?.ctaLabel || "#categories";

  add("hero", 0, <section className="page-container pt-4 sm:pt-8">
    <div className="market-hero grid overflow-hidden rounded-[calc(var(--tc-radius)*1.6)] lg:grid-cols-[.83fr_1.17fr]">
      <motion.div initial={reducedMotion ? false : "hidden"} animate="visible" variants={motionPresets.fadeUp} transition={motionTransition} className="flex min-w-0 flex-col justify-center p-6 sm:p-10 lg:p-12">
        {heroEyebrow ? <p className="market-hero-kicker text-xs font-semibold uppercase tracking-[.2em]">{heroEyebrow}</p> : null}
        <h1 className="type-hero mt-4">{heroCopy?.title ?? text.heroTitle}{heroCopy ? null : <> <span>{text.heroAccent}</span></>}</h1>
        {heroDescription ? <p className="market-hero-copy mt-4 max-w-md text-base leading-7">{heroDescription}</p> : null}
        {heroPrimaryLabel || heroSecondaryLabel ? (
          <div className="mt-7 flex flex-wrap items-center gap-4">
            {heroPrimaryLabel ? <SafeAction href={hero?.ctaHref ?? "/shop"}>{heroPrimaryLabel}</SafeAction> : null}
            {heroSecondaryLabel ? (
              heroSecondaryHref.startsWith("/") && !heroSecondaryHref.startsWith("/#")
                ? <Link className="min-h-11 content-center text-sm font-semibold underline underline-offset-4" to={heroSecondaryHref}>{heroSecondaryLabel}</Link>
                : <a className="min-h-11 content-center text-sm font-semibold underline underline-offset-4" href={heroSecondaryHref} {...(/^https?:\/\//i.test(heroSecondaryHref) ? { target: "_blank", rel: "noreferrer" } : {})}>{heroSecondaryLabel}</a>
            ) : null}
          </div>
        ) : null}
      </motion.div>
      <div className="relative aspect-[16/9] overflow-hidden lg:aspect-auto">
        <img src={heroImage?.url ?? "/images/storefront/hero-ice-blue.webp"} alt={heroImage?.alt || "Luggage, knitwear, a makeup organizer, fitness gear and home and car accessories"} width={heroImage?.width ?? 1600} height={heroImage?.height ?? 900} fetchPriority="high" decoding="async" className="absolute inset-0 size-full object-cover object-center" />
      </div>
    </div>
  </section>);

  const featured = content("featured", text.featured); add("featured", 10, <ProductRail id="featured" eyebrow={featured.eyebrow} title={featured.title} body={featured.description} products={collectionFor("featured", collections.featured)} viewAllHref={sections.get("featured")?.ctaHref ?? "/shop"} {...railProps} />);
  const arrivals = content("new-arrivals", text.arrivals); add("new-arrivals", 20, <div className="section-wash"><ProductRail id="new-arrivals" eyebrow={arrivals.eyebrow} title={arrivals.title} body={arrivals.description} products={collectionFor("new-arrivals", collections.arrivals)} viewAllHref={sections.get("new-arrivals")?.ctaHref ?? "/shop?sort=newest"} {...railProps} /></div>);
  const best = content("best-sellers", text.best); add("best-sellers", 30, <ProductRail id="best-sellers" eyebrow={best.eyebrow} title={best.title} body={best.description} products={collectionFor("best-sellers", collections.best)} viewAllHref={sections.get("best-sellers")?.ctaHref ?? "/shop?sort=best_selling"} {...railProps} />);
  const trending = content("trending", text.trending); add("trending", 40, <div className="section-wash"><ProductRail id="trending" eyebrow={trending.eyebrow} title={trending.title} body={trending.description} products={collectionFor("trending", collections.trending)} viewAllHref={sections.get("trending")?.ctaHref ?? "/shop?sort=rating_desc"} {...railProps} /></div>);
  const flash = content("flash-deals", text.flash); add("flash-deals", 50, <ProductRail id="flash-deals" eyebrow={flash.eyebrow} title={flash.title} body={flash.description} products={collectionFor("flash-deals", collections.flash)} viewAllHref={sections.get("flash-deals")?.ctaHref ?? "/shop?minDiscountPercent=1"} {...railProps} />);
  const categoriesCopy = content("categories", text.categories); add("categories", 5, <CategoryGrid eyebrow={categoriesCopy.eyebrow} title={categoriesCopy.title} categories={categories} />);
  const catalogCopy = content("all-products", ["", locale === "bn" ? "সব পণ্য" : "All products"]);
  add("all-products", 7, <ProductRail id="all-products" catalogGrid eyebrow={catalogCopy.eyebrow} title={catalogCopy.title} body={catalogCopy.description} products={collectionFor("all-products", products)} viewAllHref={sections.get("all-products")?.ctaHref ?? "/shop"} {...railProps} />);
  const brandsCopy = content("brands", text.brands); add("brands", 70, <BrandStrip eyebrow={brandsCopy.eyebrow} title={brandsCopy.title} brands={brands} />);
  const deal = content("promotion", text.deal); add("promotion", 80, <DealSpotlight {...(collections.flash[0] ? { product: collections.flash[0] } : {})} eyebrow={deal.eyebrow} title={deal.title} body={deal.description} action={deal.ctaLabel ?? text.deal[3]} />);
  const accessories = content("accessories", text.accessories); add("accessories", 90, <div className="section-wash"><ProductRail id="accessories" eyebrow={accessories.eyebrow} title={accessories.title} body={accessories.description} products={collectionFor("accessories", collections.accessories)} viewAllHref={sections.get("accessories")?.ctaHref ?? "/shop?q=accessories"} {...railProps} /></div>);
  const why = content("why", text.why); add("why", 100, <WhyChooseUs eyebrow={why.eyebrow} title={why.title} items={itemsFor(sections.get("why"), locale, text.benefits)} />);
  const testimonials = content("testimonials", text.testimonials);
  if (sections.get("testimonials")?.items.length) add("testimonials", 110, <Testimonials eyebrow={testimonials.eyebrow} title={testimonials.title} items={itemsFor(sections.get("testimonials"), locale, [])} />);
  for (const managed of homepage.sections.filter((section) => section.key !== "trust" && section.type !== "newsletter" && !entries.some((entry) => entry.key === section.key) && section.enabled)) {
    const localized = managed.content[locale];
    if (managed.type === "product-section") entries.push({ key: managed.key, order: managed.sortOrder, node: <ProductRail id={managed.key} eyebrow={localized.eyebrow ?? ""} title={localized.title} {...(localized.description ? { body: localized.description } : {})} products={collectionFor(managed.key, products)} viewAllHref={managed.ctaHref ?? "/shop"} {...railProps} /> });
    else entries.push({ key: managed.key, order: managed.sortOrder, node: <RevealSection id={managed.key} className="page-container py-12 sm:py-16"><Card className="relative overflow-hidden p-6 sm:p-10">{managed.media ? <img src={managed.media.url} alt={managed.media.alt} loading="lazy" className="absolute inset-0 size-full object-cover opacity-15" /> : null}<div className="relative max-w-2xl"><SectionHeading eyebrow={localized.eyebrow ?? ""} title={localized.title} {...(localized.description ? { body: localized.description } : {})} />{managed.ctaHref && localized.ctaLabel ? <SafeAction href={managed.ctaHref}>{localized.ctaLabel}<ArrowRight className="size-4" /></SafeAction> : null}</div></Card></RevealSection> });
  }

  return <div className="overflow-hidden"><VariantPicker key={variantProduct?.id ?? "closed"} product={variantProduct} onClose={() => setVariantProduct(undefined)} />{entries.sort((a, b) => a.order - b.order).map((entry) => <div key={entry.key}>{entry.node}</div>)}</div>;
}
