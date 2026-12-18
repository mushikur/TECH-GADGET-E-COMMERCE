import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Edit3, PackagePlus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form-controls";
import { ConfirmationDialog } from "@/components/ui/overlays";
import { Pagination } from "@/components/ui/pagination";
import { PriceDisplay } from "@/components/ui/price-display";
import { refreshCatalog } from "@/lib/catalog-cache";
import { adminProductService, type AdminProductRecord, type ProductStatus } from "@/services/admin-product-service";
import { getErrorMessage } from "@/utils/get-error-message";

const tones: Record<ProductStatus, "neutral" | "success" | "warning" | "error"> = { draft: "neutral", active: "success", disabled: "warning", archived: "error" };

type RowAction = "archive" | "restore" | "enable" | "disable" | "duplicate" | "delete";

function Actions({ product, busy, run }: { product: AdminProductRecord; busy: boolean; run: (action: RowAction) => void }) {
  const deleted = Boolean(product.deletedAt);
  const [selectedAction, setSelectedAction] = useState<RowAction | "">("");

  const options: Array<{ value: RowAction; label: string }> = deleted
    ? [{ value: "restore", label: "Restore" }]
    : [
        { value: "duplicate", label: "Duplicate" },
        product.status === "active"
          ? { value: "disable", label: "Disable" }
          : { value: "enable", label: "Enable" },
        ...(product.status !== "archived" ? [{ value: "archive" as const, label: "Archive" }] : []),
        { value: "delete", label: "Delete" },
      ];

  function applyAction() {
    if (!selectedAction || busy || selectedAction === "delete") return;
    const action = selectedAction;
    setSelectedAction("");
    run(action);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
      <Button asChild size="sm" variant="outline" className="shrink-0">
        <Link to={`/admin/products/${product.id}/edit`}>
          <Edit3 className="size-3.5" />Edit
        </Link>
      </Button>
      <div className="relative shrink-0">
        <select
          aria-label={`Choose action for ${product.name}`}
          value={selectedAction}
          disabled={busy}
          onChange={(event) => setSelectedAction(event.target.value as RowAction | "")}
          className="theme-control h-9 w-32 cursor-pointer appearance-none pl-3 pr-8 text-xs font-medium text-foreground disabled:opacity-50"
        >
          <option value="">Action…</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
      </div>
      {selectedAction === "delete" ? (
        <ConfirmationDialog
          trigger={
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="shrink-0 border-error/40 text-error hover:border-error hover:bg-error/10"
              disabled={busy}
            >
              Apply
            </Button>
          }
          title={`Delete "${product.name}"?`}
          description="This product will disappear from the storefront but remain recoverable. Historical order snapshots will not change."
          confirmLabel="Delete product"
          onConfirm={() => {
            setSelectedAction("");
            run("delete");
          }}
        />
      ) : (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="shrink-0"
          disabled={busy || !selectedAction}
          onClick={applyAction}
        >
          Apply
        </Button>
      )}
    </div>
  );
}

export function AdminProductsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ProductStatus | "">("");
  const [deleted, setDeleted] = useState<"true" | "false" | "all">("false");
  const [busyId, setBusyId] = useState("");
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [message, setMessage] = useState("");
  const products = useQuery({ queryKey: ["admin-products", page, query, status, deleted], queryFn: () => adminProductService.list({ page, ...(query ? { q: query } : {}), ...(status ? { status } : {}), deleted }) });
  const data = products.data;
  const selectableItems = (data?.items ?? []).filter((item) => !item.deletedAt);
  const visibleSelectedIds = selectableItems.filter((item) => selectedIds.has(item.id)).map((item) => item.id);
  const allSelected = selectableItems.length > 0 && visibleSelectedIds.length === selectableItems.length;

  function toggleOne(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(selectableItems.map((item) => item.id)));
    }
  }

  async function deleteSelected() {
    if (!visibleSelectedIds.length || bulkDeleting) return;
    setBulkDeleting(true);
    setMessage("");
    try {
      const results = await Promise.allSettled(visibleSelectedIds.map((id) => adminProductService.remove(id)));
      const succeeded = results.filter((result) => result.status === "fulfilled").length;
      const failed = results.length - succeeded;
      setSelectedIds(new Set());
      await refreshCatalog(queryClient);
      setMessage(
        failed === 0
          ? `${succeeded} product${succeeded > 1 ? "s" : ""} safely deleted. Order history remains intact.`
          : `${succeeded} product${succeeded === 1 ? "" : "s"} deleted, ${failed} failed.`,
      );
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setBulkDeleting(false);
    }
  }

  async function run(product: AdminProductRecord, action: "archive" | "restore" | "enable" | "disable" | "duplicate" | "delete") {
    setBusyId(product.id); setMessage("");
    try {
      if (action === "delete") await adminProductService.remove(product.id);
      else await adminProductService.action(product.id, action);
      setSelectedIds((current) => {
        if (!current.has(product.id)) return current;
        const next = new Set(current);
        next.delete(product.id);
        return next;
      });
      setMessage(action === "delete" ? "Product safely deleted. Its order history remains intact." : `Product ${action} operation completed.`);
      await refreshCatalog(queryClient);
    } catch (error) { setMessage(getErrorMessage(error)); }
    finally { setBusyId(""); }
  }

  return <main className="page-container py-8 sm:py-12">
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.18em] text-primary">Admin catalog</p><h1 className="type-heading mt-2">Product management</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Add products or open an existing product to change its price, stock or photos.</p></div><Button asChild><Link to="/admin/products/new"><PackagePlus className="size-4" />Add product</Link></Button></div>
    <Card className="mb-5 p-4 sm:p-5"><div className="grid gap-3 md:grid-cols-[1fr_12rem_12rem]"><Input label="Search catalog" placeholder="Name or SKU" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); setSelectedIds(new Set()); }} /><Select label="Status" value={status} onChange={(event) => { setStatus(event.target.value as ProductStatus | ""); setPage(1); setSelectedIds(new Set()); }}><option value="">All statuses</option><option value="draft">Draft</option><option value="active">Active</option><option value="disabled">Disabled</option><option value="archived">Archived</option></Select><Select label="Records" value={deleted} onChange={(event) => { setDeleted(event.target.value as typeof deleted); setPage(1); setSelectedIds(new Set()); }}><option value="false">Current</option><option value="true">Deleted</option><option value="all">All records</option></Select></div></Card>
    {message ? <p role="status" className="mb-5 rounded-card border border-line bg-accent/15 px-4 py-3 text-sm text-foreground">{message}</p> : null}
    {products.isError ? <ErrorState message={getErrorMessage(products.error)} onRetry={() => void products.refetch()} /> : products.isLoading || !data ? <LoadingState label="Loading catalog…" /> : data.items.length === 0 ? <EmptyState title="No products found" description="Adjust the filters or add the first product to this catalog." action={<Button asChild><Link to="/admin/products/new">Add product</Link></Button>} /> : <>
      {selectableItems.length > 0 ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface px-4 py-3">
          <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleAll}
              disabled={bulkDeleting}
              aria-label="Select all products on this page"
              className="size-4 rounded border-line accent-primary"
            />
            <span>
              {visibleSelectedIds.length > 0
                ? `${visibleSelectedIds.length} product${visibleSelectedIds.length > 1 ? "s" : ""} selected`
                : `Select all (${selectableItems.length})`}
            </span>
          </label>
          {visibleSelectedIds.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" variant="ghost" disabled={bulkDeleting} onClick={() => setSelectedIds(new Set())}>Clear</Button>
              <ConfirmationDialog
                trigger={
                  <Button type="button" size="sm" variant="outline" className="border-error/40 text-error hover:border-error hover:bg-error/10" disabled={bulkDeleting}>
                    <Trash2 className="size-3.5" />
                    {bulkDeleting ? "Deleting…" : `Delete selected (${visibleSelectedIds.length})`}
                  </Button>
                }
                title={`Safely delete ${visibleSelectedIds.length} product${visibleSelectedIds.length > 1 ? "s" : ""}?`}
                description="Selected products will disappear from the storefront but remain recoverable. Historical order snapshots will not change."
                confirmLabel={`Delete ${visibleSelectedIds.length} product${visibleSelectedIds.length > 1 ? "s" : ""}`}
                onConfirm={() => void deleteSelected()}
              />
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="grid gap-4 lg:hidden">{data.items.map((product) => {
        const isSelected = selectedIds.has(product.id);
        return <Card key={product.id} className={`p-5 ${isSelected ? "border-primary/60 bg-accent/10" : ""}`}><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-start gap-3">{!product.deletedAt ? <input type="checkbox" checked={isSelected} onChange={() => toggleOne(product.id)} disabled={bulkDeleting} aria-label={`Select ${product.name}`} className="mt-1 size-4 shrink-0 rounded border-line accent-primary" /> : null}<div className="min-w-0"><Link to={`/admin/products/${product.id}/edit`} className="block wrap-anywhere font-semibold text-primary hover:underline">{product.name}</Link><p className="mt-1 text-xs text-muted">{product.sku}</p></div></div><Badge tone={product.deletedAt ? "error" : tones[product.status]}>{product.deletedAt ? "deleted" : product.status}</Badge></div><PriceDisplay className="mt-4" amount={(product.salePrice ?? product.basePrice) / 100} {...(product.salePrice === undefined ? {} : { originalAmount: product.basePrice / 100 })} /><div className="mt-5 border-t border-line pt-4"><Actions product={product} busy={busyId === product.id || bulkDeleting} run={(action) => void run(product, action)} /></div></Card>;
      })}</div>
      <Card className="hidden overflow-x-auto lg:block"><table className="w-full min-w-[920px] border-collapse text-left"><thead><tr className="border-b border-line text-xs uppercase tracking-[.12em] text-muted"><th className="w-12 px-4 py-4">{selectableItems.length > 0 ? <input type="checkbox" checked={allSelected} onChange={toggleAll} disabled={bulkDeleting} aria-label="Select all products" className="size-4 rounded border-line accent-primary" /> : null}</th><th className="whitespace-nowrap px-4 py-4">Product</th><th className="whitespace-nowrap px-4 py-4">Price</th><th className="whitespace-nowrap px-4 py-4">Stock</th><th className="whitespace-nowrap px-4 py-4">Status</th><th className="whitespace-nowrap px-4 py-4">Actions</th></tr></thead><tbody>{data.items.map((product) => {
        const isSelected = selectedIds.has(product.id);
        return <tr key={product.id} className={`border-b border-line/70 last:border-0 ${isSelected ? "bg-accent/10" : ""}`}><td className="w-12 px-4 py-4">{!product.deletedAt ? <input type="checkbox" checked={isSelected} onChange={() => toggleOne(product.id)} disabled={bulkDeleting} aria-label={`Select ${product.name}`} className="size-4 rounded border-line accent-primary" /> : null}</td><td className="min-w-[14rem] px-4 py-4"><Link to={`/admin/products/${product.id}/edit`} className="font-semibold text-primary hover:underline">{product.name}</Link><p className="mt-1 text-xs text-muted">{product.sku}</p></td><td className="whitespace-nowrap px-4 py-4"><PriceDisplay amount={(product.salePrice ?? product.basePrice) / 100} {...(product.salePrice === undefined ? {} : { originalAmount: product.basePrice / 100 })} /></td><td className="whitespace-nowrap px-4 py-4 text-sm">{product.stock}</td><td className="whitespace-nowrap px-4 py-4"><Badge tone={product.deletedAt ? "error" : tones[product.status]}>{product.deletedAt ? "deleted" : product.status}</Badge></td><td className="px-4 py-4"><Actions product={product} busy={busyId === product.id || bulkDeleting} run={(action) => void run(product, action)} /></td></tr>;
      })}</tbody></table></Card>
      <div className="mt-6 flex justify-end"><Pagination page={data.pagination.page} pageCount={data.pagination.totalPages} onPageChange={(nextPage) => { setPage(nextPage); setSelectedIds(new Set()); }} /></div>
    </>}
  </main>;
}
