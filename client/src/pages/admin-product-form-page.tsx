import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ChevronDown,
  Flame,
  ImagePlus,
  Images,
  ImageUp,
  Layers,
  ListChecks,
  Package,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useFieldArray, useForm, useWatch, type Control, type FieldErrors, type FieldPath, type UseFormRegister } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router";

import { MediaPickerModal } from "@/components/admin/media-picker-modal";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { refreshCatalog } from "@/lib/catalog-cache";
import { cn } from "@/lib/cn";
import { motionPresets, motionTransition } from "@/motion/presets";
import { adminPlatformService, type AdminMedia } from "@/services/admin-platform-service";
import { adminProductService, type AdminProductRecord, type ProductPayload } from "@/services/admin-product-service";
import { taxonomyService } from "@/services/taxonomy-service";
import { getErrorMessage } from "@/utils/get-error-message";
import { adminProductFormSchema, toProductPayload, type AdminProductFormValues } from "./admin-product-form-schema";

const emptyValues: AdminProductFormValues = {
  name: "", brand: "", category: "", subcategory: "", shortDescription: "", fullDescription: "",
  specifications: [], featuresText: "", warrantyMonths: 0, warrantyTerms: "", images: [], basePrice: "", salePrice: "", costPrice: "", stock: 0, weightGrams: "",
  status: "draft", featured: false, bestseller: false, newArrival: false, tagsText: "", seoTitle: "", seoDescription: "", variants: [],
};

function toFormValues(product: AdminProductRecord): AdminProductFormValues {
  return {
    name: product.name,
    brand: product.brand ?? "",
    category: product.category ?? "",
    subcategory: product.subcategory ?? "",
    shortDescription: product.shortDescription ?? "",
    fullDescription: product.fullDescription ?? "",
    specifications: product.specifications.map(({ name, value }) => ({ name, value })),
    featuresText: product.features.join("\n"),
    warrantyMonths: product.warranty?.durationMonths ?? 0,
    warrantyTerms: product.warranty?.terms ?? "",
    images: product.images.map(({ asset, alt }) => ({ asset, alt: alt ?? "" })),
    basePrice: product.basePrice / 100,
    salePrice: product.salePrice == null ? "" : product.salePrice / 100,
    costPrice: product.costPrice / 100,
    stock: product.stock,
    weightGrams: product.weightGrams ?? "",
    status: product.status,
    featured: product.featured,
    bestseller: product.bestseller,
    newArrival: product.newArrival,
    tagsText: product.tags.join(", "),
    seoTitle: product.seo?.title ?? "",
    seoDescription: product.seo?.description ?? "",
    variants: product.variants.map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      attributes: variant.attributes.length ? variant.attributes.map(({ name, value }) => ({ name, value })) : [{ name: "", value: "" }],
      imageAssetIdsText: variant.images.map(({ asset }) => asset).join("\n"),
      price: variant.price / 100,
      salePrice: variant.salePrice === undefined ? "" : variant.salePrice / 100,
      costPrice: variant.costPrice / 100,
      stock: variant.stock,
      weightGrams: variant.weightGrams ?? "",
      lengthCm: variant.dimensions?.lengthCm ?? "",
      widthCm: variant.dimensions?.widthCm ?? "",
      heightCm: variant.dimensions?.heightCm ?? "",
      status: variant.status,
    })),
  };
}

function CollapsibleCard({
  icon,
  title,
  badge,
  open,
  onToggle,
  children,
}: {
  icon: ReactNode;
  title: string;
  badge?: string | undefined;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-background/60 sm:px-6"
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent/25 text-primary">{icon}</span>
          <span className="font-semibold text-foreground">{title}</span>
          {badge ? (
            <span className="rounded-full bg-primary/12 px-2.5 py-0.5 text-xs font-semibold text-primary">{badge}</span>
          ) : null}
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted transition-transform", open && "rotate-180")} />
      </button>
      {open ? <div className="border-t border-line px-5 py-5 sm:px-6">{children}</div> : null}
    </Card>
  );
}

function VariantAttributesTable({
  control,
  register,
  variantIndex,
  errors,
}: {
  control: Control<AdminProductFormValues>;
  register: UseFormRegister<AdminProductFormValues>;
  variantIndex: number;
  errors: FieldErrors<AdminProductFormValues>;
}) {
  const attributes = useFieldArray({ control, name: `variants.${variantIndex}.attributes` });
  const variantAttrErrors = errors.variants?.[variantIndex]?.attributes;
  const listError = variantAttrErrors && !Array.isArray(variantAttrErrors) ? variantAttrErrors.message : undefined;

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-[.08em] text-muted">Options</span>
        <Button type="button" size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={() => attributes.append({ name: "", value: "" })}>
          <Plus className="size-3.5" />Add option
        </Button>
      </div>
      <div className="grid gap-2">
        {attributes.fields.map((row, rowIndex) => {
          const rowError = Array.isArray(variantAttrErrors) ? variantAttrErrors[rowIndex] : undefined;
          return (
            <div key={row.id} className="grid grid-cols-[1fr_1fr_auto] items-start gap-2">
              <div>
                <input
                  aria-label={`Variant ${variantIndex + 1} attribute ${rowIndex + 1} name`}
                  placeholder="Color / Storage"
                  className="theme-control h-10 w-full min-w-0 px-3 text-sm"
                  {...register(`variants.${variantIndex}.attributes.${rowIndex}.name`)}
                />
                {rowError?.name?.message ? <p className="mt-1 text-xs text-error">{rowError.name.message}</p> : null}
              </div>
              <div>
                <input
                  aria-label={`Variant ${variantIndex + 1} attribute ${rowIndex + 1} value`}
                  placeholder="Black / 256GB"
                  className="theme-control h-10 w-full min-w-0 px-3 text-sm"
                  {...register(`variants.${variantIndex}.attributes.${rowIndex}.value`)}
                />
                {rowError?.value?.message ? <p className="mt-1 text-xs text-error">{rowError.value.message}</p> : null}
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="size-10 px-0 text-muted hover:text-error"
                aria-label={`Remove attribute ${rowIndex + 1}`}
                onClick={() => attributes.remove(rowIndex)}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          );
        })}
      </div>
      {listError ? <p className="text-xs text-error" role="alert">{listError}</p> : null}
    </div>
  );
}

const statusOptions: Array<{ value: AdminProductFormValues["status"]; label: string; dot: string }> = [
  { value: "active", label: "Active", dot: "bg-success" },
  { value: "draft", label: "Draft", dot: "bg-warning" },
  { value: "disabled", label: "Hidden", dot: "bg-muted" },
  { value: "archived", label: "Archived", dot: "bg-line" },
];

function formatBdt(amount: number) {
  return `৳${Math.round(amount).toLocaleString("en-US")}`;
}

export function AdminProductFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const editing = Boolean(id);
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [variantMediaIndex, setVariantMediaIndex] = useState<number | null>(null);
  const [pickedMedia, setPickedMedia] = useState<Map<string, AdminMedia>>(() => new Map());

  const [costWeightToggle, setCostWeightToggle] = useState<boolean>();
  const [variantsToggle, setVariantsToggle] = useState<boolean>();
  const [specsToggle, setSpecsToggle] = useState<boolean>();
  const [moreToggle, setMoreToggle] = useState<boolean>();
  const [expandedVariantDetails, setExpandedVariantDetails] = useState<Record<string, boolean>>({});

  const categories = useQuery({ queryKey: ["admin", "taxonomy", "categories"], queryFn: taxonomyService.categories });
  const brands = useQuery({ queryKey: ["admin", "taxonomy", "brands"], queryFn: taxonomyService.brands });
  const media = useQuery({ queryKey: ["admin-product-media"], queryFn: () => adminPlatformService.media({ kind: "image", status: "ready", limit: 100 }) });
  const mediaItems = media.data?.items ?? [];
  const productQuery = useQuery({ queryKey: ["admin-product", id], queryFn: () => adminProductService.get(id!), enabled: editing, refetchOnWindowFocus: false });
  const loadedProduct = productQuery.data;
  const showCostWeight = costWeightToggle ?? Boolean(loadedProduct && (loadedProduct.costPrice > 0 || loadedProduct.weightGrams));
  const showVariants = variantsToggle ?? Boolean(loadedProduct && loadedProduct.variants.length > 0);
  const showSpecs = specsToggle ?? Boolean(loadedProduct && (loadedProduct.specifications.length > 0 || loadedProduct.features.length > 0));
  const showMore = moreToggle ?? Boolean(loadedProduct && ((loadedProduct.warranty?.durationMonths ?? 0) > 0 || loadedProduct.warranty?.terms || loadedProduct.tags.length > 0 || loadedProduct.seo?.title || loadedProduct.seo?.description || loadedProduct.shortDescription));

  const { register, control, handleSubmit, reset, setValue, getValues, setError, formState: { errors } } = useForm<AdminProductFormValues>({ defaultValues: emptyValues });
  const variants = useFieldArray({ control, name: "variants" });
  const images = useFieldArray({ control, name: "images" });
  const specifications = useFieldArray({ control, name: "specifications" });

  const [
    watchedName,
    brandId,
    categoryId,
    subcategoryId,
    watchedBasePrice,
    watchedSalePrice,
    watchedStock,
    watchedStatus,
    featured,
    bestseller,
    newArrival,
  ] = useWatch({
    control,
    name: ["name", "brand", "category", "subcategory", "basePrice", "salePrice", "stock", "status", "featured", "bestseller", "newArrival"],
  });
  const selectedImages = useWatch({ control, name: "images" });
  const watchedVariants = useWatch({ control, name: "variants" });

  const subcategories = categories.data?.filter(({ parent }) => parent && parent === categoryId) ?? [];

  function findMedia(assetId: string) {
    return pickedMedia.get(assetId) ?? mediaItems.find((item) => item.id === assetId);
  }

  function rememberMedia(assets: AdminMedia[]) {
    setPickedMedia((current) => {
      const next = new Map(current);
      assets.forEach((asset) => next.set(asset.id, asset));
      return next;
    });
  }

  function addMediaToProduct(assets: AdminMedia[]) {
    rememberMedia(assets);
    const existing = new Set(selectedImages.map(({ asset }) => asset));
    let addedCount = 0;
    for (const item of assets) {
      if (!existing.has(item.id)) {
        images.append({ asset: item.id, alt: item.alt ?? "" });
        existing.add(item.id);
        addedCount += 1;
      }
    }
    if (addedCount > 0) toast(`${addedCount} photo${addedCount > 1 ? "s" : ""} added.`, "success");
  }

  function addMediaToVariant(index: number, assets: AdminMedia[]) {
    rememberMedia(assets);
    const currentText = getValues(`variants.${index}.imageAssetIdsText`) ?? "";
    const existing = currentText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const next = [...existing];
    for (const item of assets) {
      if (!next.includes(item.id)) next.push(item.id);
    }
    setValue(`variants.${index}.imageAssetIdsText`, next.join("\n"), { shouldDirty: true, shouldValidate: true });
    toast(`Variant ${index + 1} photo${assets.length > 1 ? "s" : ""} updated.`, "success");
  }

  function removeMediaFromVariant(index: number, assetId: string) {
    const currentText = getValues(`variants.${index}.imageAssetIdsText`) ?? "";
    const next = currentText.split(/\r?\n/).map((line) => line.trim()).filter((idValue) => idValue && idValue !== assetId);
    setValue(`variants.${index}.imageAssetIdsText`, next.join("\n"), { shouldDirty: true, shouldValidate: true });
  }

  async function uploadImage(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const uploaded = await adminPlatformService.uploadMedia(file, "product-gallery");
        rememberMedia([uploaded]);
        images.append({ asset: uploaded.id, alt: uploaded.alt ?? "" });
      }
      await queryClient.invalidateQueries({ queryKey: ["admin-product-media"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-media-picker"] });
      toast(files.length > 1 ? `${files.length} photos uploaded.` : "Photo uploaded.", "success");
    } catch (error) {
      toast(getErrorMessage(error), "error");
    } finally {
      setUploading(false);
    }
  }

  useEffect(() => {
    if (productQuery.data) reset(toFormValues(productQuery.data));
  }, [productQuery.data, reset]);

  const submit = handleSubmit(async (raw) => {
    setSubmitError("");
    const parsed = adminProductFormSchema.safeParse(raw);
    if (!parsed.success) {
      parsed.error.issues.forEach((issue, index) => {
        const root = String(issue.path[0] ?? "");
        if (root === "variants") setVariantsToggle(true);
        if (root === "specifications" || root === "featuresText") setSpecsToggle(true);
        if (["warrantyMonths", "warrantyTerms", "tagsText", "seoTitle", "seoDescription", "shortDescription"].includes(root)) setMoreToggle(true);
        if (["costPrice", "weightGrams"].includes(root)) setCostWeightToggle(true);
        setError(issue.path.join(".") as FieldPath<AdminProductFormValues>, { message: issue.message }, { shouldFocus: index === 0 });
      });
      return;
    }
    setSaving(true);
    try {
      const payload = { ...toProductPayload({ ...raw, seoTitle: "", seoDescription: "" }), videos: productQuery.data?.videos ?? [] } as ProductPayload;
      const saved = editing ? await adminProductService.update(id!, payload) : await adminProductService.create(payload);
      queryClient.setQueryData(["admin-product", saved.id], saved);
      await refreshCatalog(queryClient);
      toast("Product saved.", "success");
      if (!editing) navigate(`/admin/products/${saved.id}/edit`, { replace: true });
    } catch (error) {
      setSubmitError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  });

  if (productQuery.isLoading) return <div className="page-container py-20"><LoadingState label="Loading product…" /></div>;
  if (productQuery.isError) return <div className="page-container py-16"><ErrorState message={getErrorMessage(productQuery.error)} onRetry={() => void productQuery.refetch()} /></div>;

  const baseNum = watchedBasePrice === "" ? null : Number(watchedBasePrice);
  const saleNum = watchedSalePrice === "" ? null : Number(watchedSalePrice);
  const hasDiscount = baseNum !== null && saleNum !== null && baseNum > 0 && saleNum > 0 && saleNum < baseNum;
  const discountPercent = hasDiscount ? Math.round(((baseNum - saleNum) / baseNum) * 100) : 0;
  const variantTotalStock = watchedVariants.reduce((sum, item) => sum + (Number(item.stock) || 0), 0);
  const previewStock = variants.fields.length > 0 ? variantTotalStock : Number(watchedStock) || 0;
  const coverImage = selectedImages[0] ? findMedia(selectedImages[0].asset) : undefined;
  const previewPrice = saleNum ?? baseNum ?? (watchedVariants.length ? Math.min(...watchedVariants.map((item) => Number(item.price) || 0)) : null);
  const currentStatusMeta = statusOptions.find((item) => item.value === watchedStatus) ?? statusOptions[1]!;

  return (
    <motion.main initial="hidden" animate="visible" variants={motionPresets.page} transition={motionTransition} className="page-container py-6 sm:py-9">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/admin/products" aria-label="Back to products" className="grid size-10 place-items-center rounded-xl border border-line bg-surface text-muted transition hover:text-foreground">
            <ArrowLeft className="size-4" />
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{editing ? "Edit product" : "New product"}</h1>
        </div>
        <Button onClick={() => void submit()} disabled={saving || uploading}>
          <Save className="size-4" />
          {saving ? "Saving…" : editing ? "Save changes" : "Save product"}
        </Button>
      </div>

      {submitError ? <div className="mb-5"><ErrorState message={submitError} /></div> : null}

      <form onSubmit={submit} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]" noValidate>
        <div className="grid gap-5">
          {/* 1. Visual Photo Gallery */}
          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 place-items-center rounded-lg bg-accent/25 text-primary"><Images className="size-4" /></span>
                <h2 className="text-base font-bold text-foreground">Photos</h2>
              </div>
              {images.fields.length > 0 ? (
                <div className="flex items-center gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => setMediaPickerOpen(true)}>
                    <Images className="size-3.5" />Library
                  </Button>
                  <label className={cn("inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-button border border-line bg-surface px-3 text-xs font-semibold text-foreground transition hover:bg-background", uploading && "pointer-events-none opacity-60")}>
                    <ImageUp className="size-3.5 text-primary" />
                    {uploading ? "Uploading…" : "Upload"}
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      disabled={uploading}
                      className="sr-only"
                      onChange={(event) => {
                        const files = event.target.files;
                        void uploadImage(files);
                        event.target.value = "";
                      }}
                    />
                  </label>
                </div>
              ) : null}
            </div>

            {images.fields.length === 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={cn("flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary/35 bg-accent/10 px-4 py-8 text-center transition hover:border-primary hover:bg-accent/20", uploading && "pointer-events-none opacity-60")}>
                  <span className="grid size-12 place-items-center rounded-2xl bg-surface text-primary shadow-soft"><ImageUp className="size-5" /></span>
                  <span className="text-sm font-semibold text-foreground">{uploading ? "Uploading…" : "Upload photos"}</span>
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    disabled={uploading}
                    className="sr-only"
                    onChange={(event) => {
                      const files = event.target.files;
                      void uploadImage(files);
                      event.target.value = "";
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setMediaPickerOpen(true)}
                  className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-background/60 px-4 py-8 text-center transition hover:border-primary/50 hover:bg-accent/10"
                >
                  <span className="grid size-12 place-items-center rounded-2xl bg-surface text-primary shadow-soft"><Images className="size-5" /></span>
                  <span className="text-sm font-semibold text-foreground">Pick from library</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {images.fields.map((field, index) => {
                  const image = findMedia(field.asset);
                  const isCover = index === 0;
                  return (
                    <div key={field.id} className={cn("group relative aspect-square overflow-hidden rounded-2xl border bg-background", isCover ? "border-primary ring-2 ring-primary/20" : "border-line")}>
                      <input type="hidden" {...register(`images.${index}.asset`)} />
                      <input type="hidden" {...register(`images.${index}.alt`)} />
                      {image?.publicUrl ? (
                        <img src={image.publicUrl} alt="" className="size-full object-cover" />
                      ) : (
                        <div className="grid size-full place-items-center bg-accent/20"><ImagePlus className="size-6 text-primary" /></div>
                      )}
                      {isCover ? (
                        <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground shadow-soft">Cover</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => images.move(index, 0)}
                          title="Set as cover"
                          className="absolute left-2 top-2 grid size-7 place-items-center rounded-full bg-surface/90 text-muted shadow-soft transition hover:text-primary"
                        >
                          <Star className="size-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => images.remove(index)}
                        aria-label={`Remove photo ${index + 1}`}
                        className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-surface/90 text-muted shadow-soft transition hover:text-error"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* 2. Core Details */}
          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-lg bg-accent/25 text-primary"><Package className="size-4" /></span>
              <h2 className="text-base font-bold text-foreground">Details</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                className="sm:col-span-2"
                label="Product name"
                placeholder="e.g. Sony WH-1000XM5 Headphones"
                error={errors.name?.message}
                {...register("name")}
              />
              <Select
                label="Category"
                value={categoryId}
                error={errors.category?.message}
                {...register("category", { onChange: () => setValue("subcategory", "", { shouldDirty: true }) })}
              >
                <option value="">None</option>
                {categoryId && !categories.data?.some(({ id: catId, parent }) => catId === categoryId && !parent) ? <option value={categoryId}>Current category</option> : null}
                {categories.data?.filter(({ parent }) => !parent).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </Select>
              <Select label="Brand" value={brandId} error={errors.brand?.message} {...register("brand")}>
                <option value="">None</option>
                {brandId && !brands.data?.some(({ id: bId }) => bId === brandId) ? <option value={brandId}>Current brand</option> : null}
                {brands.data?.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
              </Select>
              {subcategories.length > 0 ? (
                <Select className="sm:col-span-2" label="Subcategory" value={subcategoryId} error={errors.subcategory?.message} {...register("subcategory")}>
                  <option value="">None</option>
                  {subcategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </Select>
              ) : null}
              <Textarea
                className="sm:col-span-2 min-h-28"
                label="Description"
                placeholder="Key highlights customers should know…"
                error={errors.fullDescription?.message}
                {...register("fullDescription")}
              />
            </div>
          </Card>

          {/* 3. Pricing & Stock */}
          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 place-items-center rounded-lg bg-accent/25 text-primary"><Tag className="size-4" /></span>
                <h2 className="text-base font-bold text-foreground">Price &amp; Stock</h2>
              </div>
              {hasDiscount ? (
                <span className="rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-bold text-success">{discountPercent}% OFF</span>
              ) : null}
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label="Price (৳)" type="number" step="0.01" placeholder="0" error={errors.basePrice?.message as string | undefined} {...register("basePrice")} />
              <Input label="Sale price (৳)" type="number" step="0.01" placeholder="Optional" error={errors.salePrice?.message as string | undefined} {...register("salePrice")} />
              {variants.fields.length > 0 ? (
                <div className="grid content-end">
                  <span className="mb-1.5 text-sm font-medium text-foreground">Stock</span>
                  <div className="flex h-11 items-center justify-between rounded-control border border-line bg-background/70 px-3 text-sm">
                    <span className="font-semibold text-foreground">{variantTotalStock}</span>
                    <span className="text-xs text-muted">From variants</span>
                  </div>
                </div>
              ) : (
                <Input label="Stock" type="number" error={errors.stock?.message as string | undefined} {...register("stock")} />
              )}
            </div>

            <div className="mt-4">
              <button
                type="button"
                onClick={() => setCostWeightToggle(!showCostWeight)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-foreground"
              >
                <ChevronDown className={cn("size-3.5 transition-transform", showCostWeight && "rotate-180")} />
                Cost &amp; shipping weight
              </button>
              {showCostWeight ? (
                <div className="mt-3 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
                  <Input label="Cost price (৳)" type="number" step="0.01" placeholder="Optional" error={errors.costPrice?.message as string | undefined} {...register("costPrice")} />
                  <Input label="Weight (grams)" type="number" placeholder="Optional" error={errors.weightGrams?.message as string | undefined} {...register("weightGrams")} />
                </div>
              ) : null}
            </div>
          </Card>

          {/* 4. Optional: Variants */}
          <CollapsibleCard
            icon={<Layers className="size-4" />}
            title="Variants"
            badge={variants.fields.length ? `${variants.fields.length}` : undefined}
            open={showVariants}
            onToggle={() => setVariantsToggle(!showVariants)}
          >
            <div className="grid gap-4">
              <AnimatePresence initial={false}>
                {variants.fields.map((field, index) => {
                  const rawImageIds = (watchedVariants[index]?.imageAssetIdsText ?? "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
                  const showVariantExtra = Boolean(expandedVariantDetails[field.id]);
                  return (
                    <motion.div key={field.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-2xl border border-line bg-background/55 p-4">
                      <input type="hidden" {...register(`variants.${index}.id`)} />
                      <input type="hidden" {...register(`variants.${index}.sku`)} />
                      <input type="hidden" {...register(`variants.${index}.imageAssetIdsText`)} />

                      <div className="mb-3 flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-foreground">Variant {index + 1}</span>
                        <Button type="button" size="sm" variant="ghost" className="h-8 px-2 text-muted hover:text-error" onClick={() => variants.remove(index)} aria-label={`Remove variant ${index + 1}`}>
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>

                      <div className="grid gap-4">
                        <VariantAttributesTable control={control} register={register} variantIndex={index} errors={errors} />

                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <Input label="Price (৳)" type="number" step="0.01" error={errors.variants?.[index]?.price?.message as string | undefined} {...register(`variants.${index}.price`)} />
                          <Input label="Sale price (৳)" type="number" step="0.01" placeholder="Optional" error={errors.variants?.[index]?.salePrice?.message as string | undefined} {...register(`variants.${index}.salePrice`)} />
                          <Input label="Cost (৳)" type="number" step="0.01" error={errors.variants?.[index]?.costPrice?.message as string | undefined} {...register(`variants.${index}.costPrice`)} />
                          <Input label="Stock" type="number" error={errors.variants?.[index]?.stock?.message as string | undefined} {...register(`variants.${index}.stock`)} />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {rawImageIds.map((assetId) => {
                            const asset = findMedia(assetId);
                            return (
                              <div key={assetId} className="relative size-12 overflow-hidden rounded-xl border border-line bg-surface">
                                {asset?.publicUrl ? <img src={asset.publicUrl} alt="" className="size-full object-cover" /> : <div className="grid size-full place-items-center"><ImagePlus className="size-4 text-muted" /></div>}
                                <button
                                  type="button"
                                  onClick={() => removeMediaFromVariant(index, assetId)}
                                  aria-label="Remove variant photo"
                                  className="absolute right-0.5 top-0.5 grid size-5 place-items-center rounded-full bg-surface/90 text-muted hover:text-error"
                                >
                                  <X className="size-3" />
                                </button>
                              </div>
                            );
                          })}
                          <Button type="button" size="sm" variant="outline" className="h-12 rounded-xl" onClick={() => setVariantMediaIndex(index)}>
                            <Images className="size-3.5" />Photos
                          </Button>
                        </div>

                        <div>
                          <button
                            type="button"
                            onClick={() => setExpandedVariantDetails((current) => ({ ...current, [field.id]: !current[field.id] }))}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-foreground"
                          >
                            <ChevronDown className={cn("size-3.5 transition-transform", showVariantExtra && "rotate-180")} />
                            Weight, dimensions &amp; status
                          </button>
                          {showVariantExtra ? (
                            <div className="mt-3 grid gap-3 border-t border-line pt-3 sm:grid-cols-3">
                              <Input label="Weight (g)" type="number" {...register(`variants.${index}.weightGrams`)} />
                              <Select label="Status" {...register(`variants.${index}.status`)}>
                                <option value="active">Active</option>
                                <option value="disabled">Hidden</option>
                              </Select>
                              <div className="hidden sm:block" />
                              <Input label="Length (cm)" type="number" step="0.1" {...register(`variants.${index}.lengthCm`)} />
                              <Input label="Width (cm)" type="number" step="0.1" {...register(`variants.${index}.widthCm`)} />
                              <Input label="Height (cm)" type="number" step="0.1" {...register(`variants.${index}.heightCm`)} />
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              <Button
                type="button"
                variant="outline"
                className="justify-self-start"
                onClick={() => {
                  const defaultPrice = getValues("basePrice");
                  const defaultSalePrice = getValues("salePrice");
                  const defaultCostPrice = getValues("costPrice");
                  setValue("stock", 0);
                  variants.append({
                    attributes: [{ name: "", value: "" }],
                    imageAssetIdsText: "",
                    price: defaultPrice === "" || defaultPrice == null ? 0 : Number(defaultPrice),
                    salePrice: defaultSalePrice === "" || defaultSalePrice == null ? "" : Number(defaultSalePrice),
                    costPrice: defaultCostPrice === "" || defaultCostPrice == null ? 0 : Number(defaultCostPrice),
                    stock: 0,
                    weightGrams: "",
                    lengthCm: "",
                    widthCm: "",
                    heightCm: "",
                    status: "active",
                  });
                }}
              >
                <Plus className="size-4" />Add variant
              </Button>
            </div>
          </CollapsibleCard>

          {/* 5. Optional: Specs & Features */}
          <CollapsibleCard
            icon={<ListChecks className="size-4" />}
            title="Specs & features"
            badge={specifications.fields.length ? `${specifications.fields.length}` : undefined}
            open={showSpecs}
            onToggle={() => setSpecsToggle(!showSpecs)}
          >
            <div className="grid gap-5">
              <div className="grid gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-foreground">Specifications</span>
                  <Button type="button" size="sm" variant="outline" onClick={() => specifications.append({ name: "", value: "" })}>
                    <Plus className="size-3.5" />Add row
                  </Button>
                </div>
                {specifications.fields.map((row, rowIndex) => {
                  const rowError = Array.isArray(errors.specifications) ? errors.specifications[rowIndex] : undefined;
                  return (
                    <div key={row.id} className="grid grid-cols-[1fr_1fr_auto] items-start gap-2">
                      <div>
                        <input
                          aria-label={`Specification ${rowIndex + 1} name`}
                          placeholder="Battery / Display"
                          className="theme-control h-10 w-full min-w-0 px-3 text-sm"
                          {...register(`specifications.${rowIndex}.name`)}
                        />
                        {rowError?.name?.message ? <p className="mt-1 text-xs text-error">{rowError.name.message}</p> : null}
                      </div>
                      <div>
                        <input
                          aria-label={`Specification ${rowIndex + 1} value`}
                          placeholder="30 hours / AMOLED"
                          className="theme-control h-10 w-full min-w-0 px-3 text-sm"
                          {...register(`specifications.${rowIndex}.value`)}
                        />
                        {rowError?.value?.message ? <p className="mt-1 text-xs text-error">{rowError.value.message}</p> : null}
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="size-10 px-0 text-muted hover:text-error"
                        aria-label={`Remove specification ${rowIndex + 1}`}
                        onClick={() => specifications.remove(rowIndex)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  );
                })}
              </div>
              <Textarea label="Bullet features (one per line)" placeholder="Active Noise Cancellation&#10;USB-C Fast Charging" error={errors.featuresText?.message} {...register("featuresText")} />
            </div>
          </CollapsibleCard>

          {/* 6. Optional: Warranty & Tags (SEO auto-fills from title & description) */}
          <CollapsibleCard
            icon={<ShieldCheck className="size-4" />}
            title="Warranty & tags"
            open={showMore}
            onToggle={() => setMoreToggle(!showMore)}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Warranty (months)" type="number" {...register("warrantyMonths")} />
              <Input label="Tags (comma separated)" placeholder="wireless, audio, flagship" {...register("tagsText")} />
              <Textarea className="sm:col-span-2" label="Warranty terms" placeholder="e.g. 1 year official brand warranty" {...register("warrantyTerms")} />
              <Input className="sm:col-span-2" label="Short summary" placeholder="One-line summary (also used for SEO description)" error={errors.shortDescription?.message} {...register("shortDescription")} />
            </div>
          </CollapsibleCard>
        </div>

        {/* Sticky Visual Sidebar */}
        <aside className="grid gap-4 lg:sticky lg:top-24">
          {/* Live Product Card Preview */}
          <Card className="overflow-hidden">
            <div className="relative aspect-[4/3] w-full bg-background">
              {coverImage?.publicUrl ? (
                <img src={coverImage.publicUrl} alt="" className="size-full object-cover" />
              ) : (
                <div className="grid size-full place-items-center bg-accent/15 text-muted">
                  <ImagePlus className="size-8 opacity-45" />
                </div>
              )}
              <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/92 px-2.5 py-1 text-[11px] font-bold text-foreground shadow-soft backdrop-blur">
                  <span className={cn("size-2 rounded-full", currentStatusMeta.dot)} />
                  {currentStatusMeta.label}
                </span>
                {hasDiscount ? (
                  <span className="rounded-full bg-primary px-2.5 py-1 text-[11px] font-bold text-primary-foreground shadow-soft">-{discountPercent}%</span>
                ) : null}
              </div>
            </div>
            <div className="p-4">
              <p className="truncate text-sm font-bold text-foreground">{watchedName.trim() || "Untitled product"}</p>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <span className="text-base font-black text-foreground">{previewPrice != null ? formatBdt(previewPrice) : "৳0"}</span>
                  {hasDiscount && baseNum != null ? (
                    <span className="text-xs text-muted line-through">{formatBdt(baseNum)}</span>
                  ) : null}
                </div>
                <span className={cn("text-xs font-semibold", previewStock > 0 ? "text-success" : "text-muted")}>
                  {previewStock > 0 ? `${previewStock} in stock` : "Out of stock"}
                </span>
              </div>
            </div>
          </Card>

          {/* Status Select */}
          <Card className="p-4">
            <Select label="Product status" value={watchedStatus} {...register("status")}>
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </Select>
          </Card>

          {/* Visual Highlight Chips */}
          <Card className="p-4">
            <p className="mb-2.5 text-xs font-bold uppercase tracking-[.1em] text-muted">Badges</p>
            <div className="flex flex-wrap gap-2">
              {[
                { key: "featured" as const, label: "Featured", active: featured, icon: Star },
                { key: "bestseller" as const, label: "Bestseller", active: bestseller, icon: Flame },
                { key: "newArrival" as const, label: "New arrival", active: newArrival, icon: Sparkles },
              ].map(({ key, label, active, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setValue(key, !active, { shouldDirty: true })}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                    active ? "border-primary bg-primary text-primary-foreground" : "border-line bg-background/60 text-muted hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </Card>

          <Button type="submit" className="w-full" disabled={saving || uploading}>
            <Save className="size-4" />
            {saving ? "Saving…" : editing ? "Save changes" : "Save product"}
          </Button>
        </aside>
      </form>

      <MediaPickerModal
        open={mediaPickerOpen}
        onOpenChange={setMediaPickerOpen}
        multiple
        selectedIds={selectedImages.map(({ asset }) => asset)}
        onSelect={addMediaToProduct}
        title="Select product photos"
        description="Choose one or more images from your media library."
      />
      <MediaPickerModal
        open={variantMediaIndex !== null}
        onOpenChange={(open) => { if (!open) setVariantMediaIndex(null); }}
        multiple
        selectedIds={variantMediaIndex === null ? [] : (getValues(`variants.${variantMediaIndex}.imageAssetIdsText`) ?? "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean)}
        onSelect={(assets) => { if (variantMediaIndex !== null) addMediaToVariant(variantMediaIndex, assets); }}
        title={variantMediaIndex === null ? "Select variant photos" : `Variant ${variantMediaIndex + 1} photos`}
        description="Choose photos for this variant."
      />
    </motion.main>
  );
}
