import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import { Filter, RotateCcw, Search, SlidersHorizontal, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";

import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form-controls";
import { Drawer } from "@/components/ui/overlays";
import { Pagination } from "@/components/ui/pagination";
import { ProductCard } from "@/components/ui/product-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { motionPresets, motionTransition } from "@/motion/presets";
import { getDiscoveryFacets, getDiscoveryProducts, type DiscoveryFacets, type DiscoveryFilters, type DiscoverySort } from "@/services/discovery-service";
import { getErrorMessage } from "@/utils/get-error-message";
import { VariantPicker } from "@/components/cart/variant-picker";
import { useCart } from "@/hooks/use-cart";
import { useToast } from "@/components/ui/toast";
import type { StorefrontProduct } from "@/services/storefront-service";

const numberParam = (params: URLSearchParams, key: string) => {
  const value = params.get(key);
  return value && Number.isFinite(Number(value)) ? Number(value) : undefined;
};

function buildFilters(params: URLSearchParams): DiscoveryFilters {
  const value = (key: string) => params.get(key) || undefined;
  return {
    page: numberParam(params, "page") ?? 1, limit: 12, q: value("q"), category: value("category"), subcategory: value("subcategory"), brand: value("brand"),
    minPrice: numberParam(params, "minPrice"), maxPrice: numberParam(params, "maxPrice"), minRating: numberParam(params, "minRating"),
    availability: value("availability") as DiscoveryFilters["availability"], color: value("color"), storage: value("storage"), ram: value("ram"), capacity: value("capacity"),
    minWarrantyMonths: numberParam(params, "minWarrantyMonths"), minDiscountPercent: numberParam(params, "minDiscountPercent"), sort: (value("sort") as DiscoverySort | undefined) ?? "relevance",
  };
}

interface FilterPanelProps {
  facets?: DiscoveryFacets | undefined;
  filters: DiscoveryFilters;
  setFilter: (key: keyof DiscoveryFilters, value?: string | number) => void;
  reset: () => void;
  onDone?: () => void;
}

function FilterPanel({ facets, filters, setFilter, reset, onDone }: FilterPanelProps) {
  const selectedCategory = facets?.categories.find(({ id }) => id === filters.category);
  return <div className="grid gap-5">
    <div className="flex items-center justify-between gap-3"><h2 className="font-semibold text-foreground">Refine results</h2><Button size="sm" variant="ghost" onClick={reset}><RotateCcw className="size-3.5" />Reset</Button></div>
    <Select label="Category" value={filters.category ?? ""} onChange={(event) => setFilter("category", event.target.value)}>
      <option value="">All categories</option>{facets?.categories.map((item) => <option value={item.id} key={item.id}>{item.name} ({item.productCount})</option>)}
    </Select>
    <Select label="Subcategory" value={filters.subcategory ?? ""} disabled={!selectedCategory} onChange={(event) => setFilter("subcategory", event.target.value)}>
      <option value="">All subcategories</option>{selectedCategory?.subcategories.map((item) => <option value={item.id} key={item.id}>{item.name} ({item.productCount})</option>)}
    </Select>
    <Select label="Brand" value={filters.brand ?? ""} onChange={(event) => setFilter("brand", event.target.value)}>
      <option value="">All brands</option>{facets?.brands.map((item) => <option value={item.id} key={item.id}>{item.name} ({item.productCount})</option>)}
    </Select>
    <div className="grid grid-cols-2 gap-3">
      <Input key={`min-${filters.minPrice ?? ""}`} label="Min price" type="number" min="0" defaultValue={filters.minPrice ?? ""} placeholder={String(facets?.priceRange.min ?? 0)} onBlur={(event) => setFilter("minPrice", event.target.value ? Number(event.target.value) : undefined)} />
      <Input key={`max-${filters.maxPrice ?? ""}`} label="Max price" type="number" min="0" defaultValue={filters.maxPrice ?? ""} placeholder={String(facets?.priceRange.max ?? 0)} onBlur={(event) => setFilter("maxPrice", event.target.value ? Number(event.target.value) : undefined)} />
    </div>
    <Select label="Rating" value={filters.minRating ?? ""} onChange={(event) => setFilter("minRating", event.target.value)}><option value="">Any rating</option><option value="4">4★ & up</option><option value="3">3★ & up</option><option value="2">2★ & up</option></Select>
    <Select label="Availability" value={filters.availability ?? ""} onChange={(event) => setFilter("availability", event.target.value)}><option value="">All stock states</option><option value="in_stock">In stock</option><option value="out_of_stock">Out of stock</option></Select>
    {(["color", "storage", "ram", "capacity"] as const).map((attribute) => <Select key={attribute} label={attribute[0]!.toUpperCase() + attribute.slice(1)} value={filters[attribute] ?? ""} onChange={(event) => setFilter(attribute, event.target.value)}><option value="">Any {attribute}</option>{facets?.attributes[attribute].map((value) => <option key={value}>{value}</option>)}</Select>)}
    <Select label="Warranty" value={filters.minWarrantyMonths ?? ""} onChange={(event) => setFilter("minWarrantyMonths", event.target.value)}><option value="">Any warranty</option>{facets?.warrantyMonths.filter(Boolean).map((months) => <option value={months} key={months}>{months}+ months</option>)}</Select>
    <Select label="Discount" value={filters.minDiscountPercent ?? ""} onChange={(event) => setFilter("minDiscountPercent", event.target.value)}><option value="">Any discount</option><option value="10">10% or more</option><option value="20">20% or more</option><option value="30">30% or more</option><option value="50">50% or more</option></Select>
    {onDone ? <Button className="sticky bottom-0 w-full" onClick={onDone}>Show products</Button> : null}
  </div>;
}

export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const debouncedSearch = useDebouncedValue(search.trim(), 350);
  const reducedMotion = useReducedMotion();
  const { addItem, setOpen: setCartOpen } = useCart();
  const toast = useToast();
  const [wishlisted, setWishlisted] = useState<Set<string>>(new Set());
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [variantProduct, setVariantProduct] = useState<{ id: string; name: string }>();
  const filters = useMemo(() => buildFilters(searchParams), [searchParams]);

  useEffect(() => {
    const current = searchParams.get("q") ?? "";
    if (current === debouncedSearch) return;
    const next = new URLSearchParams(searchParams);
    if (debouncedSearch.length >= 2) next.set("q", debouncedSearch); else next.delete("q");
    next.delete("page");
    setSearchParams(next, { replace: true });
  }, [debouncedSearch, searchParams, setSearchParams]);

  const setFilter = (key: keyof DiscoveryFilters, value?: string | number) => {
    const next = new URLSearchParams(searchParams);
    if (value === undefined || value === "") next.delete(key); else next.set(key, String(value));
    if (key === "category") next.delete("subcategory");
    if (key !== "page") next.delete("page");
    setSearchParams(next);
  };
  const reset = () => { setSearch(""); setSearchParams({}); };
  const facetsQuery = useQuery({ queryKey: ["catalog", "facets"], queryFn: getDiscoveryFacets, staleTime: 5 * 60_000 });
  const productsQuery = useQuery({ queryKey: ["catalog", "products", filters], queryFn: () => getDiscoveryProducts(filters), placeholderData: keepPreviousData, retry: 1 });
  const activeFilters = [...searchParams.keys()].filter((key) => !["page", "sort"].includes(key)).length;
  const quickAdd = async (product: StorefrontProduct) => {
    if (product.hasVariants) { setVariantProduct({ id: product.id, name: product.name }); return; }
    try {
      await addItem(product.id);
      setAdded((current) => new Set(current).add(product.id));
      toast(`${product.name} added to your cart.`, "success");
      setCartOpen(true);
      window.setTimeout(() => setAdded((current) => { const next = new Set(current); next.delete(product.id); return next; }), 1800);
    } catch (error) { toast(getErrorMessage(error), "error"); }
  };

  return <motion.main initial={reducedMotion ? false : "hidden"} animate="visible" variants={motionPresets.page} transition={motionTransition} className="min-h-[70vh]">
    <VariantPicker product={variantProduct} onClose={() => setVariantProduct(undefined)} />
    <section className="border-b border-line bg-surface">
      <div className="page-container py-8 sm:py-12">
        <Badge tone="primary"><Sparkles className="mr-1 size-3" />Smart discovery</Badge>
        <div className="mt-4 grid items-end gap-5 lg:grid-cols-[1fr_minmax(22rem,34rem)]"><div><h1 className="type-heading text-foreground sm:text-4xl">Find technology that fits your life.</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-muted sm:text-base">Search across products, brands, categories, SKUs and tags. Every result stays fast, focused and server-powered.</p></div><label className="relative block"><span className="sr-only">Search products</span><Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" /><input className="theme-control min-h-14 w-full pl-12 pr-4 text-base" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search gadgets, brands or SKU…" autoComplete="off" /></label></div>
      </div>
    </section>

    <section className="page-container py-7 sm:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div><p className="font-semibold text-foreground">{productsQuery.data?.pagination.total ?? 0} products</p><p className="mt-1 text-xs text-muted">Server-filtered and paginated</p></div>
        <div className="flex items-end gap-2">
          <div className="lg:hidden"><Drawer title="Filters" description="Narrow the catalog without losing your place." trigger={<Button variant="outline"><Filter className="size-4" />Filters{activeFilters ? <Badge tone="primary">{activeFilters}</Badge> : null}</Button>}>{(close) => <FilterPanel facets={facetsQuery.data} filters={filters} setFilter={setFilter} reset={reset} onDone={close} />}</Drawer></div>
          <Select label="Sort by" className="min-w-44" value={filters.sort} onChange={(event) => setFilter("sort", event.target.value)}><option value="relevance">Most relevant</option><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="rating_desc">Highest rated</option><option value="best_selling">Best selling</option></Select>
        </div>
      </div>

      <div className="grid items-start gap-7 lg:grid-cols-[17.5rem_minmax(0,1fr)]">
        <aside className="theme-panel sticky top-24 hidden max-h-[calc(100dvh-7rem)] overflow-y-auto p-5 lg:block" aria-label="Product filters"><div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-primary"><SlidersHorizontal className="size-4" />Discovery controls</div><FilterPanel facets={facetsQuery.data} filters={filters} setFilter={setFilter} reset={reset} /></aside>
        <div className="min-w-0">
          {productsQuery.isError ? <ErrorState message={getErrorMessage(productsQuery.error)} onRetry={() => void productsQuery.refetch()} /> : productsQuery.isPending ? <div className="grid grid-cols-1 gap-4 min-[430px]:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <div className="theme-panel overflow-hidden" key={index}><Skeleton className="aspect-square rounded-none" /><div className="space-y-3 p-5"><Skeleton className="h-3 w-24" /><Skeleton className="h-5 w-full" /><Skeleton className="h-5 w-32" /></div></div>)}</div> : productsQuery.data.products.length === 0 ? <EmptyState title="No gadgets matched" description="Try a broader search or reset one of your filters." action={<Button onClick={reset}>Reset filters</Button>} /> : <motion.div initial="hidden" animate="visible" variants={motionPresets.fadeIn} className="grid grid-cols-1 gap-4 min-[430px]:grid-cols-2 xl:grid-cols-3">{productsQuery.data.products.map((product) => { const image = product.images[0]; const badge = product.newArrival ? "New" : product.bestseller ? "Best seller" : undefined; return <ProductCard key={product.id} title={product.name} brand={product.brand.name} category={product.subcategory?.name ?? product.category.name} price={(product.salePrice ?? product.basePrice) / 100} {...(product.salePrice !== undefined ? { originalPrice: product.basePrice / 100 } : {})} rating={product.rating} reviewCount={product.reviewCount} stock={product.availableStock} hasVariants={product.hasVariants} {...(image ? { imageUrl: image.url, imageAlt: image.alt, ...(image.width ? { imageWidth: image.width } : {}), ...(image.height ? { imageHeight: image.height } : {}) } : {})} {...(badge ? { badge } : {})} wishlisted={wishlisted.has(product.id)} added={added.has(product.id)} onWishlist={() => setWishlisted((current) => { const next = new Set(current); if (next.has(product.id)) next.delete(product.id); else next.add(product.id); return next; })} onQuickAdd={() => void quickAdd(product)} />; })}</motion.div>}
          {productsQuery.data && productsQuery.data.pagination.totalPages > 1 ? <div className="mt-8 flex justify-center"><Pagination page={productsQuery.data.pagination.page} pageCount={productsQuery.data.pagination.totalPages} onPageChange={(page) => { setFilter("page", page); window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" }); }} /></div> : null}
        </div>
      </div>
    </section>
  </motion.main>;
}
