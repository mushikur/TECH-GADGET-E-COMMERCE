import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Link, useLocation } from "react-router";
import { useQuery } from "@tanstack/react-query";

import { HeroCarousel, resolveHeroSlides } from "@/components/storefront/hero-carousel";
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

const DEFAULT_VISIBLE_KEYS = new Set(["hero", "categories", "featured", "promotion", "new-arrivals", "why"]);
const BUILT_IN_KEYS = new Set([
  "hero", "categories", "all-products", "featured", "new-arrivals", "best-sellers",
  "trending", "flash-deals", "brands", "promotion", "accessories", "why", "testimonials", "trust",
]);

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
  const { addItem, setOpen: setCartOpen } = useCart();
  const { wishlisted, toggleWishlist } = useStorefrontWishlist();
  const [added, setAdded] = useState(() => new Set<string>());
  const [variantProduct, setVariantProduct] = useState<VariantSelection>();
  const products = useMemo(() => productQuery.data?.products ?? [], [productQuery.data?.products]);
  const sections = useMemo(() => new Map(homepage.sections.map((section) => [section.key, section])), [homepage.sections]);

  const collections = useMemo(() => ({
    featured: prefer(products, (product) => product.featured),
    arrivals: prefer(products, (product) => product.newArrival),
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
    return {
      eyebrow: managed?.eyebrow ?? fallback[0] ?? "",
      title: managed?.title ?? fallback[1] ?? "",
      description: managed?.description,
      ctaLabel: managed?.ctaLabel,
    };
  };

  const collectionFor = (key: string, fallback: StorefrontProduct[]) => {
    const selected = sections.get(key)?.selection;
    if (!selected?.source) return fallback;
    if (selected.source === "manual") return products.filter((product) => selected.products.includes(product.id));
    if (selected.source === "category") return products.filter((product) => product.category.id === selected.category);
    if (selected.source === "brand") return products.filter((product) => product.brand.id === selected.brand);
    const sources: Record<string, StorefrontProduct[]> = {
      featured: collections.featured,
      "new-arrival": collections.arrivals,
      bestseller: collections.best,
      trending: collections.trending,
      flash: collections.flash,
      accessories: collections.accessories,
    };
    return sources[selected.source] ?? fallback;
  };

  const visible = (key: string) => {
    const managed = sections.get(key);
    if (managed) return managed.enabled;
    return DEFAULT_VISIBLE_KEYS.has(key);
  };
  const order = (key: string, fallback: number) => sections.get(key)?.sortOrder ?? fallback;
  const entries: Array<{ key: string; order: number; node: ReactNode }> = [];
  const add = (key: string, fallbackOrder: number, node: ReactNode) => {
    if (visible(key)) entries.push({ key, order: order(key, fallbackOrder), node });
  };

  // Core 6 default-visible visual sections
  const heroSlides = resolveHeroSlides(sections.get("hero"), locale);
  add("hero", 0, <HeroCarousel slides={heroSlides} />);

  const categoriesCopy = content("categories", text.categories);
  add("categories", 10, <CategoryGrid eyebrow={categoriesCopy.eyebrow} title={categoriesCopy.title} categories={categories} />);

  const featured = content("featured", text.featured);
  add("featured", 20, <ProductRail id="featured" eyebrow={featured.eyebrow} title={featured.title} {...(featured.description ? { body: featured.description } : {})} products={collectionFor("featured", collections.featured)} viewAllHref={sections.get("featured")?.ctaHref ?? "/shop"} {...railProps} />);

  const deal = content("promotion", text.deal);
  add("promotion", 30, <DealSpotlight {...(collections.flash[0] ? { product: collections.flash[0] } : {})} eyebrow={deal.eyebrow} title={deal.title} {...(deal.description ? { body: deal.description } : {})} action={deal.ctaLabel ?? text.deal[3]} />);

  const arrivals = content("new-arrivals", text.arrivals);
  add("new-arrivals", 40, <div className="section-wash"><ProductRail id="new-arrivals" eyebrow={arrivals.eyebrow} title={arrivals.title} {...(arrivals.description ? { body: arrivals.description } : {})} products={collectionFor("new-arrivals", collections.arrivals)} viewAllHref={sections.get("new-arrivals")?.ctaHref ?? "/shop?sort=newest"} {...railProps} /></div>);

  const why = content("why", text.why);
  add("why", 50, <WhyChooseUs eyebrow={why.eyebrow} title={why.title} items={itemsFor(sections.get("why"), locale, text.benefits)} />);

  // Optional built-in sections (hidden by default, toggleable anytime from /admin/homepage)
  const catalogCopy = content("all-products", ["", locale === "bn" ? "সব পণ্য" : "All products"]);
  add("all-products", 60, <ProductRail id="all-products" catalogGrid eyebrow={catalogCopy.eyebrow} title={catalogCopy.title} {...(catalogCopy.description ? { body: catalogCopy.description } : {})} products={collectionFor("all-products", products)} viewAllHref={sections.get("all-products")?.ctaHref ?? "/shop"} {...railProps} />);

  const best = content("best-sellers", text.best);
  add("best-sellers", 70, <ProductRail id="best-sellers" eyebrow={best.eyebrow} title={best.title} {...(best.description ? { body: best.description } : {})} products={collectionFor("best-sellers", collections.best)} viewAllHref={sections.get("best-sellers")?.ctaHref ?? "/shop?sort=best_selling"} {...railProps} />);

  const trending = content("trending", text.trending);
  add("trending", 80, <div className="section-wash"><ProductRail id="trending" eyebrow={trending.eyebrow} title={trending.title} {...(trending.description ? { body: trending.description } : {})} products={collectionFor("trending", collections.trending)} viewAllHref={sections.get("trending")?.ctaHref ?? "/shop?sort=rating_desc"} {...railProps} /></div>);

  const flash = content("flash-deals", text.flash);
  add("flash-deals", 90, <ProductRail id="flash-deals" eyebrow={flash.eyebrow} title={flash.title} {...(flash.description ? { body: flash.description } : {})} products={collectionFor("flash-deals", collections.flash)} viewAllHref={sections.get("flash-deals")?.ctaHref ?? "/shop?minDiscountPercent=1"} {...railProps} />);

  const brandsCopy = content("brands", text.brands);
  add("brands", 100, <BrandStrip eyebrow={brandsCopy.eyebrow} title={brandsCopy.title} brands={brands} />);

  const accessories = content("accessories", text.accessories);
  add("accessories", 110, <div className="section-wash"><ProductRail id="accessories" eyebrow={accessories.eyebrow} title={accessories.title} {...(accessories.description ? { body: accessories.description } : {})} products={collectionFor("accessories", collections.accessories)} viewAllHref={sections.get("accessories")?.ctaHref ?? "/shop?q=accessories"} {...railProps} /></div>);

  const testimonials = content("testimonials", text.testimonials);
  if (sections.get("testimonials")?.items.length) {
    add("testimonials", 120, <Testimonials eyebrow={testimonials.eyebrow} title={testimonials.title} items={itemsFor(sections.get("testimonials"), locale, [])} />);
  }

  // Custom admin-created sections
  for (const managed of homepage.sections.filter((section) => section.type !== "newsletter" && !BUILT_IN_KEYS.has(section.key) && section.enabled)) {
    const localized = managed.content[locale];
    if (managed.type === "product-section") {
      entries.push({ key: managed.key, order: managed.sortOrder, node: <ProductRail id={managed.key} eyebrow={localized.eyebrow ?? ""} title={localized.title} {...(localized.description ? { body: localized.description } : {})} products={collectionFor(managed.key, products)} viewAllHref={managed.ctaHref ?? "/shop"} {...railProps} /> });
    } else if (managed.type === "category-section") {
      entries.push({ key: managed.key, order: managed.sortOrder, node: <CategoryGrid eyebrow={localized.eyebrow ?? ""} title={localized.title} categories={categories} /> });
    } else if (managed.type === "brand-section") {
      entries.push({ key: managed.key, order: managed.sortOrder, node: <BrandStrip eyebrow={localized.eyebrow ?? ""} title={localized.title} brands={brands} /> });
    } else if (managed.type === "testimonials") {
      if (managed.items.length) entries.push({ key: managed.key, order: managed.sortOrder, node: <Testimonials eyebrow={localized.eyebrow ?? ""} title={localized.title} items={itemsFor(managed, locale, [])} /> });
    } else if (managed.type === "trust") {
      entries.push({ key: managed.key, order: managed.sortOrder, node: <WhyChooseUs eyebrow={localized.eyebrow ?? ""} title={localized.title} items={itemsFor(managed, locale, text.benefits)} /> });
    } else {
      entries.push({
        key: managed.key,
        order: managed.sortOrder,
        node: <RevealSection id={managed.key} className="page-container py-8 sm:py-12">
          <Card className="relative overflow-hidden p-6 sm:p-10">
            {managed.media ? <img src={managed.media.url} alt={managed.media.alt} loading="lazy" className="absolute inset-0 size-full object-cover opacity-20" /> : null}
            <div className="relative max-w-2xl">
              <SectionHeading eyebrow={localized.eyebrow ?? ""} title={localized.title} {...(localized.description ? { body: localized.description } : {})} />
              {managed.ctaHref && localized.ctaLabel ? <SafeAction href={managed.ctaHref}>{localized.ctaLabel}<ArrowRight className="size-4" /></SafeAction> : null}
            </div>
          </Card>
        </RevealSection>,
      });
    }
  }

  return (
    <div className="overflow-hidden">
      <VariantPicker key={variantProduct?.id ?? "closed"} product={variantProduct} onClose={() => setVariantProduct(undefined)} />
      {entries.sort((a, b) => a.order - b.order).map((entry) => <div key={entry.key}>{entry.node}</div>)}
    </div>
  );
}
