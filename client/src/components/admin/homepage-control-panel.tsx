import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Images,
  LayoutGrid,
  Megaphone,
  MessageSquareQuote,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router";

import { Notice } from "@/components/admin/admin-resource-pages";
import { HeroSectionEditor } from "@/components/admin/hero-section-editor";
import { MediaPickerModal } from "@/components/admin/media-picker-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/form-controls";
import { ConfirmationDialog, Modal } from "@/components/ui/overlays";
import { useToast } from "@/components/ui/toast";
import { homeContent } from "@/i18n/home-content";
import { cn } from "@/lib/cn";
import { publishStorefrontCustomization } from "@/lib/storefront-customization-cache";
import {
  adminPlatformService,
  type AdminCmsBlock,
  type AdminCmsItem,
  type AdminMedia,
  type HomepageWrite,
} from "@/services/admin-platform-service";
import { taxonomyService } from "@/services/taxonomy-service";
import { getErrorMessage } from "@/utils/get-error-message";

type SectionType = NonNullable<AdminCmsBlock["sectionType"]>;
type SelectionSource = NonNullable<AdminCmsBlock["selection"]>["source"];

interface BuiltInSectionSpec {
  key: string;
  label: string;
  sectionType: SectionType;
  defaultOrder: number;
  defaultEnTitle: string;
  defaultBnTitle: string;
  defaultEnEyebrow?: string;
  defaultBnEyebrow?: string;
  defaultEnDescription?: string;
  defaultBnDescription?: string;
  defaultSource?: SelectionSource;
  defaultVisible?: boolean;
}

const BUILT_IN_SECTIONS: BuiltInSectionSpec[] = [
  {
    key: "hero",
    label: "Hero Carousel",
    sectionType: "hero",
    defaultOrder: 0,
    defaultEnTitle: "Hero carousel slider",
    defaultBnTitle: "হিরো ক্যারোসেল স্লাইডার",
    defaultVisible: true,
  },
  {
    key: "categories",
    label: "Categories Grid",
    sectionType: "category-section",
    defaultOrder: 10,
    defaultEnTitle: homeContent.en.categories[1],
    defaultBnTitle: homeContent.bn.categories[1],
    defaultEnEyebrow: homeContent.en.categories[0],
    defaultBnEyebrow: homeContent.bn.categories[0],
    defaultVisible: true,
  },
  {
    key: "featured",
    label: "Featured Products",
    sectionType: "product-section",
    defaultOrder: 20,
    defaultEnTitle: homeContent.en.featured[1],
    defaultBnTitle: homeContent.bn.featured[1],
    defaultEnEyebrow: homeContent.en.featured[0],
    defaultBnEyebrow: homeContent.bn.featured[0],
    defaultSource: "featured",
    defaultVisible: true,
  },
  {
    key: "promotion",
    label: "Deal Spotlight",
    sectionType: "promotion",
    defaultOrder: 30,
    defaultEnTitle: homeContent.en.deal[1],
    defaultBnTitle: homeContent.bn.deal[1],
    defaultEnEyebrow: homeContent.en.deal[0],
    defaultBnEyebrow: homeContent.bn.deal[0],
    defaultVisible: true,
  },
  {
    key: "new-arrivals",
    label: "New Arrivals",
    sectionType: "product-section",
    defaultOrder: 40,
    defaultEnTitle: homeContent.en.arrivals[1],
    defaultBnTitle: homeContent.bn.arrivals[1],
    defaultEnEyebrow: homeContent.en.arrivals[0],
    defaultBnEyebrow: homeContent.bn.arrivals[0],
    defaultSource: "new-arrival",
    defaultVisible: true,
  },
  {
    key: "why",
    label: "Why Choose Us",
    sectionType: "trust",
    defaultOrder: 50,
    defaultEnTitle: homeContent.en.why[1],
    defaultBnTitle: homeContent.bn.why[1],
    defaultEnEyebrow: homeContent.en.why[0],
    defaultBnEyebrow: homeContent.bn.why[0],
    defaultVisible: true,
  },
  {
    key: "all-products",
    label: "All Products",
    sectionType: "product-section",
    defaultOrder: 60,
    defaultEnTitle: "All products",
    defaultBnTitle: "সব পণ্য",
    defaultVisible: false,
  },
  {
    key: "best-sellers",
    label: "Best Sellers",
    sectionType: "product-section",
    defaultOrder: 70,
    defaultEnTitle: homeContent.en.best[1],
    defaultBnTitle: homeContent.bn.best[1],
    defaultEnEyebrow: homeContent.en.best[0],
    defaultBnEyebrow: homeContent.bn.best[0],
    defaultSource: "bestseller",
    defaultVisible: false,
  },
  {
    key: "trending",
    label: "Trending Products",
    sectionType: "product-section",
    defaultOrder: 80,
    defaultEnTitle: homeContent.en.trending[1],
    defaultBnTitle: homeContent.bn.trending[1],
    defaultEnEyebrow: homeContent.en.trending[0],
    defaultBnEyebrow: homeContent.bn.trending[0],
    defaultSource: "trending",
    defaultVisible: false,
  },
  {
    key: "flash-deals",
    label: "Flash Deals",
    sectionType: "product-section",
    defaultOrder: 90,
    defaultEnTitle: homeContent.en.flash[1],
    defaultBnTitle: homeContent.bn.flash[1],
    defaultEnEyebrow: homeContent.en.flash[0],
    defaultBnEyebrow: homeContent.bn.flash[0],
    defaultSource: "flash",
    defaultVisible: false,
  },
  {
    key: "brands",
    label: "Featured Brands",
    sectionType: "brand-section",
    defaultOrder: 100,
    defaultEnTitle: homeContent.en.brands[1],
    defaultBnTitle: homeContent.bn.brands[1],
    defaultEnEyebrow: homeContent.en.brands[0],
    defaultBnEyebrow: homeContent.bn.brands[0],
    defaultVisible: false,
  },
  {
    key: "accessories",
    label: "Accessories",
    sectionType: "product-section",
    defaultOrder: 110,
    defaultEnTitle: homeContent.en.accessories[1],
    defaultBnTitle: homeContent.bn.accessories[1],
    defaultEnEyebrow: homeContent.en.accessories[0],
    defaultBnEyebrow: homeContent.bn.accessories[0],
    defaultSource: "accessories",
    defaultVisible: false,
  },
  {
    key: "testimonials",
    label: "Testimonials",
    sectionType: "testimonials",
    defaultOrder: 120,
    defaultEnTitle: homeContent.en.testimonials[1],
    defaultBnTitle: homeContent.bn.testimonials[1],
    defaultEnEyebrow: homeContent.en.testimonials[0],
    defaultBnEyebrow: homeContent.bn.testimonials[0],
    defaultVisible: false,
  },
];

const BUILT_IN_KEYS = new Set(BUILT_IN_SECTIONS.map((item) => item.key));

interface UnifiedHomepageSection {
  key: string;
  label: string;
  title: string;
  sectionType: SectionType;
  sortOrder: number;
  visible: boolean;
  builtIn: boolean;
  spec?: BuiltInSectionSpec;
  block?: AdminCmsBlock;
}

const SECTION_TYPE_META: Record<SectionType, { label: string; icon: typeof Sparkles }> = {
  hero: { label: "Hero", icon: Sparkles },
  "product-section": { label: "Products", icon: ShoppingBag },
  "category-section": { label: "Categories", icon: LayoutGrid },
  "brand-section": { label: "Brands", icon: Award },
  banner: { label: "Banner", icon: Megaphone },
  promotion: { label: "Promo", icon: Megaphone },
  cta: { label: "CTA", icon: Megaphone },
  trust: { label: "Highlights", icon: ShieldCheck },
  testimonials: { label: "Reviews", icon: MessageSquareQuote },
  newsletter: { label: "Newsletter", icon: Megaphone },
};

const CREATE_TYPE_OPTIONS: Array<{ type: SectionType; label: string }> = [
  { type: "product-section", label: "Product rail" },
  { type: "banner", label: "Promo banner" },
  { type: "cta", label: "Call to action" },
  { type: "trust", label: "Highlights" },
  { type: "testimonials", label: "Testimonials" },
  { type: "category-section", label: "Categories" },
  { type: "brand-section", label: "Brands" },
];

const emptyCmsItem = (index: number): AdminCmsItem => ({
  key: `item-${index + 1}`,
  icon: "check",
  en: { title: "" },
  bn: { title: "" },
});

function slugifyKey(title: string, existingKeys: Set<string>) {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "custom-section";
  if (!existingKeys.has(base)) return base;
  let counter = 2;
  while (existingKeys.has(`${base}-${counter}`)) counter += 1;
  return `${base}-${counter}`;
}

function buildPayloadFromSpec(spec: BuiltInSectionSpec, overrides: Partial<HomepageWrite> = {}): HomepageWrite {
  return {
    kind: "homepage-section",
    placement: "homepage",
    sectionKey: spec.key,
    sectionType: spec.sectionType,
    translations: {
      en: {
        title: spec.defaultEnTitle,
        ...(spec.defaultEnEyebrow ? { eyebrow: spec.defaultEnEyebrow } : {}),
        ...(spec.defaultEnDescription ? { description: spec.defaultEnDescription } : {}),
      },
      bn: {
        title: spec.defaultBnTitle,
        ...(spec.defaultBnEyebrow ? { eyebrow: spec.defaultBnEyebrow } : {}),
        ...(spec.defaultBnDescription ? { description: spec.defaultBnDescription } : {}),
      },
    },
    items: [],
    ...(spec.defaultSource ? { selection: { source: spec.defaultSource, products: [] } } : {}),
    enabled: spec.defaultVisible ?? true,
    sortOrder: spec.defaultOrder,
    status: "published",
    ...overrides,
  };
}

function SectionFormModal({
  open,
  onOpenChange,
  editingSection,
  existingKeys,
  nextSortOrder,
  media,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingSection?: UnifiedHomepageSection | undefined;
  existingKeys: Set<string>;
  nextSortOrder: number;
  media: AdminMedia[];
  onSaved: (notice: string) => Promise<void>;
}) {
  const block = editingSection?.block;
  const spec = editingSection?.spec;
  const isEditing = Boolean(editingSection);
  const categories = useQuery({ queryKey: ["admin", "taxonomy", "categories"], queryFn: taxonomyService.categories, enabled: open });
  const brands = useQuery({ queryKey: ["admin", "taxonomy", "brands"], queryFn: taxonomyService.brands, enabled: open });

  const [sectionType, setSectionType] = useState<SectionType>(block?.sectionType ?? spec?.sectionType ?? "product-section");
  const [source, setSource] = useState<SelectionSource>(block?.selection?.source ?? spec?.defaultSource ?? "featured");
  const [selectedCategory, setSelectedCategory] = useState(block?.selection?.category ?? "");
  const [selectedBrand, setSelectedBrand] = useState(block?.selection?.brand ?? "");
  const [enTitle, setEnTitle] = useState(block?.translations?.en.title ?? spec?.defaultEnTitle ?? "");
  const [bnTitle, setBnTitle] = useState(block?.translations?.bn.title ?? spec?.defaultBnTitle ?? "");
  const [enEyebrow, setEnEyebrow] = useState(block?.translations?.en.eyebrow ?? spec?.defaultEnEyebrow ?? "");
  const [bnEyebrow, setBnEyebrow] = useState(block?.translations?.bn.eyebrow ?? spec?.defaultBnEyebrow ?? "");
  const [enDescription, setEnDescription] = useState(block?.translations?.en.description ?? spec?.defaultEnDescription ?? "");
  const [bnDescription, setBnDescription] = useState(block?.translations?.bn.description ?? spec?.defaultBnDescription ?? "");
  const [enCta, setEnCta] = useState(block?.translations?.en.ctaLabel ?? "");
  const [bnCta, setBnCta] = useState(block?.translations?.bn.ctaLabel ?? "");
  const [ctaHref, setCtaHref] = useState(block?.ctaHref ?? "");
  const [selectedMediaId, setSelectedMediaId] = useState(block?.media ?? "");
  const [pickedMedia, setPickedMedia] = useState<AdminMedia>();
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [items, setItems] = useState<AdminCmsItem[]>(block?.items ?? []);
  const [enabled, setEnabled] = useState(editingSection ? editingSection.visible : true);
  const [showBangla, setShowBangla] = useState(Boolean(block?.translations?.bn.title));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const updateItem = (index: number, locale: "en" | "bn", field: "title" | "description" | "eyebrow", value: string) =>
    setItems((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, [locale]: { ...entry[locale], [field]: value } } : entry));

  const selectedAsset = pickedMedia?.id === selectedMediaId ? pickedMedia : media.find((asset) => asset.id === selectedMediaId);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    const cleanEnTitle = enTitle.trim();
    const cleanBnTitle = bnTitle.trim() || cleanEnTitle;
    if (!cleanEnTitle) {
      setError("Enter a section title.");
      return;
    }
    const cleanHref = ctaHref.trim();
    const cleanEnCta = enCta.trim();
    const cleanBnCta = bnCta.trim() || cleanEnCta;
    if (Boolean(cleanEnCta) !== Boolean(cleanHref)) {
      setError("Add both a button label and button link, or leave both empty.");
      return;
    }
    if (sectionType === "product-section" && source === "category" && !selectedCategory) {
      setError("Choose a category for this product section.");
      return;
    }
    if (sectionType === "product-section" && source === "brand" && !selectedBrand) {
      setError("Choose a brand for this product section.");
      return;
    }

    const sectionKey = editingSection?.key ?? slugifyKey(cleanEnTitle, existingKeys);
    const keepUnfilteredAllProducts = sectionKey === "all-products" && !block?.selection?.source;

    const input: HomepageWrite = {
      kind: "homepage-section",
      placement: "homepage",
      sectionKey,
      sectionType,
      translations: {
        en: {
          title: cleanEnTitle,
          ...(enEyebrow.trim() ? { eyebrow: enEyebrow.trim() } : {}),
          ...(enDescription.trim() ? { description: enDescription.trim() } : {}),
          ...(cleanEnCta ? { ctaLabel: cleanEnCta } : {}),
        },
        bn: {
          title: cleanBnTitle,
          ...(bnEyebrow.trim() ? { eyebrow: bnEyebrow.trim() } : {}),
          ...(bnDescription.trim() ? { description: bnDescription.trim() } : {}),
          ...(cleanBnCta ? { ctaLabel: cleanBnCta } : {}),
        },
      },
      items: items
        .map((entry) => ({
          ...entry,
          en: { ...entry.en, title: entry.en.title.trim() },
          bn: { ...entry.bn, title: entry.bn.title.trim() || entry.en.title.trim() },
        }))
        .filter((entry) => entry.en.title),
      ...(selectedMediaId ? { media: selectedMediaId } : block?.media ? { media: null } : {}),
      ...(cleanHref ? { ctaHref: cleanHref } : {}),
      ...(sectionType === "product-section" && !keepUnfilteredAllProducts
        ? {
            selection: {
              source,
              ...(source === "category" && selectedCategory ? { category: selectedCategory } : {}),
              ...(source === "brand" && selectedBrand ? { brand: selectedBrand } : {}),
              products: block?.selection?.products ?? [],
            },
          }
        : {}),
      enabled,
      sortOrder: editingSection ? editingSection.sortOrder : nextSortOrder,
      status: "published",
    };

    setSaving(true);
    try {
      if (block) {
        await adminPlatformService.updateHomepage(block.id, input);
      } else {
        await adminPlatformService.createHomepage(input);
      }
      await onSaved(isEditing ? "Section updated." : "Section added to homepage.");
      onOpenChange(false);
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal
        open={open}
        onOpenChange={onOpenChange}
        title={isEditing ? `Edit ${editingSection?.label ?? "section"}` : "Add homepage section"}
      >
        <form className="grid gap-4" onSubmit={submit}>
          {error ? <Notice tone="error">{error}</Notice> : null}

          {!isEditing ? (
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[.08em] text-muted">Section type</p>
              <div className="grid grid-cols-1 gap-2 min-[340px]:grid-cols-2 sm:grid-cols-3">
                {CREATE_TYPE_OPTIONS.map(({ type, label }) => {
                  const Icon = SECTION_TYPE_META[type].icon;
                  const active = sectionType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setSectionType(type)}
                      className={cn(
                        "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition",
                        active ? "border-primary bg-primary/10 text-foreground" : "border-line bg-background/60 text-muted hover:text-foreground",
                      )}
                    >
                      <Icon className={cn("size-4 shrink-0", active && "text-primary")} />
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <Input
            label="Title"
            value={enTitle}
            onChange={(event) => setEnTitle(event.target.value)}
            placeholder="e.g. Summer Deals"
            required
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Small label (optional)"
              value={enEyebrow}
              onChange={(event) => setEnEyebrow(event.target.value)}
              placeholder="e.g. Limited time"
            />
            {sectionType === "product-section" && editingSection?.key !== "all-products" ? (
              <Select label="Products to show" value={source} onChange={(event) => setSource(event.target.value as SelectionSource)}>
                <option value="featured">Featured products</option>
                <option value="new-arrival">New arrivals</option>
                <option value="bestseller">Best sellers</option>
                <option value="trending">Trending</option>
                <option value="flash">Flash deals</option>
                <option value="accessories">Accessories</option>
                <option value="category">Specific category</option>
                <option value="brand">Specific brand</option>
              </Select>
            ) : (
              <div className="grid content-end">
                <button
                  type="button"
                  onClick={() => setEnabled((current) => !current)}
                  className={cn(
                    "flex h-11 items-center justify-between rounded-control border px-3 text-sm font-semibold transition",
                    enabled ? "border-success/40 bg-success/10 text-foreground" : "border-line bg-background/60 text-muted",
                  )}
                >
                  <span>{enabled ? "Visible on homepage" : "Hidden"}</span>
                  {enabled ? <Eye className="size-4 text-success" /> : <EyeOff className="size-4" />}
                </button>
              </div>
            )}
          </div>

          {sectionType === "product-section" && source === "category" ? (
            <Select label="Choose category" value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)}>
              <option value="">Select a category…</option>
              {categories.data?.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </Select>
          ) : null}

          {sectionType === "product-section" && source === "brand" ? (
            <Select label="Choose brand" value={selectedBrand} onChange={(event) => setSelectedBrand(event.target.value)}>
              <option value="">Select a brand…</option>
              {brands.data?.map((brand) => (
                <option key={brand.id} value={brand.id}>{brand.name}</option>
              ))}
            </Select>
          ) : null}

          <Textarea
            label="Description (optional)"
            value={enDescription}
            onChange={(event) => setEnDescription(event.target.value)}
            placeholder="Short subtitle shown under the heading…"
          />

          {sectionType === "banner" || sectionType === "promotion" || sectionType === "cta" ? (
            <div className="grid gap-3 rounded-xl border border-line bg-background/50 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-[.08em] text-muted">Background image</span>
                <div className="flex items-center gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => setMediaPickerOpen(true)}>
                    <Images className="size-3.5" />Pick image
                  </Button>
                  {selectedMediaId ? (
                    <Button type="button" size="sm" variant="ghost" onClick={() => { setSelectedMediaId(""); setPickedMedia(undefined); }}>Remove</Button>
                  ) : null}
                </div>
              </div>
              {selectedAsset?.publicUrl ? (
                <img src={selectedAsset.publicUrl} alt="" className="h-24 w-full rounded-lg object-cover" />
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label="Button label" value={enCta} onChange={(event) => setEnCta(event.target.value)} placeholder="e.g. Shop now" />
                <Input label="Button link" value={ctaHref} onChange={(event) => setCtaHref(event.target.value)} placeholder="/shop" />
              </div>
            </div>
          ) : null}

          {sectionType === "testimonials" || sectionType === "trust" ? (
            <div className="grid gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-[.08em] text-muted">Cards</span>
                <Button type="button" variant="outline" size="sm" disabled={items.length >= 12} onClick={() => setItems((current) => [...current, emptyCmsItem(current.length)])}>
                  <Plus className="size-3.5" />Add card
                </Button>
              </div>
              {items.map((entry, index) => (
                <div key={`${entry.key}-${index}`} className="grid gap-2.5 rounded-xl border border-line bg-background/50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-muted">Card {index + 1}</span>
                    <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-muted hover:text-error" onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input label="Title" value={entry.en.title} onChange={(event) => updateItem(index, "en", "title", event.target.value)} />
                    <Input label="Subtext / Author" value={entry.en.eyebrow ?? ""} onChange={(event) => updateItem(index, "en", "eyebrow", event.target.value)} />
                  </div>
                  <Textarea label="Body" value={entry.en.description ?? ""} onChange={(event) => updateItem(index, "en", "description", event.target.value)} />
                </div>
              ))}
            </div>
          ) : null}

          <div>
            <button
              type="button"
              onClick={() => setShowBangla((current) => !current)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-foreground"
            >
              <ChevronDown className={cn("size-3.5 transition-transform", showBangla && "rotate-180")} />
              Bangla translation (optional)
            </button>
            {showBangla ? (
              <div className="mt-3 grid gap-3 rounded-xl border border-line bg-background/50 p-3.5 sm:grid-cols-2">
                <Input label="বাংলা শিরোনাম" value={bnTitle} onChange={(event) => setBnTitle(event.target.value)} placeholder="Defaults to English title" />
                <Input label="ছোট শিরোনাম" value={bnEyebrow} onChange={(event) => setBnEyebrow(event.target.value)} />
                <Textarea className="sm:col-span-2" label="বিবরণ" value={bnDescription} onChange={(event) => setBnDescription(event.target.value)} />
                {enCta ? <Input className="sm:col-span-2" label="বাটনের লেখা" value={bnCta} onChange={(event) => setBnCta(event.target.value)} /> : null}
              </div>
            ) : null}
          </div>

          <Button type="submit" disabled={saving}>
            <Save className="size-4" />
            {saving ? "Saving…" : isEditing ? "Save changes" : "Add section"}
          </Button>
        </form>
      </Modal>
      <MediaPickerModal
        open={mediaPickerOpen}
        onOpenChange={setMediaPickerOpen}
        selectedIds={selectedMediaId ? [selectedMediaId] : []}
        onSelect={([asset]) => { if (!asset) return; setSelectedMediaId(asset.id); setPickedMedia(asset); }}
        title="Select section image"
        description="Choose an image from your media library."
      />
    </>
  );
}

export function HomepageControlPanel() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<UnifiedHomepageSection>();
  const [busyKey, setBusyKey] = useState<string>();
  const [heroExpanded, setHeroExpanded] = useState(false);

  const result = useQuery({ queryKey: ["admin-platform", "homepage"], queryFn: () => adminPlatformService.homepage({ limit: 100 }) });
  const media = useQuery({ queryKey: ["admin-platform", "media", "cms"], queryFn: () => adminPlatformService.media({ limit: 100, status: "ready" }) });

  const homepageItems = useMemo(() => result.data?.items ?? [], [result.data?.items]);
  const heroBlock = useMemo(() => homepageItems.find((item) => item.sectionKey === "hero" || item.sectionType === "hero"), [homepageItems]);

  const sections = useMemo<UnifiedHomepageSection[]>(() => {
    const byKey = new Map<string, AdminCmsBlock>();
    for (const block of homepageItems) {
      if (block.sectionKey) byKey.set(block.sectionKey, block);
    }

    const list: UnifiedHomepageSection[] = BUILT_IN_SECTIONS.map((spec) => {
      const block = byKey.get(spec.key);
      const isPublished = block?.status === "published";
      const visible = block
        ? (isPublished ? block.enabled : (spec.defaultVisible ?? true))
        : (spec.defaultVisible ?? true);
      return {
        key: spec.key,
        label: spec.label,
        title: block?.translations?.en.title ?? spec.defaultEnTitle,
        sectionType: block?.sectionType ?? spec.sectionType,
        sortOrder: block?.sortOrder ?? spec.defaultOrder,
        visible,
        builtIn: true,
        spec,
        ...(block ? { block } : {}),
      };
    });

    for (const block of homepageItems) {
      const key = block.sectionKey;
      if (!key || BUILT_IN_KEYS.has(key) || key === "trust" || block.sectionType === "newsletter") continue;
      list.push({
        key,
        label: block.translations?.en.title ?? block.title ?? key,
        title: block.translations?.en.title ?? block.title ?? "Untitled section",
        sectionType: block.sectionType ?? "banner",
        sortOrder: block.sortOrder,
        visible: block.status === "published" && block.enabled,
        builtIn: false,
        block,
      });
    }

    return list.sort((a, b) => a.sortOrder - b.sortOrder);
  }, [homepageItems]);

  const existingKeys = useMemo(() => new Set(sections.map((section) => section.key)), [sections]);
  const nextSortOrder = useMemo(() => (sections.length ? Math.max(...sections.map((section) => section.sortOrder)) + 10 : 10), [sections]);
  const visibleCount = sections.filter((section) => section.visible).length;
  const hiddenCount = sections.length - visibleCount;

  const refreshAll = async (notice?: string) => {
    await result.refetch();
    await publishStorefrontCustomization(queryClient);
    if (notice) toast(notice, "success");
  };

  async function ensureBlock(section: UnifiedHomepageSection, overrides: Partial<HomepageWrite> = {}) {
    if (section.block) {
      return adminPlatformService.updateHomepage(section.block.id, overrides);
    }
    if (!section.spec) throw new Error("Section definition not found.");
    return adminPlatformService.createHomepage(buildPayloadFromSpec(section.spec, overrides));
  }

  async function toggleVisibility(section: UnifiedHomepageSection) {
    setBusyKey(section.key);
    try {
      const nextVisible = !section.visible;
      await ensureBlock(section, { enabled: nextVisible, status: "published" });
      await refreshAll(`${section.label} ${nextVisible ? "shown" : "hidden"}.`);
    } catch (reason) {
      toast(getErrorMessage(reason), "error");
    } finally {
      setBusyKey(undefined);
    }
  }

  async function setAllVisibility(nextVisible: boolean) {
    setBusyKey("__all__");
    try {
      const targets = sections.filter((section) => section.visible !== nextVisible && (nextVisible ? section.key !== "testimonials" || Boolean(section.block?.items.length) : true));
      for (const section of targets) {
        await ensureBlock(section, { enabled: nextVisible, status: "published" });
      }
      await refreshAll(nextVisible ? "All sections shown." : "All sections hidden.");
    } catch (reason) {
      toast(getErrorMessage(reason), "error");
    } finally {
      setBusyKey(undefined);
    }
  }

  async function moveSection(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= sections.length) return;
    const reordered = [...sections];
    [reordered[index], reordered[targetIndex]] = [reordered[targetIndex]!, reordered[index]!];
    setBusyKey(sections[index]!.key);
    try {
      const updates = reordered
        .map((section, idx) => ({ section, nextOrder: idx * 10 }))
        .filter(({ section, nextOrder }) => section.sortOrder !== nextOrder || !section.block);
      await Promise.all(
        updates.map(({ section, nextOrder }) =>
          ensureBlock(section, { sortOrder: nextOrder, status: "published" }),
        ),
      );
      await refreshAll("Homepage order updated.");
    } catch (reason) {
      toast(getErrorMessage(reason), "error");
    } finally {
      setBusyKey(undefined);
    }
  }

  async function removeSection(section: UnifiedHomepageSection) {
    if (!section.block) return;
    setBusyKey(section.key);
    try {
      await adminPlatformService.deleteHomepage(section.block.id);
      await refreshAll("Section removed.");
    } catch (reason) {
      toast(getErrorMessage(reason), "error");
    } finally {
      setBusyKey(undefined);
    }
  }

  return (
    <div className="grid gap-6">
      {/* Top Control Bar */}
      <Card className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge tone="success">{visibleCount} visible</Badge>
          <Badge tone="neutral">{hiddenCount} hidden</Badge>
          <span className="text-xs text-muted">{sections.length} total sections</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="ghost" disabled={busyKey !== undefined || visibleCount === sections.length} onClick={() => void setAllVisibility(true)}>
            <Eye className="size-4" />Show all
          </Button>
          <Button type="button" size="sm" variant="ghost" disabled={busyKey !== undefined || visibleCount === 0} onClick={() => void setAllVisibility(false)}>
            <EyeOff className="size-4" />Hide all
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/" target="_blank" rel="noreferrer"><Eye className="size-4" />Preview</Link>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setEditingSection(undefined);
              setModalOpen(true);
            }}
          >
            <Plus className="size-4" />Add section
          </Button>
        </div>
      </Card>

      {/* Collapsible Hero Studio */}
      {!result.isPending && !result.isError ? (
        <Card className="overflow-hidden">
          <button
            type="button"
            onClick={() => setHeroExpanded((current) => !current)}
            aria-expanded={heroExpanded}
            className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-background/60"
          >
            <span className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-xl bg-accent/25 text-primary"><Sparkles className="size-4" /></span>
              <span>
                <span className="block font-bold text-foreground">Hero carousel slider</span>
                <span className="block text-xs text-muted">Add, reorder, or edit hero slides &amp; photos</span>
              </span>
            </span>
            <ChevronDown className={cn("size-4 text-muted transition-transform", heroExpanded && "rotate-180")} />
          </button>
          {heroExpanded ? (
            <div className="border-t border-line p-4 sm:p-5">
              <HeroSectionEditor key={heroBlock?.id ?? "new-hero"} hero={heroBlock} media={media.data?.items ?? []} onSaved={() => result.refetch()} />
            </div>
          ) : null}
        </Card>
      ) : null}

      {/* Master Section List */}
      {result.isError ? (
        <Notice tone="error">{getErrorMessage(result.error)}</Notice>
      ) : (
        <div className="grid gap-2.5">
          {sections.map((section, index) => {
            const meta = SECTION_TYPE_META[section.sectionType] ?? SECTION_TYPE_META.banner;
            const Icon = meta.icon;
            const isBusy = busyKey === section.key || busyKey === "__all__";
            return (
              <Card
                key={section.key}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-3 p-3.5 transition sm:px-4",
                  !section.visible && "opacity-65",
                )}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex flex-col">
                    <button
                      type="button"
                      aria-label={`Move ${section.label} up`}
                      disabled={index === 0 || isBusy}
                      onClick={() => void moveSection(index, -1)}
                      className="grid size-6 place-items-center rounded text-muted transition hover:bg-background hover:text-foreground disabled:opacity-30"
                    >
                      <ChevronUp className="size-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${section.label} down`}
                      disabled={index === sections.length - 1 || isBusy}
                      onClick={() => void moveSection(index, 1)}
                      className="grid size-6 place-items-center rounded text-muted transition hover:bg-background hover:text-foreground disabled:opacity-30"
                    >
                      <ChevronDown className="size-4" />
                    </button>
                  </div>

                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", section.visible ? "bg-accent/25 text-primary" : "bg-background text-muted")}>
                    <Icon className="size-4" />
                  </span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-bold text-foreground">{section.title}</span>
                      <span className="rounded-full bg-background px-2 py-0.5 text-[11px] font-semibold text-muted">{meta.label}</span>
                      {!section.builtIn ? (
                        <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-semibold text-primary">Custom</span>
                      ) : null}
                    </div>
                    <p className="truncate text-xs text-muted">
                      {section.builtIn ? section.label : section.key}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Show / Hide Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={section.visible}
                    aria-label={section.visible ? `Hide ${section.label}` : `Show ${section.label}`}
                    disabled={isBusy}
                    onClick={() => void toggleVisibility(section)}
                    className={cn(
                      "inline-flex h-9 items-center gap-2 rounded-full border px-3 text-xs font-bold transition disabled:opacity-50",
                      section.visible
                        ? "border-success/40 bg-success/12 text-success hover:bg-success/20"
                        : "border-line bg-background text-muted hover:text-foreground",
                    )}
                  >
                    {section.visible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                    {section.visible ? "Visible" : "Hidden"}
                  </button>

                  {/* Edit button */}
                  {section.key === "hero" ? (
                    <Button type="button" size="sm" variant="outline" onClick={() => setHeroExpanded(true)}>
                      <Pencil className="size-3.5" />Edit
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingSection(section);
                        setModalOpen(true);
                      }}
                    >
                      <Pencil className="size-3.5" />Edit
                    </Button>
                  )}

                  {/* Delete for custom sections */}
                  {!section.builtIn ? (
                    <ConfirmationDialog
                      trigger={
                        <Button type="button" size="sm" variant="ghost" className="px-2 text-muted hover:text-error" aria-label={`Delete ${section.label}`}>
                          <Trash2 className="size-4" />
                        </Button>
                      }
                      title={`Delete "${section.title}"?`}
                      description="This removes this custom section from the homepage."
                      confirmLabel="Delete"
                      onConfirm={() => void removeSection(section)}
                    />
                  ) : null}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {modalOpen ? (
        <SectionFormModal
          key={editingSection?.key ?? "new-section"}
          open={modalOpen}
          onOpenChange={setModalOpen}
          editingSection={editingSection}
          existingKeys={existingKeys}
          nextSortOrder={nextSortOrder}
          media={media.data?.items ?? []}
          onSaved={refreshAll}
        />
      ) : null}
    </div>
  );
}
