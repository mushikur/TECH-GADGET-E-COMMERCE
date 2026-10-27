import { useQuery } from "@tanstack/react-query";
import { Check, MapPin, Search } from "lucide-react";
import { useState } from "react";

import { Input } from "@/components/ui/form-controls";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/cn";
import { deliveryService, type DeliveryLocationRecord } from "@/services/delivery-service";

export function LocationSearch({ value, onChange, error }: { value?: DeliveryLocationRecord | undefined; onChange: (location?: DeliveryLocationRecord) => void; error?: string | undefined }) {
  const [query, setQuery] = useState(value?.label ?? "");
  const [open, setOpen] = useState(false);
  const debounced = useDebouncedValue(query, 300);
  const results = useQuery({ queryKey: ["delivery-locations", debounced], queryFn: () => deliveryService.locations(debounced), enabled: open });

  return <div className="relative sm:col-span-2">
    <Input label="Search delivery area" value={query} placeholder="Try Dhanmondi, Savar, Chattogram…" autoComplete="off" error={error}
      onFocus={() => setOpen(true)} onChange={(event) => { setQuery(event.target.value); setOpen(true); if (value) onChange(undefined); }} />
    <Search aria-hidden className="pointer-events-none absolute right-3 top-10 size-4 text-muted" />
    {open ? <div className="absolute z-30 mt-2 max-h-72 w-full overflow-y-auto rounded-card border border-line bg-surface p-2 shadow-overlay" role="listbox" aria-label="Delivery locations">
      {results.isPending ? <p className="p-3 text-sm text-muted">Searching locations…</p> : null}
      {!results.isPending && !results.data?.length ? <p className="p-3 text-sm text-muted">No active delivery location found. Try a district or area name.</p> : null}
      {results.data?.map((location) => <button key={location.id} type="button" role="option" aria-selected={value?.id === location.id}
        className={cn("flex min-h-12 w-full items-start gap-3 rounded-card px-3 py-2 text-left hover:bg-accent/25 focus-visible:outline-2 focus-visible:outline-primary", value?.id === location.id && "bg-accent/25")}
        onClick={() => { onChange(location); setQuery(location.label); setOpen(false); }}>
        <MapPin className="mt-0.5 size-4 shrink-0 text-primary" /><span className="min-w-0 flex-1"><span className="block font-medium">{location.label}</span><span className="block text-xs text-muted">{[location.area, location.district, location.division].filter(Boolean).join(", ")}</span></span>{value?.id === location.id ? <Check className="size-4 text-success" /> : null}
      </button>)}
    </div> : null}
    {value ? <p className="mt-2 flex items-center gap-2 text-xs text-success"><Check className="size-3.5" />Delivery area selected</p> : null}
  </div>;
}
