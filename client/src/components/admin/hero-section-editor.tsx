import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, Images, ImageUp, Plus, Save, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Notice } from "@/components/admin/admin-resource-pages";
import { MediaPickerModal } from "@/components/admin/media-picker-modal";
import { DEFAULT_HERO_SLIDES } from "@/components/storefront/hero-carousel";
import { Button } from "@/components/ui/button";
import { Checkbox, Input } from "@/components/ui/form-controls";
import { cn } from "@/lib/cn";
import { publishStorefrontCustomization } from "@/lib/storefront-customization-cache";
import { adminPlatformService, type AdminCmsBlock, type AdminCmsItem, type AdminMedia } from "@/services/admin-platform-service";
import { getErrorMessage } from "@/utils/get-error-message";

interface SlideDraft {
  key: string;
  imageUrl: string;
  ctaHref: string;
  enEyebrow: string;
  enTitle: string;
  enCta: string;
  bnEyebrow: string;
  bnTitle: string;
  bnCta: string;
}

function initialSlides(hero: AdminCmsBlock | undefined, media: AdminMedia[]): SlideDraft[] {
  const existing = (hero?.items ?? []).filter((item) => item.icon === "slide" || item.key.startsWith("slide-"));
  if (existing.length > 0) {
    return existing.map((item, index) => ({
      key: item.key,
      imageUrl: item.imageUrl || DEFAULT_HERO_SLIDES.en[index % DEFAULT_HERO_SLIDES.en.length]!.imageUrl,
      ctaHref: item.ctaHref || "/shop",
      enEyebrow: item.en.eyebrow ?? "",
      enTitle: item.en.title,
      enCta: item.en.ctaLabel ?? "",
      bnEyebrow: item.bn.eyebrow ?? "",
      bnTitle: item.bn.title,
      bnCta: item.bn.ctaLabel ?? "",
    }));
  }

  if (hero?.translations?.en.title || hero?.media) {
    const heroMedia = media.find((item) => item.id === hero.media);
    return [{
      key: "slide-1",
      imageUrl: heroMedia?.publicUrl ?? DEFAULT_HERO_SLIDES.en[0]!.imageUrl,
      ctaHref: hero.ctaHref ?? "/shop",
      enEyebrow: hero.translations?.en.eyebrow ?? "",
      enTitle: hero.translations?.en.title ?? DEFAULT_HERO_SLIDES.en[0]!.title,
      enCta: hero.translations?.en.ctaLabel ?? DEFAULT_HERO_SLIDES.en[0]!.ctaLabel ?? "Shop now",
      bnEyebrow: hero.translations?.bn.eyebrow ?? "",
      bnTitle: hero.translations?.bn.title ?? DEFAULT_HERO_SLIDES.bn[0]!.title,
      bnCta: hero.translations?.bn.ctaLabel ?? DEFAULT_HERO_SLIDES.bn[0]!.ctaLabel ?? "এখনই কিনুন",
    }];
  }

  return DEFAULT_HERO_SLIDES.en.map((enSlide, index) => {
    const bnSlide = DEFAULT_HERO_SLIDES.bn[index] ?? enSlide;
    return {
      key: enSlide.key,
      imageUrl: enSlide.imageUrl,
      ctaHref: enSlide.ctaHref ?? "/shop",
      enEyebrow: enSlide.eyebrow ?? "",
      enTitle: enSlide.title,
      enCta: enSlide.ctaLabel ?? "Shop now",
      bnEyebrow: bnSlide.eyebrow ?? "",
      bnTitle: bnSlide.title,
      bnCta: bnSlide.ctaLabel ?? "এখনই কিনুন",
    };
  });
}

export function HeroSectionEditor({
  hero,
  media,
  onSaved,
}: {
  hero?: AdminCmsBlock | undefined;
  media: AdminMedia[];
  onSaved: () => Promise<unknown>;
}) {
  const queryClient = useQueryClient();
  const [enabled, setEnabled] = useState(hero?.enabled ?? true);
  const [slides, setSlides] = useState<SlideDraft[]>(() => initialSlides(hero, media));
  const [pickerSlideIndex, setPickerSlideIndex] = useState<number | null>(null);
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const [banglaOpen, setBanglaOpen] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function updateSlide(index: number, patch: Partial<SlideDraft>) {
    setSlides((current) => current.map((slide, idx) => idx === index ? { ...slide, ...patch } : slide));
    setMessage("");
    setError("");
  }

  function moveSlide(index: number, direction: -1 | 1) {
    setSlides((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target]!, next[index]!];
      return next;
    });
  }

  function addSlide() {
    if (slides.length >= 8) return;
    const nextNumber = slides.length + 1;
    const fallbackImg = DEFAULT_HERO_SLIDES.en[slides.length % DEFAULT_HERO_SLIDES.en.length]!.imageUrl;
    setSlides((current) => [
      ...current,
      {
        key: `slide-${Date.now()}-${nextNumber}`,
        imageUrl: fallbackImg,
        ctaHref: "/shop",
        enEyebrow: "Featured",
        enTitle: "New collection",
        enCta: "Shop now",
        bnEyebrow: "ফিচার্ড",
        bnTitle: "নতুন কালেকশন",
        bnCta: "এখনই কিনুন",
      },
    ]);
  }

  async function uploadSlideImage(index: number, file: File) {
    setUploadingIndex(index);
    setError("");
    setMessage("");
    try {
      const uploaded = await adminPlatformService.uploadMedia(file, "hero", slides[index]?.enTitle.slice(0, 180) || "Hero slide");
      if (uploaded.publicUrl) updateSlide(index, { imageUrl: uploaded.publicUrl });
      await queryClient.invalidateQueries({ queryKey: ["admin-platform", "media"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-media-picker"] });
      setMessage("Slide photo uploaded. Click Save carousel to publish.");
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setUploadingIndex(null);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (slides.length === 0) {
      setError("Add at least one hero slide.");
      return;
    }

    const items: AdminCmsItem[] = [];
    for (let i = 0; i < slides.length; i += 1) {
      const slide = slides[i]!;
      const enTitle = slide.enTitle.trim();
      const bnTitle = slide.bnTitle.trim() || enTitle;
      if (!enTitle) {
        setError(`Slide ${i + 1} needs a headline.`);
        return;
      }
      const ctaHref = slide.ctaHref.trim();
      const enCta = slide.enCta.trim();
      const bnCta = slide.bnCta.trim() || enCta;
      if (ctaHref && !ctaHref.startsWith("/") && !/^https:\/\//i.test(ctaHref)) {
        setError(`Slide ${i + 1} link must start with / or https://`);
        return;
      }
      items.push({
        key: `slide-${i + 1}`,
        icon: "slide",
        imageUrl: slide.imageUrl,
        ...(ctaHref ? { ctaHref } : {}),
        en: {
          title: enTitle,
          ...(slide.enEyebrow.trim() ? { eyebrow: slide.enEyebrow.trim() } : {}),
          ...(enCta ? { ctaLabel: enCta } : {}),
        },
        bn: {
          title: bnTitle,
          ...(slide.bnEyebrow.trim() ? { eyebrow: slide.bnEyebrow.trim() } : {}),
          ...(bnCta ? { ctaLabel: bnCta } : {}),
        },
      });
    }

    const first = items[0]!;
    const hasFirstCta = Boolean(first.en.ctaLabel && first.ctaHref);

    const payload = {
      kind: "homepage-section" as const,
      placement: "homepage",
      sectionKey: "hero",
      sectionType: "hero" as const,
      translations: {
        en: {
          title: first.en.title,
          ...(first.en.eyebrow ? { eyebrow: first.en.eyebrow } : {}),
          ...(hasFirstCta && first.en.ctaLabel ? { ctaLabel: first.en.ctaLabel } : {}),
        },
        bn: {
          title: first.bn.title,
          ...(first.bn.eyebrow ? { eyebrow: first.bn.eyebrow } : {}),
          ...(hasFirstCta && first.bn.ctaLabel ? { ctaLabel: first.bn.ctaLabel } : {}),
        },
      },
      items,
      ...(hasFirstCta && first.ctaHref ? { ctaHref: first.ctaHref } : {}),
      enabled,
      sortOrder: hero?.sortOrder ?? 0,
      status: "published" as const,
    };

    setSaving(true);
    try {
      if (hero) {
        await adminPlatformService.updateHomepage(hero.id, payload);
      } else {
        await adminPlatformService.createHomepage(payload);
      }
      await onSaved();
      await publishStorefrontCustomization(queryClient);
      setMessage("Hero carousel published to the storefront.");
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="grid gap-5" onSubmit={submit}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Checkbox label="Show hero carousel" checked={enabled} onCheckedChange={(value) => setEnabled(value === true)} />
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="outline" disabled={slides.length >= 8} onClick={addSlide}>
            <Plus className="size-4" />Add slide ({slides.length}/8)
          </Button>
          <Button type="submit" size="sm" disabled={saving || uploadingIndex !== null}>
            <Save className="size-4" />
            {saving ? "Saving…" : "Save carousel"}
          </Button>
        </div>
      </div>

      {message ? <div role="status"><Notice>{message}</Notice></div> : null}
      {error ? <div role="alert"><Notice tone="error">{error}</Notice></div> : null}

      <div className="grid gap-4">
        {slides.map((slide, index) => {
          const isUploading = uploadingIndex === index;
          const showBn = Boolean(banglaOpen[slide.key]);
          return (
            <div key={slide.key} className="rounded-2xl border border-line bg-background/60 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-[.1em] text-primary">Slide {index + 1}</span>
                <div className="flex items-center gap-1">
                  <Button type="button" size="sm" variant="ghost" className="size-8 px-0" disabled={index === 0} onClick={() => moveSlide(index, -1)} aria-label={`Move slide ${index + 1} up`}>
                    <ChevronUp className="size-4" />
                  </Button>
                  <Button type="button" size="sm" variant="ghost" className="size-8 px-0" disabled={index === slides.length - 1} onClick={() => moveSlide(index, 1)} aria-label={`Move slide ${index + 1} down`}>
                    <ChevronDown className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="size-8 px-0 text-muted hover:text-error"
                    disabled={slides.length <= 1}
                    onClick={() => setSlides((current) => current.filter((_, idx) => idx !== index))}
                    aria-label={`Remove slide ${index + 1}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
                {/* Visual Thumbnail + Image Actions */}
                <div className="grid content-start gap-2">
                  <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-line bg-surface">
                    <img src={slide.imageUrl} alt="" className="size-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    <span className="absolute inset-x-2.5 bottom-2 truncate text-xs font-bold text-white">{slide.enTitle || "Slide headline"}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Button type="button" size="sm" variant="outline" className="h-8 px-2 text-xs" disabled={isUploading || saving} onClick={() => setPickerSlideIndex(index)}>
                      <Images className="size-3.5" />Library
                    </Button>
                    <label className={cn("inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-button border border-line bg-surface px-2 text-xs font-semibold text-foreground transition hover:bg-background", isUploading && "pointer-events-none opacity-60")}>
                      <ImageUp className="size-3.5 text-primary" />
                      {isUploading ? "…" : "Upload"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        disabled={isUploading || saving}
                        className="sr-only"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = "";
                          if (file) void uploadSlideImage(index, file);
                        }}
                      />
                    </label>
                  </div>
                </div>

                {/* Concise Slide Fields */}
                <div className="grid content-start gap-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input label="Headline" value={slide.enTitle} onChange={(event) => updateSlide(index, { enTitle: event.target.value })} placeholder="Smart gear for everyday." required />
                    <Input label="Badge (optional)" value={slide.enEyebrow} onChange={(event) => updateSlide(index, { enEyebrow: event.target.value })} placeholder="New Season" />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input label="Button text" value={slide.enCta} onChange={(event) => updateSlide(index, { enCta: event.target.value })} placeholder="Shop now" />
                    <Input label="Button link" value={slide.ctaHref} onChange={(event) => updateSlide(index, { ctaHref: event.target.value })} placeholder="/shop" />
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={() => setBanglaOpen((current) => ({ ...current, [slide.key]: !current[slide.key] }))}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-foreground"
                    >
                      <ChevronDown className={cn("size-3.5 transition-transform", showBn && "rotate-180")} />
                      Bangla text (optional)
                    </button>
                    {showBn ? (
                      <div className="mt-2 grid gap-2.5 sm:grid-cols-3">
                        <Input label="শিরোনাম" value={slide.bnTitle} onChange={(event) => updateSlide(index, { bnTitle: event.target.value })} />
                        <Input label="ব্যাজ" value={slide.bnEyebrow} onChange={(event) => updateSlide(index, { bnEyebrow: event.target.value })} />
                        <Input label="বাটন" value={slide.bnCta} onChange={(event) => updateSlide(index, { bnCta: event.target.value })} />
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <MediaPickerModal
        open={pickerSlideIndex !== null}
        onOpenChange={(open) => { if (!open) setPickerSlideIndex(null); }}
        selectedIds={[]}
        onSelect={([asset]) => {
          if (pickerSlideIndex === null || !asset?.publicUrl) return;
          updateSlide(pickerSlideIndex, { imageUrl: asset.publicUrl });
        }}
        title="Select slide image"
        description="Choose a wide landscape photo from your media library."
      />
    </form>
  );
}
