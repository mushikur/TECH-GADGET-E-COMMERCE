import { ChevronRight } from "lucide-react";

export interface BreadcrumbItem { label: string; href?: string; }

export function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  return <nav aria-label="Breadcrumb"><ol className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-muted sm:text-sm">
    {items.map((item, index) => <li key={`${item.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
      {index > 0 ? <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" /> : null}
      {item.href ? <a className="rounded hover:text-primary" href={item.href}>{item.label}</a> : <span className="font-medium text-foreground" aria-current="page">{item.label}</span>}
    </li>)}
  </ol></nav>;
}

