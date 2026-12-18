import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Heart, Package, ShoppingBag, ShoppingCart, Truck, ZoomIn } from "lucide-react";
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";

import { ErrorState } from "@/components/states/error-state";
import { StoreContactLinks } from "@/components/layout/store-contact-links";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form-controls";
import { Modal } from "@/components/ui/overlays";
import { PriceDisplay } from "@/components/ui/price-display";
import { Rating } from "@/components/ui/rating";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { useLocale } from "@/contexts/locale-context";
import { useCart } from "@/hooks/use-cart";
import { useStorefrontWishlist } from "@/hooks/use-storefront-wishlist";
import { cartService } from "@/services/cart-service";
import { getDiscoveryProducts } from "@/services/discovery-service";
import { getStorefrontProduct, type StorefrontProductDetail } from "@/services/storefront-service";
import { getErrorMessage } from "@/utils/get-error-message";

export function ProductPage() {
  const { messages } = useLocale();
  const { slug = "" } = useParams<{ slug: string }>();
  const [params] = useSearchParams();
  const initialVariant = params.get("variant") ?? "";
  const initialPhoto = params.get("photo") ?? "";
  const product = useQuery({ queryKey: ["product-detail", slug], queryFn: () => getStorefrontProduct(slug), retry: false });
  return <div className="page-container py-5 sm:py-8">
    {product.isPending ? <LoadingState label={messages.common.loading} /> : product.isError ? <ErrorState message={getErrorMessage(product.error)} onRetry={() => void product.refetch()} /> : <ProductDetail key={`${slug}:${initialVariant}:${initialPhoto}`} product={product.data} initialVariant={initialVariant} initialPhoto={initialPhoto} />}
  </div>;
}

function ProductDetail({ product, initialVariant, initialPhoto }: { product: StorefrontProductDetail; initialVariant: string; initialPhoto: string }) {
  const { locale, messages } = useLocale();
  const bn = locale === "bn";
  const t = (en: string, bangla: string) => bn ? bangla : en;
  const { addItem, setOpen } = useCart();
  const toast = useToast();
  const { wishlisted, toggleWishlist } = useStorefrontWishlist();
  const [variantId, setVariantId] = useState(initialVariant);
  const [selectedImageIndex, setImageIndex] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const options = useQuery({ queryKey: ["purchase-options", product.id], queryFn: () => cartService.purchaseOptions(product.id), enabled: product.hasVariants });
  const related = useQuery({ queryKey: ["related-products", product.category.id], queryFn: () => getDiscoveryProducts({ category: product.category.id, limit: 5 }) });
  const variants = options.data?.options ?? [];
  const variant = variants.find(({ id }) => id === variantId) ?? variants.find(({ inStock }) => inStock) ?? variants[0];
  const images = variant?.images?.length ? [...variant.images, ...product.images.filter((image) => !variant.images?.some(({ assetId }) => assetId === image.assetId))] : product.images;
  const imageIndex = selectedImageIndex ?? Math.max(0, images.findIndex(({ assetId }) => assetId === initialPhoto));
  const image = images[imageIndex] ?? images[0];
  const stock = product.hasVariants ? (variant?.availableStock ?? 0) : product.availableStock;
  const count = Math.min(quantity, stock || 1);
  const price = variant?.price ?? product.salePrice ?? product.basePrice;
  const originalPrice = variant ? variant.originalPrice : product.salePrice !== undefined ? product.basePrice : undefined;
  const sku = variant?.sku ?? product.sku;
  const checkout = new URLSearchParams({ product: product.id, quantity: String(count), ...(variant ? { variant: variant.id } : {}) });
  const share = new URLSearchParams({ ...(variant ? { variant: variant.id } : {}), ...(image ? { photo: image.assetId } : {}) });
  const sharePath = `/products/${encodeURIComponent(product.slug)}${share.size ? `?${share}` : ""}`;
  const isSaved = wishlisted.has(product.id);

  async function add() {
    if (!stock || adding) return;
    setAdding(true);
    try {
      await addItem(product.id, count, variant?.id);
      toast(t("Added to cart.", "কার্টে যোগ হয়েছে।"), "success");
      setOpen(true);
    } catch (error) {
      toast(getErrorMessage(error), "error");
    } finally {
      setAdding(false);
    }
  }

  return <>
    <nav aria-label={t("Breadcrumb", "পেজের অবস্থান")} className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
      <Link className="inline-flex min-h-9 items-center hover:underline" to="/shop">{messages.nav.shop}</Link><span aria-hidden="true">/</span>
      <Link className="inline-flex min-h-9 items-center hover:underline" to={`/shop?category=${product.category.id}`}>{product.category.name}</Link>
      <span aria-hidden="true">/</span><span aria-current="page" className="wrap-anywhere">{product.name}</span>
    </nav>
    <div className="mt-4 grid items-start gap-4 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-6">
      <div className="min-w-0">
        <div className="relative aspect-square overflow-hidden rounded-card border border-line bg-surface">
          {image ? <button type="button" aria-label={t("Enlarge product image", "পণ্যের ছবি বড় করুন")} className="relative block size-full rounded-card focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary" onClick={() => setZoomed(true)}><img className="size-full object-contain" src={image.url} alt={image.alt} fetchPriority="high" /><ZoomIn aria-hidden="true" className="absolute right-3 bottom-3 size-9 rounded-full bg-surface p-2 shadow-soft" /></button> : <div className="grid size-full place-items-center text-muted"><Package aria-hidden="true" className="size-14" /></div>}
          {images.length > 1 ? <div className="pointer-events-none absolute inset-x-2 top-1/2 flex -translate-y-1/2 justify-between">
            <button type="button" aria-label={t("Previous image", "আগের ছবি")} className="pointer-events-auto grid size-11 place-items-center rounded-full bg-surface text-primary shadow-soft" onClick={() => setImageIndex((imageIndex + images.length - 1) % images.length)}><ChevronLeft aria-hidden="true" /></button>
            <button type="button" aria-label={t("Next image", "পরের ছবি")} className="pointer-events-auto grid size-11 place-items-center rounded-full bg-surface text-primary shadow-soft" onClick={() => setImageIndex((imageIndex + 1) % images.length)}><ChevronRight aria-hidden="true" /></button>
          </div> : null}
        </div>
        {images.length > 1 ? <div className="mt-3 flex flex-wrap gap-2">{images.map((thumbnail, index) => <button key={thumbnail.assetId} type="button" aria-label={`${t("Show product image", "পণ্যের ছবি দেখুন")} ${index + 1}`} aria-pressed={imageIndex === index} className="size-16 overflow-hidden rounded-lg border border-line bg-surface p-1 aria-pressed:border-primary" onClick={() => setImageIndex(index)}><img src={thumbnail.url} alt="" className="size-full object-contain" loading="lazy" /></button>)}</div> : null}
        {product.videos.map(({ url, label, type }) => <video key={url} controls preload="none" aria-label={label} className="mt-3 w-full rounded-card bg-surface"><source src={url} type={type} /></video>)}
      </div>
      <section className="theme-panel min-w-0 space-y-4 p-4 sm:p-6 lg:p-8">
        <p className="text-sm font-semibold text-primary">{product.brand.name}</p>
        <h1 className="type-heading wrap-anywhere">{product.name}</h1>
        <Rating value={product.rating} count={product.reviewCount} />
        <PriceDisplay className="[&_.type-price]:text-2xl [&_.type-price]:text-primary sm:[&_.type-price]:text-3xl" locale={bn ? "bn-BD" : "en-BD"} amount={price / 100} originalAmount={originalPrice === undefined ? undefined : originalPrice / 100} />
        <p className="text-sm text-muted">{t("Product code", "পণ্য কোড")} {sku} · {product.hasVariants && options.isPending ? messages.common.loading : stock ? t("In stock", "স্টকে আছে") : t("Out of stock", "স্টক শেষ")}</p>
        <p className="text-muted">{product.shortDescription}</p>
        {product.hasVariants && options.isError ? <p role="alert" className="text-error">{getErrorMessage(options.error)}</p> : null}
        {variants.length ? <Select label={t("Product option", "পণ্যের অপশন")} value={variant?.id ?? ""} onChange={(event) => { setVariantId(event.target.value); setImageIndex(0); setQuantity(1); }}>
          {variants.map((option) => <option key={option.id} value={option.id}>{option.attributes.map(({ name, value }) => `${name}: ${value}`).join(" · ")}{option.inStock ? "" : t(" · Sold out", " · স্টক শেষ")}</option>)}
        </Select> : null}
        {stock > 0 ? <Select label={t("Quantity", "পরিমাণ")} value={count} onChange={(event) => setQuantity(Number(event.target.value))} className="max-w-28">{Array.from({ length: Math.min(stock, 99) }, (_, index) => <option key={index + 1} value={index + 1}>{(index + 1).toLocaleString(bn ? "bn-BD" : "en-BD")}</option>)}</Select> : null}
        <div className="grid gap-2">
          {stock > 0 ? <Button asChild size="lg" className="text-base"><Link to={`/checkout?${checkout.toString()}`}><ShoppingBag aria-hidden="true" className="size-5" />{t("Order now", "অর্ডার করুন")}</Link></Button> : null}
          <Button variant="secondary" disabled={!stock || adding} onClick={() => void add()}><ShoppingCart aria-hidden="true" className="size-4" />{adding ? messages.common.loading : t("Add to cart", "কার্টে যোগ করুন")}</Button>
        </div>
        <StoreContactLinks className="grid" product={{
          name: product.name, sku, price, quantity: count, href: sharePath, description: product.shortDescription,
          variant: variant?.attributes.map(({ name, value }) => `${name}: ${value}`).join(" · "),
          imageUrl: image?.url,
        }} />
        <div className="flex items-start gap-3 rounded-card border border-line bg-background p-4"><Truck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" /><div><h2 className="font-semibold">{t("Courier delivery charge", "কুরিয়ার ডেলিভারি খরচ")}</h2><p className="mt-1 text-sm text-muted">{t("Choose inside or outside Dhaka at checkout to see the delivery charge.", "ডেলিভারি খরচ জানতে চেকআউটে ঢাকার ভিতরে বা বাইরে বেছে নিন।")}</p></div></div>
        <Button variant="ghost" aria-pressed={isSaved} onClick={() => toggleWishlist(product.id)}><Heart className={isSaved ? "size-4 fill-current" : "size-4"} />{isSaved ? t("Saved to wishlist", "পছন্দের তালিকায় আছে") : t("Save to wishlist", "পছন্দের তালিকায় রাখুন")}</Button>
      </section>
    </div>
    <section className="theme-panel mt-6 px-4 pb-5 sm:px-6 sm:pb-7">
      <Tabs label={t("Product information", "পণ্যের তথ্য")} items={[
        { value: "details", label: t("Product details", "পণ্যের বিস্তারিত"), content: <div className="grid gap-5">
          {product.fullDescription ? <div><h2 className="type-subheading">{t("Description", "পণ্যের বিবরণ")}</h2><p className="mt-2 whitespace-pre-wrap wrap-anywhere text-muted">{product.fullDescription}</p></div> : null}
          {product.specifications.length ? <div><h2 className="type-subheading">{t("Specifications", "স্পেসিফিকেশন")}</h2><dl className="mt-3 grid gap-2">{product.specifications.map(({ name, value }) => <div key={name} className="grid gap-1 rounded-lg bg-surface px-4 py-2 sm:grid-cols-2"><dt className="font-semibold">{name}</dt><dd className="wrap-anywhere text-muted">{value}</dd></div>)}</dl></div> : null}
          {product.features.length ? <div><h2 className="type-subheading">{t("Features", "বৈশিষ্ট্য")}</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-muted">{product.features.map((feature) => <li key={feature}>{feature}</li>)}</ul></div> : null}
          {product.warranty && (product.warranty.durationMonths || product.warranty.terms) ? <div><h2 className="type-subheading">{t("Warranty", "ওয়ারেন্টি")}</h2><p className="mt-2 text-muted">{product.warranty.durationMonths ? `${product.warranty.durationMonths}${t(" months. ", " মাস। ")}` : ""}{product.warranty.terms}</p></div> : null}
          {!product.fullDescription && !product.specifications.length && !product.features.length && !product.warranty ? <p>{product.shortDescription}</p> : null}
        </div> },
        { value: "delivery", label: t("Delivery & returns", "ডেলিভারি ও রিটার্ন"), content: <div className="space-y-3">
          <p>{t("Choose inside or outside Dhaka at checkout to see the delivery charge and estimated delivery time.", "ডেলিভারি খরচ ও সম্ভাব্য সময় জানতে চেকআউটে ঢাকার ভিতরে বা বাইরে বেছে নিন।")}</p>
          <p>{t("For return requests, open the Returns section in your account or contact the store.", "রিটার্নের জন্য অ্যাকাউন্টের রিটার্ন বিভাগে যান অথবা দোকানে যোগাযোগ করুন।")}</p>
          <StoreContactLinks />
        </div> },
        { value: "reviews", label: t("Reviews", "রিভিউ"), content: <div>
        {product.reviews.length ? <div className="mt-3 grid gap-3">{product.reviews.map((review) => <article key={review.id} className="rounded-card border border-line p-4"><Rating value={review.rating} />{review.title ? <h3 className="mt-2 font-semibold">{review.title}</h3> : null}<p className="mt-2 wrap-anywhere text-muted">{review.body}</p></article>)}</div> : <p className="mt-2 text-muted">{t("No published reviews yet.", "এখনও কোনো রিভিউ প্রকাশিত হয়নি।")}</p>}
        </div> },
      ]} />
    </section>
      {related.data?.products.some(({ id }) => id !== product.id) ? <section className="mt-7"><h2 className="type-subheading">{t("Related products", "সম্পর্কিত পণ্য")}</h2><ul className="mt-2 grid gap-2 sm:grid-cols-2">{related.data.products.filter(({ id }) => id !== product.id).slice(0, 4).map((item) => <li key={item.id}><Link className="block rounded-card border border-line p-3 font-semibold hover:underline" to={`/products/${item.slug}`}>{item.name}</Link></li>)}</ul></section> : null}
    <Modal open={zoomed} onOpenChange={setZoomed} title={product.name} description="Enlarged product image">
      {image ? <img className="max-h-[70dvh] w-full object-contain" src={image.url} alt={image.alt} /> : null}
    </Modal>
  </>;
}
