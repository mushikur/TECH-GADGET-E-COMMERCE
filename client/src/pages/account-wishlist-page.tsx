import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HeartOff, ShoppingBag } from "lucide-react";
import { Link } from "react-router";

import { AccountPageHeading } from "@/components/account/account-ui";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PriceDisplay } from "@/components/ui/price-display";
import { useAuth } from "@/hooks/use-auth";
import { accountService } from "@/services/account-service";
import { getErrorMessage } from "@/utils/get-error-message";

export function AccountWishlistPage() {
  const { user } = useAuth();
  const client = useQueryClient();
  const queryKey = ["account-wishlist", user?.id];
  const query = useQuery({ queryKey, queryFn: accountService.wishlist });
  const remove = useMutation({ mutationFn: accountService.removeWishlist, onSuccess: (products) => { client.setQueryData(queryKey, products); void client.invalidateQueries({ queryKey: ["account-dashboard"] }); } });
  return <div><AccountPageHeading eyebrow="Saved for later" title="Wishlist" description="A focused shortlist of the tech you want to compare or buy next." />
    {query.isPending ? <LoadingState label="Loading wishlist…" /> : query.isError ? <ErrorState message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} /> : query.data.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{query.data.map((product) => <Card key={product.id} className="group overflow-hidden"><div className="aspect-[4/3] overflow-hidden bg-background">{product.image ? <img src={product.image.url} alt={product.image.alt} className="size-full object-contain p-5 transition-transform duration-normal group-hover:scale-105" loading="lazy" /> : <div className="grid size-full place-items-center text-sm text-muted">Product image</div>}</div><div className="p-5"><p className="text-xs font-bold uppercase tracking-[.14em] text-primary">{product.brand}</p><h3 className="mt-2 line-clamp-2 min-h-12 font-semibold">{product.name}</h3><div className="mt-3"><PriceDisplay amount={product.price} originalAmount={product.originalPrice} /></div><p className={`mt-2 text-xs font-semibold ${product.inStock ? "text-success" : "text-error"}`}>{product.inStock ? "In stock" : "Out of stock"}</p><div className="mt-4 grid grid-cols-[1fr_auto] gap-2"><Button asChild><Link to={`/products/${product.slug}`}><ShoppingBag className="size-4" />View product</Link></Button><Button variant="outline" aria-label={`Remove ${product.name} from wishlist`} onClick={() => remove.mutate(product.id)} disabled={remove.isPending}><HeartOff className="size-4" /></Button></div></div></Card>)}</div> : <EmptyState title="Your wishlist is clear" description="Save products from the storefront and they’ll stay synced to your account." action={<Button asChild><Link to="/shop">Discover gadgets</Link></Button>} />}
  </div>;
}
