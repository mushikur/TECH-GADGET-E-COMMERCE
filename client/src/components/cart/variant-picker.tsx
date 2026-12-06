import { useQuery } from "@tanstack/react-query";
import { Check, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";

import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/overlays";
import { useToast } from "@/components/ui/toast";
import { useCart } from "@/hooks/use-cart";
import { formatMoney } from "@/lib/money";
import { cartService } from "@/services/cart-service";
import { getErrorMessage } from "@/utils/get-error-message";

export interface VariantSelection { id: string; name: string; orderNow?: boolean }

export function VariantPicker({ product, onClose }: { product: VariantSelection | undefined; onClose: () => void }) {
  const { addItem, setOpen: setCartOpen } = useCart();
  const navigate = useNavigate();
  const toast = useToast();
  const [selected, setSelected] = useState("");
  const [adding, setAdding] = useState(false);
  const query = useQuery({ queryKey: ["purchase-options", product?.id], queryFn: () => cartService.purchaseOptions(product!.id), enabled: Boolean(product) });
  const effectiveSelected = query.data?.options.some((candidate) => candidate.id === selected) ? selected : (query.data?.options.find((candidate) => candidate.inStock)?.id ?? "");
  const option = query.data?.options.find((candidate) => candidate.id === effectiveSelected);
  const add = async () => {
    if (!product || !option?.inStock) return;
    if (product.orderNow) {
      onClose();
      navigate(`/checkout?product=${product.id}&variant=${option.id}`);
      return;
    }
    setAdding(true);
    try {
      await addItem(product.id, 1, option.id);
      toast(`${product.name} added to your cart.`, "success");
      onClose();
      setCartOpen(true);
    } catch (error) { toast(getErrorMessage(error), "error"); } finally { setAdding(false); }
  };

  return <Modal open={Boolean(product)} onOpenChange={(next) => { if (!next) onClose(); }} title={`Choose ${product?.name ?? "options"}`} description={product?.orderNow ? "Choose the option you want to order." : "Select the exact variant you want before adding it to your cart."}>
    {query.isPending ? <div className="flex min-h-40 items-center justify-center text-muted"><LoaderCircle className="mr-2 size-5 animate-spin" />Loading options</div> : null}
    {query.isError ? <p className="rounded-card bg-error/10 p-4 text-sm text-error">{getErrorMessage(query.error)}</p> : null}
    <div className="grid gap-2">{query.data?.options.map((item) => <button type="button" key={item.id} disabled={!item.inStock} onClick={() => setSelected(item.id)} className="flex min-h-14 items-center gap-3 rounded-card border border-line bg-surface-raised p-3 text-left transition hover:border-primary/50 disabled:cursor-not-allowed disabled:opacity-50" aria-pressed={effectiveSelected === item.id}><span className={`grid size-5 shrink-0 place-items-center rounded-full border ${effectiveSelected === item.id ? "border-primary bg-primary text-primary-foreground" : "border-line"}`}>{effectiveSelected === item.id ? <Check className="size-3" /> : null}</span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{item.attributes.map((attribute) => attribute.value).join(" · ")}</span><span className="mt-1 block text-xs text-muted">{item.sku} · {item.inStock ? `${item.availableStock} available` : "Sold out"}</span></span><strong className="text-sm">{formatMoney(item.price)}</strong></button>)}</div>
    <Button className="mt-5 w-full" size="lg" disabled={!option?.inStock || adding} onClick={() => void add()}>{adding ? <LoaderCircle className="size-4 animate-spin" /> : null}{adding ? "Adding…" : product?.orderNow ? "Continue to checkout" : "Add selected variant"}</Button>
  </Modal>;
}
