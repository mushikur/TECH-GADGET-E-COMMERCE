import { Check, Heart, Headphones, Plus, Sparkles } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";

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
}

export function ProductCard({
  title, category, brand, price, originalPrice, rating, reviewCount, imageUrl, imageAlt,
  imageWidth, imageHeight, badge, stock, wishlisted, added, hasVariants, onWishlist, onQuickAdd,
}: ProductCardProps) {
  const reducedMotion = useReducedMotion();
  const discount = originalPrice && originalPrice > price ? (1 - price / originalPrice) * 100 : 0;
  const soldOut = stock !== undefined && stock <= 0;

  return (
    <motion.article initial="rest" whileHover={reducedMotion ? "rest" : "hover"} variants={motionPresets.hoverLift} transition={motionTransition} className="h-full">
      <Card className="group flex h-full flex-col transition-shadow duration-(--tc-duration-normal) hover:shadow-lift">
        <div className="product-media relative aspect-[1.04/1] overflow-hidden bg-background subtle-grid">
          <div className="warm-glow absolute inset-0" aria-hidden="true" />
          <motion.div className="absolute inset-5 sm:inset-6" variants={motionPresets.imageZoom} transition={motionTransition}>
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
          {onWishlist ? (
            <motion.div {...(reducedMotion ? {} : { whileTap: { scale: 0.86 } })} className="absolute right-3 top-3 sm:right-4 sm:top-4">
              <IconButton label={wishlisted ? `Remove ${title} from wishlist` : `Add ${title} to wishlist`} aria-pressed={wishlisted} onClick={onWishlist} className={cn("bg-surface/90 shadow-soft backdrop-blur", wishlisted && "text-primary")}>
                <Heart className={cn("size-4.5", wishlisted && "fill-current")} aria-hidden="true" />
              </IconButton>
            </motion.div>
          ) : null}
        </div>

        <div className="flex flex-1 flex-col p-4 sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-[.15em] text-muted">{brand ? `${brand} · ${category}` : category}</p>
          <h3 className="type-product mt-1.5 line-clamp-2 text-foreground">{title}</h3>
          <div className="mt-2 min-h-6">{rating !== undefined && rating > 0 ? <Rating value={rating} {...(reviewCount === undefined ? {} : { count: reviewCount })} /> : <span className="text-xs text-muted">New to the collection</span>}</div>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
            <PriceDisplay amount={price} {...(originalPrice === undefined ? {} : { originalAmount: originalPrice })} />
            {stock === undefined ? null : <span className={cn("text-xs font-semibold", soldOut ? "text-error" : stock < 6 ? "text-warning" : "text-success")}>{soldOut ? "Sold out" : stock < 6 ? `Only ${stock} left` : "In stock"}</span>}
          </div>
          {onQuickAdd ? (
            <Button variant={added ? "secondary" : "outline"} className="mt-4 w-full" disabled={soldOut} onClick={onQuickAdd} aria-label={`${added ? "Added" : "Quick add"} ${title}`} aria-live="polite">
              {added ? <Check className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}{soldOut ? "Notify me" : added ? "Added" : hasVariants ? "Choose options" : "Quick add"}
            </Button>
          ) : null}
        </div>
      </Card>
    </motion.article>
  );
}
