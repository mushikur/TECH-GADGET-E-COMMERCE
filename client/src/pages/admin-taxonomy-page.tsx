import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Boxes, Building2, FolderTree, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";

import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/form-controls";
import { ConfirmationDialog } from "@/components/ui/overlays";
import { useToast } from "@/components/ui/toast";
import { taxonomyService, type BrandRecord, type CategoryRecord, type TaxonomyStatus } from "@/services/taxonomy-service";
import { getErrorMessage } from "@/utils/get-error-message";

const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function AdminTaxonomyPage({ section = "all" }: { section?: "categories" | "brands" | "all" }) {
  const client = useQueryClient();
  const toast = useToast();
  const [categoryEdit, setCategoryEdit] = useState<CategoryRecord | null>(null);
  const [brandEdit, setBrandEdit] = useState<BrandRecord | null>(null);
  const categories = useQuery({ queryKey: ["admin", "taxonomy", "categories"], queryFn: taxonomyService.categories });
  const brands = useQuery({ queryKey: ["admin", "taxonomy", "brands"], queryFn: taxonomyService.brands });
  const refresh = async () => { await client.invalidateQueries({ queryKey: ["admin", "taxonomy"] }); await client.invalidateQueries({ queryKey: ["catalog", "facets"] }); };
  const mutation = useMutation({
    mutationFn: async (action: () => Promise<unknown>) => action(),
    onSuccess: async () => { await refresh(); toast("Catalog structure updated.", "success"); },
    onError: (error) => toast(getErrorMessage(error), "error"),
  });

  const submitCategory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = { name: String(data.get("name")), slug: String(data.get("slug")), parent: String(data.get("parent") || "") || null, description: String(data.get("description") || ""), sortOrder: Number(data.get("sortOrder") || 0), status: String(data.get("status")) as TaxonomyStatus };
    mutation.mutate(() => categoryEdit ? taxonomyService.updateCategory(categoryEdit.id, payload) : taxonomyService.createCategory(payload.parent ? { ...payload, parent: payload.parent } : { name: payload.name, slug: payload.slug, description: payload.description, sortOrder: payload.sortOrder, status: payload.status }), { onSuccess: () => { setCategoryEdit(null); form.reset(); } });
  };
  const submitBrand = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = { name: String(data.get("name")), slug: String(data.get("slug")), description: String(data.get("description") || ""), status: String(data.get("status")) as TaxonomyStatus };
    mutation.mutate(() => brandEdit ? taxonomyService.updateBrand(brandEdit.id, payload) : taxonomyService.createBrand(payload), { onSuccess: () => { setBrandEdit(null); form.reset(); } });
  };

  if (categories.isPending || brands.isPending) return <div className="page-container py-16"><LoadingState label="Loading catalog structure…" /></div>;
  if (categories.isError || brands.isError) return <div className="page-container py-16"><ErrorState message={getErrorMessage(categories.error ?? brands.error)} onRetry={() => { void categories.refetch(); void brands.refetch(); }} /></div>;
  const roots = categories.data.filter(({ parent }) => !parent);

  return <main className="page-container py-8 sm:py-12">
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Catalog architecture</p><h1 className="type-heading mt-2">{section === "categories" ? "Categories & subcategories" : section === "brands" ? "Brands" : "Categories, subcategories & brands"}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Build a clean discovery structure. Used taxonomies are hidden instead of deleted so product relationships stay safe.</p></div><Button asChild variant="outline"><Link to="/admin/products"><Boxes className="size-4" />Products</Link></Button></div>
    <div className={`grid gap-6 ${section === "all" ? "xl:grid-cols-2" : ""}`}>
      {section !== "brands" ? <section className={`grid items-start gap-6 ${section === "categories" ? "lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]" : "content-start gap-5"}`}>
        <Card className={`p-5 sm:p-6 ${section === "categories" ? "lg:sticky lg:top-24" : ""}`}><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-card bg-accent/30 text-primary"><FolderTree className="size-5" /></span><div><h2 className="type-product">{categoryEdit ? "Edit category" : "Add category"}</h2><p className="text-xs text-muted">Leave parent empty for a main category.</p></div></div>
          <form key={categoryEdit?.id ?? "new-category"} className="mt-5 grid gap-4" onSubmit={submitCategory}><div className="grid gap-4 sm:grid-cols-2"><Input label="Name" name="name" defaultValue={categoryEdit?.name} required onBlur={(event) => { const slug = event.currentTarget.form?.elements.namedItem("slug") as HTMLInputElement | null; if (slug && !slug.value) slug.value = slugify(event.currentTarget.value); }} /><Input label="Slug" name="slug" defaultValue={categoryEdit?.slug} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" /></div><Select label="Parent category" name="parent" defaultValue={categoryEdit?.parent ?? ""}><option value="">None — main category</option>{roots.filter(({ id }) => id !== categoryEdit?.id).map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</Select><Textarea label="Description" name="description" defaultValue={categoryEdit?.description} /><div className="grid gap-4 sm:grid-cols-2"><Input label="Sort order" name="sortOrder" type="number" min="0" defaultValue={categoryEdit?.sortOrder ?? 0} /><Select label="Visibility" name="status" defaultValue={categoryEdit?.status ?? "active"}><option value="active">Active</option><option value="hidden">Hidden</option></Select></div><div className="flex flex-wrap gap-2"><Button type="submit" disabled={mutation.isPending}><Plus className="size-4" />{categoryEdit ? "Save changes" : "Add category"}</Button>{categoryEdit ? <Button variant="ghost" onClick={() => setCategoryEdit(null)}><X className="size-4" />Cancel</Button> : null}</div></form>
        </Card>
        <TaxonomyList items={categories.data} roots={roots} onEdit={(item) => setCategoryEdit(item)} onToggle={(item) => mutation.mutate(() => taxonomyService.updateCategory(item.id, { status: item.status === "active" ? "hidden" : "active" }))} onDelete={(item) => mutation.mutate(() => taxonomyService.deleteCategory(item.id))} />
      </section> : null}
      {section !== "categories" ? <section className={`grid items-start gap-6 ${section === "brands" ? "lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]" : "content-start gap-5"}`}>
        <Card className={`p-5 sm:p-6 ${section === "brands" ? "lg:sticky lg:top-24" : ""}`}><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-card bg-accent/30 text-primary"><Building2 className="size-5" /></span><div><h2 className="type-product">{brandEdit ? "Edit brand" : "Add brand"}</h2><p className="text-xs text-muted">Brand names power storefront search.</p></div></div>
          <form key={brandEdit?.id ?? "new-brand"} className="mt-5 grid gap-4" onSubmit={submitBrand}><div className="grid gap-4 sm:grid-cols-2"><Input label="Name" name="name" defaultValue={brandEdit?.name} required onBlur={(event) => { const slug = event.currentTarget.form?.elements.namedItem("slug") as HTMLInputElement | null; if (slug && !slug.value) slug.value = slugify(event.currentTarget.value); }} /><Input label="Slug" name="slug" defaultValue={brandEdit?.slug} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" /></div><Textarea label="Description" name="description" defaultValue={brandEdit?.description} /><Select label="Visibility" name="status" defaultValue={brandEdit?.status ?? "active"}><option value="active">Active</option><option value="hidden">Hidden</option></Select><div className="flex flex-wrap gap-2"><Button type="submit" disabled={mutation.isPending}><Plus className="size-4" />{brandEdit ? "Save changes" : "Add brand"}</Button>{brandEdit ? <Button variant="ghost" onClick={() => setBrandEdit(null)}><X className="size-4" />Cancel</Button> : null}</div></form>
        </Card>
        <BrandList items={brands.data} onEdit={setBrandEdit} onToggle={(item) => mutation.mutate(() => taxonomyService.updateBrand(item.id, { status: item.status === "active" ? "hidden" : "active" }))} onDelete={(item) => mutation.mutate(() => taxonomyService.deleteBrand(item.id))} />
      </section> : null}
    </div>
  </main>;
}

function RowActions({ name, status, onEdit, onToggle, onDelete }: { name: string; status: TaxonomyStatus; onEdit: () => void; onToggle: () => void; onDelete: () => void }) {
  return <div className="flex flex-wrap gap-1"><Button size="sm" variant="ghost" onClick={onEdit}><Pencil className="size-3.5" />Edit</Button><Button size="sm" variant="ghost" onClick={onToggle}>{status === "active" ? "Hide" : "Show"}</Button><ConfirmationDialog trigger={<Button size="sm" variant="ghost" className="text-error"><Trash2 className="size-3.5" />Delete</Button>} title={`Delete ${name}?`} description="Deletion is allowed only when no products or child categories use this item. Otherwise hide it." confirmLabel="Delete" onConfirm={onDelete} /></div>;
}
function TaxonomyList({ items, roots, onEdit, onToggle, onDelete }: { items: CategoryRecord[]; roots: CategoryRecord[]; onEdit: (item: CategoryRecord) => void; onToggle: (item: CategoryRecord) => void; onDelete: (item: CategoryRecord) => void }) {
  const rootNames = new Map(roots.map((item) => [item.id, item.name]));
  return <Card><div className="border-b border-line px-5 py-4"><h2 className="font-semibold">Category structure</h2></div><div className="divide-y divide-line">{items.map((item) => <div key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><div className={item.parent ? "sm:pl-5" : ""}><div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-foreground">{item.name}</p><Badge tone={item.status === "active" ? "success" : "neutral"}>{item.status}</Badge></div><p className="mt-1 text-xs text-muted">{item.parent ? `Under ${rootNames.get(item.parent) ?? "category"}` : "Main category"} · /{item.slug}</p></div><RowActions name={item.name} status={item.status} onEdit={() => onEdit(item)} onToggle={() => onToggle(item)} onDelete={() => onDelete(item)} /></div>)}</div></Card>;
}
function BrandList({ items, onEdit, onToggle, onDelete }: { items: BrandRecord[]; onEdit: (item: BrandRecord) => void; onToggle: (item: BrandRecord) => void; onDelete: (item: BrandRecord) => void }) {
  return <Card><div className="border-b border-line px-5 py-4"><h2 className="font-semibold">Brands</h2></div><div className="divide-y divide-line">{items.map((item) => <div key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><div><div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-foreground">{item.name}</p><Badge tone={item.status === "active" ? "success" : "neutral"}>{item.status}</Badge></div><p className="mt-1 text-xs text-muted">/{item.slug}</p></div><RowActions name={item.name} status={item.status} onEdit={() => onEdit(item)} onToggle={() => onToggle(item)} onDelete={() => onDelete(item)} /></div>)}</div></Card>;
}
