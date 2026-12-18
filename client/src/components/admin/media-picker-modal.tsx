import { useQuery } from "@tanstack/react-query";
import { Check, FileImage, Images, Search } from "lucide-react";
import { useState } from "react";

import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/overlays";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { adminPlatformService, type AdminMedia } from "@/services/admin-platform-service";
import { getErrorMessage } from "@/utils/get-error-message";

export interface MediaPickerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  multiple?: boolean;
  selectedIds?: string[];
  onSelect: (assets: AdminMedia[]) => void;
  title?: string;
  description?: string;
}

export function MediaPickerModal({
  open,
  onOpenChange,
  multiple = false,
  selectedIds = [],
  onSelect,
  title = "Select image from media",
  description = "Choose an uploaded image from your media library.",
}: MediaPickerModalProps) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Map<string, AdminMedia>>(() => new Map());
  const debouncedQuery = useDebouncedValue(query.trim(), 250);

  const media = useQuery({
    queryKey: ["admin-media-picker", debouncedQuery],
    queryFn: () => adminPlatformService.media({ q: debouncedQuery || undefined, kind: "image", status: "ready", limit: 60 }),
    enabled: open,
    staleTime: 20_000,
  });

  const items = (media.data?.items ?? []).filter((item) => item.kind === "image" && item.status === "ready" && item.publicUrl);
  const existingSet = new Set(selectedIds);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setPicked(new Map());
      setQuery("");
    }
    onOpenChange(nextOpen);
  }

  function handleItemClick(asset: AdminMedia) {
    if (!multiple) {
      onSelect([asset]);
      handleOpenChange(false);
      return;
    }
    setPicked((current) => {
      const next = new Map(current);
      if (next.has(asset.id)) next.delete(asset.id);
      else next.set(asset.id, asset);
      return next;
    });
  }

  function confirmMultiple() {
    if (!picked.size) return;
    onSelect([...picked.values()]);
    handleOpenChange(false);
  }

  return (
    <Modal open={open} onOpenChange={handleOpenChange} title={title} description={description} size="lg">
      <div className="grid gap-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search images by name, alt text, or key…"
            aria-label="Search media library"
            className="theme-control h-11 w-full pl-10 pr-3.5 text-sm"
          />
        </div>

        {media.isPending ? (
          <div className="py-10"><LoadingState label="Loading media library…" /></div>
        ) : media.isError ? (
          <ErrorState message={getErrorMessage(media.error)} onRetry={() => void media.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No images found"
            description={debouncedQuery ? "Try a different search term or clear the search box." : "Upload images in Images & media first."}
          />
        ) : (
          <div className="max-h-[56dvh] overflow-y-auto p-0.5 pr-1">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {items.map((asset) => {
                const isPicked = picked.has(asset.id);
                const isAlreadySelected = existingSet.has(asset.id);
                const label = asset.alt || asset.originalName || asset.storageKey.split("/").at(-1) || "Image";
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => handleItemClick(asset)}
                    aria-pressed={isPicked || (!multiple && isAlreadySelected)}
                    className={`group relative flex flex-col overflow-hidden rounded-card border text-left transition focus-visible:outline-2 focus-visible:outline-primary ${
                      isPicked
                        ? "border-primary ring-2 ring-primary/35"
                        : isAlreadySelected
                          ? "border-primary/60 bg-accent/15"
                          : "border-line bg-background hover:border-primary/60"
                    }`}
                  >
                    <div className="relative aspect-square w-full shrink-0 overflow-hidden bg-surface">
                      {asset.publicUrl ? (
                        <img src={asset.publicUrl} alt={asset.alt ?? ""} loading="lazy" decoding="async" className="size-full object-cover transition duration-200 group-hover:scale-105" />
                      ) : (
                        <span className="grid size-full place-items-center text-muted"><FileImage className="size-7" aria-hidden="true" /></span>
                      )}
                      {isPicked ? (
                        <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground shadow-soft">
                          <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                        </span>
                      ) : isAlreadySelected ? (
                        <span className="absolute right-2 top-2 rounded-full bg-surface/90 px-2 py-0.5 text-[10px] font-bold text-primary shadow-soft">
                          Selected
                        </span>
                      ) : null}
                    </div>
                    <div className="min-w-0 p-2.5">
                      <p className="truncate text-xs font-semibold text-foreground">{label}</p>
                      {asset.width && asset.height ? (
                        <p className="mt-0.5 text-[11px] text-muted">{asset.width}×{asset.height}</p>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {multiple ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-xs text-muted">
              {picked.size ? `${picked.size} image${picked.size > 1 ? "s" : ""} selected` : "Click images to select one or more"}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => handleOpenChange(false)}>Cancel</Button>
              <Button type="button" size="sm" disabled={picked.size === 0} onClick={confirmMultiple}>
                <Images className="size-4" aria-hidden="true" />
                Use selected{picked.size ? ` (${picked.size})` : ""}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
