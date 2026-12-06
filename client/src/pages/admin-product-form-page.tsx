import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ImagePlus, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useFieldArray, useForm, useWatch, type FieldPath } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router";

import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/form-controls";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useToast } from "@/components/ui/toast";
import { refreshCatalog } from "@/lib/catalog-cache";
import { adminPlatformService } from "@/services/admin-platform-service";
import { taxonomyService } from "@/services/taxonomy-service";
import { motionPresets, motionTransition } from "@/motion/presets";
import { adminProductService, type AdminProductRecord, type ProductPayload } from "@/services/admin-product-service";
import { getErrorMessage } from "@/utils/get-error-message";
import { adminProductFormSchema, toProductPayload, type AdminProductFormValues } from "./admin-product-form-schema";

const emptyValues: AdminProductFormValues = {
  name: "", slug: "", sku: "", barcode: "", brand: "", category: "", subcategory: "", shortDescription: "", fullDescription: "",
  specificationsText: "", featuresText: "", warrantyMonths: 0, warrantyTerms: "", images: [], basePrice: 0, salePrice: "", costPrice: 0, stock: 0, weightGrams: "",
  status: "draft", featured: false, bestseller: false, newArrival: false, tagsText: "", seoTitle: "", seoDescription: "", variants: [],
};

function toFormValues(product: AdminProductRecord): AdminProductFormValues {
  return {
    name: product.name, slug: product.slug, sku: product.sku, barcode: product.barcode ?? "", brand: product.brand, category: product.category,
    subcategory: product.subcategory ?? "", shortDescription: product.shortDescription ?? "", fullDescription: product.fullDescription ?? "",
    specificationsText: product.specifications.map(({ name, value }) => `${name}=${value}`).join("\n"), featuresText: product.features.join("\n"),
    warrantyMonths: product.warranty?.durationMonths ?? 0, warrantyTerms: product.warranty?.terms ?? "", images: product.images.map(({ asset, alt }) => ({ asset, alt: alt ?? "" })),
    basePrice: product.basePrice / 100, salePrice: product.salePrice == null ? "" : product.salePrice / 100, costPrice: product.costPrice / 100, stock: product.stock, weightGrams: product.weightGrams ?? "",
    status: product.status, featured: product.featured, bestseller: product.bestseller, newArrival: product.newArrival, tagsText: product.tags.join(", "),
    seoTitle: product.seo?.title ?? "", seoDescription: product.seo?.description ?? "",
    variants: product.variants.map((variant) => ({ id: variant.id, attributesText: variant.attributes.map(({ name, value }) => `${name}=${value}`).join("\n"), sku: variant.sku, barcode: variant.barcode ?? "", imageAssetIdsText: variant.images.map(({ asset }) => asset).join("\n"), price: variant.price / 100, salePrice: variant.salePrice === undefined ? "" : variant.salePrice / 100, costPrice: variant.costPrice / 100, stock: variant.stock, weightGrams: variant.weightGrams ?? "", lengthCm: variant.dimensions?.lengthCm ?? "", widthCm: variant.dimensions?.widthCm ?? "", heightCm: variant.dimensions?.heightCm ?? "", status: variant.status })),
  };
}

function Section({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children: React.ReactNode }) {
  return <Card className="p-5 sm:p-7"><div className="border-b border-line pb-5"><p className="text-xs font-semibold uppercase tracking-[.16em] text-primary">{eyebrow}</p><h2 className="mt-1 text-xl font-semibold text-foreground">{title}</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-muted">{description}</p></div><div className="mt-6">{children}</div></Card>;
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
  const [imageSearch, setImageSearch] = useState("");
  const search = useDebouncedValue(imageSearch.trim(), 300);
  const categories = useQuery({ queryKey: ["admin", "taxonomy", "categories"], queryFn: taxonomyService.categories });
  const brands = useQuery({ queryKey: ["admin", "taxonomy", "brands"], queryFn: taxonomyService.brands });
  const media = useQuery({ queryKey: ["admin-product-media", search], queryFn: () => adminPlatformService.media({ q: search, kind: "image", status: "ready", limit: 48 }) });
  const mediaItems = media.data?.items ?? [];
  const productQuery = useQuery({ queryKey: ["admin-product", id], queryFn: () => adminProductService.get(id!), enabled: editing, refetchOnWindowFocus: false });
  const { register, control, handleSubmit, reset, setValue, setError, formState: { errors } } = useForm<AdminProductFormValues>({ defaultValues: emptyValues });
  const variants = useFieldArray({ control, name: "variants" });
  const images = useFieldArray({ control, name: "images" });
  const [featured, bestseller, newArrival] = useWatch({ control, name: ["featured", "bestseller", "newArrival"] });

  const [brandId, categoryId, subcategoryId] = useWatch({ control, name: ["brand", "category", "subcategory"] });
  const selectedImages = useWatch({ control, name: "images" });

  async function uploadImage(file: File) {
    setUploading(true);
    try {
      const uploaded = await adminPlatformService.uploadMedia(file, "product-gallery");
      images.append({ asset: uploaded.id, alt: uploaded.alt ?? "" });
      await queryClient.invalidateQueries({ queryKey: ["admin-product-media"] });
      toast("Photo added. Save the product to publish your changes.", "success");
    } catch (error) {
      toast(getErrorMessage(error), "error");
    } finally {
      setUploading(false);
    }
  }

  useEffect(() => { if (productQuery.data) reset(toFormValues(productQuery.data)); }, [productQuery.data, reset]);

  const submit = handleSubmit(async (raw) => {
    setSubmitError("");
    const slug = raw.slug || (raw.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || raw.sku.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
    const values = { ...raw, slug };
    const parsed = adminProductFormSchema.safeParse(values);
    if (!parsed.success) {
      parsed.error.issues.forEach((issue, index) => setError(issue.path.join(".") as FieldPath<AdminProductFormValues>, { message: issue.message }, { shouldFocus: index === 0 }));
      return;
    }
    setSaving(true);
    try {
      const payload = { ...toProductPayload(values), videos: productQuery.data?.videos ?? [] } as ProductPayload;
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
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><Link to="/admin/products" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-muted hover:text-foreground"><ArrowLeft className="size-4" />Products</Link><p className="mt-4 text-xs font-semibold uppercase tracking-[.18em] text-primary">Catalog studio</p><h1 className="type-heading mt-2">{editing ? "Edit product" : "Create product"}</h1><p className="mt-2 text-sm text-muted">Set the name, price, stock, and photos. Choose Active when the product is ready to sell.</p></div><Button onClick={() => void submit()} disabled={saving || uploading}><Save className="size-4" />{saving ? "Saving…" : "Save product"}</Button></div>
    {submitError ? <div className="mb-6"><ErrorState message={submitError} /></div> : null}
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <Section eyebrow="01" title="Basic information" description="Core identity and customer-facing product story."><div className="grid gap-4 md:grid-cols-2"><Input label="Product name" error={errors.name?.message} {...register("name")} /><Input label="Product link name" hint="Leave blank to generate it from the name or product code." error={errors.slug?.message} {...register("slug")} /><Input label="Product code (SKU)" hint="Use a unique code, for example BAG-001." error={errors.sku?.message} {...register("sku")} /><Input label="Barcode" error={errors.barcode?.message} {...register("barcode")} /><Select label="Brand" value={brandId} error={errors.brand?.message} {...register("brand")}><option value="">Choose a brand</option>{brandId && !brands.data?.some(({ id }) => id === brandId) ? <option value={brandId}>Current brand</option> : null}{brands.data?.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}</Select>
        <Select label="Category" value={categoryId} error={errors.category?.message} {...register("category", { onChange: () => setValue("subcategory", "", { shouldDirty: true }) })}><option value="">Choose a category</option>{categoryId && !categories.data?.some(({ id, parent }) => id === categoryId && !parent) ? <option value={categoryId}>Current category</option> : null}{categories.data?.filter(({ parent }) => !parent).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</Select>
        <Select label="Subcategory (optional)" value={subcategoryId} disabled={!categoryId} error={errors.subcategory?.message} {...register("subcategory")}><option value="">No subcategory</option>{subcategoryId && !categories.data?.some(({ id, parent }) => id === subcategoryId && parent === categoryId) ? <option value={subcategoryId}>Current subcategory</option> : null}{categories.data?.filter(({ parent }) => parent === categoryId).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</Select>
        <p className="text-xs text-muted md:col-span-2">{brands.isError || categories.isError ? "Could not load all brands and categories. " : "Missing an option? "}<Link to="/admin/brands" className="text-primary underline">Manage brands</Link>{" · "}<Link to="/admin/categories" className="text-primary underline">Manage categories</Link></p><Textarea className="md:col-span-2" label="Short description" error={errors.shortDescription?.message} {...register("shortDescription")} /><Textarea className="md:col-span-2 min-h-40" label="Full description" error={errors.fullDescription?.message} {...register("fullDescription")} /></div></Section>
      <Section eyebrow="02" title="Pricing" description="Amounts are entered in BDT and stored safely as minor units."><div className="grid gap-4 sm:grid-cols-3"><Input label="Base price (BDT)" type="number" step="0.01" error={errors.basePrice?.message as string | undefined} {...register("basePrice")} /><Input label="Sale price (BDT)" type="number" step="0.01" error={errors.salePrice?.message as string | undefined} {...register("salePrice")} /><Input label="Cost price (BDT)" type="number" step="0.01" error={errors.costPrice?.message as string | undefined} {...register("costPrice")} /></div></Section>
      <Section eyebrow="03" title="Inventory" description="Simple products hold stock here. Variant products hold stock and shipping weight on each variant."><div className="grid gap-4 sm:grid-cols-2"><Input label="Available stock" type="number" error={errors.stock?.message as string | undefined} {...register("stock")} /><Input label="Shipping weight (grams)" type="number" hint="Used for weight-based delivery rules" error={errors.weightGrams?.message as string | undefined} {...register("weightGrams")} /></div></Section>
      <Section eyebrow="04" title="Variants" description="Use any attribute combination—one Name=Value pair per line. No category-specific rules."><div className="grid gap-4"><AnimatePresence initial={false}>{variants.fields.map((field, index) => <motion.div key={field.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-card border border-line bg-background/55 p-4"><input type="hidden" {...register(`variants.${index}.id`)} /><div className="mb-4 flex items-center justify-between"><h3 className="font-semibold">Variant {index + 1}</h3><Button size="sm" variant="ghost" onClick={() => variants.remove(index)} aria-label={`Remove variant ${index + 1}`}><Trash2 className="size-4" />Remove</Button></div><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"><Textarea label="Attributes" hint={'Example: Storage=256GB\nColor=Black'} error={errors.variants?.[index]?.attributesText?.message} {...register(`variants.${index}.attributesText`)} /><Input label="Variant SKU" error={errors.variants?.[index]?.sku?.message} {...register(`variants.${index}.sku`)} /><Input label="Barcode" {...register(`variants.${index}.barcode`)} /><Textarea label="Variant image IDs" hint="One ready MediaAsset ID per line" error={errors.variants?.[index]?.imageAssetIdsText?.message} {...register(`variants.${index}.imageAssetIdsText`)} /><Input label="Price (BDT)" type="number" step="0.01" {...register(`variants.${index}.price`)} /><Input label="Sale price (BDT)" type="number" step="0.01" {...register(`variants.${index}.salePrice`)} /><Input label="Cost price (BDT)" type="number" step="0.01" {...register(`variants.${index}.costPrice`)} /><Input label="Stock" type="number" {...register(`variants.${index}.stock`)} /><Input label="Weight (grams)" type="number" {...register(`variants.${index}.weightGrams`)} /><Input label="Length (cm)" type="number" step="0.1" {...register(`variants.${index}.lengthCm`)} /><Input label="Width (cm)" type="number" step="0.1" {...register(`variants.${index}.widthCm`)} /><Input label="Height (cm)" type="number" step="0.1" {...register(`variants.${index}.heightCm`)} /><Select label="Status" {...register(`variants.${index}.status`)}><option value="active">Active</option><option value="disabled">Disabled</option></Select></div></motion.div>)}</AnimatePresence><Button className="justify-self-start" variant="outline" onClick={() => variants.append({ attributesText: "", sku: "", barcode: "", imageAssetIdsText: "", price: 0, salePrice: "", costPrice: 0, stock: 0, weightGrams: "", lengthCm: "", widthCm: "", heightCm: "", status: "active" })}><Plus className="size-4" />Add variant</Button></div></Section>
      <Section eyebrow="05" title="Product photos" description="Upload a photo or choose one from your library. The first photo appears on the product card.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Upload photo" type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={uploading} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void uploadImage(file); }} />
          <Input label="Search saved photos" value={imageSearch} onChange={(event) => setImageSearch(event.target.value)} />
          <Select className="sm:col-span-2" label="Choose a saved photo" value="" onChange={(event) => {
            const item = mediaItems.find(({ id }) => id === event.target.value);
            if (item) images.append({ asset: item.id, alt: item.alt ?? "" });
          }}><option value="">{media.isPending ? "Loading photos…" : "Select a photo to add"}</option>{mediaItems.filter(({ id }) => !selectedImages.some(({ asset }) => asset === id)).map((image) => <option key={image.id} value={image.id}>{image.alt || image.originalName || image.storageKey.split("/").at(-1)}</option>)}</Select>
        </div>
        {uploading ? <p className="mt-3 text-sm text-muted" role="status">Uploading photo…</p> : null}
        {media.isError ? <p className="mt-3 text-sm text-error" role="alert">Could not load saved photos. Try again or open Images &amp; media.</p> : null}
        <ul className="mt-4 grid gap-3">{images.fields.map((field, index) => {
          const image = mediaItems.find(({ id }) => id === field.asset);
          return <li key={field.id} className="grid items-start gap-3 rounded-card border border-line p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
            <input type="hidden" {...register(`images.${index}.asset`)} />
            {image?.publicUrl ? <img src={image.publicUrl} alt="" className="size-14 rounded-md object-cover" /> : <span className="grid size-14 place-items-center rounded-md bg-accent/25"><ImagePlus className="size-5 text-primary" aria-hidden="true" /></span>}
            <Input label={index === 0 ? "Main photo description" : `Photo ${index + 1} description`} error={errors.images?.[index]?.alt?.message ?? errors.images?.[index]?.asset?.message} {...register(`images.${index}.alt`)} />
            <div className="flex flex-wrap gap-1 self-end">{index > 0 ? <Button size="sm" variant="outline" onClick={() => images.move(index, 0)}>Make main photo</Button> : null}<Button size="sm" variant="ghost" onClick={() => images.remove(index)} aria-label={`Remove photo ${index + 1}`}><Trash2 className="size-4" aria-hidden="true" /></Button></div>
          </li>;
        })}</ul>
      </Section>
      <Section eyebrow="06" title="Specifications & features" description="Structured specifications power comparison; features remain concise selling points."><div className="grid gap-4 md:grid-cols-2"><Textarea label="Specifications" hint={'One per line: Connectivity=Bluetooth 5.4'} error={errors.specificationsText?.message} {...register("specificationsText")} /><Textarea label="Features" hint="One feature per line" error={errors.featuresText?.message} {...register("featuresText")} /></div></Section>
      <Section eyebrow="07" title="Warranty" description="Clear coverage details build confidence before purchase."><div className="grid gap-4 md:grid-cols-[14rem_1fr]"><Input label="Duration (months)" type="number" {...register("warrantyMonths")} /><Textarea label="Warranty terms" {...register("warrantyTerms")} /></div></Section>
      <Section eyebrow="08" title="SEO" description="Search-friendly metadata with safe editorial limits."><div className="grid gap-4 md:grid-cols-2"><Input label="SEO title" error={errors.seoTitle?.message} {...register("seoTitle")} /><Textarea label="SEO description" error={errors.seoDescription?.message} {...register("seoDescription")} /><Input className="md:col-span-2" label="Tags" hint="Comma separated" {...register("tagsText")} /></div></Section>
      <Section eyebrow="09" title="Visibility" description="Control publishing and merchandising without deleting catalog history."><div className="grid gap-4 sm:grid-cols-2"><Select label="Product status" {...register("status")}><option value="draft">Draft</option><option value="active">Active</option><option value="disabled">Disabled</option><option value="archived">Archived</option></Select><div className="grid content-start gap-1 sm:pt-6"><Checkbox label="Featured" checked={featured} onCheckedChange={(value) => setValue("featured", value === true)} /><Checkbox label="Bestseller" checked={bestseller} onCheckedChange={(value) => setValue("bestseller", value === true)} /><Checkbox label="New arrival" checked={newArrival} onCheckedChange={(value) => setValue("newArrival", value === true)} /></div></div></Section>
      <div className="sticky bottom-4 z-10 flex justify-end rounded-card border border-line bg-surface/90 p-3 shadow-overlay backdrop-blur"><Button type="submit" disabled={saving}><Save className="size-4" />{saving ? "Saving…" : "Save product"}</Button></div>
    </form>
  </motion.main>;
}
