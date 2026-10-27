import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export function Pagination({ page, pageCount, onPageChange, label = "Pagination" }: { page: number; pageCount: number; onPageChange: (page: number) => void; label?: string }) {
  const pages = pageCount <= 7
    ? Array.from({ length: Math.max(0, pageCount) }, (_, index) => index + 1)
    : Array.from(new Set([1, pageCount, page - 1, page, page + 1].filter((number) => number >= 1 && number <= pageCount))).sort((a, b) => a - b);
  const itemClass = "grid size-10 place-items-center rounded-lg text-sm font-semibold transition-colors hover:bg-accent/30 disabled:opacity-40";
  return <nav aria-label={label} className="flex flex-wrap items-center gap-1">
    <button type="button" className={itemClass} aria-label="Previous page" disabled={page <= 1} onClick={() => onPageChange(page - 1)}><ChevronLeft className="size-4" /></button>
    {pages.map((number, index) => <span className="contents" key={number}>{index > 0 && number - pages[index - 1]! > 1 ? <span aria-hidden="true" className="grid size-10 place-items-center text-muted">…</span> : null}<button type="button" aria-label={`Page ${number}`} aria-current={number === page ? "page" : undefined} onClick={() => onPageChange(number)} className={cn(itemClass, number === page && "bg-secondary text-secondary-foreground hover:bg-secondary")}>{number}</button></span>)}
    <button type="button" className={itemClass} aria-label="Next page" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}><ChevronRight className="size-4" /></button>
  </nav>;
}

