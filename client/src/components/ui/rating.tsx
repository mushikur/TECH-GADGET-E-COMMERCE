import { Star } from "lucide-react";
import { cn } from "@/lib/cn";

export function Rating({ value, count, className }: { value: number; count?: number; className?: string }) {
  const rating = Math.max(0, Math.min(5, value));
  return <div className={cn("inline-flex items-center gap-1.5 text-sm", className)} aria-label={`${rating.toFixed(1)} out of 5 stars${count === undefined ? "" : ` from ${count} reviews`}`}>
    <Star className="size-4 fill-warning text-warning" aria-hidden="true" />
    <span className="font-semibold text-foreground">{rating.toFixed(1)}</span>
    {count === undefined ? null : <span className="text-muted">({count})</span>}
  </div>;
}

