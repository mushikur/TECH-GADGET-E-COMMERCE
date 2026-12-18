import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { WebsiteLocale, WebsiteSection } from "@/services/website-customization-service";

export interface HeroSlide {
  key: string;
  imageUrl: string;
  imageAlt: string;
  eyebrow?: string;
  title: string;
  description?: string;
  ctaLabel?: string;
  ctaHref?: string;
}

export const DEFAULT_HERO_SLIDES: Record<WebsiteLocale, HeroSlide[]> = {
  en: [
    {
      key: "slide-1",
      imageUrl: "/images/storefront/hero-ice-blue.webp",
      imageAlt: "Curated everyday essentials and gadgets",
      eyebrow: "New Season",
      title: "Everyday upgrades, made simple.",
      ctaLabel: "Shop now",
      ctaHref: "/shop",
    },
    {
      key: "slide-2",
      imageUrl: "/images/storefront/hero-tech-collection.jpg",
      imageAlt: "Modern tech accessories and devices",
      eyebrow: "Featured Tech",
      title: "Smart gear for work & play.",
      ctaLabel: "Explore tech",
      ctaHref: "/shop?sort=newest",
    },
    {
      key: "slide-3",
      imageUrl: "/images/storefront/hero-pastel-market.webp",
      imageAlt: "Trending lifestyle and gadget deals",
      eyebrow: "Limited Offers",
      title: "Better finds at better prices.",
      ctaLabel: "View deals",
      ctaHref: "/shop?minDiscountPercent=1",
    },
  ],
  bn: [
    {
      key: "slide-1",
      imageUrl: "/images/storefront/hero-ice-blue.webp",
      imageAlt: "দৈনন্দিন পছন্দের গ্যাজেট ও পণ্য",
      eyebrow: "নতুন কালেকশন",
      title: "দৈনন্দিন টেক, আরও স্মার্ট।",
      ctaLabel: "এখনই কিনুন",
      ctaHref: "/shop",
    },
    {
      key: "slide-2",
      imageUrl: "/images/storefront/hero-tech-collection.jpg",
      imageAlt: "আধুনিক টেক ও অ্যাক্সেসরিজ",
      eyebrow: "ফিচার্ড টেক",
      title: "কাজ ও বিনোদনের স্মার্ট গ্যাজেট।",
      ctaLabel: "কালেকশন দেখুন",
      ctaHref: "/shop?sort=newest",
    },
    {
      key: "slide-3",
      imageUrl: "/images/storefront/hero-pastel-market.webp",
      imageAlt: "বিশেষ ছাড়ে জনপ্রিয় পণ্য",
      eyebrow: "বিশেষ অফার",
      title: "সেরা পণ্য, সাশ্রয়ী দামে।",
      ctaLabel: "অফার দেখুন",
      ctaHref: "/shop?minDiscountPercent=1",
    },
  ],
};

export function resolveHeroSlides(section: WebsiteSection | undefined, locale: WebsiteLocale): HeroSlide[] {
  const slideItems = (section?.items ?? []).filter((item) => item.icon === "slide" || item.key.startsWith("slide-"));
  if (slideItems.length > 0) {
    return slideItems.map((item, index) => {
      const copy = item[locale];
      const fallbackImage = DEFAULT_HERO_SLIDES[locale][index % DEFAULT_HERO_SLIDES[locale].length]!.imageUrl;
      return {
        key: item.key,
        imageUrl: item.imageUrl || section?.media?.url || fallbackImage,
        imageAlt: copy.title,
        ...(copy.eyebrow ? { eyebrow: copy.eyebrow } : {}),
        title: copy.title,
        ...(copy.description ? { description: copy.description } : {}),
        ...(copy.ctaLabel ? { ctaLabel: copy.ctaLabel } : {}),
        ...(item.ctaHref ? { ctaHref: item.ctaHref } : {}),
      };
    });
  }

  if (section?.content?.[locale]?.title || section?.media?.url) {
    const copy = section.content[locale];
    return [{
      key: "hero-single",
      imageUrl: section.media?.url ?? DEFAULT_HERO_SLIDES[locale][0]!.imageUrl,
      imageAlt: section.media?.alt || copy.title,
      ...(copy.eyebrow ? { eyebrow: copy.eyebrow } : {}),
      title: copy.title,
      ...(copy.description ? { description: copy.description } : {}),
      ...(copy.ctaLabel ? { ctaLabel: copy.ctaLabel } : {}),
      ...(section.ctaHref ? { ctaHref: section.ctaHref } : {}),
    }];
  }

  return DEFAULT_HERO_SLIDES[locale];
}

function SlideCta({ href, label }: { href: string; label: string }) {
  if (href.startsWith("/")) {
    return (
      <Button asChild size="lg" className="shadow-lift">
        <Link to={href}>{label}<ArrowRight className="size-4" /></Link>
      </Button>
    );
  }
  return (
    <Button asChild size="lg" className="shadow-lift">
      <a href={href} target="_blank" rel="noreferrer">{label}<ArrowRight className="size-4" /></a>
    </Button>
  );
}

export function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const reducedMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const count = slides.length;
  const activeIndex = count > 0 ? index % count : 0;
  const active = slides[activeIndex];

  useEffect(() => {
    if (count <= 1 || paused || reducedMotion) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % count);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [count, paused, reducedMotion]);

  if (!active) return null;

  const go = (delta: number) => setIndex((current) => (current + delta + count) % count);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured highlights"
      className="page-container pt-4 sm:pt-6"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div
        className="relative overflow-hidden rounded-[calc(var(--tc-radius)*1.35)] border border-line bg-secondary shadow-lift sm:rounded-[calc(var(--tc-radius)*1.6)]"
        onTouchStart={(event) => {
          setPaused(true);
          setTouchStartX(event.touches[0]?.clientX ?? null);
        }}
        onTouchEnd={(event) => {
          setPaused(false);
          if (touchStartX === null || count <= 1) return;
          const endX = event.changedTouches[0]?.clientX;
          if (endX === undefined) return;
          const delta = touchStartX - endX;
          if (Math.abs(delta) > 40) go(delta > 0 ? 1 : -1);
          setTouchStartX(null);
        }}
      >
        <div className="relative min-h-[240px] min-[380px]:min-h-[300px] sm:min-h-[390px] lg:min-h-[450px]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={active.key}
              initial={reducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className="absolute inset-0"
            >
              <img
                src={active.imageUrl}
                alt={active.imageAlt}
                width={1600}
                height={900}
                fetchPriority={activeIndex === 0 ? "high" : "auto"}
                decoding="async"
                className="absolute inset-0 size-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/72 via-black/38 to-black/10" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent sm:hidden" />

              <div className="relative z-10 flex h-full flex-col justify-end p-4 pb-12 min-[380px]:p-6 min-[380px]:pb-14 sm:justify-center sm:p-10 lg:p-14">
                <div className="max-w-xl">
                  {active.eyebrow ? (
                    <span className="inline-flex rounded-full bg-white/16 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[.14em] text-white backdrop-blur-md min-[380px]:px-3 min-[380px]:py-1 min-[380px]:text-[11px]">
                      {active.eyebrow}
                    </span>
                  ) : null}
                  <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-white drop-shadow-sm min-[380px]:mt-3 min-[380px]:text-3xl sm:text-5xl lg:text-[3.25rem] lg:leading-[1.06]">
                    {active.title}
                  </h1>
                  {active.description ? (
                    <p className="mt-2 line-clamp-2 max-w-md text-xs leading-5 text-white/85 min-[380px]:mt-3 min-[380px]:text-sm min-[380px]:leading-6 sm:text-base">
                      {active.description}
                    </p>
                  ) : null}
                  {active.ctaLabel && active.ctaHref ? (
                    <div className="mt-4 min-[380px]:mt-6">
                      <SlideCta href={active.ctaHref} label={active.ctaLabel} />
                    </div>
                  ) : null}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          {count > 1 ? (
            <>
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label="Previous slide"
                className="absolute left-3 top-1/2 z-20 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-black/35 text-white backdrop-blur-md transition hover:bg-black/60 sm:grid"
              >
                <ChevronLeft className="size-5" />
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                aria-label="Next slide"
                className="absolute right-3 top-1/2 z-20 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-black/35 text-white backdrop-blur-md transition hover:bg-black/60 sm:grid"
              >
                <ChevronRight className="size-5" />
              </button>

              <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/30 px-3 py-1.5 backdrop-blur-md">
                {slides.map((slide, slideIdx) => {
                  const isCurrent = slideIdx === activeIndex;
                  return (
                    <button
                      key={slide.key}
                      type="button"
                      onClick={() => setIndex(slideIdx)}
                      aria-label={`Go to slide ${slideIdx + 1}`}
                      aria-current={isCurrent ? "true" : undefined}
                      className={cn(
                        "h-2 rounded-full transition-all",
                        isCurrent ? "w-7 bg-white" : "w-2 bg-white/50 hover:bg-white/80",
                      )}
                    />
                  );
                })}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
