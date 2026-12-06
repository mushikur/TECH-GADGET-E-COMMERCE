import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Copy, Edit3, PackagePlus, Power, RotateCcw, Trash2 } from "lucide-react";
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

function Actions({ product, busy, run }: { product: AdminProductRecord; busy: boolean; run: (action: "archive" | "restore" | "enable" | "disable" | "duplicate" | "delete") => void }) {
  const deleted = Boolean(product.deletedAt);
  return <div className="flex flex-wrap gap-2">
    <Button asChild size="sm" variant="outline"><Link to={`/admin/products/${product.id}/edit`}><Edit3 className="size-3.5" />Edit</Link></Button>
    {!deleted ? <Button size="sm" variant="ghost" disabled={busy} onClick={() => run("duplicate")}><Copy className="size-3.5" />Duplicate</Button> : null}
    {deleted ? <Button size="sm" variant="outline" disabled={busy} onClick={() => run("restore")}><RotateCcw className="size-3.5" />Restore</Button> : product.status === "active" ? <Button size="sm" variant="ghost" disabled={busy} onClick={() => run("disable")}><Power className="size-3.5" />Disable</Button> : <Button size="sm" variant="ghost" disabled={busy} onClick={() => run("enable")}><Power className="size-3.5" />Enable</Button>}
    {!deleted && product.status !== "archived" ? <Button size="sm" variant="ghost" disabled={busy} onClick={() => run("archive")}><Archive className="size-3.5" />Archive</Button> : null}
    {!deleted ? <ConfirmationDialog trigger={<Button size="sm" variant="ghost" disabled={busy}><Trash2 className="size-3.5" />Delete</Button>} title="Safely delete this product?" description="The product will disappear from the storefront but remain recoverable. Historical order snapshots will not change." confirmLabel="Delete safely" onConfirm={() => run("delete")} /> : null}
  </div>;
}

export function AdminProductsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ProductStatus | "">("");
  const [deleted, setDeleted] = useState<"true" | "false" | "all">("false");
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");
  const products = useQuery({ queryKey: ["admin-products", page, query, status, deleted], queryFn: () => adminProductService.list({ page, ...(query ? { q: query } : {}), ...(status ? { status } : {}), deleted }) });
  const data = products.data;

  async function run(product: AdminProductRecord, action: "archive" | "restore" | "enable" | "disable" | "duplicate" | "delete") {
    setBusyId(product.id); setMessage("");
    try {
      if (action === "delete") await adminProductService.remove(product.id);
      else await adminProductService.action(product.id, action);
      setMessage(action === "delete" ? "Product safely deleted. Its order history remains intact." : `Product ${action} operation completed.`);
      await refreshCatalog(queryClient);
    } catch (error) { setMessage(getErrorMessage(error)); }
    finally { setBusyId(""); }
  }

  return <main className="page-container py-8 sm:py-12">
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.18em] text-primary">Admin catalog</p><h1 className="type-heading mt-2">Product management</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Add products or open an existing product to change its price, stock or photos.</p></div><Button asChild><Link to="/admin/products/new"><PackagePlus className="size-4" />Add product</Link></Button></div>
    <Card className="mb-5 p-4 sm:p-5"><div className="grid gap-3 md:grid-cols-[1fr_12rem_12rem]"><Input label="Search catalog" placeholder="Name, SKU, or barcode" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} /><Select label="Status" value={status} onChange={(event) => { setStatus(event.target.value as ProductStatus | ""); setPage(1); }}><option value="">All statuses</option><option value="draft">Draft</option><option value="active">Active</option><option value="disabled">Disabled</option><option value="archived">Archived</option></Select><Select label="Records" value={deleted} onChange={(event) => { setDeleted(event.target.value as typeof deleted); setPage(1); }}><option value="false">Current</option><option value="true">Deleted</option><option value="all">All records</option></Select></div></Card>
    {message ? <p role="status" className="mb-5 rounded-card border border-line bg-accent/15 px-4 py-3 text-sm text-foreground">{message}</p> : null}
    {products.isError ? <ErrorState message={getErrorMessage(products.error)} onRetry={() => void products.refetch()} /> : products.isLoading || !data ? <LoadingState label="Loading catalog…" /> : data.items.length === 0 ? <EmptyState title="No products found" description="Adjust the filters or add the first product to this catalog." action={<Button asChild><Link to="/admin/products/new">Add product</Link></Button>} /> : <>
      <div className="grid gap-4 lg:hidden">{data.items.map((product) => <Card key={product.id} className="p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><Link to={`/admin/products/${product.id}/edit`} className="block wrap-anywhere font-semibold text-primary hover:underline">{product.name}</Link><p className="mt-1 text-xs text-muted">{product.sku}</p></div><Badge tone={product.deletedAt ? "error" : tones[product.status]}>{product.deletedAt ? "deleted" : product.status}</Badge></div><PriceDisplay className="mt-4" amount={(product.salePrice ?? product.basePrice) / 100} {...(product.salePrice === undefined ? {} : { originalAmount: product.basePrice / 100 })} /><div className="mt-5 border-t border-line pt-4"><Actions product={product} busy={busyId === product.id} run={(action) => void run(product, action)} /></div></Card>)}</div>
      <Card className="hidden overflow-x-auto lg:block"><table className="w-full min-w-[860px] border-collapse text-left"><thead><tr className="border-b border-line text-xs uppercase tracking-[.12em] text-muted"><th className="px-5 py-4">Product</th><th className="px-5 py-4">Price</th><th className="px-5 py-4">Stock</th><th className="px-5 py-4">Status</th><th className="px-5 py-4">Actions</th></tr></thead><tbody>{data.items.map((product) => <tr key={product.id} className="border-b border-line/70 last:border-0"><td className="px-5 py-4"><Link to={`/admin/products/${product.id}/edit`} className="font-semibold text-primary hover:underline">{product.name}</Link><p className="mt-1 text-xs text-muted">{product.sku}</p></td><td className="px-5 py-4"><PriceDisplay amount={(product.salePrice ?? product.basePrice) / 100} {...(product.salePrice === undefined ? {} : { originalAmount: product.basePrice / 100 })} /></td><td className="px-5 py-4 text-sm">{product.stock}</td><td className="px-5 py-4"><Badge tone={product.deletedAt ? "error" : tones[product.status]}>{product.deletedAt ? "deleted" : product.status}</Badge></td><td className="px-5 py-4"><Actions product={product} busy={busyId === product.id} run={(action) => void run(product, action)} /></td></tr>)}</tbody></table></Card>
      <div className="mt-6 flex justify-end"><Pagination page={data.pagination.page} pageCount={data.pagination.totalPages} onPageChange={setPage} /></div>
    </>}
  </main>;
}
