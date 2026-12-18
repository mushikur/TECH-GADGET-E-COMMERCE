import { Check, Heart, Headphones, Plus, Sparkles } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router";
import type { Locale } from "@/i18n/messages";

import { Badge, DiscountBadge } from "./badge";
import { Button } from "./button";
import { Card } from "./card";
import { IconButton } from "./icon-button";
import { PriceDisplay } from "./price-display";
import { Rating } from "./rating";
import { cn } from "@/lib/cn";
import { motionPresets, motionTransition } from "@/motion/presets";

export interface ProductCardProps {
  title: string;
  compact?: boolean;
  minimal?: boolean;
  locale?: Locale;
  detailsHref?: string;
  category: string;
  brand?: string;
  price: number;
  originalPrice?: number;
  rating?: number;
  reviewCount?: number;
  imageUrl?: string;
  imageAlt?: string;
  imageWidth?: number;
  imageHeight?: number;
  badge?: string;
  stock?: number;
  wishlisted?: boolean;
  added?: boolean;
  hasVariants?: boolean;
  onWishlist?: () => void;
  onQuickAdd?: () => void;
  orderHref?: string | undefined;
  onOrderNow?: (() => void) | undefined;
  orderLabel?: string | undefined;
}

export function ProductCard({
  title, compact = false, minimal = false, locale = "en", detailsHref, category, brand, price, originalPrice, rating, reviewCount, imageUrl, imageAlt,
  imageWidth, imageHeight, badge, stock, wishlisted, added, hasVariants, onWishlist, onQuickAdd,
  orderHref, onOrderNow, orderLabel = "Order now",
}: ProductCardProps) {
  const reducedMotion = useReducedMotion();
  const discount = originalPrice && originalPrice > price ? (1 - price / originalPrice) * 100 : 0;
  const soldOut = stock !== undefined && stock <= 0;
  const bn = locale === "bn";
  const actionClass = cn("relative z-10", (compact || minimal) && "max-sm:h-9 max-sm:px-2 max-sm:text-xs");

  return (
    <motion.article initial="rest" whileHover={reducedMotion ? "rest" : "hover"} variants={motionPresets.hoverLift} transition={motionTransition} className="h-full">
      <Card className="group relative isolate flex h-full flex-col transition-shadow duration-(--tc-duration-normal) hover:shadow-lift">
        <div className="product-media relative aspect-[1.04/1] overflow-hidden bg-background subtle-grid">
          <div className="warm-glow absolute inset-0" aria-hidden="true" />
          <motion.div className={cn("absolute", compact ? "inset-1.5 sm:inset-2" : "inset-3 min-[380px]:inset-5 sm:inset-6")} variants={motionPresets.imageZoom} transition={motionTransition}>
            {imageUrl ? (
              <img className="size-full rounded-[calc(var(--tc-radius)*1.2)] object-cover shadow-soft" src={imageUrl} alt={imageAlt ?? title} loading="lazy" decoding="async" sizes="(min-width: 1280px) 18rem, (min-width: 1024px) 22vw, (min-width: 640px) 46vw, 82vw" draggable="false" {...(imageWidth ? { width: imageWidth } : {})} {...(imageHeight ? { height: imageHeight } : {})} />
            ) : (
              <div className="grid size-full place-items-center rounded-[calc(var(--tc-radius)*1.2)] border border-line bg-surface/90 text-primary shadow-soft"><Headphones className="size-16" strokeWidth={1.15} aria-hidden="true" /></div>
            )}
          </motion.div>
          <div className="absolute left-3 top-3 flex max-w-[calc(100%-4.25rem)] flex-wrap gap-1.5 sm:left-4 sm:top-4">
            {badge ? <Badge tone="primary"><Sparkles className="mr-1 size-3" aria-hidden="true" />{badge}</Badge> : null}
            {discount ? <DiscountBadge percent={discount} /> : null}
          </div>
        </div>
        {onWishlist ? (
          <motion.div {...(reducedMotion ? {} : { whileTap: { scale: 0.86 } })} className="absolute right-3 top-3 z-10 sm:right-4 sm:top-4">
            <IconButton label={wishlisted ? `Remove ${title} from wishlist` : `Add ${title} to wishlist`} aria-pressed={wishlisted} onClick={onWishlist} className={cn("bg-surface/90 shadow-soft backdrop-blur", wishlisted && "text-primary")}>
              <Heart className={cn("size-4.5", wishlisted && "fill-current")} aria-hidden="true" />
            </IconButton>
          </motion.div>
        ) : null}

        <div className={cn("flex min-w-0 flex-1 flex-col", compact ? "p-2.5 sm:p-4" : minimal ? "p-2.5 sm:p-4" : "p-3 min-[380px]:p-4 sm:p-5")}>
          {minimal ? null : <p className={cn("text-[11px] font-bold uppercase tracking-[.15em] text-muted", compact && "line-clamp-1")}>{brand ? `${brand} · ${category}` : category}</p>}
          <h3 className={cn("type-product line-clamp-2 wrap-anywhere text-foreground", minimal ? "mt-0.5 max-sm:text-sm sm:text-base" : "mt-1.5", compact && "max-sm:text-sm")}>{detailsHref ? <Link className="storefront-card-link group-hover:underline" to={detailsHref}>{title}</Link> : title}</h3>
          {minimal ? null : <div className="mt-2 min-h-6">{rating !== undefined && rating > 0 ? <Rating value={rating} {...(reviewCount === undefined ? {} : { count: reviewCount })} /> : <span className="text-xs text-muted">{bn ? "নতুন সংযোজন" : "New to the collection"}</span>}</div>}
          <div className={cn("flex flex-wrap items-end justify-between gap-2", minimal ? "mt-2" : "mt-3")}>
            <PriceDisplay amount={price} locale={bn ? "bn-BD" : "en-BD"} {...(originalPrice === undefined ? {} : { originalAmount: originalPrice })} />
            {stock === undefined ? null : minimal ? (soldOut ? <span className="text-xs font-semibold text-error">{bn ? "স্টক শেষ" : "Sold out"}</span> : null) : <span className={cn("text-xs font-semibold", soldOut ? "text-error" : stock < 6 ? "text-warning" : "text-success")}>{soldOut ? (bn ? "স্টক শেষ" : "Sold out") : stock < 6 ? (bn ? `আর ${stock.toLocaleString("bn-BD")}টি আছে` : `Only ${stock} left`) : (bn ? "স্টকে আছে" : "In stock")}</span>}
          </div>
          {onQuickAdd || orderHref || onOrderNow ? <div className={cn("mt-auto grid gap-2", minimal ? "pt-3" : "pt-4")}>
            {!soldOut && orderHref ? <Button asChild className={actionClass}><Link to={orderHref} aria-label={`${orderLabel} — ${title}`}>{orderLabel}</Link></Button> : null}
            {!soldOut && onOrderNow ? <Button className={actionClass} onClick={onOrderNow} aria-label={`${orderLabel} — ${title}`}>{orderLabel}</Button> : null}
            {onQuickAdd ? <Button className={actionClass} variant={added ? "secondary" : "outline"} disabled={soldOut} onClick={onQuickAdd} aria-label={bn ? undefined : `${added ? "Added" : "Quick add"} ${title}`} aria-live="polite">
              {added ? <Check className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}{soldOut ? (bn ? "স্টক শেষ" : "Sold out") : added ? (bn ? "যোগ হয়েছে" : "Added") : hasVariants ? (bn ? "অপশন বাছুন" : "Choose options") : (bn ? "কার্টে যোগ করুন" : "Add to cart")}
            </Button> : null}
          </div> : null}
        </div>
      </Card>
    </motion.article>
  );
}
