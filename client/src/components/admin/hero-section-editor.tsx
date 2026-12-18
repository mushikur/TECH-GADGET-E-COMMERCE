import { useQueryClient } from "@tanstack/react-query";
import { Images, ImageUp, RotateCcw, Save, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Notice } from "@/components/admin/admin-resource-pages";
import { MediaPickerModal } from "@/components/admin/media-picker-modal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Input, Textarea } from "@/components/ui/form-controls";
import { homeContent } from "@/i18n/home-content";
import { publishStorefrontCustomization } from "@/lib/storefront-customization-cache";
import { adminPlatformService, type AdminCmsBlock, type AdminCmsItem, type AdminMedia } from "@/services/admin-platform-service";
import { getErrorMessage } from "@/utils/get-error-message";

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
  const secondaryItem = hero?.items?.find((entry) => entry.key === "secondary-cta");
  const secondaryHidden = Boolean(hero?.items?.some((entry) => entry.key === "hide-secondary-cta"));

  const [enabled, setEnabled] = useState(hero?.enabled ?? true);
  const [selectedMediaId, setSelectedMediaId] = useState(hero?.media ?? "");
  const [pickedMedia, setPickedMedia] = useState<AdminMedia>();
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [enEyebrow, setEnEyebrow] = useState(hero?.translations?.en.eyebrow ?? homeContent.en.heroEyebrow);
  const [enTitle, setEnTitle] = useState(hero?.translations?.en.title ?? `${homeContent.en.heroTitle} ${homeContent.en.heroAccent}`);
  const [enDescription, setEnDescription] = useState(hero?.translations?.en.description ?? homeContent.en.heroBody);
  const [enCta, setEnCta] = useState(hero?.translations?.en.ctaLabel ?? homeContent.en.shop);

  const [bnEyebrow, setBnEyebrow] = useState(hero?.translations?.bn.eyebrow ?? homeContent.bn.heroEyebrow);
  const [bnTitle, setBnTitle] = useState(hero?.translations?.bn.title ?? `${homeContent.bn.heroTitle} ${homeContent.bn.heroAccent}`);
  const [bnDescription, setBnDescription] = useState(hero?.translations?.bn.description ?? homeContent.bn.heroBody);
  const [bnCta, setBnCta] = useState(hero?.translations?.bn.ctaLabel ?? homeContent.bn.shop);

  const [ctaHref, setCtaHref] = useState(hero?.ctaHref ?? "/shop");
  const [showSecondary, setShowSecondary] = useState(!secondaryHidden);
  const [enSecondary, setEnSecondary] = useState(secondaryItem?.en.title ?? homeContent.en.categories[1]);
  const [bnSecondary, setBnSecondary] = useState(secondaryItem?.bn.title ?? homeContent.bn.categories[1]);
  const [secondaryHref, setSecondaryHref] = useState(secondaryItem?.en.ctaLabel ?? "/#categories");

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const currentAsset = pickedMedia?.id === selectedMediaId
    ? pickedMedia
    : media.find((asset) => asset.id === selectedMediaId);
  const previewImageUrl = currentAsset?.publicUrl ?? "/images/storefront/hero-ice-blue.webp";

  async function uploadHeroImage(file: File) {
    setUploading(true);
    setError("");
    setMessage("");
    try {
      const uploaded = await adminPlatformService.uploadMedia(file, "hero", enTitle.slice(0, 180) || "Hero banner");
      setSelectedMediaId(uploaded.id);
      setPickedMedia(uploaded);
      await queryClient.invalidateQueries({ queryKey: ["admin-platform", "media"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-media-picker"] });
      setMessage("Hero image uploaded. Click Save & Publish Hero to apply.");
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setUploading(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    const trimmedEnTitle = enTitle.trim();
    const trimmedBnTitle = bnTitle.trim();
    const trimmedCtaHref = ctaHref.trim();
    const trimmedEnCta = enCta.trim();
    const trimmedBnCta = bnCta.trim();

    if (!trimmedEnTitle || !trimmedBnTitle) {
      setError("Both English and Bangla hero titles are required.");
      setSaving(false);
      return;
    }

    const hasPrimaryCta = Boolean(trimmedEnCta || trimmedBnCta);
    if (hasPrimaryCta && !trimmedCtaHref) {
      setError("Enter a Primary CTA URL (for example /shop) when CTA button text is set.");
      setSaving(false);
      return;
    }

    const items: AdminCmsItem[] = [];
    if (showSecondary && (enSecondary.trim() || bnSecondary.trim())) {
      const href = secondaryHref.trim() || "/#categories";
      items.push({
        key: "secondary-cta",
        en: { title: enSecondary.trim() || bnSecondary.trim(), ctaLabel: href },
        bn: { title: bnSecondary.trim() || enSecondary.trim(), ctaLabel: href },
      });
    } else if (!showSecondary) {
      items.push({
        key: "hide-secondary-cta",
        en: { title: "hidden" },
        bn: { title: "hidden" },
      });
    }

    const payload = {
      kind: "homepage-section" as const,
      placement: "homepage",
      sectionKey: "hero",
      sectionType: "hero" as const,
      translations: {
        en: {
          title: trimmedEnTitle,
          ...(enEyebrow.trim() ? { eyebrow: enEyebrow.trim() } : {}),
          ...(enDescription.trim() ? { description: enDescription.trim() } : {}),
          ...(trimmedEnCta ? { ctaLabel: trimmedEnCta } : {}),
        },
        bn: {
          title: trimmedBnTitle,
          ...(bnEyebrow.trim() ? { eyebrow: bnEyebrow.trim() } : {}),
          ...(bnDescription.trim() ? { description: bnDescription.trim() } : {}),
          ...(trimmedBnCta ? { ctaLabel: trimmedBnCta } : {}),
        },
      },
      items,
      ...(selectedMediaId ? { media: selectedMediaId } : hero ? { media: null } : {}),
      ...(hasPrimaryCta && trimmedCtaHref ? { ctaHref: trimmedCtaHref } : {}),
      enabled,
      sortOrder: hero?.sortOrder ?? 0,
      status: "published" as const,
    };

    try {
      if (hero) {
        await adminPlatformService.updateHomepage(hero.id, payload);
      } else {
        await adminPlatformService.createHomepage(payload);
      }
      await onSaved();
      await publishStorefrontCustomization(queryClient);
      setMessage("Hero section published to the storefront.");
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="mb-6 p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/30 text-primary">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-black">Hero section</h2>
            <p className="mt-1 text-sm text-muted">Customize the storefront hero image, eyebrow, title, subtitle, and CTA buttons in English and Bangla.</p>
          </div>
        </div>
        <Checkbox label="Show hero section" checked={enabled} onCheckedChange={(value) => setEnabled(value === true)} />
      </div>

      <form className="mt-6 grid gap-6" onSubmit={submit}>
        {message ? <div role="status"><Notice>{message}</Notice></div> : null}
        {error ? <div role="alert"><Notice tone="error">{error}</Notice></div> : null}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
          <div className="grid gap-3">
            <span className="text-sm font-semibold text-foreground">Hero image</span>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button type="button" onClick={() => setMediaPickerOpen(true)} disabled={uploading || saving}>
                <Images className="size-4" />Select image from media
              </Button>
              <label className={`button-shape inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 border border-line bg-surface px-4 text-sm font-semibold text-foreground transition hover:border-primary/50 hover:bg-accent/15 ${uploading ? "pointer-events-none opacity-60" : ""}`}>
                <ImageUp className="size-4" aria-hidden="true" />
                {uploading ? "Uploading…" : "Upload new image"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  disabled={uploading || saving}
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void uploadHeroImage(file);
                  }}
                />
              </label>
              {selectedMediaId ? (
                <Button type="button" size="sm" variant="ghost" onClick={() => { setSelectedMediaId(""); setPickedMedia(undefined); }}>
                  <RotateCcw className="size-3.5" />Use default image
                </Button>
              ) : null}
            </div>
            <p className="text-xs text-muted">Recommended wide landscape image (16:9, e.g. 1600×900 WebP/PNG/JPG).</p>
          </div>
          <div className="overflow-hidden rounded-card border border-line bg-background">
            <div className="aspect-[16/9] w-full overflow-hidden">
              <img src={previewImageUrl} alt="Hero preview" className="size-full object-cover" />
            </div>
          </div>
        </div>

        <div className="grid gap-5 rounded-card border border-line p-4 lg:grid-cols-2">
          <fieldset className="grid content-start gap-3">
            <legend className="mb-1 text-sm font-black uppercase tracking-[.12em] text-primary">English</legend>
            <Input label="Eyebrow / kicker" value={enEyebrow} onChange={(event) => setEnEyebrow(event.target.value)} maxLength={120} placeholder="Everyday essentials" />
            <Input label="Hero title" value={enTitle} onChange={(event) => setEnTitle(event.target.value)} maxLength={240} required />
            <Textarea label="Subtitle / description" value={enDescription} onChange={(event) => setEnDescription(event.target.value)} rows={3} maxLength={3000} />
            <Input label="Primary CTA button text" value={enCta} onChange={(event) => setEnCta(event.target.value)} maxLength={80} placeholder="Shop now" />
          </fieldset>
          <fieldset className="grid content-start gap-3">
            <legend className="mb-1 text-sm font-black uppercase tracking-[.12em] text-primary">বাংলা</legend>
            <Input label="ছোট শিরোনাম (Eyebrow)" value={bnEyebrow} onChange={(event) => setBnEyebrow(event.target.value)} maxLength={120} />
            <Input label="মূল শিরোনাম (Hero title)" value={bnTitle} onChange={(event) => setBnTitle(event.target.value)} maxLength={240} required />
            <Textarea label="সাবটাইটেল / বিবরণ" value={bnDescription} onChange={(event) => setBnDescription(event.target.value)} rows={3} maxLength={3000} />
            <Input label="প্রাইমারি বাটনের লেখা (CTA)" value={bnCta} onChange={(event) => setBnCta(event.target.value)} maxLength={80} />
          </fieldset>
        </div>

        <div className="grid gap-4 rounded-card border border-line bg-background/50 p-4">
          <Input
            label="Primary CTA link (URL)"
            value={ctaHref}
            onChange={(event) => setCtaHref(event.target.value)}
            placeholder="/shop or https://example.com"
            hint="Use an internal path like /shop or /shop?minDiscountPercent=20, or an HTTPS URL."
          />
          <div className="border-t border-line pt-3">
            <Checkbox label="Show secondary link beside CTA button" checked={showSecondary} onCheckedChange={(value) => setShowSecondary(value === true)} />
            {showSecondary ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <Input label="Secondary link (English)" value={enSecondary} onChange={(event) => setEnSecondary(event.target.value)} placeholder="Explore categories" />
                <Input label="Secondary link (বাংলা)" value={bnSecondary} onChange={(event) => setBnSecondary(event.target.value)} placeholder="ক্যাটাগরি দেখুন" />
                <Input label="Secondary link URL" value={secondaryHref} onChange={(event) => setSecondaryHref(event.target.value)} placeholder="/#categories" />
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button type="submit" size="lg" disabled={saving || uploading}>
            <Save className="size-4" />
            {saving ? "Publishing hero…" : "Save & publish hero"}
          </Button>
        </div>
      </form>

      <MediaPickerModal
        open={mediaPickerOpen}
        onOpenChange={setMediaPickerOpen}
        selectedIds={selectedMediaId ? [selectedMediaId] : []}
        onSelect={([asset]) => {
          if (!asset) return;
          setSelectedMediaId(asset.id);
          setPickedMedia(asset);
          setMessage("");
          setError("");
        }}
        title="Select hero image"
        description="Choose a banner image from your media library for the homepage hero section."
      />
    </Card>
  );
}
