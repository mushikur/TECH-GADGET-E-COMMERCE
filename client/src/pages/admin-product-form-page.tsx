import { useQuery } from "@tanstack/react-query";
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
    warrantyMonths: product.warranty.durationMonths, warrantyTerms: product.warranty.terms ?? "", images: product.images.map(({ asset, alt }) => ({ asset, alt: alt ?? "" })),
    basePrice: product.basePrice / 100, salePrice: product.salePrice === undefined ? "" : product.salePrice / 100, costPrice: product.costPrice / 100, stock: product.stock, weightGrams: product.weightGrams ?? "",
    status: product.status, featured: product.featured, bestseller: product.bestseller, newArrival: product.newArrival, tagsText: product.tags.join(", "),
    seoTitle: product.seo.title ?? "", seoDescription: product.seo.description ?? "",
    variants: product.variants.map((variant) => ({ id: variant.id, attributesText: variant.attributes.map(({ name, value }) => `${name}=${value}`).join("\n"), sku: variant.sku, barcode: variant.barcode ?? "", imageAssetIdsText: variant.images.map(({ asset }) => asset).join("\n"), price: variant.price / 100, salePrice: variant.salePrice === undefined ? "" : variant.salePrice / 100, costPrice: variant.costPrice / 100, stock: variant.stock, weightGrams: variant.weightGrams ?? "", lengthCm: variant.dimensions?.lengthCm ?? "", widthCm: variant.dimensions?.widthCm ?? "", heightCm: variant.dimensions?.heightCm ?? "", status: variant.status })),
  };
}

function Section({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children: React.ReactNode }) {
  return <Card className="p-5 sm:p-7"><div className="border-b border-line pb-5"><p className="text-xs font-semibold uppercase tracking-[.16em] text-primary">{eyebrow}</p><h2 className="mt-1 text-xl font-semibold text-foreground">{title}</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-muted">{description}</p></div><div className="mt-6">{children}</div></Card>;
}

export function AdminProductFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const editing = Boolean(id);
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);
  const productQuery = useQuery({ queryKey: ["admin-product", id], queryFn: () => adminProductService.get(id!), enabled: editing });
  const { register, control, handleSubmit, reset, setValue, setError, formState: { errors } } = useForm<AdminProductFormValues>({ defaultValues: emptyValues });
  const variants = useFieldArray({ control, name: "variants" });
  const images = useFieldArray({ control, name: "images" });
  const [featured, bestseller, newArrival] = useWatch({ control, name: ["featured", "bestseller", "newArrival"] });

  useEffect(() => { if (productQuery.data) reset(toFormValues(productQuery.data)); }, [productQuery.data, reset]);

  const submit = handleSubmit(async (raw) => {
    setSubmitError("");
    const parsed = adminProductFormSchema.safeParse(raw);
    if (!parsed.success) {
      parsed.error.issues.forEach((issue) => setError(issue.path.join(".") as FieldPath<AdminProductFormValues>, { message: issue.message }));
      return;
    }
    setSaving(true);
    try {
      const payload = toProductPayload(raw) as ProductPayload;
      const saved = editing ? await adminProductService.update(id!, payload) : await adminProductService.create(payload);
      navigate(`/admin/products/${saved.id}/edit`, { replace: true });
    } catch (error) { setSubmitError(getErrorMessage(error)); }
    finally { setSaving(false); }
  });

  if (productQuery.isLoading) return <div className="page-container py-20"><LoadingState label="Loading product workspace…" /></div>;
  if (productQuery.isError) return <div className="page-container py-16"><ErrorState message={getErrorMessage(productQuery.error)} onRetry={() => void productQuery.refetch()} /></div>;

  return <motion.main initial="hidden" animate="visible" variants={motionPresets.page} transition={motionTransition} className="page-container py-8 sm:py-12">
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><Link to="/admin/products" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-muted hover:text-foreground"><ArrowLeft className="size-4" />Products</Link><p className="mt-4 text-xs font-semibold uppercase tracking-[.18em] text-primary">Catalog studio</p><h1 className="type-heading mt-2">{editing ? "Edit product" : "Create product"}</h1><p className="mt-2 text-sm text-muted">Flexible catalog data, pricing, inventory, media, and visibility in one workspace.</p></div><Button onClick={() => void submit()} disabled={saving}><Save className="size-4" />{saving ? "Saving…" : "Save product"}</Button></div>
    {submitError ? <div className="mb-6"><ErrorState message={submitError} /></div> : null}
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <Section eyebrow="01" title="Basic information" description="Core identity and customer-facing product story."><div className="grid gap-4 md:grid-cols-2"><Input label="Product name" error={errors.name?.message} {...register("name")} /><Input label="URL slug" error={errors.slug?.message} {...register("slug")} /><Input label="SKU" error={errors.sku?.message} {...register("sku")} /><Input label="Barcode" error={errors.barcode?.message} {...register("barcode")} /><Input label="Brand ID" hint="Existing Brand ObjectId" error={errors.brand?.message} {...register("brand")} /><Input label="Category ID" hint="Existing Category ObjectId" error={errors.category?.message} {...register("category")} /><Input label="Subcategory ID" error={errors.subcategory?.message} {...register("subcategory")} /><Textarea className="md:col-span-2" label="Short description" error={errors.shortDescription?.message} {...register("shortDescription")} /><Textarea className="md:col-span-2 min-h-40" label="Full description" error={errors.fullDescription?.message} {...register("fullDescription")} /></div></Section>
      <Section eyebrow="02" title="Pricing" description="Amounts are entered in BDT and stored safely as minor units."><div className="grid gap-4 sm:grid-cols-3"><Input label="Base price (BDT)" type="number" step="0.01" error={errors.basePrice?.message as string | undefined} {...register("basePrice")} /><Input label="Sale price (BDT)" type="number" step="0.01" error={errors.salePrice?.message as string | undefined} {...register("salePrice")} /><Input label="Cost price (BDT)" type="number" step="0.01" error={errors.costPrice?.message as string | undefined} {...register("costPrice")} /></div></Section>
      <Section eyebrow="03" title="Inventory" description="Simple products hold stock here. Variant products hold stock and shipping weight on each variant."><div className="grid gap-4 sm:grid-cols-2"><Input label="Available stock" type="number" error={errors.stock?.message as string | undefined} {...register("stock")} /><Input label="Shipping weight (grams)" type="number" hint="Used for weight-based delivery rules" error={errors.weightGrams?.message as string | undefined} {...register("weightGrams")} /></div></Section>
      <Section eyebrow="04" title="Variants" description="Use any attribute combination—one Name=Value pair per line. No category-specific rules."><div className="grid gap-4"><AnimatePresence initial={false}>{variants.fields.map((field, index) => <motion.div key={field.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-card border border-line bg-background/55 p-4"><input type="hidden" {...register(`variants.${index}.id`)} /><div className="mb-4 flex items-center justify-between"><h3 className="font-semibold">Variant {index + 1}</h3><Button size="sm" variant="ghost" onClick={() => variants.remove(index)} aria-label={`Remove variant ${index + 1}`}><Trash2 className="size-4" />Remove</Button></div><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"><Textarea label="Attributes" hint={'Example: Storage=256GB\nColor=Black'} error={errors.variants?.[index]?.attributesText?.message} {...register(`variants.${index}.attributesText`)} /><Input label="Variant SKU" error={errors.variants?.[index]?.sku?.message} {...register(`variants.${index}.sku`)} /><Input label="Barcode" {...register(`variants.${index}.barcode`)} /><Textarea label="Variant image IDs" hint="One ready MediaAsset ID per line" error={errors.variants?.[index]?.imageAssetIdsText?.message} {...register(`variants.${index}.imageAssetIdsText`)} /><Input label="Price (BDT)" type="number" step="0.01" {...register(`variants.${index}.price`)} /><Input label="Sale price (BDT)" type="number" step="0.01" {...register(`variants.${index}.salePrice`)} /><Input label="Cost price (BDT)" type="number" step="0.01" {...register(`variants.${index}.costPrice`)} /><Input label="Stock" type="number" {...register(`variants.${index}.stock`)} /><Input label="Weight (grams)" type="number" {...register(`variants.${index}.weightGrams`)} /><Input label="Length (cm)" type="number" step="0.1" {...register(`variants.${index}.lengthCm`)} /><Input label="Width (cm)" type="number" step="0.1" {...register(`variants.${index}.widthCm`)} /><Input label="Height (cm)" type="number" step="0.1" {...register(`variants.${index}.heightCm`)} /><Select label="Status" {...register(`variants.${index}.status`)}><option value="active">Active</option><option value="disabled">Disabled</option></Select></div></motion.div>)}</AnimatePresence><Button className="justify-self-start" variant="outline" onClick={() => variants.append({ attributesText: "", sku: "", barcode: "", imageAssetIdsText: "", price: 0, salePrice: "", costPrice: 0, stock: 0, weightGrams: "", lengthCm: "", widthCm: "", heightCm: "", status: "active" })}><Plus className="size-4" />Add variant</Button></div></Section>
      <Section eyebrow="05" title="Images" description="Attach ready MediaAsset records. Order determines storefront display priority."><div className="grid gap-4">{images.fields.map((field, index) => <div key={field.id} className="grid gap-3 rounded-card border border-line p-4 sm:grid-cols-[1fr_1fr_auto]"><Input label="Media asset ID" error={errors.images?.[index]?.asset?.message} {...register(`images.${index}.asset`)} /><Input label="Alt text" error={errors.images?.[index]?.alt?.message} {...register(`images.${index}.alt`)} /><Button className="self-end" variant="ghost" onClick={() => images.remove(index)} aria-label={`Remove image ${index + 1}`}><Trash2 className="size-4" /></Button></div>)}<Button className="justify-self-start" variant="outline" onClick={() => images.append({ asset: "", alt: "" })}><ImagePlus className="size-4" />Add image</Button></div></Section>
      <Section eyebrow="06" title="Specifications & features" description="Structured specifications power comparison; features remain concise selling points."><div className="grid gap-4 md:grid-cols-2"><Textarea label="Specifications" hint={'One per line: Connectivity=Bluetooth 5.4'} error={errors.specificationsText?.message} {...register("specificationsText")} /><Textarea label="Features" hint="One feature per line" error={errors.featuresText?.message} {...register("featuresText")} /></div></Section>
      <Section eyebrow="07" title="Warranty" description="Clear coverage details build confidence before purchase."><div className="grid gap-4 md:grid-cols-[14rem_1fr]"><Input label="Duration (months)" type="number" {...register("warrantyMonths")} /><Textarea label="Warranty terms" {...register("warrantyTerms")} /></div></Section>
      <Section eyebrow="08" title="SEO" description="Search-friendly metadata with safe editorial limits."><div className="grid gap-4 md:grid-cols-2"><Input label="SEO title" error={errors.seoTitle?.message} {...register("seoTitle")} /><Textarea label="SEO description" error={errors.seoDescription?.message} {...register("seoDescription")} /><Input className="md:col-span-2" label="Tags" hint="Comma separated" {...register("tagsText")} /></div></Section>
      <Section eyebrow="09" title="Visibility" description="Control publishing and merchandising without deleting catalog history."><div className="grid gap-4 sm:grid-cols-2"><Select label="Product status" {...register("status")}><option value="draft">Draft</option><option value="active">Active</option><option value="disabled">Disabled</option><option value="archived">Archived</option></Select><div className="grid content-start gap-1 sm:pt-6"><Checkbox label="Featured" checked={featured} onCheckedChange={(value) => setValue("featured", value === true)} /><Checkbox label="Bestseller" checked={bestseller} onCheckedChange={(value) => setValue("bestseller", value === true)} /><Checkbox label="New arrival" checked={newArrival} onCheckedChange={(value) => setValue("newArrival", value === true)} /></div></div></Section>
      <div className="sticky bottom-4 z-10 flex justify-end rounded-card border border-line bg-surface/90 p-3 shadow-overlay backdrop-blur"><Button type="submit" disabled={saving}><Save className="size-4" />{saving ? "Saving…" : "Save product"}</Button></div>
    </form>
  </motion.main>;
}
