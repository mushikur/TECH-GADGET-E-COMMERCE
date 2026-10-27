import { Minus, Plus, Trash2 } from "lucide-react";

import { IconButton } from "@/components/ui/icon-button";
import { formatMoney } from "@/lib/money";
import type { CartLine as CartLineType } from "@/services/cart-service";

export function CartLine({ item, compact = false, busy, onQuantity, onRemove }: { item: CartLineType; compact?: boolean; busy?: boolean; onQuantity: (quantity: number) => void; onRemove: () => void }) {
  return <article className={`grid min-w-0 gap-3 border-b border-line py-4 last:border-0 ${compact ? "grid-cols-[4.5rem_minmax(0,1fr)]" : "grid-cols-[5.5rem_minmax(0,1fr)] sm:grid-cols-[6.5rem_minmax(0,1fr)_auto] sm:gap-5"}`}>
    <div className="aspect-square overflow-hidden rounded-card border border-line bg-background">{item.image ? <img src={item.image.url} alt={item.image.alt} width={item.image.width} height={item.image.height} className="size-full object-cover" /> : <div className="grid size-full place-items-center text-xs text-muted">Tech</div>}</div>
    <div className="min-w-0">
      <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="truncate font-semibold text-foreground">{item.productName}</h3><p className="mt-1 text-xs text-muted">SKU {item.sku}</p></div>{compact ? <IconButton label={`Remove ${item.productName}`} tone="ghost" className="size-8 shrink-0" disabled={busy} onClick={onRemove}><Trash2 className="size-4" /></IconButton> : null}</div>
      {item.attributes.length ? <p className="mt-2 line-clamp-2 text-xs text-muted">{item.attributes.map((attribute) => `${attribute.name}: ${attribute.value}`).join(" · ")}</p> : null}
      {item.issue ? <p className="mt-2 text-xs font-medium text-error" role="alert">{item.issue}</p> : null}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center rounded-[calc(var(--tc-radius)*.65)] border border-line bg-surface-raised"><IconButton label={`Decrease ${item.productName} quantity`} tone="ghost" className="size-9 rounded-r-none" disabled={busy || item.quantity <= 1} onClick={() => onQuantity(item.quantity - 1)}><Minus className="size-3.5" /></IconButton><span className="min-w-9 text-center text-sm font-semibold" aria-label={`Quantity ${item.quantity}`}>{item.quantity}</span><IconButton label={`Increase ${item.productName} quantity`} tone="ghost" className="size-9 rounded-l-none" disabled={busy || item.quantity >= item.availableStock || item.quantity >= 99} onClick={() => onQuantity(item.quantity + 1)}><Plus className="size-3.5" /></IconButton></div>
        <div className="text-right"><p className="font-bold text-foreground">{formatMoney(item.lineTotal)}</p>{item.quantity > 1 ? <p className="text-xs text-muted">{formatMoney(item.unitPrice)} each</p> : null}</div>
      </div>
    </div>
    {!compact ? <IconButton label={`Remove ${item.productName}`} tone="ghost" className="hidden sm:grid" disabled={busy} onClick={onRemove}><Trash2 className="size-4" /></IconButton> : null}
  </article>;
}
