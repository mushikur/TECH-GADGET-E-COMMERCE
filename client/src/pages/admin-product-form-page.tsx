import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ImagePlus, Images, ImageUp, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useFieldArray, useForm, useWatch, type Control, type FieldErrors, type FieldPath, type UseFormRegister } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router";

import { MediaPickerModal } from "@/components/admin/media-picker-modal";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { refreshCatalog } from "@/lib/catalog-cache";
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

function Section({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children: React.ReactNode }) {
  return <Card className="p-5 sm:p-7"><div className="border-b border-line pb-5"><p className="text-xs font-semibold uppercase tracking-[.16em] text-primary">{eyebrow}</p><h2 className="mt-1 text-xl font-semibold text-foreground">{title}</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-muted">{description}</p></div><div className="mt-6">{children}</div></Card>;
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
    <div className="md:col-span-2 lg:col-span-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-foreground">Variant attributes</span>
        <Button type="button" size="sm" variant="outline" onClick={() => attributes.append({ name: "", value: "" })}>
          <Plus className="size-3.5" />Add attribute
        </Button>
      </div>
      <div className="overflow-x-auto rounded-card border border-line bg-surface">
        <table className="w-full min-w-[26rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line bg-background/70 text-left text-xs font-semibold uppercase tracking-[.08em] text-muted">
              <th className="px-3 py-2.5">Attribute</th>
              <th className="px-3 py-2.5">Value</th>
              <th className="w-12 px-2 py-2.5 text-right"><span className="sr-only">Remove</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {attributes.fields.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-3 py-4 text-center text-xs text-muted">
                  No attributes yet. Click &ldquo;Add attribute&rdquo; to define options like Color or Storage.
                </td>
              </tr>
            ) : attributes.fields.map((row, rowIndex) => {
              const rowError = Array.isArray(variantAttrErrors) ? variantAttrErrors[rowIndex] : undefined;
              return (
                <tr key={row.id} className="align-top">
                  <td className="p-2">
                    <input
                      aria-label={`Variant ${variantIndex + 1} attribute ${rowIndex + 1} name`}
                      placeholder="e.g. Color"
                      className="theme-control h-10 w-full min-w-0 px-3 text-sm"
                      {...register(`variants.${variantIndex}.attributes.${rowIndex}.name`)}
                    />
                    {rowError?.name?.message ? <p className="mt-1 text-xs text-error">{rowError.name.message}</p> : null}
                  </td>
                  <td className="p-2">
                    <input
                      aria-label={`Variant ${variantIndex + 1} attribute ${rowIndex + 1} value`}
                      placeholder="e.g. Black"
                      className="theme-control h-10 w-full min-w-0 px-3 text-sm"
                      {...register(`variants.${variantIndex}.attributes.${rowIndex}.value`)}
                    />
                    {rowError?.value?.message ? <p className="mt-1 text-xs text-error">{rowError.value.message}</p> : null}
                  </td>
                  <td className="p-2 text-right">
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
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {listError ? <p className="mt-1.5 text-xs text-error" role="alert">{listError}</p> : null}
    </div>
  );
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
  const categories = useQuery({ queryKey: ["admin", "taxonomy", "categories"], queryFn: taxonomyService.categories });
  const brands = useQuery({ queryKey: ["admin", "taxonomy", "brands"], queryFn: taxonomyService.brands });
  const media = useQuery({ queryKey: ["admin-product-media"], queryFn: () => adminPlatformService.media({ kind: "image", status: "ready", limit: 100 }) });
  const mediaItems = media.data?.items ?? [];
  const productQuery = useQuery({ queryKey: ["admin-product", id], queryFn: () => adminProductService.get(id!), enabled: editing, refetchOnWindowFocus: false });
  const { register, control, handleSubmit, reset, setValue, getValues, setError, formState: { errors } } = useForm<AdminProductFormValues>({ defaultValues: emptyValues });
  const variants = useFieldArray({ control, name: "variants" });
  const images = useFieldArray({ control, name: "images" });
  const specifications = useFieldArray({ control, name: "specifications" });
  const [featured, bestseller, newArrival] = useWatch({ control, name: ["featured", "bestseller", "newArrival"] });

  const [brandId, categoryId, subcategoryId] = useWatch({ control, name: ["brand", "category", "subcategory"] });
  const selectedImages = useWatch({ control, name: "images" });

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
    if (addedCount > 0) toast(`${addedCount} photo${addedCount > 1 ? "s" : ""} selected from media.`, "success");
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
    toast(`Variant ${index + 1} image${assets.length > 1 ? "s" : ""} updated.`, "success");
  }

  async function uploadImage(file: File) {
    setUploading(true);
    try {
      const uploaded = await adminPlatformService.uploadMedia(file, "product-gallery");
      rememberMedia([uploaded]);
      images.append({ asset: uploaded.id, alt: uploaded.alt ?? "" });
      await queryClient.invalidateQueries({ queryKey: ["admin-product-media"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-media-picker"] });
      toast("Photo uploaded and added. Save the product to publish your changes.", "success");
    } catch (error) {
      toast(getErrorMessage(error), "error");
    } finally {
      setUploading(false);
    }
  }

  useEffect(() => { if (productQuery.data) reset(toFormValues(productQuery.data)); }, [productQuery.data, reset]);

  const submit = handleSubmit(async (raw) => {
    setSubmitError("");
    const parsed = adminProductFormSchema.safeParse(raw);
    if (!parsed.success) {
      parsed.error.issues.forEach((issue, index) => setError(issue.path.join(".") as FieldPath<AdminProductFormValues>, { message: issue.message }, { shouldFocus: index === 0 }));
      return;
    }
    setSaving(true);
    try {
      const payload = { ...toProductPayload(raw), videos: productQuery.data?.videos ?? [] } as ProductPayload;
      const saved = editing ? await adminProductService.update(id!, payload) : await adminProductService.create(payload);
      queryClient.setQueryData(["admin-product", saved.id], saved);
      await refreshCatalog(queryClient);
      toast("Product saved.", "success");
      if (!editing) navigate(`/admin/products/${saved.id}/edit`, { replace: true });
    } catch (error) { setSubmitError(getErrorMessage(error)); }
    finally { setSaving(false); }
  });

  if (productQuery.isLoading) return <div className="page-container py-20"><LoadingState label="Loading product workspace…" /></div>;
  if (productQuery.isError) return <div className="page-container py-16"><ErrorState message={getErrorMessage(productQuery.error)} onRetry={() => void productQuery.refetch()} /></div>;

  return <motion.main initial="hidden" animate="visible" variants={motionPresets.page} transition={motionTransition} className="page-container py-8 sm:py-12">
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><Link to="/admin/products" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-muted hover:text-foreground"><ArrowLeft className="size-4" />Products</Link><p className="mt-4 text-xs font-semibold uppercase tracking-[.18em] text-primary">Catalog studio</p><h1 className="type-heading mt-2">{editing ? "Edit product" : "Create product"}</h1><p className="mt-2 text-sm text-muted">Choose your product photos, add a name and price, and publish when ready. Link name and SKU are generated automatically.</p></div><Button onClick={() => void submit()} disabled={saving || uploading}><Save className="size-4" />{saving ? "Saving…" : "Save product"}</Button></div>
    {submitError ? <div className="mb-6"><ErrorState message={submitError} /></div> : null}
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <Section eyebrow="01" title="Product photos" description="Select photos from your media library or upload a new photo. The first photo appears on the product card.">
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={() => setMediaPickerOpen(true)}><Images className="size-4" />Select image from media</Button>
          </div>
          <label className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-card border border-dashed border-primary/40 bg-accent/10 px-4 py-6 text-center transition hover:border-primary hover:bg-accent/20 ${uploading ? "pointer-events-none opacity-60" : ""}`}>
            <span className="grid size-11 place-items-center rounded-full bg-surface text-primary shadow-soft"><ImageUp className="size-5" aria-hidden="true" /></span>
            <span className="text-sm font-semibold text-foreground">{uploading ? "Uploading photo…" : "Or upload a new photo"}</span>
            <span className="text-xs text-muted">JPEG, PNG, WebP or AVIF · up to 12 MB</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              disabled={uploading}
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void uploadImage(file);
              }}
            />
          </label>
        </div>
        <ul className="mt-4 grid gap-3">{images.fields.map((field, index) => {
          const image = pickedMedia.get(field.asset) ?? mediaItems.find(({ id }) => id === field.asset);
          return <li key={field.id} className="grid items-start gap-3 rounded-card border border-line p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
            <input type="hidden" {...register(`images.${index}.asset`)} />
            {image?.publicUrl ? <img src={image.publicUrl} alt="" className="size-14 rounded-md object-cover" /> : <span className="grid size-14 place-items-center rounded-md bg-accent/25"><ImagePlus className="size-5 text-primary" aria-hidden="true" /></span>}
            <Input label={index === 0 ? "Main photo description" : `Photo ${index + 1} description`} error={errors.images?.[index]?.alt?.message ?? errors.images?.[index]?.asset?.message} {...register(`images.${index}.alt`)} />
            <div className="flex flex-wrap gap-1 self-end">{index > 0 ? <Button size="sm" variant="outline" onClick={() => images.move(index, 0)}>Make main photo</Button> : null}<Button size="sm" variant="ghost" onClick={() => images.remove(index)} aria-label={`Remove photo ${index + 1}`}><Trash2 className="size-4" aria-hidden="true" /></Button></div>
          </li>;
        })}</ul>
      </Section>

      <Section eyebrow="02" title="Basic information" description="Core product name, optional brand and category, and customer-facing descriptions.">
        <div className="grid gap-4 md:grid-cols-2">
          <Input className="md:col-span-2" label="Product name" error={errors.name?.message} {...register("name")} />
          <Select label="Brand (optional)" value={brandId} error={errors.brand?.message} {...register("brand")}>
            <option value="">No brand</option>
            {brandId && !brands.data?.some(({ id }) => id === brandId) ? <option value={brandId}>Current brand</option> : null}
            {brands.data?.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
          </Select>
          <Select label="Category (optional)" value={categoryId} error={errors.category?.message} {...register("category", { onChange: () => setValue("subcategory", "", { shouldDirty: true }) })}>
            <option value="">No category</option>
            {categoryId && !categories.data?.some(({ id, parent }) => id === categoryId && !parent) ? <option value={categoryId}>Current category</option> : null}
            {categories.data?.filter(({ parent }) => !parent).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </Select>
          <Select label="Subcategory (optional)" value={subcategoryId} disabled={!categoryId} error={errors.subcategory?.message} {...register("subcategory")}>
            <option value="">No subcategory</option>
            {subcategoryId && !categories.data?.some(({ id, parent }) => id === subcategoryId && parent === categoryId) ? <option value={subcategoryId}>Current subcategory</option> : null}
            {categories.data?.filter(({ parent }) => parent === categoryId).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </Select>
          <p className="self-end pb-2 text-xs text-muted">{brands.isError || categories.isError ? "Could not load all brands and categories. " : "Missing an option? "}<Link to="/admin/brands" className="text-primary underline">Manage brands</Link>{" · "}<Link to="/admin/categories" className="text-primary underline">Manage categories</Link></p>
          <Textarea className="md:col-span-2" label="Short description" error={errors.shortDescription?.message} {...register("shortDescription")} />
          <Textarea className="md:col-span-2 min-h-40" label="Full description" error={errors.fullDescription?.message} {...register("fullDescription")} />
        </div>
      </Section>

      <Section eyebrow="03" title="Pricing" description="Amounts are entered in BDT and stored safely as minor units. Base price is optional."><div className="grid gap-4 sm:grid-cols-3"><Input label="Base price (BDT, optional)" type="number" step="0.01" error={errors.basePrice?.message as string | undefined} {...register("basePrice")} /><Input label="Sale price (BDT)" type="number" step="0.01" error={errors.salePrice?.message as string | undefined} {...register("salePrice")} /><Input label="Cost price (BDT)" type="number" step="0.01" error={errors.costPrice?.message as string | undefined} {...register("costPrice")} /></div></Section>
      <Section eyebrow="04" title="Inventory" description="Simple products hold stock here. Variant products hold stock and shipping weight on each variant."><div className="grid gap-4 sm:grid-cols-2"><Input label="Available stock" type="number" error={errors.stock?.message as string | undefined} {...register("stock")} /><Input label="Shipping weight (grams)" type="number" hint="Used for weight-based delivery rules" error={errors.weightGrams?.message as string | undefined} {...register("weightGrams")} /></div></Section>

      <Section eyebrow="05" title="Variants" description="Add product options such as Color, Size, or Storage in the attribute table below. Variant SKUs are generated automatically.">
        <div className="grid gap-4">
          <AnimatePresence initial={false}>
            {variants.fields.map((field, index) => (
              <motion.div key={field.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-card border border-line bg-background/55 p-4">
                <input type="hidden" {...register(`variants.${index}.id`)} />
                <input type="hidden" {...register(`variants.${index}.sku`)} />
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-semibold">Variant {index + 1}</h3>
                  <Button type="button" size="sm" variant="ghost" onClick={() => variants.remove(index)} aria-label={`Remove variant ${index + 1}`}><Trash2 className="size-4" />Remove</Button>
                </div>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  <VariantAttributesTable control={control} register={register} variantIndex={index} errors={errors} />
                  <div className="grid content-start gap-2 md:col-span-2 lg:col-span-3">
                    <Button type="button" size="sm" variant="outline" className="justify-self-start" onClick={() => setVariantMediaIndex(index)}><Images className="size-4" />Select image from media</Button>
                    <Textarea label="Variant image IDs" hint="One ready MediaAsset ID per line" error={errors.variants?.[index]?.imageAssetIdsText?.message} {...register(`variants.${index}.imageAssetIdsText`)} />
                  </div>
                  <Input label="Price (BDT)" type="number" step="0.01" {...register(`variants.${index}.price`)} />
                  <Input label="Sale price (BDT)" type="number" step="0.01" {...register(`variants.${index}.salePrice`)} />
                  <Input label="Cost price (BDT)" type="number" step="0.01" {...register(`variants.${index}.costPrice`)} />
                  <Input label="Stock" type="number" {...register(`variants.${index}.stock`)} />
                  <Input label="Weight (grams)" type="number" {...register(`variants.${index}.weightGrams`)} />
                  <Input label="Length (cm)" type="number" step="0.1" {...register(`variants.${index}.lengthCm`)} />
                  <Input label="Width (cm)" type="number" step="0.1" {...register(`variants.${index}.widthCm`)} />
                  <Input label="Height (cm)" type="number" step="0.1" {...register(`variants.${index}.heightCm`)} />
                  <Select label="Status" {...register(`variants.${index}.status`)}><option value="active">Active</option><option value="disabled">Disabled</option></Select>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          <Button type="button" className="justify-self-start" variant="outline" onClick={() => variants.append({ attributes: [{ name: "", value: "" }], imageAssetIdsText: "", price: 0, salePrice: "", costPrice: 0, stock: 0, weightGrams: "", lengthCm: "", widthCm: "", heightCm: "", status: "active" })}>
            <Plus className="size-4" />Add variant
          </Button>
        </div>
      </Section>

      <Section eyebrow="06" title="Specifications & features" description="Structured specifications power comparison; features remain concise selling points.">
        <div className="grid gap-6">
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-foreground">Specifications</span>
              <Button type="button" size="sm" variant="outline" onClick={() => specifications.append({ name: "", value: "" })}>
                <Plus className="size-3.5" />Add specification
              </Button>
            </div>
            <div className="overflow-x-auto rounded-card border border-line bg-surface">
              <table className="w-full min-w-[26rem] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line bg-background/70 text-left text-xs font-semibold uppercase tracking-[.08em] text-muted">
                    <th className="px-3 py-2.5">Specification</th>
                    <th className="px-3 py-2.5">Value</th>
                    <th className="w-12 px-2 py-2.5 text-right"><span className="sr-only">Remove</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {specifications.fields.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-4 text-center text-xs text-muted">
                        No specifications added yet. Click &ldquo;Add specification&rdquo; to add rows like Connectivity or Battery life.
                      </td>
                    </tr>
                  ) : specifications.fields.map((row, rowIndex) => {
                    const rowError = Array.isArray(errors.specifications) ? errors.specifications[rowIndex] : undefined;
                    return (
                      <tr key={row.id} className="align-top">
                        <td className="p-2">
                          <input
                            aria-label={`Specification ${rowIndex + 1} name`}
                            placeholder="e.g. Connectivity"
                            className="theme-control h-10 w-full min-w-0 px-3 text-sm"
                            {...register(`specifications.${rowIndex}.name`)}
                          />
                          {rowError?.name?.message ? <p className="mt-1 text-xs text-error">{rowError.name.message}</p> : null}
                        </td>
                        <td className="p-2">
                          <input
                            aria-label={`Specification ${rowIndex + 1} value`}
                            placeholder="e.g. Bluetooth 5.4"
                            className="theme-control h-10 w-full min-w-0 px-3 text-sm"
                            {...register(`specifications.${rowIndex}.value`)}
                          />
                          {rowError?.value?.message ? <p className="mt-1 text-xs text-error">{rowError.value.message}</p> : null}
                        </td>
                        <td className="p-2 text-right">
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
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <Textarea label="Features" hint="One feature per line" error={errors.featuresText?.message} {...register("featuresText")} />
        </div>
      </Section>

      <Section eyebrow="07" title="Warranty" description="Clear coverage details build confidence before purchase."><div className="grid gap-4 md:grid-cols-[14rem_1fr]"><Input label="Duration (months)" type="number" {...register("warrantyMonths")} /><Textarea label="Warranty terms" {...register("warrantyTerms")} /></div></Section>
      <Section eyebrow="08" title="SEO" description="Search-friendly metadata with safe editorial limits."><div className="grid gap-4 md:grid-cols-2"><Input label="SEO title" error={errors.seoTitle?.message} {...register("seoTitle")} /><Textarea label="SEO description" error={errors.seoDescription?.message} {...register("seoDescription")} /><Input className="md:col-span-2" label="Tags" hint="Comma separated" {...register("tagsText")} /></div></Section>
      <Section eyebrow="09" title="Visibility" description="Control publishing and merchandising without deleting catalog history."><div className="grid gap-4 sm:grid-cols-2"><Select label="Product status" {...register("status")}><option value="draft">Draft</option><option value="active">Active</option><option value="disabled">Disabled</option><option value="archived">Archived</option></Select><div className="grid content-start gap-1 sm:pt-6"><Checkbox label="Featured" checked={featured} onCheckedChange={(value) => setValue("featured", value === true)} /><Checkbox label="Bestseller" checked={bestseller} onCheckedChange={(value) => setValue("bestseller", value === true)} /><Checkbox label="New arrival" checked={newArrival} onCheckedChange={(value) => setValue("newArrival", value === true)} /></div></div></Section>
      <div className="sticky bottom-4 z-10 flex justify-end rounded-card border border-line bg-surface/90 p-3 shadow-overlay backdrop-blur"><Button type="submit" disabled={saving}><Save className="size-4" />{saving ? "Saving…" : "Save product"}</Button></div>
    </form>
    <MediaPickerModal
      open={mediaPickerOpen}
      onOpenChange={setMediaPickerOpen}
      multiple
      selectedIds={selectedImages.map(({ asset }) => asset)}
      onSelect={addMediaToProduct}
      title="Select product photos"
      description="Choose one or more images from your media library to add to this product."
    />
    <MediaPickerModal
      open={variantMediaIndex !== null}
      onOpenChange={(open) => { if (!open) setVariantMediaIndex(null); }}
      multiple
      selectedIds={variantMediaIndex === null ? [] : (getValues(`variants.${variantMediaIndex}.imageAssetIdsText`) ?? "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean)}
      onSelect={(assets) => { if (variantMediaIndex !== null) addMediaToVariant(variantMediaIndex, assets); }}
      title={variantMediaIndex === null ? "Select variant images" : `Select images for Variant ${variantMediaIndex + 1}`}
      description="Choose one or more images from your media library for this variant."
    />
  </motion.main>;
}
